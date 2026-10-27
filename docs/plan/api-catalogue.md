# Vayam — API catalogue

**Version:** v1.0 · 2026-10-27 · contract status as of Phase 0

Companion to [`../PLAN.md`](../PLAN.md) §6.2 and §10. **Canonical detail lives in [`../API.md`](../API.md)**; this file owns conventions, status and contract-test tracking so the same endpoint is not documented twice.

## Conventions

- Base path `/api`; JSON request/response bodies; UTF-8.
- **Errors:** `ErrorResponse` `{status, error, message, timestamp}` from `GlobalExceptionHandler`. Validation errors add `errors` (field → message). No stack traces.
- **Auth:** HttpOnly `access_token` (15m) + `refresh_token` (7d) cookies. `Authorization: Bearer <access_token>` is also accepted. `GET /api/auth/me` is the auth probe.
- **Permissions:** guests may read public feeds, posts, communities, profiles, Q&A and search. Writes require a principal. Community roles (OWNER/MOD/MEMBER) and admin are checked in services/guards. There is no `@PreAuthorize`.
- **Pagination:** page/size on feeds, comments and messages. No cursor API in this phase.
- **Idempotency:** block/unblock, mute/unmute, follow/unfollow and save/unsave are idempotent; repeating a call returns the same state.
- **Status codes:** `200` read/update, `201` create, `204` delete/no-content, `400` validation, `401` unauthenticated, `403` authenticated but not allowed, `404` missing **or foreign-owned** resource, `409` duplicate/conflict, `429` rate-limited where applicable.

**Status legend:** `Docs` = present in `docs/API.md` · `Code` = implemented in a controller · `Contract` = covered by a contract test (`—` until W1-04).

**Known drift:** `docs/API.md` predates email verification, password reset, username/email change, admin, drafts, QnA votes/edits and DM deletion (PLAN §2 F4). W2-01 closes the gap. Until then, controllers are the source of truth.

---

## 1. Authentication — `/api/auth`

| Method | Path | Perm | Notes | Docs | Code | Contract |
|---|---|---|---|---|---|---|
| POST | `/register` | public | Username, raw email, password, display name; sends verification mail asynchronously; hashes email for lookup | ✅ | ✅ | — |
| POST | `/login` | public | `{username, password}`; returns `{requires2fa, tempToken}` instead of cookies when TOTP is enabled | ✅ | ✅ | — |
| POST | `/login/verify` | public | `{tempToken, code}` completes a 2FA login and sets cookies | ✅ | ✅ | — |
| GET | `/2fa/generate` | auth | Returns a TOTP secret/QR payload | ✅ | ✅ | — |
| POST | `/2fa/enable` | auth | Confirms a code and enables TOTP | ✅ | ✅ | — |
| POST | `/2fa/disable` | auth | Disables TOTP after re-auth | ✅ | ✅ | — |
| POST | `/refresh` | cookie | Rotates the access cookie from the refresh cookie | ✅ | ✅ | — |
| GET | `/me` | auth | Current principal; works with cookie or Bearer | ✅ | ✅ | — |
| PUT | `/password` | auth | Current + new password; strong-password policy | ✅ | ✅ | — |
| PUT | `/username` | auth | Current password + new username; uniqueness check | — | ✅ | — |
| PUT | `/email` | auth | Current password + new email; sends a CHANGE_EMAIL verification link | — | ✅ | — |
| GET | `/verify-email?token=` | public | Marks a VERIFY_EMAIL or CHANGE_EMAIL token used | — | ✅ | — |
| POST | `/resend-verification` | auth | Re-sends the verification mail | — | ✅ | — |
| POST | `/forgot-password` | public | Always `200` (no enumeration); mails a 1-hour single-use link | — | ✅ | — |
| POST | `/reset-password` | public | `{token, newPassword}`; single use, expires after 1 hour | — | ✅ | — |
| GET | `/token` | cookie | Returns the access token for the STOMP CONNECT handshake | — | ✅ | — |
| POST | `/logout` | public | Clears both cookies with `Max-Age=0` | ✅ | ✅ | — |

**W1-04 coverage:** register, login, 2FA verify, refresh, me, logout, verify-email, forgot/reset password. W2-01 updates the docs column.

## 2. Users and safety — `/api/users`

| Method | Path | Perm | Notes |
|---|---|---|---|
| GET/PUT | `/me` | auth | Profile read/update; avatar delete endpoint alongside |
| GET | `/by-username/{username}` | public | `isFollowing` is null for guests |
| GET | `/{id}` | auth | User lookup |
| GET | `/{id}/followers`, `/following`, `/follow-counts`, `/is-following` | public | Follow graph |
| POST/DELETE | `/{id}/follow` | auth | Idempotent follow/unfollow |
| POST/DELETE | `/{id}/block` | auth | Idempotent, one-directional; filters the global/community feed |
| POST/DELETE | `/{id}/mute` | auth | One-directional; suppresses notifications and feed posts |
| POST | `/{id}/report` | auth | `{reason}` max 1000 chars; stores `reported_user_id` |
| GET | `/blocked` | auth | List blocked users |
| **DELETE** | **`/me`** | **auth** | **Planned (W2-05):** current-password confirmation, cascade owned rows, clear cookies |

## 3. Other areas — endpoint groups

| Area | Base paths | Perm | Docs | Code | Contract |
|---|---|---|---|---|---|
| Communities | `/api/communities/*` — CRUD, members, invites, join requests, rules, bans, moderation | public reads / auth writes / role checks | ✅ partial | ✅ | — |
| Posts | `/api/posts/*` — feed, community feed, user posts/comments, saved/upvoted, detail, create/update/delete, votes, saves | public reads / auth writes | ✅ partial | ✅ | — |
| Comments | `/api/posts/{postId}/comments`, `/api/comments/*`, comment votes | public reads / auth writes | ✅ partial | ✅ | — |
| Notifications | `/api/notifications/*` — list, unread count, mark read/all read | auth | ✅ | ✅ | — |
| Q&A | `/api/questions/*` — ask, list, detail, answer, edit/delete, accept, votes | public reads / auth writes | ✅ partial | ✅ | — |
| DMs | `/api/conversations/*` — create, list, history, send, read receipts, soft delete | auth, participant-only | ✅ partial | ✅ | — |
| Projects | `/api/projects/*`, `/api/users/{id}/projects` | public reads / auth writes | ✅ | ✅ | — |
| Search | `/api/search?q=&type=` | public | ✅ | ✅ | — |
| Storage | `/api/storage/upload`, `/download/**`, `/delete` | upload/delete auth; download public | ✅ | ✅ | — |
| Settings | `/api/settings` GET/PUT | auth | ✅ | ✅ | — |
| Admin | `/api/admin/*` | admin | — | ✅ | — |
| GIF | `/api/gifs/*` | auth | — | ✅ | — |

Detailed paths, payloads and examples: [`../API.md`](../API.md). Feature → table mapping: [`schema-usage.md`](schema-usage.md).

---

## 4. Contract-test roadmap

| Story | Endpoints pinned |
|---|---|
| W1-04 | `/api/auth/*` rows in §1 |
| W1-05 | posts/comments/DM permission and anonymity behaviour (not full schemas) |
| W2-01 | documentation rows for the drifted areas |
| W2-05 | `DELETE /api/users/me` |

Add **Built (W#-##)** to a row when its contract test lands; add **Changed (W#-##)** when a payload or status changes.
