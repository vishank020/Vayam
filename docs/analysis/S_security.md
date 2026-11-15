# S — Security sweep (H-01)

**Date:** 2026-11-15 · **Scope:** the Spring Boot API (`backend/src/main/java/com/community/`), the STOMP endpoint, the Angular bundle, git history and both dependency trees · **Method:** code review of every controller and service path that serialises a post, comment, user or object; a secret-pattern scan of all 97 commits; `npm audit` (full and `--omit=dev`); the resolved Maven runtime tree (115 jars) checked against OSV.dev · **Result:** 25 findings: 3 critical, 12 high, 8 medium and 2 low (SEC-16 groups seven small items); split into stories **H-01a…H-01e** (§4).

No application code was changed by this sweep. Owner decisions taken on 2026-11-15 are in §5.

**Root cause behind most anonymity findings.** `posts.user_id` and `comments.user_id` always hold the real author, also for anonymous rows (`PostService.java:86`). That is correct storage, but it means every query that filters, counts or excludes by `user_id` can reveal who wrote an anonymous post or comment. `post_anonymous_map` itself is never joined in a public query (rule §6.4 holds).

---

## 1. Anonymity (A-20, §6.4)

| ID | Severity | Finding | Evidence | Story |
|---|---|---|---|---|
| SEC-01 | **Critical** | **A profile's public post list contains that user's anonymous posts.** `GET /api/posts/user/{id}` needs no sign-in; the author fields are null, but the post is in the victim's own list. The same query returns SCHEDULED posts before they publish and posts from private communities. | `PostRepository.java:24` (`p.userId = :userId AND p.status != 'DRAFT'`, no `isAnonymous` filter); `SecurityConfig` GET `/api/posts/**` | H-01a |
| SEC-02 | **Critical** | **An anonymous post's author is named when they comment on their own thread.** Comments on an anonymous post are made anonymous, except the post author's own, which are stored signed and returned with `authorId`/username/avatar to everyone. Existing rows carry the same leak. | `CommentService.java:55` (`post.isAnonymous() && !post.getUserId().equals(author.getId())`) | H-01a (+ data migration) |
| SEC-03 | **Critical** | **Notifications name anonymous actors.** "alice replied to your comment" / "alice mentioned you" and the `actorId` are sent (and pushed over STOMP) even when the comment is anonymous; "alice commented on your post" names an anonymous commenter to the post author. | `CommentService.java:75, 89, 107`; `NotificationService` resolves `actorUsername`/avatar | H-01a |
| SEC-04 | High | **Any signed-in user can list another user's comments, anonymous ones included**, with `postId` and content, also on private-community posts. | `UserController` `GET /api/users/{id}/comments` → `CommentService.getUserComments` (`findByUserIdOrderByCreatedAtDesc`) | H-01a |
| SEC-05 | Medium | **Mute, block and community bans test authorship.** Feeds exclude `p.userId IN :excludedIds` for anonymous posts too: mute a suspect and see whether an anonymous post disappears. | `PostRepository.java:46, 49`; `PostService.java:183-189, 240-243` | H-01a |
| SEC-06 | Medium | **Profile post/comment counts include anonymous rows and drafts**, so a count that ticks up when an anonymous post appears reveals the author. | `UserService.java:163-164, 206-207` (`countByUserId`) | H-01a |
| SEC-07 | Medium | **The author of an anonymous post sees the identity of anonymous commenters** (`canRevealAuthor` includes the post author) and gets "alice commented on your post". Owner decision 2026-11-15: hide from everyone (§5). | `CommentService` `getComments` (`isPostAuthor`), `:75` | H-01a |

## 2. Visibility and authorization

| ID | Severity | Finding | Evidence | Story |
|---|---|---|---|---|
| SEC-08 | High | **Private-community content is readable by non-members**: the community feed has no membership check, post detail only blocks DRAFT (SCHEDULED posts are readable early), comments are readable and writable by non-members and banned users, votes and saves have no check, and the member list, rules and tags are public. | `PostService.java:238-253, 303-315`; `CommentService` `getComments`/`createComment`; `PostVoteService.java:34`; `CommunityService.getMembers` | H-01b |
| SEC-09 | High | **Search returns drafts, scheduled posts and private-community posts** (id, title, first 200 characters) to anyone. | `SearchService.java:74-81` (no status or visibility clause) | H-01b |
| SEC-10 | High | **Any user's email address is returned to every signed-in user** by `GET /api/users/{id}` (the by-username path already nulls it). | `UserService.java:48-51` → `toResponse` `:228` | H-01b |
| SEC-11 | High | **Any signed-in user can delete any storage object** (avatars, other users' media); object names are public in URLs. | `StorageController.java:71-78` → `MinioStorageService.deleteFile` | H-01b |
| SEC-12 | Medium | **Saved and upvoted post lists are public** and include private/draft posts. | `PostService.java:261-271`, GET `/api/posts/**` public | H-01b |
| SEC-13 | Medium | **`mediaUrls`, `avatarUrl`, `coverUrl`, community avatar/banner accept any URL** (no count, length, scheme or host rule): tracking pixels and hotlinking. Scheduled here by W5-14. | `CreatePostRequest.mediaUrls`; `UserService.java:65-70`; `CommunityService.java:237-242` | H-01b |
| SEC-14 | Medium | **Bans do not hold**: join, invite-link join and join-request approval never check bans; ban expiry is never read. | `CommunityService.java:260-291, 604-636, 732-768` | H-01b |
| SEC-15 | Medium | **A moderator can switch a private community to public**, exposing its history. | `CommunityService.java:220` | H-01b |
| SEC-16 | Low | Upload trusts the client content type; `prefix`/filename go into the key unsanitised; presigned URLs accept any object and any expiry; 2FA status is on public profiles; mods can act on other mods; DMs ignore blocks; `/api/users/check-auth` still echoes a token prefix (AUTH-13). | `MinioStorageService.java:131-135`; `StorageController.java:60-69`; `UserService.java:183`; `CommunityService.java:793-863`; `ConversationService.java:50`; `UserController.java:65-83` | H-01b (log or fix) |

## 3. Sessions, transport and dependencies

| ID | Severity | Finding | Evidence | Story |
|---|---|---|---|---|
| SEC-17 | High | **Anyone can subscribe to DM topics without signing in, and forge messages into them.** The interceptor only reads CONNECT, accepts a missing token, and never checks SUBSCRIBE/SEND; client SENDs to `/topic/**` reach the simple broker. The endpoint also allows every origin (`setAllowedOriginPatterns("*")`). | `StompAuthChannelInterceptor.java`; `WebSocketConfig.java`; `ConversationController.java:97` (`/topic/chat/{id}`) | H-01c |
| SEC-18 | High | **AUTH-06 (open since P0-04): `GET /api/auth/token` hands the access token to JavaScript** for the STOMP CONNECT header, defeating HttpOnly against XSS. | `AuthController.java:240`; `websocket.service.ts:46, 57` | H-01c |
| SEC-19 | High | **AUTH-04 (open): no revocation.** Logout, password change and reset leave access and refresh tokens valid until expiry; a rotated refresh token can be replayed. | `JwtTokenProvider` (no version or `jti`); `AuthService` | H-01d (migration) |
| SEC-20 | High | **AUTH-05 (open): no rate limiting** on login, 2FA verify, forgot-password, resend-verification or registration: unlimited password and TOTP guessing. (Recovery codes, the other half of AUTH-05, stay Medium and are logged.) | no limiter anywhere in `backend/` | H-01d |
| SEC-21 | ~~High~~ **Low (corrected 2026-11-15)** | **Cross-site request forgery on body-less POSTs.** *Correction:* verified in H-01d that the global `CorsFilter` refuses any request whose `Origin` is not on the CORS list with 403, and browsers always send `Origin` on a cross-site POST, so the attack below does not work; `CrossSiteRequestContractTest` pins it. Original text: Production is cross-site (the bundle calls `vayam-backend.onrender.com`), so cookies are `SameSite=None` and CSRF protection is off. A plain HTML form POST (no CORS preflight) from any site carries the session to endpoints that take no JSON body: follow, join, save, vote-style toggles, logout. JSON endpoints are protected only by the preflight. | `AuthCookieService.java:30-56`; `SecurityConfig` `csrf.disable()`; `environment.prod.ts` | H-01d |
| SEC-22 | High | **Spring Boot 3.2.5 is end of life**; OSV lists critical/high advisories for the resolved Tomcat 10.1.20, Spring Framework 6.1.6, Spring Security 6.2.4, Jackson 2.15.4, pgjdbc 42.6.2, MinIO client 8.5.12, Bouncy Castle 1.78, snappy-java and Guava. Several sit in features Vayam does not use (Digest/FORM auth, WebDAV, XsltView, WebFlux, AJP), but request smuggling, HTTP/2 DoS, multipart DoS and Jackson parser DoS apply. | `backend/pom.xml`; OSV query 2026-11-15 | H-01e |
| SEC-23 | High | **Angular 18 in the shipped bundle**: `npm audit --omit=dev` reports 4 high and 4 moderate advisories in `@angular/core`, `compiler`, `common`, `router` (XSS in i18n and SVG attribute bindings, XSRF token leakage, router DoS); fixes exist only in newer majors. Exposure is partial (no i18n, no SSR, no Angular XSRF cookie), but the sanitiser fixes apply. The other 73 advisories (4 critical) are build and dev-server tooling that never ships; many have non-breaking fixes. | `frontend/package.json`; `npm audit` 2026-11-15 | H-01e |
| SEC-24 | Medium | Missing response headers on the API (no CSP/`frame-ancestors`, HSTS only if the proxy adds it) and in `frontend/nginx.conf` (no CSP, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`). | `SecurityConfig` defaults; `frontend/nginx.conf` | H-01d |
| SEC-25 | Low | Two deployment paths disagree: `docker-compose.prod.yml` serves API and SPA from one origin through nginx, while `environment.prod.ts` points at a separate Render host. The cookie and CSRF posture depends on which is real. | `docker-compose.prod.yml`; `environment.prod.ts` | H-03 |

**Secret scan: clean.** All 97 commits were searched for cloud keys, private keys, Brevo/GitHub/OpenAI/Google tokens and `password|secret|key|token = <literal>`. The only hits are local development defaults (`community_pass`, `community_dev_pass`, a dev JWT string in a setup script), test fixtures and the RFC example TOTP secret; no `.env`, key or keystore file was ever committed, and no config property falls back to a built-in secret.

**Checked and found safe.** Post and comment edit/delete are author-only; pin requires a community moderator; global and personalised feeds restrict to public or joined communities and PUBLISHED posts; drafts, notifications, settings and projects are owner-only; DM REST endpoints check participation and sender; Q&A edits and answer acceptance are author-only; community moderation endpoints check roles and that each rule/tag/link/request belongs to the community; `/api/admin/**` needs ADMIN; `post_anonymous_map` is only written by `PostService` and never joined; the anonymous-browsing token is stored hashed.

---

## 4. Stories

H-01 is split into five stories, each its own commit, in this order (deviation row in `TRACKER.md` §4):

| Story | Fixes | Done when |
|---|---|---|
| **H-01a Anonymity leaks** | SEC-01…SEC-07 | Profile lists, counts and comment lists never include another user's anonymous items; every comment on an anonymous post is anonymous to everyone (existing rows migrated); notifications for anonymous actions carry no actor; mute/block/ban do not filter anonymous posts. Contract tests for each, red-checked. |
| **H-01b Visibility and authorization** | SEC-08…SEC-16 | One `canView(post, principal)` rule used by detail, comments, votes, saves, community feed, search and members; emails only to their owner; storage delete owner-only; media URLs limited to storage paths; bans enforced on join and comment; visibility changes owner/admin only. Contract tests. |
| **H-01c WebSocket** | SEC-17, SEC-18 | STOMP CONNECT authenticated from the HttpOnly cookie at the handshake; unauthenticated CONNECT rejected; SUBSCRIBE to a conversation only for participants; client SEND to broker prefixes rejected; endpoint origins = CORS origins; `/api/auth/token` removed. Tests. |
| **H-01d Sessions and headers** | SEC-19…SEC-21, SEC-24 | Token version / refresh `jti` with rotation and reuse detection; logout, password change and reset revoke; rate limits on the auth endpoints; an Origin check on unsafe methods; security headers on the API and nginx. Tests. |
| **H-01e Dependencies** | SEC-22, SEC-23 | Spring Boot on the latest 3.5.x; Angular on the first major that clears the runtime advisories (`ng update`); `npm audit --omit=dev` and the OSV runtime query show no critical/high; all suites green. |

H-01 is ticked when the five are done and no critical or high finding is open.

**Status: H-01 complete 2026-11-15** — no critical or high finding open. H-01f done 2026-11-15 (Spring Boot 4.1.2: the OSV runtime query is clean, 127 jars, 0 advisories). H-01a done 2026-11-15 (SEC-01…07 fixed; V52; `AnonymityLeakContractTest`). H-01b done 2026-11-15 (SEC-08…15 fixed; SEC-16 fixed except three Lows logged as accepted: client-trusted upload content type, moderator-on-moderator actions, DMs ignoring blocks; `VisibilityContractTest`). H-01e done 2026-11-15 (SEC-22/23: Boot 3.5.16 with clean overrides, OSV down to 3 unreachable advisories left for H-01f; Angular 21, shipped bundle 0 advisories, full tree 0 high/critical). H-01d done 2026-11-15 (SEC-19 revocation with V53; SEC-20 rate limits; SEC-21 re-rated Low and pinned by test; SEC-24 headers on the API and nginx, with a full script CSP left for the H-03 drill; recovery codes logged Medium). H-01c done 2026-11-15 (SEC-17, SEC-18: cookie-authenticated STOMP handshake, participant-only topics, `/app`-only SEND, CORS origins, `/api/auth/token` removed; `StompSecurityTest` + live DM check).

## 5. Owner decisions (2026-11-15)

- **Split** H-01 into H-01a…H-01e (above).
- **Upgrades:** Spring Boot to the latest 3.5.x and Angular to a newer major, as H-01e. *Revised the same day once release dates were checked:* Boot 3.5.16 (last 3.x, June 2026) in H-01e plus **H-01f** for Boot 4.1; Angular 21 (20's support is ending).
- **Anonymous comments are hidden from everyone**, including the author of the anonymous post (SEC-07). Only the commenter sees that a comment is theirs; notifications say "Someone …".
