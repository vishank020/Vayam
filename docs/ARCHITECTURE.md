# Architecture

## System context

```
[Angular 18 SPA :4200]
   |
   +-- REST (HTTP, withCredentials) ---> [Spring Boot 3.2 API :8080] --JPA--> [PostgreSQL 16 :5434]
   |                                            |                              + pgcrypto
   |                                            +--S3--> [MinIO :9000]
   |                                            +--SMTP-> [mail provider]
   |                                            +--HTTPS> [GIPHY API]
   |
   +-- WebSocket (STOMP over SockJS) --> [WebSocket endpoint /ws]
                                              |
                                              +-- /topic/chat/{conversationId}
                                              +-- /user/queue/notifications
                                              +-- /user/queue/messages
```

Production adds Nginx in front of the API: it serves the built SPA and proxies `/api` and `/ws` to the backend, so the browser sees one origin. `application-prod.yml` sets `server.forward-headers-strategy: framework` so redirects and secure cookies honour `X-Forwarded-Proto`.

## Backend modules

Package root `com.community`.

| Package | Responsibility | Depends on |
|---|---|---|
| `auth` | Register/login/refresh/logout, JWT filter and provider, 2FA, email verification, password reset | `user`, `email` |
| `user` | Profiles, public keys, settings, follow counts, `by-username` | `auth` |
| `community` | CRUD, members, roles, invites, invite links, join requests, rules, bans, tags, moderation log, analytics | `user`, `notification` |
| `post` | CRUD, global/community feeds, drafts, scheduled/pinned posts, anonymous toggle, votes, saves, reports | `community`, `block`, `mute`, `notification`, `storage` |
| `comment` | Nested comments, anonymous comments, votes, author-only writes | `post`, `block`, `notification` |
| `follow` | Follow graph and lists | `user`, `notification`, `block` |
| `block` | Idempotent block/unblock, blocked-id list for feed filtering | `user` |
| `mute` | Idempotent mute/unmute, muted-id list | `user` |
| `report` | User/post report creation | `user`, `post` |
| `notification` | Persist notifications, unread counts, STOMP push | `user`, `block`, `mute` |
| `qna` | Questions, answers, drafts, accept, votes, full-text search/filter | `user`, `notification` |
| `dm` | Conversations, participant-only messaging, read receipts, unread counts, edit/soft delete, STOMP chat | `user`, `notification` |
| `project` | Per-user portfolio CRUD | `user` |
| `search` | Global full-text search over posts/communities/users/questions | `post`, `community`, `user`, `qna` |
| `storage` | MinIO upload/download/presigned URL/delete | — |
| `gif` | GIPHY search proxy; degrades to empty results without a key | — |
| `admin` | Report queue, resolution, post/comment removal, user mute, user search | all moderation modules |
| `email` | Async verification / email-change / reset mail | — |
| `anon` | Standalone anonymous sessions over `anonymous_identities` (`/api/anonymous/session`, `/me`, `/heartbeat`); not the anonymous-post model | — |
| `config` | `SecurityConfig`, `CorsConfig`, `WebSocketConfig`, `GlobalExceptionHandler` | — |

Rules that cut across modules:

- **Authorization lives in `SecurityConfig` + services.** There is no `@PreAuthorize` and no method security. URL rules choose public vs authenticated; services enforce ownership/role and throw `AccessDeniedException` for 403.
- **DTOs are records.** Entities are JPA classes; no entity is returned from a controller.
- **Timestamps are `Instant`.** Flyway owns the schema; Hibernate validates it.
- **Anonymous author identity is never joined into public queries.** Only `PostService` reads `post_anonymous_map` for the author's own view and for edit/delete checks.

## Frontend structure

```
core/                 guards, interceptor, services, utils
app-header/           sticky header, notification bell, user menu
app-sidebar/          desktop sidebar + mobile drawer
shared/               Markdown editor, vote/save UI, toast
features/
  auth/               login, register, forgot, reset, verify-email
  legal/              privacy policy, terms
  feed/               global feed
  post/               create, detail, edit
  drafts/             drafts and scheduled posts
  profile/            own profile and public /u/:username
  communities/        list, detail, create, join, invite, moderation
  qna/                list, ask, detail
  dm/                 conversation list and chat
  settings/           appearance, notifications, privacy, security, account
  admin/              ADMIN-only console
  search/             global search
  notification/       bell dropdown
```

Cross-cutting frontend behaviour:

- `auth.interceptor.ts` is a function interceptor: it clones every request with `withCredentials: true`. The SPA never reads tokens.
- `AuthService` caches `GET /api/auth/me` for ~30 s and clears the cache on login/logout/401.
- `authGuard` and `adminGuard` protect `/profile`, `/drafts`, `/dm`, `/settings` and `/admin`; public routes stay anonymous.
- `WebSocketService` obtains a token from `GET /api/auth/token` (server reads the HttpOnly cookie) and sends it in the STOMP CONNECT `Authorization` header. `StompAuthChannelInterceptor` validates it.
- `SidebarService` owns open/close state; route changes, backdrop clicks and Escape close the mobile drawer.
- `timeAgo()` (not Angular's `Date` pipe) renders relative timestamps.

## Feed and visibility rules

```
GET /api/posts (global) and GET /api/posts/communities/{id}/posts
  -> if authenticated:
       excluded = blocked ids + muted ids
       WHERE author NOT IN excluded
       AND community_id IS NULL            (global)
       OR  community_id = :communityId     (community)
  -> anonymous posts are returned with author fields nulled
  -> public read requires no session
```

- Block and mute are **one-directional** and filter **both** feeds.
- Block also prevents the blocked user from following the blocker; both block and mute stop notification creation.
- Anonymous posts keep the author in `post_anonymous_map`, which public queries never join. Anonymous comments carry `is_anonymous` on the row; `CommentResponse.isAuthor` is computed per request.

## Data flow — post creation with anonymous toggle

```
User -> CreatePostComponent
  -> POST /api/posts {title, content, postType, communityId, isAnonymous, mediaUrls, scheduledAt, saveAsDraft, tagId}
  -> JwtAuthenticationFilter validates the access_token cookie
  -> PostService.createPost()
       -> save posts row (status PUBLISHED or DRAFT; scheduled_at if scheduled)
       -> if isAnonymous: insert post_anonymous_map(user_id, post_id)
       -> return PostResponse (author fields null unless the caller is the author)
```

Edit reverses or re-applies the mapping:

```
PUT /api/posts/{id} {..., isAnonymous: true}
  -> PostService.updatePost()
       -> verify principal is the author (403 otherwise)
       -> set is_anonymous
       -> wasAnonymous && !isAnonymous: DELETE post_anonymous_map
       -> !wasAnonymous && isAnonymous: INSERT post_anonymous_map
       -> updated_at is advanced by the trigger
```

## Data flow — real-time notifications and DMs

```
Follow/comment/like/mention/invite/answer
  -> NotificationService.createNotification()
       -> skip if actor is blocked or muted by the recipient
       -> persist notifications row
       -> convertAndSendToUser(recipient, "/queue/notifications", payload)
  -> NotificationBellComponent increments the badge

DM send
  -> POST /api/conversations/{id}/messages
       -> ConversationService verifies participant membership (403)
       -> persist messages row (is_deleted=false)
       -> push to /topic/chat/{conversationId} and /user/queue/messages
  -> subscribers de-duplicate the optimistic echo and autoscroll
```

## Failure handling

| Layer | Behaviour |
|---|---|
| `GlobalExceptionHandler` | `IllegalArgumentException` → 400, `BadCredentialsException` → 401, `AccessDeniedException` → 403, `EntityNotFoundException` → 404, validation → 400 with `errors`, everything else → 500 without a stack trace |
| `SecurityConfig` entry point | Missing session on a protected route → 401 in the `ErrorResponse` shape |
| `JwtAuthenticationFilter` | Invalid/expired **cookie** → clear context, expire the cookie, continue anonymous; public reads still work |
| Email | Send failure is reported as 400 to the caller; mail never blocks startup |
| Storage | Missing object → 404; MinIO failures surface as 5xx without leaking internals |

## Testing architecture

- `AbstractIntegrationTest` boots `@SpringBootTest` with the `test` profile and a shared `postgres:16-alpine` Testcontainers instance (`TestcontainersConfiguration`, `@ServiceConnection`). Flyway V1–V51 runs against real PostgreSQL; `ddl-auto: validate` catches mapping drift.
- `TestEmailConfiguration` replaces `EmailService` with a recording implementation, so no test talks to SMTP.
- `ApiTestSupport` creates unique verified users per test over HTTP, so suites do not truncate tables.
- Contract suites: `auth/` (31 tests), `isolation/` (18 tests), plus context/migration smoke checks — **52 tests** total. Frontend: Karma/Jasmine, **34 specs** for `timeAgo()`, shared vote/save logic, the settings save path, account deletion and the light-first theme (`core/theme.service.spec.ts`).
- CI (`.github/workflows/build.yml`) runs `mvnw verify` and `ng test --watch=false --browsers=ChromeHeadless` + `ng build` on push/PR to `main`.
