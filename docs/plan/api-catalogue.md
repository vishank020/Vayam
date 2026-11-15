# Vayam — API catalogue

**Version:** v1.1 · 2026-10-27 · contract status after W1-04/W1-05; documentation refreshed in W2-01.

Companion to [`../PLAN.md`](../PLAN.md) §6.2 and §10. **Canonical paths and payloads live in [`../API.md`](../API.md)**; this file owns conventions, status and contract-test tracking so the same endpoint is not documented twice.

## Conventions

- Base path `/api`; JSON bodies; UTF-8.
- **Errors:** `ErrorResponse` `{status, error, message, timestamp}` from `GlobalExceptionHandler`. Validation errors add `errors` (field → message). No stack traces.
- **Auth:** HttpOnly `access_token` (15 min) + `refresh_token` (7 days, path `/api/auth`) cookies. `Authorization: Bearer <access_token>` is accepted for API clients. `GET /api/auth/me` is the auth probe.
- **Permissions:** guests may **GET** public feeds, posts, communities, profiles, Q&A, search and storage downloads. Public prefixes are GET-only, so writes always require a principal (AUTH-11). Community roles (OWNER/ADMIN/MOD/MEMBER) and the global `ADMIN` role are checked in services/guards. There is no `@PreAuthorize`.
- **Missing session → 401** through the `AuthenticationEntryPoint`; **authenticated but not the owner/participant → 403** through `AccessDeniedException`. Foreign-owned or missing resources may also surface as 404.
- **Pagination:** Spring `Page` JSON (`content`, `number`, `size`, `totalElements`, `totalPages`) on feeds, comments, messages and lists. No cursor API.
- **Idempotency:** block/unblock, mute/unmute, follow/unfollow and save/unsave are idempotent.
- **Status codes:** `200` read/update, `201` create, `204` delete/no content, `400` validation or invalid state, `401` unauthenticated, `403` forbidden, `404` missing, `409` duplicate/conflict.

**Status legend:** `Docs` = present in `docs/API.md` · `Code` = implemented in a controller · `Contract` = ✅ covered by a contract test, ◐ partially pinned (one branch or guard only), — not yet covered.

No known documentation drift remains. W2-01 closed PLAN §2 F4; `docs/API.md` was rebuilt from the 21 controllers.

---

## 1. Authentication — `/api/auth`

| Method | Path | Perm | Notes | Docs | Code | Contract |
|---|---|---|---|---|---|---|
| POST | `/register` | public | Username + raw email + password + display name; duplicate/weak-password/terms checks; sets cookies; sends verification mail | ✅ | ✅ | ✅ W1-04 |
| POST | `/login` | public | `{username, password}`; returns `{requires2fa, tempToken}` and no cookies when TOTP is enabled | ✅ | ✅ | ✅ W1-04 |
| POST | `/login/verify` | public | `{tempToken, code}` completes 2FA and sets cookies | ✅ | ✅ | ✅ W1-04 |
| GET | `/2fa/generate` | auth | TOTP secret + QR payload | ✅ | ✅ | ◐ W1-04 |
| POST | `/2fa/enable` | auth | Confirms a code, enables TOTP; **409** if a factor already exists | ✅ | ✅ | ✅ W1-04 |
| POST | `/2fa/disable` | auth | Disables TOTP after a valid code | ✅ | ✅ | ✅ W1-04 |
| POST | `/refresh` | refresh cookie | Rotates both cookies; single use, reuse revokes the account's sessions; body fallback `{refreshToken}` | ✅ | ✅ | ✅ W1-04, H-01d |
| GET | `/me` | auth | Current principal; cookie or Bearer | ✅ | ✅ | ✅ W1-04 |
| PUT | `/password` | auth | `{currentPassword, newPassword}`; ends other sessions, fresh cookies for this one | ✅ | ✅ | ✅ H-01d |
| PUT | `/username` | auth | `{currentPassword, newUsername}`; uniqueness check | ✅ | ✅ | — |
| PUT | `/email` | auth | `{currentPassword, newEmail}`; creates a `CHANGE_EMAIL` link, applies on click | ✅ | ✅ | ◐ W1-04 |
| GET | `/verify-email?token=` | public | Marks `VERIFY_EMAIL`/`CHANGE_EMAIL` used; rejects reset tokens | ✅ | ✅ | ✅ W1-04 |
| POST | `/resend-verification` | auth | Re-sends the verification mail; **400** when already verified | ✅ | ✅ | ✅ W1-04 |
| POST | `/forgot-password` | public | Always `200`; mails a 1-hour single-use link | ✅ | ✅ | ✅ W1-04 |
| POST | `/reset-password` | public | `{token, newPassword}`; single use | ✅ | ✅ | ✅ W1-04 |
| POST | `/logout` | public | Revokes the refresh token, clears both cookies | ✅ | ✅ | ✅ W1-04, H-01d |
| POST | `/logout-all` | auth | Ends every session of the account | ✅ | ✅ | ✅ H-01d |

## 2. Users and safety — `/api/users`

| Method | Path | Perm | Notes | Contract |
|---|---|---|---|---|
| GET/PUT | `/me` | auth | Profile read/update | — |
| DELETE | `/me` | auth | `{password}`; 204, clears both cookies, immediate hard delete (W2-05) | `AccountDeletionContractTest` |
| DELETE | `/me/avatar` | auth | Clears the avatar | — |
| PUT | `/me/public-key` | auth | E2EE public key | — |
| GET | `/by-username/{username}` | public | `isFollowing` is `null` for guests | — |
| GET | `/{id}` | auth | Profile by id | — |
| GET | `/{id}/public-key` | auth | Public key | — |
| GET | `/{id}/comments` | auth | Comments by user; another viewer gets signed comments only | ✅ H-01a |
| GET | `/search?q=` | auth | User search | — |
| GET | `/{id}/followers`, `/{id}/following` | public | Follow lists | — |
| GET | `/{id}/follow-counts`, `/{id}/is-following` | public | Counts / relationship | — |
| POST/DELETE | `/{id}/follow` | auth | Idempotent | — |
| POST/DELETE | `/{id}/block` | auth | Idempotent, one-directional; filters both feeds | ✅ W1-05 |
| GET | `/me/blocked` | auth | Blocked UUID list | — |
| POST/DELETE | `/{id}/mute` | auth | One-directional; filters both feeds and notification generation | ✅ W1-05 |
| POST | `/{id}/report` | auth | `{reason}` ≤ 1000 chars; stores `reported_user_id` | — |

## 3. Other areas

| Area | Base paths | Perm | Notes | Docs | Code | Contract |
|---|---|---|---|---|---|---|
| Communities | `/api/communities/*` — CRUD, members, invites, invite links, join requests, rules, bans, tags, mod log, analytics | public reads / auth writes / role checks | `/my`, `/invites` require auth | ✅ | ✅ | — |
| Posts | `/api/posts/*` — global/community feed, user posts, drafts, saved/upvoted, detail, create/update/delete, votes, saves, pin/unpin, report | public reads / auth writes | Anonymous author hidden from strangers | ✅ | ✅ | ✅ W1-05 (ownership, anonymity, block/mute); W5-01 (anonymity fixed after publish); W5-05 (drafts saved and published in place with `PUT`); W5-12 (the feed sends `?type=`, unchanged endpoint); W5-14 (title, body and schedule validated with the composer's messages) |
| Comments | `/api/posts/{postId}/comments/*` — list, create, edit, delete, vote | public reads / auth writes | No separate `/api/comments` prefix | ✅ | ✅ | ✅ W1-05 (ownership, anonymity) |
| Notifications | `/api/notifications/*` — list, unread count, mark one/all read | auth | STOMP push to `/user/queue/notifications` | ✅ | ✅ | — |
| Q&A | `/api/questions/*` — ask, list/search, detail, edit/delete, answers, drafts, accept, votes | public reads / auth writes | Bodies are `body`, not `content` | ✅ | ✅ | — |
| DMs | `/api/conversations/*` — create, list, history, send, read receipts, unread count, edit, soft delete | auth, participant-only | `/topic/chat/{id}` + `/user/queue/messages` | ✅ | ✅ | ✅ W1-05 (participant/sender isolation, soft delete) |
| Projects | `/api/users/me/projects`, `/api/users/{userId}/projects` | own writes / public reads | No `/api/projects` prefix | ✅ | ✅ | — |
| Search | `/api/search?q=&type=` | public | GIN full-text over posts/communities/users/questions; published posts and non-private communities only | ✅ | ✅ | ✅ H-01b |
| Storage | `/api/storage/upload`, `/download/**` (presigned `/url/**` and `DELETE` removed in H-01b) | upload auth (known prefixes); download public | MinIO; media URLs must be our download paths | ✅ | ✅ | ◐ H-01b |
| Settings | `/api/settings` GET/PUT | auth | Partial update returns the full DTO | ✅ | ✅ | — |
| Admin | `/api/admin/*` — reports, resolve, remove post/comment, mute/unmute, user search | `ADMIN` | | ✅ | ✅ | — |
| GIF | `/api/gifs/search?q=` | auth | Empty result without `GIPHY_API_KEY` | ✅ | ✅ | — |
| Anonymous | `/api/anonymous/*` — session, me, heartbeat | public | Scaffold; not the anonymous-post model | ✅ | ✅ | — |

Detailed paths, payloads and examples: [`../API.md`](../API.md). Feature → table mapping: [`schema-usage.md`](schema-usage.md).

---

## 4. Contract-test roadmap

| Story | Endpoints/behaviour pinned |
|---|---|
| W1-04 | Auth rows above: register, login, 2FA challenge/verify/enable/disable, refresh, me, logout, verification, resend, forgot/reset, email-change re-auth |
| W1-05 | Post/comment ownership (403), anonymous author hiding, block/mute feed filtering, DM participant and sender isolation, soft delete, 401 write guards (AUTH-11) |
| W2-01 | Documentation rows for all controllers; F4 closed |
| W2-05 | `DELETE /api/users/me` and cascade — **Built (W2-05)** |

Add **Built (W#-##)** to a row when its contract test lands; add **Changed (W#-##)** when a payload or status changes.
