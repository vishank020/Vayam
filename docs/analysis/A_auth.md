# A — Analysis: auth, identity and security

**Project:** Vayam
**Phase:** UNDERSTAND. This file feeds the development plan, so downstream agents can rely on it without re-reading the sources.
**Scope of this file:** registration, login, 2FA, refresh, logout, email verification, email change, password reset, username change, cookie/JWT handling, the `SecurityConfig` permission map, and the frontend auth state. Community roles and moderation are area C; post/comment authorization is area B; deployment secrets are area G.
**Date of analysis:** 2026-10-27
**Method:** static reading of the sources listed in §0.2. No backend was running, so runtime behaviour is read from code and marked **derived** where it depends on a request actually being made. Counts and line references are against the working tree at the time of writing.

---

## 0. Conventions, sources and coverage

### 0.1 Citation keys

| Key | Source |
|---|---|
| `PLAN §x` | `docs/PLAN.md` section x |
| `API §x` | `docs/API.md` section x |
| `AUTH §x` | `docs/AUTH.md` section x |
| `DB §x` | `docs/DATABASE.md` section x |
| `migration V<n>` | `backend/src/main/resources/db/migration/V<n>__*.sql` |
| `code <path>` | Source file under `backend/src/main/java/com/community/` or `frontend/src/app/` |
| `AGENTS §x` | `AGENTS.md` section x |

- **derived** marks an inference, not something the source states.
- **NOT IN SOURCE** marks a needed fact the docs and code do not provide.
- Where a doc contradicts the code or a migration, both are recorded. Under `PLAN §2 F1` / `A-07`, **code and migrations win for current behaviour**; the doc is recorded as the stale statement to fix.

### 0.2 Source coverage

| Source | Coverage |
|---|---|
| Docs | `docs/AUTH.md` read in full; `backend/src/main/java/com/community/auth/README.md` read in full; `docs/API.md` §Authentication read; `AGENTS.md` auth/cookie/security bullets and API gotchas read; `docs/PLAN.md` §2 F1/F4/F6 and §3 A-01…A-18 read |
| Backend auth | `AuthController`, `AuthService`, `JwtTokenProvider`, `JwtAuthenticationFilter`, `AuthPrincipal`, `AuthTokens`, `TwoFactorService` read in full; all DTOs under `auth/dto/` read |
| Backend adjacent | `SecurityConfig`, `CorsConfig`, `GlobalExceptionHandler`, `EmailService`, `EmailVerificationToken`, `EmailVerificationTokenRepository`, `User`, `UserRepository`, `UserController` (including the debug endpoint), `AdminController` mappings read; `PostService`, `CommentService`, `FollowService`, `ConversationService`, `QnaService`, `PostVoteService`, `CommunityService` checked for principal and `emailVerified` guards |
| Migrations | `V1` (users), `V6` (profile columns), `V27` (settings), `V34` (TOTP), `V49` (email verification) read; all 51 migrations scanned for the `users` and `email_verification_tokens` columns |
| Frontend | `core/auth.service.ts`, `core/auth.interceptor.ts`, `core/auth.guard.ts`, `core/admin.guard.ts` read in full; `features/auth/pages/*` read for the 2FA and reset flows; `app.routes.ts` auth routes checked |
| Config | `application.yml` and `application-prod.yml` auth, cookie, CORS, mail and Brevo keys read |
| What does NOT exist | No auth tests (`*Test.java`, `*.spec.ts` = 0); no rate limiter or lockout dependency; no recovery codes; no account-deletion endpoint; no token-version / session table; no consent column; no auth audit log; no refresh call in `frontend/src`; no settings audit report at the path AGENTS cites |

### 0.3 Severity and confidence

| Level | Meaning |
|---|---|
| **Critical** | Breaks the stated security model; fix before any production use. |
| **High** | A real account/session weakness or a user-visible auth failure; fix in the next security wave. |
| **Medium** | Correctness, least-privilege, or operational risk that tests should pin. |
| **Low** | Hygiene, consistency, or documentation drift. |

Every finding below is **verified in source** unless it says **derived**. The impact sentence is the inference; the evidence is not.

---

## 1. Surface map

### 1.1 Endpoints

All paths are under `/api/auth` unless noted.

| Method | Path | Security rule | What it does |
|---|---|---|---|
| POST | `/register` | permitAll | Creates `users` + `user_profiles`, hashes the password with BCrypt, sends a verification email, sets cookies, returns `AuthResponse` |
| POST | `/login` | permitAll | Password check; if TOTP is enabled returns `{requires2fa:true, tempToken}` instead of cookies |
| POST | `/login/verify` | permitAll | Validates the `TEMP_2FA` access token, validates the TOTP code, sets cookies |
| POST | `/refresh` | permitAll | Reads the refresh token from the body or the `refresh_token` cookie; issues a new access + refresh pair |
| GET | `/me` | permitAll | Returns `UserResponse` or 401; this is the frontend's auth probe |
| GET | `/token` | permitAll | Returns the `access_token` cookie value as `{token}` |
| POST | `/logout` | permitAll | Clears both cookies; no server-side revocation |
| PUT | `/password` | permitAll + principal check | Requires current password; updates the BCrypt hash |
| PUT | `/username` | permitAll + principal check | Requires current password; checks uniqueness |
| PUT | `/email` | permitAll + principal check | Requires current password; creates a `CHANGE_EMAIL` token and emails the new address |
| GET | `/verify-email?token=` | permitAll | Marks the token used; applies a `CHANGE_EMAIL` if that is the type; sets `email_verified = true` |
| POST | `/resend-verification` | permitAll + principal check | Replaces the user's tokens with a new `VERIFY_EMAIL` token |
| POST | `/forgot-password` | permitAll | Always 200 for an unknown email; creates a `RESET_PASSWORD` token and emails it |
| POST | `/reset-password` | permitAll | Validates a `RESET_PASSWORD` token; updates the hash; marks the token used |
| GET | `/2fa/generate` | permitAll + principal check | Returns a QR data URI and a secret (not yet persisted) |
| POST | `/2fa/enable` | permitAll + principal check | Validates a code against the submitted secret, then persists the secret and enables TOTP |
| POST | `/2fa/disable` | permitAll + principal check | Validates a code against the stored secret, then clears it |
| GET | `/api/users/check-auth` | authenticated | Debug endpoint: returns auth presence, principal name, auth class and the first 20 characters of the access cookie |

### 1.2 Permission map

`SecurityConfig.java:30-43` is the only authorization source; there is **no** `@PreAuthorize`, `@EnableMethodSecurity`, `@Secured` or `@RolesAllowed` anywhere in `backend/src/main/java` (verified: 0 hits).

| Matcher | Access | Consequence |
|---|---|---|
| `/api/auth/**` | `permitAll` | Every auth endpoint, including state-changing ones, must null-check the principal itself |
| `/ws/**` | `permitAll` | STOMP handshake; channel-level auth is area E |
| `GET /api/users/*/followers`, `.../following`, `.../follow-counts`, `.../is-following` | `permitAll` | Public social proof |
| `/api/anonymous/**` | `permitAll` | Anonymous browsing surface |
| `/api/communities/**` | `permitAll` | **All methods**, not just GET |
| `/api/questions/**` | `permitAll` | **All methods**, not just GET |
| `/api/posts/**` | `permitAll` | **All methods**, not just GET |
| `GET /api/search` | `permitAll` | Global search |
| `GET /api/users/by-username/**` | `permitAll` | Public profiles |
| `GET /api/users/*/projects` | `permitAll` | Public projects |
| `GET /api/storage/download/**` | `permitAll` | Public media |
| `/api/admin/**` | `hasRole("ADMIN")` | The only role-gated surface |
| everything else | `authenticated` | Notifications, settings, `/api/users/**`, DMs, reports, blocks, mutes |

The important shape: **there is exactly one role check (`ADMIN`) and one authentication check (`authenticated`)**. Every finer-grained rule is written by hand inside services, usually as `principal == null` plus an ownership comparison. That is a deliberate AGENTS convention (`No @PreAuthorize`), but it makes the `permitAll` breadth load-bearing.

### 1.3 Identity data

| Table / column | Type | Notes |
|---|---|---|
| `users.id` | UUID PK | JWT `sub` |
| `users.username` | VARCHAR(50), unique | Login identifier; case-sensitive |
| `users.email` | TEXT, nullable | Added by `migration V49:1`; raw address; nullable for pre-V49 rows |
| `users.email_hash` | VARCHAR(64), unique, not null | Unsalted SHA-256 of the raw email (`AuthService.java:300-310`) |
| `users.email_verified` | BOOLEAN, not null, default false | `migration V49:2` |
| `users.password_hash` | VARCHAR(255) | BCrypt, Spring default strength 10 (`SecurityConfig.java:50-53`) |
| `users.role` | VARCHAR(20), default `USER` | Free string, not an enum or a FK; `ADMIN` is manual SQL |
| `users.totp_secret` | VARCHAR(255), nullable | **Plaintext** in the database |
| `users.is_totp_enabled` | BOOLEAN, default false | `migration V34:1` |
| `email_verification_tokens` | table | `user_id`, `email`, `token` (unique), `type`, `expires_at`, `used`, `created_at`; indexes on `token` and `user_id` (`migration V49:4-16`) |

Token types in use: `VERIFY_EMAIL`, `CHANGE_EMAIL`, `RESET_PASSWORD`. There is no `CHECK` constraint or enum on `type`.

---

## 2. Token and cookie mechanics

### 2.1 Token shapes

`JwtTokenProvider` signs with HMAC keys derived from one secret:

- access key: `Keys.hmacShaKeyFor(secret.getBytes(UTF_8))` (`JwtTokenProvider.java:24`)
- refresh key: the same secret with the literal suffix `"_refresh"` (`JwtTokenProvider.java:25`)

Claims:

| Token | Claims | Lifetime |
|---|---|---|
| Access | `sub` = user id, `username`, `role`, `iat`, `exp` (`JwtTokenProvider.java:30-40`) | 900,000 ms = 15 min (`application.yml:41`) |
| Refresh | `sub` = user id, `iat`, `exp` (`JwtTokenProvider.java:42-50`) | 604,800,000 ms = 7 days (`application.yml:42`) |

There is **no `jti`, `iss`, `aud`, `nbf`, key id, or token version**. Validation only verifies the signature and the built-in `exp` (`JwtTokenProvider.java:52-66`). The refresh key derivation is domain separation by string concatenation, not a separate configured secret; rotating one secret rotates both.

### 2.2 Cookies

`AuthController.setAuthCookies` (`AuthController.java:256-272`):

| Cookie | Path | Max-Age | HttpOnly | Secure | SameSite |
|---|---|---|---|---|---|
| `access_token` | `/` | 900 s | true | `app.cookies.secure` (false in dev, true in prod) | `None` when secure, `Lax` otherwise |
| `refresh_token` | `/api/auth` | 604,800 s | true | same | `None` when secure, `Lax` otherwise |

There is no `Domain` attribute (host-only), no `__Host-` prefix, and no `Partitioned` attribute. Logout clears the access cookie with the same attributes but clears the refresh cookie **without** a `SameSite` attribute (`AuthController.java:274-289`); deletion still matches on name/path, so this is a consistency wart, not a functional bug.

`SameSite=None` is set whenever `app.cookies.secure` is true (`AuthController.java:262, 270`), which is the production default (`application-prod.yml:13-14`). It is required only when the browser calls the API cross-origin — local development with a direct backend origin, or a deployment without the Nginx `/api` proxy. In the documented production topology the frontend is same-origin behind Nginx, so `None` is conservative rather than necessary. It is paired with `Secure`. The consequence is that if a deployment ever is cross-origin, the browser will send the cookies on cross-site requests, so CSRF must be handled by something other than `SameSite` — and `SecurityConfig.java:28` disables CSRF. The remaining defenses are the CORS origin allowlist (`CorsConfig.java:18-42`) and the fact that state-changing endpoints use JSON bodies, which a simple cross-site form cannot send. That is thin; it is recorded as a design decision to confirm, not a proven vulnerability.

### 2.3 Filter behaviour

`JwtAuthenticationFilter` runs before `UsernamePasswordAuthenticationFilter` (`SecurityConfig.java:45`). On every request:

1. `extractToken` prefers `Authorization: Bearer`, then the `access_token` cookie (`JwtAuthenticationFilter.java:59-75`).
2. If a token exists and validates, it builds `AuthPrincipal(userId, username, role)` and grants `ROLE_<role>` (`:39-44`).
3. If a token exists and fails validation, it clears the context, sends **401 immediately**, and returns **without continuing the chain** (`:46-50`).
4. If no token exists, it continues unauthenticated (`:53`).

Step 3 is the source of AUTH-03. Step 2 is the source of AUTH-01: the filter does not distinguish an access token minted for a completed login from one minted for a pending 2FA challenge.

---

## 3. Registration, login and 2FA

### 3.1 Registration

`AuthService.register` (`AuthService.java:54-83`):

1. `existsByUsername` → `IllegalArgumentException("Username already taken")`.
2. `sha256(request.email())` → `existsByEmailHash` → `"Email already registered"`.
3. Creates `User` with the raw email, hash, `emailVerified = false`, BCrypt password, default role `USER`; creates a `UserProfile`; saves both.
4. Creates a `VERIFY_EMAIL` token (24 h) and calls `emailService.sendVerificationEmail(...).join()`.
5. Returns `buildTokens(user)`.

`acceptedTerms` is `@NotNull @AssertTrue` on `RegisterRequest` (`RegisterRequest.java:28-30`), but `register` never reads it and there is no column for it (verified: 0 hits for `accepted_terms`/`terms_accepted`). See AUTH-16.

`displayName` is optional; the profile creation path is in `UserProfile` but is not auth-critical.

### 3.2 Login

`AuthService.login` (`AuthService.java:86-100`):

1. `findByUsername`; a missing user throws `BadCredentialsException("Invalid username or password")` **before** BCrypt runs.
2. `passwordEncoder.matches`; a wrong password throws the same exception.
3. If `isTotpEnabled`, mint an **access token** with role `TEMP_2FA` and return `LoginResult(null, true, tempToken)`.
4. Otherwise return `buildTokens(user)`.

There is **no `emailVerified` check at login** and no attempt counter. A missing user returns faster than a wrong password because BCrypt is skipped, which is a username-enumeration timing oracle (low severity, see AUTH-15).

### 3.3 Two-factor

- `TwoFactorService.generateSecret()` uses `DefaultSecretGenerator`; the QR is a ZXing PNG data URI (`TwoFactorService.java:22-45`).
- `isOtpValid` uses `DefaultCodeGenerator` + `DefaultCodeVerifier` with `SystemTimeProvider` (`:47-53`). The library defaults are SHA-1, 6 digits, 30 s period, ±1 period discrepancy. There is no explicit configuration, so those defaults are the de facto policy.
- `/2fa/generate` returns the secret but does **not** persist it. `/2fa/enable` trusts the **client-submitted secret** and only checks that the code matches it (`AuthController.java:107-121`). That is acceptable for enrollment (the secret is not yet trusted), but it means the server never proves the secret was generated by it; a client can enroll an arbitrary valid TOTP secret. Low risk, but worth pinning in a test.
- `/2fa/disable` checks only the TOTP code; it does **not** require the password (`AuthController.java:123-137`). A stolen unlocked session can disable 2FA with one code.
- There are no recovery codes and no admin-assisted reset. Losing the authenticator means losing the account.

### 3.4 Session establishment

`/login`, `/login/verify`, and `/refresh` all call `setAuthCookies` and return identity JSON. The response body never contains the access or refresh token (the `AuthResponse` record has only `userId`, `username`, `role`); the only token-shaped value returned is the 2FA `tempToken` from `/login`. `GET /token` is the deliberate exception (AUTH-06).

---

## 4. Refresh, logout and revocation

`/refresh` accepts the refresh token from the JSON body **or** the `refresh_token` cookie (`AuthController.java:139-163`). `AuthService.refresh` validates the signature and re-reads the user, then calls `buildTokens` (`AuthService.java:246-256`). It does **not** revoke the presented refresh token, store a `jti`, or detect reuse.

`/logout` only clears cookies (`AuthController.java:274-289`). It is `permitAll`, so it is callable without a session, and it does nothing server-side. A copied refresh token remains valid for the rest of its 7-day life.

`changePassword` (`AuthService.java:104-114`) and `resetPassword` (`:220-244`) update the hash but do not invalidate existing access or refresh tokens. `changeUsername` (`:117-131`) and `changeEmail` (`:134-163`) likewise leave tokens untouched; the access token's `username` claim stays stale for up to 15 minutes, while `/auth/me` reads the database and shows the new value.

`changePassword` also does not reject reusing the same password, does not check password history, and does not require a fresh 2FA code when TOTP is enabled. The current password is the only proof.

---

## 5. Email and password lifecycle

### 5.1 Verification

`sendVerificationEmail` deletes **all** tokens for the user, creates a 64-hex-character token from two UUIDs (`AuthService.java:295-298`), stores `VERIFY_EMAIL`, and emails `app.url + "/verify-email?token=" + token` (`EmailService.java:34-50`). Expiry is 24 h (`application.yml:56`).

`verifyEmail` (`AuthService.java:166-191`):

1. Look up by token; reject used or expired.
2. Mark used.
3. If type is `CHANGE_EMAIL`, set the new raw email and hash.
4. **Unconditionally** set `emailVerified = true`.

Step 4 runs for `RESET_PASSWORD` tokens too, because the type is only checked for the `CHANGE_EMAIL` branch. See AUTH-09.

Login does not require verification; instead, selected write actions do. The current matrix (verified by `rg isEmailVerified`):

| Area | Enforced? | Evidence |
|---|---|---|
| Create/edit post | Yes | `PostService.java:71, 295, 424` |
| Comment / edit / delete | Yes | `CommentService.java:46, 159, 180` |
| Follow | Yes | `FollowService.java:49` |
| DM create/send/read actions | Yes | `ConversationService.java:56, 210, 234, 268` |
| Post vote | Yes | `PostVoteService.java:37` |
| Q&A ask/answer/vote (via `findUser`) | Yes | `QnaService.java:256-263` |
| Community create/join/update | **No** | no `isEmailVerified` in `community/` |
| Report / block / mute | **No** | no `isEmailVerified` in `report/`, `block/`, `mute/` |
| Profile/settings changes | **No** | no check in `UserService`/`UserSettingsController` |

This may be intentional ("read and personal settings are free; public content is gated"), but it is not documented as a policy. See AUTH-10.

### 5.2 Email change

`changeEmail` (`AuthService.java:134-163`) requires the current password, rejects an existing hash, deletes all user tokens, creates a `CHANGE_EMAIL` token (24 h), and emails the **new** address. The raw email and hash are only updated when the link is clicked (`verifyEmail`, `:184-188`).

Gaps: no notification is sent to the **old** address, so a compromised session can silently move the account to an attacker-controlled mailbox once the attacker can read it. There is also no double-opt-in from the old address. The `UpdateEmailRequest` comment still says "applied immediately without verification" (`UpdateEmailRequest.java:6-7`), which is the opposite of the code.

### 5.3 Password reset

`forgotPassword` (`AuthService.java:195-217`):

1. `findByEmail(email)` — **exact, case-sensitive** lookup on the raw `email` column.
2. Unknown → return silently (200 at the controller).
3. Known → `deleteByUserId` (all token types), create `RESET_PASSWORD` (1 h), email the link, and `.join()`.
4. If the email send returns false, throw `IllegalArgumentException("Failed to send password reset email...")` → 400.

`resetPassword` (`:220-244`) validates used/expiry/type, marks used, updates the hash. It does not revoke sessions.

The 400-on-send-failure is an existence oracle whenever Brevo is misconfigured or down: an unknown address returns 200, a known address returns 400. See AUTH-15.

### 5.4 Delivery

`EmailService` uses the **Brevo HTTP API**, not SMTP (`EmailService.java:23-27, 101-121`), despite the `spring.mail` block still being present in `application.yml:27-37`. The `@Async` methods return `CompletableFuture.completedFuture(...)` and every caller immediately `.join()`s (`AuthService.java:159, 213, 289`), so the request thread blocks on the HTTP call. The async annotation buys no latency and adds an executor hop.

`send` prints the full recipient, subject and body to stdout on every send (`EmailService.java:88-94`). That includes verification and reset links. In production this goes to container logs. See AUTH-07.

---

## 6. Authorization model

Three mechanisms coexist:

1. **URL rules** in `SecurityConfig` (coarse; §1.2).
2. **Manual principal checks** in controllers/services (`principal == null` → 401 in `AuthController`, but `IllegalArgumentException` → 400 in many services).
3. **Ownership comparisons** such as `principal.userId().equals(post.getUserId().toString())` (`PostService.java:290, 419`; `CommentService.java:154`; `QnaService.java:135, 175, 199`).

There is no central "current user" resolver beyond `@AuthenticationPrincipal AuthPrincipal`, and no `@PreAuthorize`. The model is consistent with AGENTS, but it means:

- A missing null check becomes a 500 (NPE), not a 403.
- A missing ownership check becomes an IDOR.
- The `permitAll` matchers cover **all HTTP methods** for posts, communities and questions, so every write endpoint in those controllers depends on its own guard. Two confirmed missing guards are in AUTH-11.

`/api/admin/**` is the only route where the framework enforces a role. `AdminController` still takes `@AuthenticationPrincipal` for audit IDs, but does not re-check the role. That is correct given the URL rule; it becomes wrong the moment the matcher changes.

---

## 7. Frontend auth state

`AuthService` (`frontend/src/app/core/auth.service.ts`):

- `currentUserSubject` starts `null` (`:44-45`).
- `checkAuth()` calls `GET /auth/me`, caches the result for 30 s, and on any error clears the cache and emits `null` (`:120-138`).
- `isLoggedIn()` is `checkAuth().map(user => user !== null)` (`:140-142`).
- `getAccessToken()` calls `GET /auth/token` and caches the result **indefinitely** in `_accessToken` (`:144-161`); only `logout()` clears it (`:179-181`). This token is used for the STOMP `Authorization` header.
- There is **no call to `/auth/refresh` anywhere in `frontend/src`** (verified: 0 hits).

`authInterceptor` (`frontend/src/app/core/auth.interceptor.ts`):

- Clones every request with `withCredentials: true` (`:19`).
- On 401 for a URL that does **not** contain `/auth/`, calls `isLoggedIn()`, and if false calls `logout()` and shows "Session expired", then **still retries the original `req`** (`:23-31`). The retry uses `req`, not the `withCredentials` clone, and it runs even after `logout()` decided the session is gone.
- `/auth/me` 401s are excluded from the handler, so they never trigger a refresh; `checkAuth` catches them and returns `null`.

`authGuard` calls `isLoggedIn()` and redirects to `/login?redirectUrl=...` (`auth.guard.ts:15-17`). `adminGuard` instead reads `currentUser$` synchronously (`admin.guard.ts:10-15`); on a full page load the subject is still `null`, so an admin is redirected to `/feed` before `checkAuth` resolves. See AUTH-12.

The net effect (derived): after the 15-minute access token expires, the next protected request 401s, `checkAuth` returns `null`, and the interceptor logs the user out even though the 7-day refresh cookie is still valid. The STOMP token is worse: it is cached forever and never refreshed, so a reconnect after 15 minutes presents an expired token.

---

## 8. Documentation vs code

| Claim | Source | Reality | Verdict |
|---|---|---|---|
| Both cookies are `SameSite=Strict` | `AUTH.md:130-131`, `auth/README.md:25-26` | `None` when secure, `Lax` otherwise (`AuthController.java:262, 270`) | **Stale**; code wins |
| "No CSRF protection needed — cookies set with SameSite=Strict" | `AUTH.md:137` | CSRF is disabled (`SecurityConfig.java:28`) and production uses `SameSite=None` | **Wrong and unsafe as a rationale**; revisit CSRF |
| "Emails stored as SHA-256 hash only (never raw)" | `AUTH.md:136`; `migration V1:3` | `migration V49:1` adds raw `users.email`; `User.email` is stored | **Stale**; V49 wins |
| `AuthPrincipal` is a "Custom UserDetails implementation" | `auth/README.md:11` | `record AuthPrincipal(...) implements Principal` (`AuthPrincipal.java:5`); it does not implement `UserDetails` | **Wrong** |
| New email is "applied immediately without verification" | `UpdateEmailRequest.java:6-7` | `changeEmail` creates a `CHANGE_EMAIL` token; the hash changes only after the link is clicked (`AuthService.java:147-188`) | **Stale comment** |
| API reference covers auth | `docs/API.md` §Authentication | No `verify-email`, `forgot-password`, `reset-password`, `/username`, `/email`, `/resend-verification`, `/token` | **Incomplete** (`PLAN §2 F4`) |
| Migration table ends at V49 | `AGENTS.md` migration table | Schema is V1–V51 | **Stale** (`PLAN §2 F1`) |

The docs are the source of intent; the code is the source of current behaviour. For auth specifically, the `SameSite` and "hash only" statements are the two that a security reviewer would rely on and get wrong.

---

## 9. Findings

### AUTH-01 — The `TEMP_2FA` token is a full access token and can re-enroll 2FA · **Critical**

**Evidence.** `login` mints a normal access token with `role = "TEMP_2FA"` (`AuthService.java:94-97`). The filter accepts any valid access token and grants `ROLE_TEMP_2FA` (`JwtAuthenticationFilter.java:39-44`). `SecurityConfig` requires only `authenticated()` for everything except `/api/admin/**` (`:42-43`). Therefore the temp token can call `/api/settings/**`, `/api/notifications/**`, `/api/users/**`, DM endpoints, and every `/api/auth/**` state-changing endpoint, including `PUT /password`, `PUT /username` and `PUT /email` (`AuthController.java:173-204`). It can also call `/2fa/enable` with an attacker-generated secret and code (`AuthController.java:107-121`); that endpoint does not require the existing factor or the password and simply overwrites `totp_secret` and sets `is_totp_enabled = true`. It cannot call `/api/admin/**`.

**Impact (derived).** An attacker who knows only the password can log in, receive the temp token, and read the account's DMs/notifications/settings and change its password, username or email without ever supplying a TOTP code. Worse, the attacker can replace the victim's authenticator through `/2fa/enable`, then complete `/login/verify` with their own code and obtain a full session. That is a complete account takeover from the password alone, not merely a second-factor bypass. The temp token is also not invalidated when the legitimate user completes 2FA, so a stolen temp token remains usable for its full 15 minutes.

**Fix direction.** Make the challenge a distinct artifact, not an access token: either an opaque server-side challenge ID with a 5-minute TTL and an attempt counter, or a JWT with a `purpose=2fa` claim that `JwtAuthenticationFilter` rejects everywhere except `/api/auth/login/verify`. Separately, require the current password and a current TOTP code to re-enroll an already-enabled 2FA. Add tests that `GET /api/auth/me`, `PUT /api/auth/password` and `POST /api/auth/2fa/enable` with a `TEMP_2FA` token return 401.

### AUTH-02 — There is no client refresh flow · **High**

**Evidence.** The backend exposes `POST /api/auth/refresh` (`AuthController.java:139-163`), but `frontend/src` never calls it (0 hits). `auth.interceptor.ts:23-37` responds to a 401 by calling `isLoggedIn()` (which itself 401s on an expired access token), logging out, and retrying the original request. `getAccessToken()` caches the STOMP token forever (`auth.service.ts:144-161`).

**Impact (derived).** A user is logged out roughly 15 minutes after login even though the refresh cookie is valid for 7 days. The retry after `logout()` is pointless and can surface a second 401. A STOMP reconnect after 15 minutes presents an expired token. The frontend's own comment claims a silent refresh, which the code does not do.

**Fix direction.** On 401 for a non-auth URL, call `/auth/refresh` once (single-flight, shared across concurrent 401s), then retry with the `withCredentials` clone. If refresh fails, log out and stop. Clear/refresh `_accessToken` on the same path. Add a guard so the interceptor does not recurse on `/auth/refresh` itself.

### AUTH-03 — An invalid access token 401s `permitAll` routes · **Medium**

**Evidence.** The filter reads the `access_token` cookie on every request (`JwtAuthenticationFilter.java:65-72`) and, on any validation failure, sends 401 and returns before `filterChain.doFilter` (`:46-50`). The permitAll rules are never reached.

**Impact (derived).** A browser carrying an expired, corrupt, or old-secret token gets 401 on the public feed, communities, questions and search. The common trigger is a JWT secret rotation or a cookie left behind by a failed logout; the 15-minute cookie Max-Age narrows the ordinary expiry window. Anonymous browsing is a product requirement (`AGENTS`), so a stale cookie must degrade to anonymous, not to an error page.

**Fix direction.** On validation failure, clear the context and **continue the chain unauthenticated**; let the authorization rules decide whether the route needs a principal. Optionally clear the bad cookie in the response. Add a test that `GET /api/posts` with a garbage `access_token` returns 200.

### AUTH-04 — No server-side revocation on logout, password change or reset · **High**

**Evidence.** Logout clears cookies only (`AuthController.java:274-289`). `changePassword` (`AuthService.java:104-114`) and `resetPassword` (`:220-244`) update the hash but do not touch tokens. `refresh` reissues from the presented token without storing or revoking it (`:246-256`). Tokens have no `jti` or version claim (`JwtTokenProvider.java:30-50`).

**Impact (derived).** A stolen refresh token survives a password change or reset for up to 7 days. A stolen access token survives for up to 15 minutes. Logout on one device does not log out any other device. There is no way to answer "which sessions are active?" or "revoke all sessions".

**Fix direction.** Add `users.token_version` (or `sessions`/`refresh_tokens` with `jti`), include the version in both tokens, and bump it on password change, password reset, and "log out everywhere". For refresh rotation, store the `jti` and reject reuse. At minimum, add a `logout-all` endpoint and document that single logout is cookie-only.

### AUTH-05 — No rate limiting, lockout or recovery codes · **High**

**Evidence.** No rate-limiter dependency or filter exists. `login` (`AuthService.java:86-100`) and `/login/verify` (`AuthController.java:70-94`) accept unlimited attempts. `TwoFactorService` uses the library defaults with no attempt counter (`:47-53`). There are no recovery codes and no admin reset path. `/2fa/disable` requires only a TOTP code, not the password (`AuthController.java:123-137`).

**Impact (derived).** Online password and TOTP guessing is unbounded. A lost authenticator permanently locks the account. A stolen unlocked session can disable 2FA with one observed code. Any lockout added later must be designed to avoid a targeted denial-of-service against a known username.

**Fix direction.** Rate-limit login and verify by IP + username with exponential backoff; cap TOTP attempts per challenge; add single-use recovery codes generated at enrollment; require the password (or a fresh TOTP) to disable 2FA; define an admin-assisted recovery procedure with an audit record.

### AUTH-06 — `GET /api/auth/token` hands the access token to JavaScript · **High**

**Evidence.** `AuthController.java:234-248` reads the `access_token` cookie and returns it as `{"token": "..."}`. The frontend calls it from `getAccessToken()` for STOMP and caches the value indefinitely (`auth.service.ts:144-161`).

**Impact (derived).** Any XSS can call the endpoint and exfiltrate a bearer token, which defeats the HttpOnly design for any API that accepts `Authorization: Bearer` (`JwtAuthenticationFilter.java:60-63`). The cached token also goes stale after 15 minutes, so STOMP reconnects fail.

**Fix direction.** Authenticate the STOMP `CONNECT` from the HttpOnly cookie during the handshake (Spring's `HandshakeInterceptor` can read it), or issue a short-lived, single-use ticket bound to the session. If `/token` must stay, make it a one-time ticket with a 30-second TTL, not the access token itself.

### AUTH-07 — Verification and reset tokens are logged; `@Async` is not async · **Medium**

**Evidence.** `EmailService.send` prints `To`, `Subject` and the full `Body` to stdout (`:88-94`) before calling Brevo. The body contains `/verify-email?token=...` and `/reset-password?token=...` links. Every caller `.join()`s the `@Async` future (`AuthService.java:159, 213, 289`), so the request thread blocks on the Brevo HTTP call.

**Impact (derived).** Anyone with log access can take over accounts with a pending verification or reset link. Recipient addresses are PII in logs. A slow Brevo response holds a request thread; a Brevo outage turns password reset into a 400 (see AUTH-15). The `@Async` annotation creates a false expectation of fire-and-forget.

**Fix direction.** Remove the body/token logging (log the token id or a masked address at debug level only). Send without `.join()` and record failures for retry/alerting, or use an outbox; if the product needs synchronous confirmation, drop `@Async` and use a short HTTP timeout. Add a log-redaction test or a lint rule for `System.out.println` in `email/`.

### AUTH-08 — Email identity is case-sensitive, exact-match and partly null · **Medium**

**Evidence.** `register` hashes `request.email()` verbatim (`AuthService.java:60`) and checks `existsByEmailHash`; there is no `trim()`/`toLowerCase()`. `forgotPassword` uses `findByEmail(email)` (`:196`), an exact match. `User.email` is nullable (`User.java:18-19`; `migration V49:1`), so pre-V49 users have no raw address. The hash is unsalted SHA-256 (`AuthService.java:300-310`).

**Impact (derived).** `A@x.com` and `a@x.com` can be two accounts; a reset request typed with different case silently returns 200 and sends nothing; pre-V49 users cannot reset by email until they set one. The unsalted hash is reversible by dictionary attack, and since V49 stores the raw address anyway, it adds no confidentiality — only a uniqueness key.

**Fix direction.** Normalize at every entry point (`trim().toLowerCase(Locale.ROOT)`), add a unique index on `lower(email)` (or keep the hash but normalize before hashing), backfill existing rows, and make `forgotPassword` use the same normalized lookup. Treat `email` as the canonical identity and the hash as a legacy column to retire.

### AUTH-09 — `verifyEmail` accepts any token type · **Medium**

**Evidence.** `verifyEmail` checks used/expiry, marks the token used, branches on `CHANGE_EMAIL`, then sets `emailVerified = true` unconditionally (`AuthService.java:166-191`). A `RESET_PASSWORD` token therefore verifies the email. Separately, `forgotPassword` calls `deleteByUserId` (`:202`), which deletes **all** token types, so requesting a reset invalidates a pending verification or email-change link.

**Impact (derived).** A reset link doubles as proof of email ownership, and a reset request silently breaks an in-flight email change. The type field exists but is not enforced for the verification path.

**Fix direction.** Require `VERIFY_EMAIL` or `CHANGE_EMAIL` in `verifyEmail`; reject `RESET_PASSWORD`. Delete only same-type tokens (`deleteByUserIdAndType`) or use separate tables. Add tests for each type.

### AUTH-10 — Email-verification enforcement is an undocumented, incomplete matrix · **Medium**

**Evidence.** Login does not check `emailVerified` (`AuthService.java:86-100`). The write checks are listed in §5.1: posts, comments, follow, DMs, votes and Q&A enforce it; community creation/join, reports, blocks, mutes and profile/settings do not (0 hits in those packages). The failure is `IllegalArgumentException` → 400, not 403.

**Impact (derived).** The product rule is unclear. An unverified account can create a community, report/block users, and change settings, but cannot post, comment, follow, DM or ask a question. That may be the intent, but it is not written down, and a future endpoint can easily pick the wrong side.

**Fix direction.** Write the policy down (in `AUTH.md` or `PLAN`), then enforce it centrally — a `requireVerified(user)` helper or an interceptor for the write surface — rather than repeating the check in some services. Use 403 with a stable error code so the frontend can show a "verify your email" action.

### AUTH-11 — `permitAll` is method-agnostic; missing guards become 500s · **Medium**

**Evidence.** `SecurityConfig.java:35-37` permits **all methods** on `/api/communities/**`, `/api/questions/**` and `/api/posts/**`. `CommunityService.create` dereferences `principal.userId()` with no null check (`CommunityService.java:89-90`), as do `QnaService.askQuestion` (`:43-44`) and `answerQuestion` (`:104-105`). `PostService.createPost` does null-check but throws `IllegalArgumentException` → 400 (`:64-67`).

**Impact (derived).** An unauthenticated `POST /api/communities` or `POST /api/questions` produces a 500 (NPE through the generic handler), not a 401. The current code does not create data, but the pattern is one forgotten check away from an open write, and the API contract is wrong for clients. The same breadth applies to any future write added under these prefixes.

**Fix direction.** Narrow the matchers to `HttpMethod.GET` for the public reads and let writes fall through to `authenticated()`. Where a controller must stay public, add an explicit `principal == null → 401` at the controller boundary, not deep in a service. Add the Wave 1 permission suite: every write endpoint unauthenticated must return 401, and every cross-user write must return 403.

### AUTH-12 — `adminGuard` races `checkAuth` on a full reload · **Medium**

**Evidence.** `adminGuard` maps `currentUser$` directly (`admin.guard.ts:10-15`). `currentUserSubject` starts `null` (`auth.service.ts:44-45`) and is populated only when `checkAuth()` resolves. `authGuard` avoids the race by calling `isLoggedIn()` (`auth.guard.ts:15-17`).

**Impact (derived).** On a hard load of `/admin`, the guard sees `null` and redirects to `/feed` even for an admin. Client-side navigation works because the subject is already populated. This is a classic "guard reads a cold observable" bug.

**Fix direction.** Have `adminGuard` call `checkAuth()` and `map` the role, or make the subject's initial state `undefined` ("loading") and filter it before deciding. Add an e2e test that reloads `/admin` as an admin.

### AUTH-13 — Debug endpoint leaks a token prefix and the auth class · **Low**

**Evidence.** `GET /api/users/check-auth` returns `authPresent`, `authName`, `authClass` and `cookieToken` (the first 20 characters of `access_token` + `"..."`) (`UserController.java:50-67`). It is behind `authenticated()` because it is under `/api/users/**`, but it is still a debug route.

**Impact.** It exposes internal class names and a token prefix, adds attack surface, and contradicts the AGENTS rule "No duplicate endpoints (debug routes removed)". The prefix alone is not enough to forge a token, so severity is low.

**Fix direction.** Delete it and use `GET /api/auth/me`. If a diagnostic is needed, gate it behind a profile and return booleans only.

### AUTH-14 — Auth documentation contradicts the code · **Medium**

**Evidence.** §8 records the full table. The load-bearing contradictions are `SameSite=Strict` (actually `None`/`Lax`), "emails stored as hash only" (raw email added in V49), "no CSRF needed" (CSRF disabled + `SameSite=None`), and `AuthPrincipal` described as `UserDetails`. `docs/API.md` is missing seven auth endpoints; `AGENTS.md` stops at V49.

**Impact (derived).** A downstream agent or reviewer following the docs would misstate the cookie policy and the CSRF posture. The API reference cannot be used to build a client for verification/reset/email change.

**Fix direction.** W2-01 rewrites `AUTH.md` and the auth section of `API.md`; the `auth/README.md` class description and the `UpdateEmailRequest` comment are one-line fixes. Add a "docs vs code" check to the Wave 1 contract tests where practical (e.g., endpoint existence).

### AUTH-15 — Enumeration and error-shape inconsistencies · **Medium**

**Evidence.**
- Registration returns distinct messages: "Username already taken" vs "Email already registered" (`AuthService.java:56-62`).
- `forgotPassword` returns 200 for an unknown email but 400 "Failed to send password reset email" when a known email's send fails (`:213-216`).
- `resendVerification` throws `IllegalStateException` when the email is already verified (`:271-273`); `GlobalExceptionHandler` has no `IllegalStateException` handler, so it falls to the generic `Exception` → 500.
- Login skips BCrypt for an unknown username (`:87-92`), a timing oracle.

**Impact (derived).** Registration enumerates accounts by design; forgot-password becomes an oracle when mail is down; resend-verification returns 500 for a normal user state. None of these is a direct takeover, but they undermine the "always 200" anti-enumeration intent and produce noisy 500s.

**Fix direction.** Decide whether registration should enumerate (if yes, document it; if no, use a neutral "check your email" flow). Make forgot-password always 200 and alert on send failure. Add an `IllegalStateException` handler (409/400). Keep the BCrypt dummy-hash comparison for unknown users if timing matters.

### AUTH-16 — `acceptedTerms` is validated but never stored · **Low**

**Evidence.** `RegisterRequest` requires `@NotNull @AssertTrue Boolean acceptedTerms` (`RegisterRequest.java:29-31`); `AuthService.register` never reads it, and no migration has a consent column (0 hits).

**Impact.** There is no record of which terms version a user accepted or when. The legal pages describe a consent flow the database cannot prove.

**Fix direction.** Add `accepted_terms_at TIMESTAMPTZ` and `terms_version` to `users`, write them in `register`, and surface them in the account export/deletion path.

### AUTH-17 — No account deletion · **Medium**

**Evidence.** The privacy policy tells users to "contact us to request permanent deletion" (`privacy-policy.component.ts:89`). There is no `DELETE /api/users/me`, no `deleteAccount` service method, and no cascade policy for posts, comments, DMs, anonymous mappings or tokens.

**Impact.** Deletion is a manual, undocumented operation with unclear data-retention semantics. This is an AGENTS known issue and a compliance gap.

**Fix direction.** Define the policy first (hard delete vs anonymize; what happens to authored posts and DMs), then implement an authenticated, password-confirmed endpoint with a grace period and an audit record. Include the `post_anonymous_map` and `email_verification_tokens` cascades.

**Resolved in W2-05 (2026-10-28) — immediate hard delete, no grace period.** `DELETE /api/users/me` accepts `{password}`, re-checks it (401 on mismatch), returns **204**, and clears both cookies through `AuthCookieService`. `UserService.deleteAccount()` removes the seven non-cascading references explicitly (communities owned, questions, answers, community invites, invite links, bans issued, moderation-log entries), deletes conversations for both participants, then deletes the user; `post_anonymous_map`, `email_verification_tokens` and the rest cascade from `users`. Settings exposes a Danger Zone with exact-username + password confirmation. Covered by `AccountDeletionContractTest` (4 cases). The 30-day grace/audit alternative from Q-10 and MinIO object cleanup are deferred. See `F_settings.md` §13.

### AUTH-18 — Password policy is duplicated and narrow · **Low**

**Evidence.** The same regex `^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&._#\-]).{8,100}$` is repeated in `RegisterRequest`, `ChangePasswordRequest` and `ResetPasswordRequest`. The special set excludes spaces, `+`, `/`, `:` and most Unicode, which conflicts with generated passwords and some password managers. There is no shared constant or custom validator.

**Impact.** Changing the policy requires three edits; a generated password containing an excluded character is rejected with a message that lists the allowed set. The 100-character cap is unnecessary for BCrypt (which truncates at 72 bytes, a separate subtlety).

**Fix direction.** Extract one `@StrongPassword` validator/constant; allow the full printable ASCII set (or at least a broader set); document the BCrypt 72-byte truncation and consider a length-first policy (e.g., 12–128) instead of composition rules.

### AUTH-19 — The global `MOD` role has no authorization · **Low**

**Evidence.** `migration V1:16` documents `role` as `USER, MOD, ADMIN`; `User.role` defaults to `USER` (`User.java:30-31`). `SecurityConfig` has one role matcher, `hasRole("ADMIN")` (`:42`); there is no `ROLE_MOD` and no `hasRole("MOD")` anywhere (0 hits). Community moderation uses a separate `CommunityRole` enum (`community/CommunityRole.java:3-7`) checked inside `CommunityService` and `PostService`.

**Impact (derived).** Promoting a user to `MOD` in the `users` table changes the JWT authority to `ROLE_MOD` but grants no endpoint access; an operator expecting global moderation powers gets nothing. The name collision with `CommunityRole.MOD` makes the confusion likely. The role is otherwise a free string with no `CHECK` constraint.

**Fix direction.** Either remove `MOD` from the documented global role set and state that moderation is community-scoped, or add the intended `MOD`-gated endpoints and a promotion path. Add a `CHECK` constraint or enum for `users.role`.

---

## 10. Findings summary

| # | Finding | Severity | Why it matters for the build |
|---|---|---|---|
| AUTH-01 | `TEMP_2FA` token is a full access token; `/2fa/enable` can replace the factor | **Critical** | Password-only account takeover: data access, password/email change and 2FA re-enrollment; fix before production, then pin with tests |
| AUTH-02 | No client refresh; 15-minute sessions; stale STOMP token | **High** | Users are logged out despite a valid refresh cookie; Wave 1 interceptor and session tests |
| AUTH-03 | Invalid access token 401s `permitAll` routes | **Medium** | Anonymous browsing breaks on a stale/rotated cookie; contract test for public reads |
| AUTH-04 | No revocation on logout/password change/reset; refresh replay | **High** | Stolen sessions survive remediation; needs token version or session table |
| AUTH-05 | No rate limiting, lockout or recovery codes | **High** | Unlimited password/TOTP guessing; lost authenticator = locked account |
| AUTH-06 | `/api/auth/token` exposes the access token to JS | **High** | Defeats HttpOnly against XSS and feeds a stale STOMP token |
| AUTH-07 | Tokens/PII logged; `@Async` is not async | **Medium** | Log readers can take over accounts; Brevo latency blocks requests |
| AUTH-08 | Email identity is case-sensitive, exact, partly null, unsalted hash | **Medium** | Duplicate accounts, silent reset failures, pre-V49 gap |
| AUTH-09 | `verifyEmail` accepts any token type; reset wipes all tokens | **Medium** | Reset links verify email; reset breaks pending email changes |
| AUTH-10 | Verification enforcement is an undocumented, incomplete matrix | **Medium** | Unverified users can create communities/report/block but not post; policy needed |
| AUTH-11 | `permitAll` is method-agnostic; missing guards become 500s | **Medium** | Unauthenticated writes hit NPEs/400s; one forgotten check from an open write |
| AUTH-12 | `adminGuard` races `checkAuth` on reload | **Medium** | Admins are redirected away from `/admin` on a hard load |
| AUTH-13 | Debug `/api/users/check-auth` leaks token prefix/class | **Low** | Attack surface and an AGENTS rule violation |
| AUTH-14 | Auth docs contradict the code | **Medium** | `SameSite`, raw email, CSRF rationale and API coverage are wrong |
| AUTH-15 | Enumeration and error-shape inconsistencies | **Medium** | Registration oracle; forgot-password 400 oracle; resend 500 |
| AUTH-16 | `acceptedTerms` not persisted | **Low** | No consent record |
| AUTH-17 | No account deletion | **Medium** → **Resolved (W2-05)** | Manual ops and compliance gap |
| AUTH-18 | Password regex duplicated and narrow | **Low** | Three copies; rejects valid generated passwords |
| AUTH-19 | Global `MOD` role has no authorization | **Low** | Promoting a user to `MOD` grants nothing; collides with community `MOD` |

---

## 11. Verified-good baseline

These are working and should not be "fixed" by a later wave:

- **HttpOnly cookies** for both tokens; the response body never carries the access/refresh tokens (`AuthResponse`).
- **BCrypt** password hashing via `PasswordEncoder` (`SecurityConfig.java:50-53`).
- **Generic login failure** for both unknown user and wrong password (`AuthService.java:87-92`).
- **Refresh cookie scoped to `/api/auth`** (`AuthController.java:268`), so it is not sent to the rest of the API.
- **`permitAll` reads with explicit principal checks** for the main public surfaces; anonymous feed isolation is handled in area B.
- **Email verification gating on posts/comments/follow/DM/votes/Q&A**, which is the right shape for a read-first product, even though the matrix is incomplete (AUTH-10).
- **Strong-password composition rule** is at least present on register/change/reset, and the same messages are used on all three.
- **`/auth/me` as the single auth probe** keeps the frontend from reading tokens in normal use; `/auth/token` is the deliberate exception for STOMP (AUTH-06).
- **Password reset always 200 for unknown email** at the controller (`AuthController.java:222-226`), even though the send-failure path breaks the intent (AUTH-15).
- **No `@PreAuthorize`/method security** matches the AGENTS convention; the URL map is the one place to audit.

---

## 12. Gaps — what the sources do NOT provide

| # | Gap | Consequence |
|---|---|---|
| G-01 | No threat model or auth acceptance criteria | Severity calls in this file are mine; the project has no agreed bar for "secure enough" |
| G-02 | No rate-limit policy (per IP, per account, lockout duration) | AUTH-05 cannot be implemented to a spec |
| G-03 | No session model (single-device vs multi-device, list/revoke) | AUTH-04 cannot be designed without a product decision |
| G-04 | No account-deletion policy (hard delete vs anonymize; posts/DMs) | AUTH-17 blocks on product/legal |
| G-05 | No consent/terms version model | AUTH-16 |
| G-06 | No admin bootstrap/promotion path in code or docs | `ADMIN` is manual SQL; no audit of who granted it |
| G-07 | No auth audit log (login success/failure, password/2FA/email changes) | Incident response and abuse detection have no data; `moderation_log` is content-only |
| G-08 | No tests at all | Every finding is static; Wave 1 must pin the critical ones first |
| G-09 | No documented behavior for pre-V49 users with `email = NULL` | AUTH-08; forgot-password silently does nothing |
| G-10 | No recovery-code or admin-reset procedure | AUTH-05; support cannot unlock a lost authenticator |
| G-11 | No explicit CSRF decision for `SameSite=None` | AUTH-14; the current rationale is wrong even if the risk is low |
| G-12 | No error-code catalog for auth failures | Frontend cannot distinguish "unverified" from "bad credentials" from "rate limited" |

---

## 13. Open questions

Each becomes an assumption in `PLAN §3` or a story in the backlog. IDs are global: the next analysis continues at `Q-15`.

| ID | Question | Default if unresolved |
|---|---|---|
| Q-01 | Is `TEMP_2FA` meant to be a full bearer token, or only a challenge? | Treat as a challenge; reject everywhere except `/login/verify` (AUTH-01) |
| Q-02 | Should the frontend refresh silently, or should the access lifetime be extended? | Silent refresh with single-flight; 15 min stays (AUTH-02) |
| Q-03 | Should an invalid token on a public route fall through as anonymous? | Yes; public reads must not 401 (AUTH-03) |
| Q-04 | Should password change/reset revoke all sessions? | Yes; bump a token version and add `logout-all` (AUTH-04) |
| Q-05 | Is email verification required to log in, or only to write? | Only to write; document the matrix (AUTH-10) |
| Q-06 | Can `/api/auth/token` be replaced by cookie-based STOMP auth? | Yes; one-time ticket if a token is unavoidable (AUTH-06) |
| Q-07 | Should email be normalized to lowercase and made mandatory for all users? | Yes; backfill and unique-index `lower(email)` (AUTH-08) |
| Q-08 | Should `verifyEmail` enforce the token type? | Yes; reject `RESET_PASSWORD` (AUTH-09) |
| Q-09 | What rate-limit and lockout values are acceptable? | 5 failures / 15 min per IP+username, exponential backoff, no permanent lockout (AUTH-05) |
| Q-10 | What does account deletion do to authored content and DMs? | **Answered in W2-05:** immediate hard delete of authored content, DMs deleted for both participants, no grace period; MinIO cleanup deferred (AUTH-17) |
| Q-11 | Should terms acceptance be versioned and re-prompted? | Store `accepted_terms_at` + version; re-prompt on change (AUTH-16) |
| Q-12 | Are recovery codes required, or is admin reset enough? | Recovery codes at enrollment; admin reset as a last resort (AUTH-05) |
| Q-13 | Should registration reveal that a username/email exists? | Keep the explicit messages for UX, document the trade-off (AUTH-15) |
| Q-14 | Is multi-device session listing in scope? | Not for the first security wave; token version + `logout-all` first (AUTH-04) |

---

## 14. Test targets for Wave 1

The reference analysis is only useful if it turns into executable checks. Minimum auth contract suite:

| Test | Expected | Covers |
|---|---|---|
| `GET /api/posts` with `access_token=garbage` | 200 (anonymous) | AUTH-03 |
| `GET /api/auth/me` with no cookie | 401 | baseline |
| `GET /api/auth/me` with a `TEMP_2FA` token | 401 | AUTH-01 |
| `PUT /api/auth/password` with a `TEMP_2FA` token | 401 | AUTH-01 |
| `POST /api/auth/2fa/enable` with a `TEMP_2FA` token | 401 | AUTH-01 |
| `POST /api/auth/login` wrong password | 401, generic message | AUTH-15 |
| `POST /api/auth/login` with TOTP enabled | 200 `{requires2fa:true}`, no cookies | 2FA shape |
| `POST /api/auth/login/verify` bad code | 401, no cookies | 2FA |
| `POST /api/auth/refresh` with a valid refresh cookie | 200 + new cookies | baseline |
| `POST /api/auth/refresh` with a used/rotated token | 401 after AUTH-04 | AUTH-04 |
| `POST /api/communities` unauthenticated | 401 | AUTH-11 |
| `POST /api/questions` unauthenticated | 401 | AUTH-11 |
| `PUT /api/auth/email` with a wrong password | 401/403 | baseline |
| `GET /api/auth/verify-email?token=<reset token>` | 400, email still unverified | AUTH-09 |
| `POST /api/auth/forgot-password` unknown email | 200, no email | baseline |
| `POST /api/auth/resend-verification` when verified | 409/400, not 500 | AUTH-15 |
| `GET /admin` hard reload as ADMIN | stays on `/admin` | AUTH-12 |
| `GET /api/users/check-auth` | 404 after deletion | AUTH-13 |

The suite should run against Testcontainers PostgreSQL (target stack, `PLAN §3 A-09`) so the `email_verification_tokens`, nullable `email` and enum casts behave like production.

### Status after W1-04 — 2026-10-27

`backend/src/test/java/com/community/auth/` now pins every row above that does not depend on AUTH-04, AUTH-11 or AUTH-12: **31 tests** across `AuthFlowContractTest` (16), `AuthSecurityContractTest` (9) and `TwoFactorContractTest` (6). Run notes: [`backend/src/test/README.md`](../../backend/src/test/README.md).

Production code changed to make the contract true (all six bug-pinning tests fail on the previous code, verified):

- **AUTH-01** — `JwtAuthenticationFilter` never turns a `TEMP_2FA` token into a principal; `/2fa/enable` returns **409** when a factor is already enrolled instead of silently replacing it.
- **AUTH-03** — an invalid access token clears the context and continues the chain; an invalid cookie is expired, a bad `Authorization` header is left alone.
- **AUTH-09** — `verifyEmail` accepts only `VERIFY_EMAIL` / `CHANGE_EMAIL`; a reset token is rejected with 400 and the address stays unverified.
- **AUTH-15 (partial)** — `resend-verification` for an already-verified address returns **400**, not 500. The registration/forgot-password enumeration trade-offs remain open.

Deferred with their target rows: refresh replay and revocation (**AUTH-04**, needs a token version), unauthenticated writes returning **403 rather than 401** because `SecurityConfig` has no `AuthenticationEntryPoint` (**AUTH-11**, W1-05), `/admin` reload race (**AUTH-12**, W1-02), and the `check-auth` debug route (**AUTH-13**, removal).

### Status after W1-05 — 2026-10-27

`backend/src/test/java/com/community/isolation/` now pins the permission boundary: **14 tests** across `PostIsolationContractTest` (8), `ConversationIsolationContractTest` (3) and `WriteGuardContractTest` (3). Total backend suite: **48 green** (`mvnw verify` clean).

Production code changed to make the contract true (the red-check fails 5 isolation tests and 2 write-guard tests when the guards are removed, verified):

- **AUTH-11** — `/api/communities/**`, `/api/questions/**` and `/api/posts/**` are now `GET`-only `permitAll`; every write falls through to `authenticated()`. A new `AuthenticationEntryPoint` returns **401** with the `ErrorResponse` shape, so unauthenticated `POST /api/communities`, `POST /api/questions`, `POST /api/posts` and `POST /api/conversations` no longer produce 400/500. A corrupt cookie on a protected write is 401, not 500.
- **Cross-user writes** — `PostService`, `CommentService` and `ConversationService` throw `AccessDeniedException` instead of `IllegalArgumentException`, so a non-author/ non-participant gets **403** rather than 400. `GlobalExceptionHandler` now surfaces the exception message.
- **DM send** — `notifyParticipants` reads usernames with a projection query instead of touching a detached lazy `participant.user`; HTTP message send used to answer 500 with `LazyInitializationException`.

Still deferred: refresh replay and revocation (**AUTH-04**), `/admin` reload race (**AUTH-12**), and the `check-auth` debug route (**AUTH-13**).
