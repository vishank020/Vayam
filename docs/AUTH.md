# Authentication — JWT HttpOnly Cookie Flow

## Design

JWT tokens are stored in **HttpOnly cookies** (`access_token` + `refresh_token`). The frontend never reads or stores tokens in JavaScript, which removes the XSS token-theft path. `Authorization: Bearer <access_token>` is also accepted for non-browser API clients; when both are present the header wins.

| Token | Lifetime | Cookie path | Cookie max-age | Claims |
|---|---|---|---|---|
| Access | 15 min (`app.jwt.access-token-expiration: 900000`) | `/` | `900` | `sub` (user id), `username`, `role` |
| Refresh | 7 days (`app.jwt.refresh-token-expiration: 604800000`) | `/api/auth` | `604800` | `sub` only |

- Access and refresh tokens are signed with **different keys**: the access key is `JWT_SECRET`, the refresh key is `JWT_SECRET + "_refresh"`.
- The refresh cookie is only sent to `/api/auth/**`, so it never travels on normal API traffic.
- `GET /api/auth/me` is the auth probe; the SPA calls it instead of decoding tokens.

## Registration flow

```
Client                                   Server
  |  POST /api/auth/register             |
  |  {username, email, password,         |
  |   displayName, acceptedTerms}        |
  |------------------------------------->|
  |                                      |-- validate input + password policy
  |                                      |-- check username uniqueness
  |                                      |-- sha256(email) -> check email_hash uniqueness
  |                                      |-- store raw email + email_hash, email_verified=false
  |                                      |-- BCrypt(password)
  |                                      |-- save User + UserProfile(displayName)
  |                                      |-- create VERIFY_EMAIL token (24 h) and send mail async
  |<-------------------------------------|
  |  Set-Cookie: access_token            |
  |  Set-Cookie: refresh_token           |
  |  {userId, username, role}            |
```

The raw address is stored because it is needed to send mail; `email_hash` (SHA-256 hex) remains the lookup/uniqueness key. Registration does **not** require the address to be verified before the user can sign in.

## Login flow

```
Client                                   Server
  |  POST /api/auth/login                |
  |  {username, password}                |
  |------------------------------------->|
  |                                      |-- findByUsername
  |                                      |-- BCrypt.matches
  |                                      |-- if totp_enabled:
  |                                      |     access token with role=TEMP_2FA
  |<-------------------------------------|
  |  200 {requires2fa:true, tempToken,   |
  |       userId:null, username:null,    |
  |       role:null}  — no auth cookies  |
  |                                      |
  |  POST /api/auth/login/verify         |
  |  {tempToken, code}                   |
  |------------------------------------->|
  |                                      |-- validate tempToken signature
  |                                      |-- require role == TEMP_2FA
  |                                      |-- verify TOTP code
  |<-------------------------------------|
  |  Set-Cookie: access_token (real)     |
  |  Set-Cookie: refresh_token           |
  |  {userId, username, role}            |
```

`JwtAuthenticationFilter` deliberately **ignores** any token whose role is `TEMP_2FA`, so the challenge token cannot be used as a session. `POST /api/auth/login/verify` reads it from the request body. A wrong code or a non-`TEMP_2FA` token returns **401**.

Without 2FA, login sets both cookies immediately and returns `{userId, username, role, requires2fa:false, tempToken:null}`.

## Auth state check

```
GET /api/auth/me
  Cookie: access_token=...   (or Authorization: Bearer ...)
    -> JwtAuthenticationFilter validates the signature and populates AuthPrincipal
    -> 200 UserResponse

No cookie / invalid cookie
    -> controller returns 401 UNAUTHORIZED
```

A corrupt or expired **cookie** does not fail the request in the filter: it clears the context and expires the `access_token` cookie, then lets authorization decide. Public reads therefore keep working (AUTH-03) while protected routes return 401.

## Refresh and logout

```
POST /api/auth/refresh
  Cookie: refresh_token=...   (or body {refreshToken})
    -> validate with the refresh key
    -> load its refresh_tokens row (by jti) and the user
    -> older token version?          -> 400 (already revoked)
    -> row already revoked?          -> replay: bump token_version, revoke all rows -> 400
    -> revoke the row, issue a new access + refresh pair (new row)
    -> Set-Cookie both
    -> 200 {userId, username, role}

POST /api/auth/logout
    -> revoke this refresh token's row
    -> Set-Cookie access_token="";  Max-Age=0; Path=/
    -> Set-Cookie refresh_token=""; Max-Age=0; Path=/api/auth
    -> 200
```

**Revocation (H-01d, AUTH-04 closed).** Refresh tokens are stored by `jti` (`refresh_tokens`, V53) and work once. Every token carries `ver`, the user's `token_version`; `SessionGuard` rejects an access token with an older version on every request and at the WebSocket handshake. Password change (fresh cookies for the session that changed it), password reset, `POST /api/auth/logout-all` and refresh-token reuse bump the version, ending every older session at once. Logout revokes its own refresh token; its access token lapses within 15 minutes. Tokens from before V53 carry no `ver`, so everyone signs in once after the upgrade.

**Rate limits (H-01d, AUTH-05 limiting closed).** Per address on login, 2FA verify, register, forgot-password, resend-verification and refresh, and per username on failed logins; 429 with `Retry-After`. Counts are in-memory per instance, and the per-address limit trusts `getRemoteAddr()`, which follows `X-Forwarded-For` under `forward-headers-strategy: framework`; the per-username limit holds regardless.

## Account deletion

```text
DELETE /api/users/me
  { "password": "..." }
    -> re-check the password (401 on mismatch, no state change)
    -> delete the seven non-cascading references, both participants' conversations,
       then the users row (everything else cascades)
    -> Set-Cookie access_token="";  Max-Age=0; Path=/
    -> Set-Cookie refresh_token=""; Max-Age=0; Path=/api/auth
    -> 204
```

Immediate hard delete, no grace period or tombstone (Q-F04). The endpoint is under `/api/users/**` and therefore requires a session. Both cookies are cleared through `AuthCookieService`, the same component used by `/api/auth/logout`. MinIO objects are not removed by the endpoint (follow-up). Full policy and the non-cascading table list: `analysis/F_settings.md` §13.

## Email verification

- On registration, `AuthService.sendVerificationEmail()` deletes any previous token for the user, creates a `VERIFY_EMAIL` token, and sends the link asynchronously.
- `GET /api/auth/verify-email?token=...` accepts only `VERIFY_EMAIL` and `CHANGE_EMAIL` tokens, rejects used/expired ones, marks the token used, sets `email_verified = true` (and applies the new address for `CHANGE_EMAIL`).
- `POST /api/auth/resend-verification` (auth) re-sends the mail; it returns **400** when the address is already verified (AUTH-15).
- Verification tokens expire after **24 h** (`app.mail.verification-token-expiry-hours`).

## Email change

`PUT /api/auth/email` requires `{currentPassword, newEmail}`. The address is **not** changed by that call: it invalidates older tokens, creates a `CHANGE_EMAIL` token for the new address and mails the link. `GET /api/auth/verify-email?token=...` applies the change and updates `email_hash`. Until the link is clicked, the old address and hash stay in place.

## Password reset

- `POST /api/auth/forgot-password` accepts `{email}` and **always returns 200**, whether or not the address exists (no enumeration). A reset link is mailed only when the address is found.
- The reset token is single-use, type `RESET_PASSWORD`, and expires after **1 h** (`app.mail.password-reset-token-expiry-hours`).
- `POST /api/auth/reset-password` accepts `{token, newPassword}`, validates type/expiry/usage, marks the token used, and re-hashes the password with BCrypt.
- `GET /api/auth/verify-email?token=<reset token>` is **rejected**: only verification links may verify an address (AUTH-09).

## Token structure

### Access token

```json
{
  "sub": "uuid-user-id",
  "username": "johndoe",
  "role": "USER",
  "ver": 0,
  "iat": 1715000000,
  "exp": 1715000900
}
```

`role` is `USER`, `ADMIN`, or `TEMP_2FA` for the 2FA challenge token.

### Refresh token

```json
{
  "jti": "uuid-of-the-refresh_tokens-row",
  "sub": "uuid-user-id",
  "ver": 0,
  "iat": 1715000000,
  "exp": 1715604800
}
```

No `username` or `role`: the refresh path reloads the user, so a role change takes effect on the next refresh.

## Cookie configuration

| Cookie | Path | Max-Age | HttpOnly | Secure | SameSite |
|---|---|---|---|---|---|
| `access_token` | `/` | 900s (15m) | true | `COOKIE_SECURE` | `COOKIE_SAME_SITE`; blank: `None` when secure, else `Lax` |
| `refresh_token` | `/api/auth` | 604800s (7d) | true | `COOKIE_SECURE` | `COOKIE_SAME_SITE`; blank: `None` when secure, else `Lax` |

`COOKIE_SECURE=false` in local dev and `true` in production. `COOKIE_SAME_SITE` (`app.cookies.same-site`: `Strict`, `Lax` or `None`; `None` requires Secure) follows the deployment (SEC-25, H-03): `docker-compose.prod.yml` is one origin behind nginx and sets `Lax`; the Vercel + Render deployment leaves it blank, so the cookies are `SameSite=None` and travel from the Vercel origin to the Render API. See [`DEPLOYMENT.md`](DEPLOYMENT.md).

## Error semantics

| Situation | Status |
|---|---|
| Wrong username/password | **401** from `BadCredentialsException` |
| Wrong TOTP code, or a non-`TEMP_2FA` token on `/login/verify` | **401** |
| 2FA enrollment when a factor already exists | **409** |
| Missing session on a protected route | **401** `{status, error, message, timestamp}` from the `AuthenticationEntryPoint` |
| Signed in but acting on someone else's resource | **403** `AccessDeniedException` |
| Wrong current password on `/password`, `/username`, `/email` | **401** |
| Reused/expired/wrong-type email or reset token | **400** |
| Validation failure (password policy, username format, duplicate) | **400** with `errors` |

## Security notes

- Passwords use **BCrypt** (Spring Security default strength 10).
- The raw email is stored for mail delivery; the SHA-256 hex hash (`email_hash`) is used for lookup and uniqueness. The hash is not a password-equivalent secret but it is the only value exposed to queries.
- CSRF protection is **disabled** in `SecurityConfig` because the API is stateless and authenticated by cookies with `SameSite`; there is no CSRF token. This is a deliberate trade-off, not an oversight.
- There is no server-side session state: every request is authenticated from the JWT.
- TOTP secrets live on `users.totp_secret`; enabling requires a valid code for the new secret, and replacing an active factor returns **409** (disable first).
- Email sending failures surface as **400** ("Failed to send ..."), not 500.
- `.env` secrets (`JWT_SECRET`, `ENCRYPTION_SECRET`) must each be at least 32 bytes or JJWT throws `WeakKeyException` at startup.

## Known gaps

- **AUTH-05 (rest)** — no recovery codes for a lost authenticator; recovery is admin-assisted. Logged as Medium in `docs/analysis/S_security.md`.

- **AUTH-12** — `/admin` can bounce on a hard reload because auth state resolves after the guard runs.
- Email delivery is synchronous inside the request for verification/reset (`join()` on the async result), so SMTP latency is user-visible.
