# API Reference

Base URL: `http://localhost:8080/api`

**Auth:** JWT tokens live in HttpOnly cookies (`access_token` + `refresh_token`). The frontend never reads them and sends `withCredentials: true`. `Authorization: Bearer <access_token>` is also accepted for API clients. `GET /api/auth/me` is the auth probe.

**Permissions (implemented in `SecurityConfig`):**

- Guests may **GET** `/api/auth/**`, `/api/anonymous/**`, `/api/communities/**`, `/api/questions/**`, `/api/posts/**`, `/api/search`, `/api/users/by-username/**`, `/api/users/*/projects`, `/api/users/*/followers|following|follow-counts|is-following` and `/api/storage/download/**`.
- Every other request needs a session. `/api/admin/**` needs the `ADMIN` role.
- Missing session → **401** (`{"status":401,"error":"Unauthorized","message":"Authentication required",...}`). Signed in but not the owner/participant → **403**. Foreign-owned or missing resources may also be reported as **404**.
- Public prefixes are **GET-only**; writes fall through to authentication (AUTH-11).

**Status codes:** `200` read/update, `201` create, `204` delete/no content, `400` validation/bad state, `401` unauthenticated, `403` forbidden, `404` missing, `409` conflict.

**Pagination:** Spring `Page` JSON — `content`, `number`, `size`, `totalElements`, `totalPages`. Use `?page=0&size=20`.

---

## Authentication — `/api/auth`

| Method | Path | Access | Notes |
|---|---|---|---|
| POST | `/register` | public | `{username, email, password, displayName, acceptedTerms}`; sets both cookies; sends verification mail |
| POST | `/login` | public | `{username, password}`; returns `requires2fa=false` + cookies, or `requires2fa=true` + `tempToken` (no cookies) |
| POST | `/login/verify` | public | `{tempToken, code}`; completes 2FA login and sets cookies |
| GET | `/2fa/generate` | auth | Returns `{qrCodeImage, secret}` |
| POST | `/2fa/enable` | auth | `{secret, code}`; **409** if a factor is already enrolled |
| POST | `/2fa/disable` | auth | `{code}`; disables TOTP |
| POST | `/refresh` | refresh cookie | Reads `refresh_token` cookie (or body `{refreshToken}`); rotates both cookies. Each refresh token works once; reusing one revokes every session of the account (400) |
| GET | `/me` | auth | `UserResponse` for the current principal |
| PUT | `/password` | auth | `{currentPassword, newPassword}`; strong-password policy. Signs out every other session and sets fresh cookies for this one |
| PUT | `/username` | auth | `{currentPassword, newUsername}`; 400 on duplicate/invalid |
| PUT | `/email` | auth | `{currentPassword, newEmail}`; only sends a `CHANGE_EMAIL` link — the address changes after the link is clicked |
| GET | `/verify-email?token=` | public | Marks a `VERIFY_EMAIL` / `CHANGE_EMAIL` token used; 400 on invalid/expired |
| POST | `/resend-verification` | auth | Re-sends the verification mail; 400 if already verified |
| POST | `/forgot-password` | public | `{email}`; always 200 (no enumeration); mails a 1-hour single-use token |
| POST | `/reset-password` | public | `{token, newPassword}`; single use |
| POST | `/logout` | public | Revokes this session's refresh token and clears both cookies with `Max-Age=0` |
| POST | `/logout-all` | auth | Signs out every session of the account, this one included; clears both cookies |

### Register

```json
{
  "username": "johndoe",
  "email": "john@example.com",
  "password": "SecurePass1!",
  "displayName": "John Doe",
  "acceptedTerms": true
}
```

`200` + `Set-Cookie: access_token, refresh_token`:

```json
{ "userId": "550e8400-...", "username": "johndoe", "role": "USER" }
```

Password policy: 8–100 chars with at least one uppercase, one lowercase, one digit and one of `@$!%*?&._#-`. Usernames are 3–50 chars.

### Login

```json
{ "username": "johndoe", "password": "SecurePass1!" }
```

Without 2FA: `200` + cookies + `{userId, username, role, requires2fa:false}`.

With 2FA: `200` + `{requires2fa:true, tempToken, userId:null, username:null, role:null}` and **no auth cookies**. Submit `{tempToken, code}` to `/login/verify` to get cookies. A `TEMP_2FA` token is not a session (AUTH-01).

### Refresh and logout

- `POST /refresh` reads the `refresh_token` cookie; the response rotates both cookies.
- `POST /logout` revokes the refresh token and clears `access_token` (path `/`) and `refresh_token` (path `/api/auth`) with `Max-Age=0`.
- **Rate limits (H-01d):** `POST /login` (20/min per address), failed logins (10 per 15 min per username), `/login/verify` (10/min), `/register` (10/h), `/forgot-password` and `/resend-verification` (5 per 15 min), `/refresh` (60/min). Over the limit: **429** with `Retry-After`.
- **Revocation (H-01d):** password change, password reset, `/logout-all` and refresh-token reuse end every older session at once. Tokens issued before V53 carry no version, so users sign in once after that upgrade.

Cookie attributes: `HttpOnly`; `Secure` when `COOKIE_SECURE=true` (prod); `SameSite` from `COOKIE_SAME_SITE` (`Lax` in `docker-compose.prod.yml`), or when blank `None` if secure (Vercel + Render) and `Lax` in dev; access `Max-Age=900`, refresh `Max-Age=604800`.

---

## Users and safety — `/api/users`

| Method | Path | Access | Notes |
|---|---|---|---|
| GET | `/me` | auth | Current profile |
| PUT | `/me` | auth | `{displayName, bio, avatarUrl, coverUrl, website, location}` |
| DELETE | `/me` | auth | `{password}`; **204**, clears both cookies, immediate hard delete (Q-F04) |
| DELETE | `/me/avatar` | auth | Clears the avatar, returns the profile |
| PUT | `/me/public-key` | auth | `{publicKey}` (E2EE scaffolding) |
| GET | `/{id}` | auth | Profile by id; `email` and `isTotpEnabled` only on your own (H-01b) |
| GET | `/by-username/{username}` | public | Public profile; `isFollowing` is `null` for guests |
| GET | `/{id}/public-key` | auth | `{publicKey}` |
| GET | `/{id}/comments` | auth | Paginated comments by that user. Another viewer gets signed comments only; the user sees all of their own (H-01a) |
| GET | `/search?q=` | auth | User search |
| GET | `/{id}/followers`, `/{id}/following` | public | Paginated follow lists |
| GET | `/{id}/follow-counts` | public | `{followersCount, followingCount}` |
| GET | `/{id}/is-following` | public | `{isFollowing}` |
| POST/DELETE | `/{id}/follow` | auth | Idempotent |
| POST/DELETE | `/{id}/block` | auth | Idempotent, one-directional; filters both feeds |
| GET | `/me/blocked` | auth | List of blocked UUIDs |
| POST/DELETE | `/{id}/mute` | auth | One-directional; suppresses notifications and feed posts |
| POST | `/{id}/report` | auth | `{reason}` (max 1000); cannot report yourself |

### Settings — `/api/settings`

| Method | Path | Access | Notes |
|---|---|---|---|
| GET | `/api/settings` | auth | `UserSettingsDto` |
| PUT | `/api/settings` | auth | Partial update; returns the full DTO |

Fields: `theme`, `accentColor`, `notifyComments`, `notifyReplies`, `notifyMentions`, `notifyFollows`, `notifySystem`, `showEmail`, `showWebsite`, `showLocation`, `allowDiscovery`, `allowFollowRequests`, `anonymousBrowsing`.

---

## Communities — `/api/communities`

Reads are public unless the row says auth/role. Writes require a session; management calls check community role (OWNER / ADMIN / MOD) or ownership.

| Method | Path | Notes |
|---|---|---|
| POST | `/` | Create `{name, description, visibility, slug}` |
| GET | `/` | Public list, paginated |
| GET | `/{id}`, `/by-slug/{slug}` | Public detail |
| PUT/DELETE | `/{id}` | Owner/admin |
| POST | `/{id}/join`, `/{id}/leave` | Membership |
| POST | `/{id}/invite` | `{userId}` |
| GET | `/{id}/members` | Member list; for a PRIVATE community, members only (400 "Community is private") |
| GET | `/{id}/invites` | Auth + role |
| GET | `/my`, `/invites` | Auth: own communities / pending invites |
| POST | `/{id}/invites/{inviteId}/accept\|decline` | Invitee |
| PUT | `/{id}/transfer-ownership/{userId}` | Owner |
| PUT | `/{id}/members/{userId}/role` | Role change |
| DELETE | `/{id}/members/{userId}` | Remove member |
| GET/POST | `/{id}/rules` | List (PRIVATE: members only); create role-checked |
| PUT/DELETE | `/{id}/rules/{ruleId}` | Role-checked |
| GET | `/{id}/join-requests`, `/my-join-request` | Role-checked / own request |
| POST | `/{id}/join-requests/{requestId}/approve\|reject` | Role-checked |
| GET/POST | `/{id}/invite-links` | Role-checked |
| DELETE | `/{id}/invite-links/{linkId}` | Role-checked |
| POST | `/join-by-link/{code}` | Join with an invite code |
| GET | `/{id}/bans` | Role-checked: list bans |
| POST | `/{id}/bans/{userId}` | Role-checked: ban a member (`{reason, duration}`); a ban blocks rejoining, commenting, voting and saving until it expires (H-01b) |
| POST | `/{id}/unban/{userId}` | Role-checked |
| GET | `/{id}/mod-log` | Role-checked |
| GET | `/{id}/analytics` | Role-checked |
| GET/POST | `/{id}/tags` | List (PRIVATE: members only); create role-checked |
| DELETE | `/{id}/tags/{tagId}` | Role-checked |

---

## Posts — `/api/posts`

| Method | Path | Access | Notes |
|---|---|---|---|
| POST | `/` | auth | `CreatePostRequest` |
| GET | `/` | public | Global feed; `?type=GENERAL\|ACHIEVEMENT\|PROJECT\|JOB` |
| GET | `/communities/{communityId}/posts` | public | Community feed; `?type=&tagId=` |
| GET | `/{id}` | public | Detail; anonymous author fields are `null` for non-authors. Drafts, scheduled posts and PRIVATE-community posts answer 400 "Post not found" to anyone but the author or a member (H-01b) |
| PUT/DELETE | `/{id}` | auth (author) | Update/delete. `isAnonymous` may change only while the post is a **draft**; changing it on a published or scheduled post returns **400** (A-20). On a draft the toggle maintains `post_anonymous_map`. **Drafts are saved and published in place (W5-05):** while the post is a `DRAFT`, `communityId` and `mediaUrls` (when sent) follow the request, with the same membership/ban/restricted checks as create (also re-checked on publish); `saveAsDraft: false` publishes it, or schedules it when `scheduledAt` is set, and dates it now. A published or scheduled post keeps its community and media |
| GET | `/user/{userId}` | public | Posts by user |
| GET | `/user/{userId}/saved`, `/user/{userId}/upvoted` | owner | Your own saved/upvoted lists; 403 for anyone else (H-01b) |
| GET | `/drafts` | auth | Current user's drafts/scheduled posts |
| POST/DELETE | `/{id}/save` | auth | Idempotent |
| POST | `/{id}/vote` | auth | `{direction: 1 \| -1}`; same direction retracts |
| POST | `/{id}/pin`, `/{id}/unpin` | auth (community role) | Pinning |
| POST | `/{id}/report` | auth | `{reason}` |

`CreatePostRequest`: `{title, content, postType, communityId, isAnonymous, mediaUrls[], scheduledAt, saveAsDraft, tagId}`.

**Validation (W5-14), on `POST /` and `PUT /{id}`, 400 with the message shown:** `title` is required and at most 255 characters ("Add a title.", "Keep the title under 255 characters."); unless `saveAsDraft` is true, `content` must not be blank ("Write something in the body.") and a `scheduledAt` must be an ISO-8601 instant ("Choose a valid date and time.") that has not passed ("Choose a time in the future."). A draft may be saved with an empty body. A bean-validation 400 now carries the first field's message in `message` (all of them stay in `errors`).

---

## Comments — `/api/posts/{postId}/comments`

Every comment on an anonymous post is anonymous, including the post author's own. Its `authorId`, username, display name and avatar are returned only to the commenter; everyone else, the post author included, gets nulls (H-01a). Notifications for an anonymous comment have no actor (`actorUsername: null`) and read "Someone commented on your post", "Someone replied to your comment" or "Someone mentioned you in a comment".

`GET /api/posts/user/{userId}` returns another viewer only that user's PUBLISHED, signed posts; the user sees their own anonymous and scheduled posts too. Public profile `postCount`/`commentCount` count signed, published items only.

| Method | Path | Access | Notes |
|---|---|---|---|
| POST | `/` | auth | `{content}`; anonymous comments supported |
| GET | `/` | public | Page of `CommentResponse`; anonymous authors hidden from strangers |
| PUT/DELETE | `/{commentId}` | auth (author) | Non-author → 403 |
| POST | `/{commentId}/vote` | auth | `{direction: 1 \| -1}` |

`CommentResponse` includes `isAuthor` (per-request) so the UI can show delete/edit controls.

---

## Notifications — `/api/notifications`

All require auth.

| Method | Path | Notes |
|---|---|---|
| GET | `/` | Page of notifications |
| GET | `/unread-count` | `{count}` |
| PUT | `/{id}/read` | Mark one read |
| PUT | `/read-all` | Mark all read |

Real-time push: `/user/queue/notifications`.

---

## Q&A — `/api/questions`

| Method | Path | Access | Notes |
|---|---|---|---|
| POST | `/` | auth | `{title, body}` |
| GET | `/` | public | `?q=&filter=newest\|unanswered` |
| GET | `/{id}` | public | Question + answers |
| PUT/DELETE | `/{id}` | auth (author) | Edit/delete question |
| POST | `/{id}/answers` | auth | `{body, saveAsDraft}` |
| PUT/DELETE | `/{id}/answers/{answerId}` | auth (author) | Edit/delete answer |
| PUT | `/{id}/answers/{answerId}/accept` | auth (question author) | Accept answer |
| GET | `/answers/drafts` | auth | Current user's draft answers |
| POST | `/{id}/vote` | auth | `{direction: 1 \| -1}` |
| POST | `/{id}/answers/{answerId}/vote` | auth | `{direction: 1 \| -1}` |

Question/answer bodies are Markdown; `QuestionResponse` and `AnswerResponse` include `voteCount`, `currentUserVote`, `isAuthor`, and `body` (not `content`).

---

## Direct messages — `/api/conversations`

All require auth and participant membership.

| Method | Path | Notes |
|---|---|---|
| POST | `/` | `{participantIds: [uuid]}`; returns `ConversationResponse` |
| GET | `/` | Current user's conversations; `unreadCount` per row |
| GET | `/{id}/messages` | Page of `MessageResponse`; non-participant → 403 |
| POST | `/{id}/messages` | `{body}`; non-participant → 403 |
| PUT | `/{id}/read` | Marks messages read |
| GET | `/unread-count` | `{unreadCount}` |
| PUT | `/{id}/messages/{messageId}` | Sender only; updates body, sets `isEdited` |
| DELETE | `/{id}/messages/{messageId}` | Sender only; soft delete (`isDeleted=true`, body `[Message deleted]`); editing a deleted message → 400 |

Real-time: subscribe to `/topic/chat/{conversationId}` and `/user/queue/messages`.

---

## Projects

| Method | Path | Access | Notes |
|---|---|---|---|
| GET | `/api/users/me/projects` | auth | Own projects |
| POST | `/api/users/me/projects` | auth | `{title, description, techStack, repoUrl, liveUrl, startDate, endDate}` |
| PUT/DELETE | `/api/users/me/projects/{id}` | auth (owner) | Update/delete |
| GET | `/api/users/{userId}/projects` | public | Public portfolio |

---

## Search

Results include only PUBLISHED posts outside PRIVATE communities, and no PRIVATE communities (H-01b).

```
GET /api/search?q={query}&type={posts|users|communities|all}
```

Public. `all` is the default and unions posts, communities and users; `c/` and `u/` prefixes force communities/users. Backed by the GIN indexes from V18. Questions are **not** part of global search — Q&A filtering uses `GET /api/questions?q=`.

---

## Storage (MinIO)

| Method | Path | Access | Notes |
|---|---|---|---|
| POST | `/api/storage/upload` | auth | `multipart/form-data`: `file`, optional `prefix` (`avatars`, `banners`, `covers`, `posts`, `uploads`; anything else 400); the key is `prefix/<uuid>_<cleaned name>`; returns `{objectName, url}` |
| GET | `/api/storage/download/{objectName}` | public | Streams bytes with a content type inferred from the extension |

**Media references (H-01b).** `mediaUrls` (at most 4), profile `avatarUrl`/`coverUrl` and community `avatarUrl`/`bannerUrl` must be our own download paths (`/api/storage/download/<prefix>/<uuid>_<name>`) or empty to clear; any other URL is 400. There is no delete or presigned-URL endpoint.

---

## Anonymous sessions — `/api/anonymous`

Public scaffold for anonymous identities: `POST /session`, `GET /me`, `POST /heartbeat`.

---

## GIF — `/api/gifs`

`GET /api/gifs/search?q=` — auth; returns GIPHY results; degrades to an empty result when `GIPHY_API_KEY` is empty.

---

## Admin — `/api/admin`

Requires `ADMIN`.

| Method | Path | Notes |
|---|---|---|
| GET | `/reports?status=OPEN` | Report queue |
| PUT | `/reports/{id}/resolve` | Resolve report |
| DELETE | `/posts/{postId}` | Remove post |
| DELETE | `/comments/{commentId}` | Remove comment |
| POST/DELETE | `/users/{userId}/mute` | Admin mute/unmute |
| GET | `/users/search?q=` | User search |

---

## WebSocket (STOMP)

```
Endpoint: /ws (STOMP over WebSocket, SockJS fallback); the frontend uses the raw /ws/websocket transport
Authentication: the HttpOnly access_token cookie sent with the handshake (no CONNECT header)
Allowed origins: the CORS list (cors.allowed-origin)
```

The session user comes from the cookie at the handshake (H-01c). A CONNECT with no signed-in user gets a STOMP ERROR. Subscribe only to:

- `/user/queue/notifications` — real-time notifications
- `/user/queue/messages` — DM delivery
- `/topic/chat/{conversationId}` — conversation room, **participants only**

Clients may SEND only to `/app/**` (`/app/chat.sendMessage`); a SEND to `/topic/**`, `/queue/**` or `/user/**` is refused. There is no endpoint that returns the access token: `GET /api/auth/token` was removed (AUTH-06). The socket keeps the user it was opened with, so the client closes it on sign-out.

---

## Error Response

All errors follow:

```json
{
  "status": 400,
  "error": "Bad Request",
  "message": "Human-readable error description",
  "timestamp": "2026-06-15T10:30:00Z"
}
```

Validation errors add an `errors` object keyed by field. No stack traces are returned.
