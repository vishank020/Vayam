# Vayam — AGENTS.md

Package: `com.community` | Stack: Spring Boot 4.1.2 (Spring Framework 7, Spring Security 7, Hibernate 7, Tomcat 11; source Java 17, runtime Java 21) + Angular 21 + PostgreSQL 16 + Maven. Since H-01e templates use the `@if`/`@for` control flow and components are standalone by default (no `standalone: true`); Node 24 in CI and the frontend image. **Boot 4 notes (H-01f):** the application's JSON is **Jackson 3** (`tools.jackson.*`); `config/JacksonConfig` turns off `FAIL_ON_NULL_FOR_PRIMITIVES` so clients may still omit `boolean` fields. Jackson 2 (`com.fasterxml.jackson.databind`) stays a **compile** dependency because the MinIO client needs it at runtime (a test-scoped declaration once hid that from the suite) and the tests build request JSON with their own Jackson 2 `ObjectMapper`. Flyway runs only through `spring-boot-starter-flyway`; MockMvc tests need `spring-boot-starter-webmvc-test` (`@AutoConfigureMockMvc` is in `org.springframework.boot.webmvc.test.autoconfigure`); Testcontainers 2 artifacts are `testcontainers-postgresql`/`testcontainers-junit-jupiter`. MinIO client 8.6.0 uses OkHttp 5 via `okhttp-jvm`. `pom.xml` still pins Guava, Bouncy Castle and snappy-java (transitive through MinIO)

> **Project memory:** read [`TRACKER.md`](TRACKER.md) first for status and next steps, then [`docs/PLAN.md`](docs/PLAN.md). Process entry point: [`CLAUDE.md`](CLAUDE.md). This file remains the code-convention source of truth.

---

## Non-Obvious Conventions

- **DTOs**: All request/response DTOs are Java Records. Old entities (pre-AGENTS.md) use manual getters/setters.
- **UserResponse follow fields**: Boxed `Long followerCount`, `Long followingCount`, `Boolean isFollowing` (null when unauthenticated).
- **Date types**: `java.time.Instant` everywhere. Never `LocalDateTime` or `Date`.
- **FK patterns**: Mixed. Some entities use raw UUID fields (`Post.userId`), others use `@ManyToOne` (Community.owner, UserProfile.user). Match the entity you're editing.
- **JWT auth**: HttpOnly cookies (`access_token` + `refresh_token`). Both `Authorization: Bearer` header and cookies accepted. Frontend never touches tokens — uses `GET /api/auth/me` for auth state. `auth.interceptor.ts` is a function-based interceptor (not class-based) that calls `next(req.clone({ withCredentials: true }))`.
- **Migrations**: `V{n}__{description}.sql` — never edit existing ones. `CREATE OR REPLACE FUNCTION update_updated_at_column()` trigger helper in V1. Currently **53 migrations applied (V1–V53, no gaps)** and **33 application tables**; the baseline is pinned by `MigrationSmokeTest`.
- **Error responses**: `ErrorResponse` record `{status, error, message, timestamp}` via `GlobalExceptionHandler`. Validation errors return a `Map` with `ErrorResponse` fields + `errors` key.
- **Anonymous browsing**: Public feed endpoints don't require auth. Anonymous posts require `is_anonymous=true` + row in `post_anonymous_map`. That table is NEVER joined in public queries.
- **Anonymity is fixed at publish (A-20)**: `PostService.updatePost()` rejects a changed `isAnonymous` with 400 unless the post is a `DRAFT`; only on a draft does it create/delete the `post_anonymous_map` row. The edit screen shows a published or scheduled post's identity read-only. Covered by `isolation/AnonymityLockContractTest`.
- **Anonymous content stays anonymous everywhere (H-01a, `docs/analysis/S_security.md`)**: `posts.user_id`/`comments.user_id` always hold the real author, so nothing another user can read may list, count, filter or notify by them for anonymous rows. Someone else's `GET /api/posts/user/{id}` is PUBLISHED + signed only (`findPublicByUserId`); `GET /api/users/{id}/comments` leaves out anonymous comments; public `postCount`/`commentCount` count signed, published items only (the owner's own profile counts everything); every comment on an anonymous post is anonymous, the post author's own included, and only the commenter sees that it is theirs (not the post author); notifications for an anonymous comment have `actor_id = null` and say "Someone …", with no block/mute filtering; block/mute/ban exclusions never apply to anonymous posts.
- **Who may see a post (H-01b)**: use `PostAccess` (`post/PostAccess.java`) for every read of and action on a post: `requireViewable` for detail and comment lists, `requireCanParticipate` for commenting, voting and saving (adds the active-ban check), `requireCommunityVisible` for a community feed. Rule: the author always; anyone else only PUBLISHED posts outside PRIVATE communities or in PRIVATE communities they belong to; hidden posts answer 400 "Post not found". Bans count until `expires_at` (`CommunityBanRepository.existsActive`). Email and 2FA status go to their owner only. Stored media URLs go through `storage/StoredMedia` (own download paths, 4 per post, known upload prefixes, server-made keys).
- **Sessions (H-01d)**: tokens are issued only by `AuthService.issueTokens(user)` (stores the refresh row, versioned claims). `SessionGuard` rejects an access token whose `ver` is not the user's `token_version` (HTTP filter and STOMP handshake). Refresh tokens are single use; a reused current-version one revokes every session. Logout revokes its refresh token; password change, password reset and `POST /api/auth/logout-all` bump the version. Auth endpoints are rate limited per IP (`AuthRateLimitFilter`) and failed logins per username (`RateLimiter`, `app.rate-limit.<name>.max/window-seconds`); 429 carries Retry-After. The test profile raises every limit; `RateLimitContractTest` sets its own.
- **Drafts are edited in place (W5-05)**: the composer keeps a draft's id after the first save and sends every later save and the publish as `PUT /api/posts/{id}`; never `POST` again for the same draft. While a post is a `DRAFT`, `updatePost()` applies `communityId` and `mediaUrls` (only when sent) and runs `checkCanPostIn()`, the same rule `createPost()` uses; on publish it honours `scheduledAt` and sets `createdAt` to now. Published and scheduled posts keep their community and media. Covered by `isolation/DraftLifecycleContractTest`.
- **Post validation (W5-14)**: `CreatePostRequest.title` carries `@NotBlank`/`@Size(max = 255)`; `PostService.checkPublishable()` rejects a blank body and a malformed or past `scheduledAt` whenever the request is not `saveAsDraft` (create and update). Messages use the composer's wording, and `GlobalExceptionHandler` puts the first field error in `message`, so clients show `message` as is. Covered by `isolation/PostValidationContractTest`.
- **Composer (W5-05)**: validate on submit with an inline message per field and focus on the first problem; show the server's `message` beside the actions (`role="alert"`); upload media on selection with per-file progress and Retry; guard the route with `unsavedChangesGuard` and autosave to `localStorage` under `vayam.composer.<userId>` (try/catch, offered back on return); list your communities first, mark restricted ones you cannot post in, offer the rest as "Join to post"; a schedule needs a date at least 5 minutes ahead, shows the time zone, and names the button "Schedule for Tue 4 Nov, 18:00".
- **Flyway only**: `ddl-auto: validate`. Never `create` or `update`.
- **CORS**: `CorsFilter` bean in `CorsConfig.java`. No `.cors()` in SecurityConfig (bean auto-registers anyway). No `@CrossOrigin` on controllers.
- **Logout**: `POST /api/auth/logout` clears HttpOnly cookies via `Max-Age=0`.
- **WebSocket (STOMP)**: Endpoint `/ws` with SockJS, prefixes `/topic`, `/queue`. Frontend uses `@stomp/stompjs`. **Auth (H-01c):** the session user comes from the HttpOnly `access_token` cookie at the handshake (`config/StompHandshakeAuth`); there is no token endpoint and no CONNECT header. `StompAuthChannelInterceptor` refuses CONNECT without a user, SUBSCRIBE outside `/user/queue/**` and your own `/topic/chat/{id}`, and SEND outside `/app/**`; it puts the user in the security context for `@MessageMapping`. Allowed origins = the CORS list. `WebSocketService` disconnects when the user signs out.
- **Relative timestamps**: `timeAgo()` from `core/time-ago.ts` — returns "just now", "2m ago", "5h ago", "1w ago", "2mo ago", "1y ago". No Angular `Date` pipe for relative display.
- **Edited post detection**: `updatedAt > createdAt + 1s`. Yellow **Edited** badge with "Edited 2h ago".
- **Comment `isAuthor`**: `CommentResponse` includes `boolean isAuthor` (per-request). Frontend shows delete button on hover.
- **Block idempotency**: `BlockService.block()` returns silently if already blocked. One-directional — feed filtering excludes blocked users' posts from **both** the global and community feeds (W1-05). Mutes work the same way.
- **Report column**: `reports` table uses `reported_user_id` (not `reported_id`). V16 migration.
- **`by-username` endpoint**: `GET /api/users/by-username/{username}` is `permitAll`. Principal extracted from `SecurityContextHolder` directly (no `@AuthenticationPrincipal` on `permitAll` endpoints).
- **No Lombok in new code**: New/changed services (BlockService, ReportService, FollowService rewrite, NotificationService) use explicit constructor injection.
- **Markdown**: `marked@14.1.4` library for rendering. `MarkdownEditorComponent` at `features/shared/markdown-editor/` with Write/Preview tabs, toolbar (B/I/Link/Code/Quote/Lists), exposes `cursorPos`, `insertAtCursorPos()`, `editorKeydown`, `focus()` for mention/GIF integration.
- **PostgreSQL types**: `notification_type` is a native enum (`FOLLOW`, `COMMENT`, `LIKE`, `MENTION`, `INVITE`, `ANSWER`, `ANSWER_ACCEPT`); V13 adds the implicit VARCHAR cast. `post_type` is **VARCHAR(50)** since V40 dropped the native enum; send the string value, not a `PGobject`.
- **Responsive design system**: `styles.css` is **light-first** — `:root` holds the light palette and scales (`--ink/--paper/--surface/--rule/--muted/--signal`, `--fs-*`, `--sp-*`, `--r-*`, `--shadow-overlay`, layout tokens, safe area), while `body.dark-theme` holds the derived dark values. `ThemeService.applyTheme()` toggles `dark-theme` (never `light-theme`); the pre-paint script in `index.html` mirrors it so a reload does not flash. Responsive type overrides were removed — the 8-step scale is fixed. Ultrawide cap at 1440px (900px container) and 1920px (1000px container). Touch targets 44px via `@media (pointer: coarse)` — applied to controls (`button`, `[role="button"]`, `select`, `.action-pill`, `.nav-tab`) and standalone links only; links inside prose (`p`, `li`, rendered Markdown bodies) keep their line height. No component CSS duplication — use `var(--*)` everywhere, never hardcoded values. **Token adoption: [`docs/PLAN.md`](docs/PLAN.md) §7.4** — W3-01 landed the scales, radii and shadow; W3-02 adopted `--fs-*` across every component stylesheet (no literal `font-size` remains); W3-03 adopted `--sp-*` for 754 spacing declarations and moved page widths onto `--container-*`; W3-04 put all 295 radius declarations on the three `--r-*` tokens, deleted the decorative shadows and left `--shadow-overlay` on overlays only; W3-05 moved all 243 static `style="…"` attributes into component classes; W3-06 extracted the shared post-card blocks and put every non-zero `gap` on `--sp-*`; W3-07 retired every legacy alias. **Colour tokens:** `--ink`, `--paper`, `--surface`, `--rule`, `--muted`, `--signal` (+ `--on-signal`, and the body-level derived `--signal-strong` / `--signal-wash` / `--signal-wash-strong`), neutrals `--hover`, `--scrim`, `--on-scrim`, state `--danger` / `--success` with `--*-surface`, `--*-strong`, `--on-danger`. `--signal` is the only chromatic colour: primary action, links, active nav, unread, focus ring; votes-down, flair, visibility and "edited" badges are neutral. `--bg-*`, `--text-*`, `--border-color`, `--accent-*`, `--primary*` and `--color-*` no longer exist — do not reintroduce them. Text on a solid `--signal` fill uses `--on-signal`; on `--danger`, `--on-danger`; on a `--success-strong` fill, `--paper`; over a scrim or photo, `--on-scrim`. Never write colour literals in component styles; the only exceptions are the user-selectable tag palette and `ThemeService`'s contrast helper.
- **Shared post-card stylesheet**: `.action-pill` (and its hover/active states plus the mobile action-bar layout), `.post-meta`, `.avatar-img`/`.avatar-initials` (shape and initials colours) and `.flair`/`.flair-icon`/`.flair--{job,achievement,project,general}` are defined once in `frontend/src/app/shared/styles/post-card.css`, loaded globally from `angular.json` (build and test). Components must not redeclare them; they keep only their deltas (avatar size, initials font size, `post-detail`'s different meta row), which win automatically because encapsulated rules out-rank the global ones.
- **No static inline styles**: templates never use `style="…"`; put the declarations in a component class (or `styles.css` when several components share it). `[style.prop]` bindings are allowed only for values that come from data at runtime, and there are exactly two kinds today: community tag colours (`community_tags.color`, in `community-detail`, `post-detail`, `create-post`) and the per-row `animation-delay` stagger in the `shared/components/*-skeleton` components. A class meant to override an encapsulated component rule (e.g. `.settings-input[_ngcontent-*]`, specificity 0,2,0) must out-rank it — see `.password-field input.password-input` in `styles.css`.
- **Typography**: two self-hosted families, loaded from `@fontsource-variable/*` in both `angular.json` `styles` arrays — never a Google Fonts `@import` or `<link>`. `--font-ui` (IBM Plex Sans) is the body default and covers chrome, labels, controls and meta; `--font-read` (Newsreader) is only for reading surfaces: `.post-content`, `.post-title` on post detail, `.question-body`, `.answer-body`, the question `h1` and `.md-preview-content`, set at `--fs-lg` / `--lh-read` (1.65). Labels are `--fs-label` (13px) at weight 600 in **sentence case**: no `text-transform: uppercase` anywhere except `.logo`, and no caps letter-spacing. Backend enums shown as labels (`postType`, roles, search result type) go through `SentenceCasePipe` (`core/sentence-case.pipe.ts`); single avatar initials use the Angular `uppercase` pipe.
- **UI copy**: sentence case for every label, button, heading and route title (proper nouns and acronyms keep their case: Vayam, Q&A, GIF, 2FA, GIPHY). One name per job: **Sign in / Sign up / Sign out** (never Login, Logout, Log out or Create account), "Create post", "Ask question". A link's text matches its destination's title ("Back to sign in", "Terms and conditions"). Errors read **"Could not <verb> <thing>."**, with "Try again." only when a retry helps; successes read **"<Thing> <past participle>."** (no "successfully"); every toast ends with a period; empty states invite without an exclamation mark.
- **No sideways scroll (A-21)**: `.main-content` keeps `min-width: 0`, and `body` sets `overflow-wrap: anywhere` so long user words and URLs wrap instead of widening a flex item; buttons, `select`, `.flair` and `.action-pill` opt back out to `normal`. Never fix overflow with `overflow-x: hidden` on `main`/`body`. A row of chips or tabs that cannot wrap scrolls in its own `overflow-x: auto` row with `flex-shrink: 0` children. Rendered Markdown tables are `display: block; overflow-x: auto` (`prose.css`). `e2e/overflow.spec.ts` enforces it in CI.
- **Menus and sheets**: action menus use `shared/components/action-sheet` (`<app-action-sheet [open] (dismissed)>`): a dropdown at ≥768px, a bottom sheet below (scrim and panel at z-index 1200/1201, above the tab bar at 1001; Cancel row; `--safe-bottom`; Escape, scrim, Cancel and the back gesture close it). Do not build another fixed-bottom menu. Guests are shown only actions that work signed out plus one "Sign in to …" item that carries `redirectUrl`.
- **Post lists use `<app-post-card>`** (`shared/components/post-card.component.ts`, W5-06) and every post's actions use `<app-post-action-bar>`; do not copy card or action markup into a page. The title link's `::after` is the card's hit area (no `(click)` on the card). Meta-row links carry `position: relative; z-index: 1`; the menu slot and the action bar come **after** the title in the DOM and are positioned **without** a `z-index`, because a stacking context there traps the phone sheet and overlays under later cards. Overlays a card opens live at the app root: the share-to-DM modal is `ShareService.openMessageShare()`, rendered by `app.component`. Previews are `plainPreview()` (`core/plain-preview.ts`), clamped to three lines. Lists append with a "Show more" button (`.show-more` in `post-card.css`), not Prev/Next.
- **Guest actions and sharing**: a guest's vote, save or follow calls `SignInService.require('<action>')` (`core/sign-in.service.ts`): on a phone it opens the shell's "Sign in to …" sheet, wider it goes to `/login?redirectUrl=<current url>`. Never `router.navigate(['/login'])` without `redirectUrl`. Login and register return through `safeRedirectUrl()`, which accepts same-origin paths only (other hosts, `//host` and `javascript:` fall back to `/feed`). Share uses `ShareService` (`core/share.service.ts`): `navigator.share` where it exists, Copy link otherwise. Guests never open `share-dm-modal` (its chat list needs an account); signed-in users get it with "Share to an app", "Copy link" and "Send in a message".
- **Safe areas**: `viewport-fit=cover` is on; anything fixed to the top pads `--safe-top`, anything fixed to the bottom pads `--safe-bottom` on top of its own height.
- **Styling `[innerHTML]` content**: emulated encapsulation never tags injected nodes, so a component rule like `.post-content h1` matches nothing. Rules for rendered Markdown live in the global `frontend/src/app/shared/styles/prose.css` (both `angular.json` `styles` arrays); components style only the container. Reading text is capped at `max-width: var(--measure)` (31.5em ≈ 70–73 characters).
- **Accent setting**: `ThemeService.applyAccent()` is the only writer of the accent. It sets `--signal`/`--on-signal` inline on `body`; the stored `#4a6cf7` (V36 default) means "theme signal". Use `contrastRatio()` / `textOn()` from `core/theme.service.ts` for any other user-chosen fill (tag chips).
- **Sidebar responsive**: `SidebarService` (core/sidebar.service.ts) with RxJS Subject for global open/close/toggle state. Sidebar uses `translateX(-100%)` overlay + backdrop at ≤1023px. Route-change (NavigationEnd), backdrop click, and Escape key close it. Hamburger button in header shown only ≤1023px.
- **Responsive breakpoints**: 0–767px mobile (full-width, stacked layout), 768–1023px tablet (partial adjustments), 1024px+ desktop (standard layout), 1440px+ ultrawide (wider container), 1920px+ (max container). All responsive CSS lives inline in component `styles: []` arrays.
- **`flex-wrap: wrap` pattern**: All flex container headers, meta lines, and action bars use `flex-wrap: wrap` to avoid horizontal overflow at any width.
- **`max-width: 100%` on media**: Global rule for `img, video, iframe, embed` prevents media overflow. Components additionally cap media preview heights on mobile (250px max in feed, reduced iframe heights in post detail).
- **Notification `actorId`**: V24 replaced `actor_username` column with `actor_id` (UUID FK to users). `actorUsername` is resolved at query time via `UserRepository.findById()`.
- **`String[]` → `TEXT[]` mapping**: `Post.mediaUrls` is `String[]` mapped to `TEXT[]` using Hibernate 6's native PostgreSQL array mapping.
- **Two-Factor Authentication**: Enabled under Settings -> Security using TOTP. If enabled, the login endpoint returns a temporary token (`tempToken`) and `requires2fa = true`. The user must submit the OTP code and `tempToken` to `/api/auth/login/verify` to complete authorization.
- **Email verification**: On registration, a verification email is sent asynchronously. Email change now creates a CHANGE_EMAIL token and requires verification via link click before the hash is updated. No email-verification flow existed before — V49 migration added `email` and `email_verified` columns + `email_verification_tokens` table.
- **Mute User**: One-directional silence of posts and notifications via `POST/DELETE /api/users/{userId}/mute`. Mutes prevent notification generation and hide posts from global/community feeds.
- **Accent Color**: Dynamic accent color customizer stored in `user_settings` and applied to the frontend's `--signal` token by `ThemeService.applyAccent()` (see *Accent setting* above).

---

## Commands

```bash
# Start services (PostgreSQL :5434 + MinIO :9000)
docker-compose up -d

# Backend (port 8080)
cd backend
$env:DB_USERNAME="community_user"; $env:DB_PASSWORD="community_pass"; $env:DB_URL="jdbc:postgresql://localhost:5434/community_db"; $env:JWT_SECRET="change-me-at-least-32-chars-long!"; $env:ENCRYPTION_SECRET="change-me-at-least-32-chars-long!"; $env:GIPHY_API_KEY=""; mvnw.cmd spring-boot:run

# Frontend (port 4200)
cd frontend
ng serve

# Build both
cd backend; mvnw.cmd package -DskipTests
cd frontend; ng build
```

## CI (GitHub Actions)

`.github/workflows/build.yml` runs on push/PR to `main`:
- **Backend** (`Backend` job): JDK 17 (temurin), `./mvnw verify --batch-mode` — JUnit 5 + MockMvc + Testcontainers PostgreSQL 16 (Docker is available on `ubuntu-latest`).
- **Frontend** (`Frontend` job): Node 24, `npm ci`, `npx ng test --watch=false --browsers=ChromeHeadless` (Chrome is preinstalled), `npx playwright test` (the A-21 overflow check at 360/768/1024 on a mocked API), `npx ng build`.

Both jobs are intended as required checks; branch protection is a repository setting, not part of the workflow. Test layout and conventions: [`backend/src/test/README.md`](backend/src/test/README.md) and [`frontend/README.md`](frontend/README.md).

**JWT_SECRET and ENCRYPTION_SECRET must each be ≥32 bytes** or JJWT throws `WeakKeyException`. GIPHY_API_KEY can be empty (GIF picker degrades gracefully).

## Production

Runbook (deploy, TLS, update, backup, restore, smoke test, drill record): [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md). Two deployments exist (SEC-25, H-03):

| Deployment | Frontend build | Cookies |
|---|---|---|
| Single origin: `docker-compose.prod.yml` (nginx serves the SPA and proxies `/api`, `/ws`) | `ng build --configuration production` → `environment.prod.ts` (`/api`, `/ws/websocket`) | `Secure; HttpOnly; SameSite=Lax` |
| Vercel (`frontend/vercel.json`) + Render API | `ng build --configuration production,render` → `environment.render.ts` (Render URLs) | `Secure; HttpOnly; SameSite=None` |

### Infrastructure (docker-compose.prod.yml, project `vayam-prod`)

| Service | Image | Role |
|---|---|---|
| `postgres` | postgres:16-alpine | Database, internal only |
| `minio` | `cgr.dev/chainguard/minio` (digest-pinned; MinIO's own images return 401) | Uploads and the backup copy, internal only; uid 65532, no shell/curl/mc |
| `minio-ready` | `cgr.dev/chainguard/minio-client` | One-shot `mc ready`; the API starts after it, because it checks its bucket only at startup |
| `mc` (profile `tools`) | `cgr.dev/chainguard/minio-client` | `mc` for backups and restores: `run --rm --no-deps -T mc …` |
| `backend` | `backend/Dockerfile` | Spring Boot API, internal; health check on a public read |
| `frontend` | `frontend/Dockerfile` | nginx: SPA + `/api`/`/ws` proxy + security headers; publishes `HTTP_PORT` (80). TLS terminates in front |

The project is `vayam-prod`, not `vayam`: the dev stack (`docker-compose.yml`) gets the checkout folder's name and declares the same volume names. Shell scripts and `mvnw` are LF in every checkout (`.gitattributes`).

### Environment variables (`.env`, template `.env.prod.example`)

| Variable | Required | Notes |
|---|---|---|
| `DOMAIN` | Yes | Public origin; CORS and email links |
| `DB_PASSWORD`, `JWT_SECRET`, `ENCRYPTION_SECRET`, `MINIO_ROOT_PASSWORD` | Yes | Per environment; JWT/encryption ≥32 bytes; MinIO credentials URL-safe (hex) for `mc` |
| `BREVO_API_KEY`, `BREVO_FROM_EMAIL` | For signups | Mail is the Brevo HTTP API. Blank: the API starts but every registration is refused (it needs the verification mail) and the message goes to the log |
| `MINIO_ROOT_USER`, `MINIO_REGION`, `HTTP_PORT`, `GIPHY_API_KEY` | No | `minioadmin`, `us-east-1`, `80`, empty |

The `MAIL_*` / `spring.mail` settings are not used by `EmailService`.

### Security notes

- `COOKIE_SECURE=true` and `COOKIE_SAME_SITE=Lax` in `docker-compose.prod.yml`; `COOKIE_SAME_SITE` blank keeps `None` for the cross-site Render deployment.
- `server.forward-headers-strategy: framework` (`application-prod.yml`); nginx forwards the outer proxy's `X-Forwarded-Proto`.
- nginx sends a full CSP: `script-src 'self'` plus the hashes of the built `index.html`'s inline code, computed at image build by `frontend/deploy/csp.mjs` (after HTML newline normalisation). Editing the pre-paint script needs no manual hash update.
- `EmailService` logs a message body (it holds a live verification or reset link) only when no Brevo key is set.
- Backups: `scripts/db-backup.sh` (dump + check + MinIO copy + retention), `scripts/db-restore.sh` (replaces the database). Uploads in MinIO are not backed up by them.
- CI's `Deployment smoke` job runs `scripts/deploy-smoke.sh` against the real stack.

### Local dev vs prod

| Concern | Dev (`docker compose up -d`) | Prod (`docker-compose.prod.yml`) |
|---|---|---|
| DB port | Exposed on 5434 | Internal only |
| MinIO ports | 9000 + 9001 exposed | Internal only |
| Backend | `mvnw spring-boot:run` | Container, env from `.env` |
| Frontend | `ng serve` (proxy.conf.json) | nginx container serving `dist/frontend/browser` |
| Cookies | `COOKIE_SECURE=false`, `SameSite=Lax` | `Secure`, `SameSite=Lax` |
| CORS origin | `http://localhost:4200` | `$DOMAIN` |

---

## API Gotchas

- `POST /api/auth/login` expects `username` (not `email`). `LoginRequest` validates `@NotBlank` on `username`.
- `POST /api/auth/register` accepts raw `email` + `acceptedTerms: true`, stores the raw address (for verification mail) **and** its SHA-256 hash (`email_hash`) for lookup, and sends the verification mail asynchronously.
- In PowerShell, inline `-d '{"key":"value"}'` mangles JSON. Use `-d "@file.json"`.
- `GET /api/auth/me` works with cookie OR `Authorization: Bearer`. Returns 401 if no principal.
- Docker Postgres on port **5434** (not 5432).
- `PUT /api/posts/{id}` accepts `CreatePostRequest` body including `isAnonymous` toggle.
- `CommentResponse` includes `isAuthor` boolean for delete button visibility.
- `GET /api/users/by-username/{username}` returns `isFollowing: null` when unauthenticated, `true/false` when authenticated.
- Block endpoints (`POST/DELETE /{userId}/block`) are idempotent and one-directional.
- Follow debug endpoint `POST /api/users/follow/{userId}` has been removed (duplicate of `POST /{userId}/follow`).
- Notification endpoints (`GET /`, `GET /unread-count`, `PUT /{id}/read`, `PUT /read-all`) all require auth.
- `GET /api/auth/verify-email?token=xxx` marks a `VERIFY_EMAIL` / `CHANGE_EMAIL` token used; `PUT /api/auth/email` only creates the token and mails the new address.
- `POST /api/auth/forgot-password` always returns 200 (prevents email enumeration). Sends reset link if email exists.
- `POST /api/auth/reset-password` accepts `{ token, newPassword }`. Token is single-use, expires after 1 hour.
- `POST /api/users/{id}/report` stores in `reported_user_id` column. Accepts `@NotBlank @Size(max=1000) String reason`.
- `PUT /api/auth/username` and `PUT /api/auth/email` require `currentPassword` + new value. Returns 401/403 on wrong password, 400 on validation/uniqueness failure.
- `DELETE /api/users/me` accepts `{password}`, re-checks it (401 on mismatch), returns **204**, and clears both auth cookies. It is an immediate hard delete (Q-F04): the seven non-cascading references are removed explicitly, conversations go for both participants, and MinIO objects are not deleted.
- Authenticated-but-not-owner writes are **403**; missing sessions are **401** with the standard `ErrorResponse` shape.

---

## Security Config (all auth here, no `@PreAuthorize`)

| Pattern | Access |
|---|---|
| `/api/auth/**`, `/ws/**`, `/api/anonymous/**` | permitAll |
| `GET /api/users/*/followers`, `*following`, `*follow-counts`, `*is-following` | permitAll |
| `GET /api/communities/**`, `GET /api/questions/**`, `GET /api/posts/**` | permitAll (reads only) |
| `GET /api/search` | permitAll |
| `GET /api/users/by-username/**`, `GET /api/users/*/projects` | permitAll |
| `GET /api/storage/download/**` | permitAll |
| `/api/admin/**` | hasRole(`ADMIN`) |
| `/api/notifications/**`, `/api/settings/**` | authenticated |
| `/api/users/**`, `/api/conversations/**`, `/api/gifs/**` | authenticated |
| All other requests | authenticated |

A missing session returns **401** through the `AuthenticationEntryPoint`; a signed-in user acting on someone else's resource gets **403** from `AccessDeniedException`. Public prefixes are **GET-only** — writes fall through to `authenticated()` (AUTH-11, W1-05).

---

## Repo Layout

| Backend package | Key contents |
|---|---|
| `auth/` | JWT filter, controller, service, token provider, principal record |
| `user/` | User + UserProfile entities, repos, DTOs, controller |
| `config/` | SecurityConfig, CorsConfig, WebSocketConfig, GlobalExceptionHandler |
| `post/` | CRUD, feed, anonymous, saves, upvotes, unified action bar |
| `comment/` | CRUD, nested replies, `isAuthor` logic |
| `notification/` | Notifications, real-time STOMP push |
| `follow/` | Follow/unfollow, lists, counts, block guard |
| `block/` | Idempotent block/unblock, feed filter |
| `report/` | Report creation |
| `community/` | CRUD, members, invites, roles (OWNER/ADMIN/MOD/MEMBER) |
| `dm/` | Conversations, messages, STOMP chat |
| `qna/` | Questions + answers |
| `project/` | Project CRUD |
| `search/` | Global GIN index search |
| `storage/` | MinIO upload/download/delete |
| `gif/` | GIPHY API integration (GIF picker) |
| `anon/` | Standalone anonymous sessions (`/api/anonymous/session`, `/me`, `/heartbeat`); not the anonymous-post model |

| Frontend feature | Route(s) | Auth |
|---|---|---|
| `auth/` | `/login`, `/register`, `/forgot-password`, `/reset-password`, `/verify-email` | Public |
| `legal/` | `/privacy-policy`, `/terms-and-conditions` | Public |
| `home/` | `/` (landing page, one link into `/feed`) | Public |
| `feed/` | `/feed` | Public (unknown routes redirect here) |
| `post/` | `/posts/new`, `/posts/:id`, `/posts/:id/edit` | Mixed |
| `drafts/` | `/drafts` | Required |
| `profile/` | `/profile`, `/u/:username` (`/profile/:username` redirects) | Mixed |
| `communities/` | `/communities`, `/communities/new`, `/communities/join/:code`, `/communities/:id`, `/c/:slug` | Mixed |
| `qna/` | `/questions`, `/questions/new`, `/questions/:id` | Mixed |
| `dm/` | `/dm`, `/dm/:id` | Required |
| `settings/` | `/settings` | Required |
| `admin/` | `/admin` | Required, `ADMIN` role |
| `search/` | `/search` | Public |
| `notification/` | Bell dropdown in header | Required |

| Migration | Tables |
|---|---|
| V1–V6 | users, pgcrypto, anonymous_identities, user_profiles, communities |
| V7–V9 | posts (post_type enum), post_anonymous_map, VARCHAR→enum cast |
| V10–V13 | comments, follows, notifications, notification_type cast |
| V14–V18 | DMs, blocks, reports, projects, search indexes |
| V19–V22 | comment_votes, actor_username on notifications, post_votes, media_urls |
| V23–V24 | parent_id on comments, actor_id replaces actor_username |
| V25–V27 | website/location on profiles, post_saves, user_settings |
| V28–V31 | community_rules/requests/invite_links, cover_url, community_bans, invite_notification_type |
| V32–V36 | moderation_log, scheduled_posts/pinning, totp_to_users, mutes_table, accent_color |
| V37 | `reports.reported_post_id` |
| V38 | seed the `the_og` user as `ADMIN` (data only) |
| V39 | `reports.status` (`OPEN` default) |
| V40 | drop the `post_type` native enum; column becomes `VARCHAR(50)` |
| V41 | `answers.status` (draft support) |
| V42 | `communities.slug` (unique, backfilled) |
| V43–V44 | `community_tags` + `posts.tag_id`, then `community_tags.color` |
| V45 | feed-performance indexes (`community_members.user_id`, vote/save lookups) |
| V46 | `questions` full-text GIN index |
| V47 | `qna_votes` (question/answer, ±1) |
| V48 | `user_settings.anonymous_browsing` |
| V49 | `users.email` + `users.email_verified`, `email_verification_tokens` |
| V50 | `notification_type` gains `ANSWER`, `ANSWER_ACCEPT` |
| V51 | `messages.is_deleted` + `messages.is_edited` |
| V52 | Data only: every comment on an anonymous post anonymous; actor and name removed from notifications about anonymous comments (H-01a) |
| V53 | `users.token_version`; `refresh_tokens` (one row per issued refresh token, by `jti`) for rotation, reuse detection and revocation (H-01d) |

---

## What NOT to Do

- No `@CrossOrigin` on controllers (CORS is central in `CorsConfig.java`)
- No stack traces in API responses (`GlobalExceptionHandler` catches all)
- No hardcoded secrets in `application.yml` — all values from env vars
- No `ddl-auto: create` or `update` (Flyway `validate` only)
- No `post_anonymous_map` joins in public feed queries
- No Angular Material (plain CSS only)
- No duplicate endpoints (debug routes removed)
- No `@PreAuthorize` or `@EnableMethodSecurity`
- No Angular `Date` pipe for timestamps — use `timeAgo()` from `core/time-ago.ts`
- No hardcoded width/height/spacing/color values in CSS — always use `var(--*)` CSS variables
- No `@Lob`/`TEXT` for report `reason` — use `VARCHAR(1000)` + `@Size(max=1000)`
- No two-directional block visibility (one-directional feed filter)

---

## Anchored Summary

### Goal
Complete mobile-first responsive overhaul, shared vote/save logic, real-time DM delivery, read receipts, message deletion, unread badge, N+1 fixes, STOMP auth, Q&A module features (delete/edit answers, edit questions, Markdown rendering, search/filter, voting), and fix anonymous browsing persist gap.

### Constraints & Preferences
- No `@PreAuthorize`, no Lombok, no field injection, DTOs as Records
- Soft delete only for messages (is_deleted boolean)
- (Superseded by H-01c, 2026-11-15: the socket is authenticated by the handshake cookie and `/api/auth/token` is removed.)
- Use existing marked integration pattern (getter + `[innerHTML]`) for Markdown
- Reuse VoteRequest DTO (`direction` field) — not a new `value` field
- Reuse vote toggle pattern: same value → delete (retract), different → update, none → insert
- timeAgo as class property binding, not Angular pipe

### Done
- **Phase 1 — Undo/Delete Logic Fix**: callback-based ToastService.showUndo(). 4 components.
- **Phase 2 — Correctness Fixes**: DM nav, storage upload env var, sidebar routerLink, 404→/feed.
- **Phase 3 — Shell & Navigation**: BottomNavComponent, responsive header/sidebar.
- **Phase 4 — Feed + Post Detail + Community + Profile + DM + Q&A Mobile CSS**: ≤768px media queries.
- **Phase 5 — Profile & DM & Q&A Overhaul**: Cover/avatar overlap, full-screen DM, sticky chat input.
- **Phase 6 — Shared Vote/Save Logic**: post-interaction.util.ts with optimisticToggleVote/save. 5 components.
- **AuthService Caching Fix**: 30s TTL cache, cleared on logout/401/login/register/verifyLogin.
- **Bug 1 (ProfileViewComponent)**: Already correct — no change.
- **Bug 2 (STOMP Auth)**: StompAuthChannelInterceptor + WebSocketConfig registration.
- **Real-time DM**: /api/auth/token endpoint, WebSocketService.subscribeToConversation() returns Observable, DmChatComponent subscription + dedupe + autoscroll.
- **Settings Audit**: the original report was deleted with `frontend/audit/`; W2-02 re-ran the audit in [`docs/analysis/F_settings.md`](docs/analysis/F_settings.md) (16 findings, SET-01…SET-16), and the open issues are tracked in [`TRACKER.md`](TRACKER.md) §6.
- **N+1 Fix (DM)**: getConversations() 81→4 queries. Batch participants, profiles, last messages via DISTINCT ON.
- **Read Receipts**: Bulk UPDATE messages SET read_at=NOW(). Frontend ✓✓ indicator.
- **Message Deletion**: V51 migration. DELETE endpoint sets is_deleted=true (sender only). `[Message deleted]` placeholder; edited flag in V51 too.
- **Unread Badge**: ConversationResponse.unreadCount. Batch GROUP BY query. DmListComponent red badge.
- **Q&A Phase 1 — Delete/Edit Answers**: confirm dialog, inline textarea, single edit mode.
- **Q&A Phase 2 — Edit Question**: UpdateQuestionRequest, QnaService.updateQuestion(), inline view/edit toggle.
- **Q&A Phase 3 — Markdown + Editor + timeAgo**: marked.parse() in question/answer bodies, MarkdownEditorComponent in AskQuestion, timeAgo everywhere.
- **Q&A Phase 4 — Search & Filter**: V46 GIN index, native full-text + unanswered queries, 300ms debounce search input, Newest/Unanswered filter tabs.
- **Q&A Phase 5 — Voting**: V47 qna_votes table, toggle/retract logic, batch vote loading (2 queries), self-vote 403, read-only count in list.
- **Fix 1 — Anonymous Browsing persist**: V48 migration, UserSettings.anonymousBrowsing, DTO field, settings toggle wired to PUT /api/settings with optimistic update + revert on error.
- **Fix 2 — Account section (username/email)**: Backend UpdateUsernameRequest/UpdateEmailRequest DTOs, changeUsername()/changeEmail() in AuthService with current-password reauth + uniqueness checks, PUT /api/auth/username and PUT /api/auth/email endpoints. Email changes create a `CHANGE_EMAIL` token and apply only after the link is clicked. Frontend "Account" nav tab with forms following changePassword() pattern (validation, error display, success toast).
- **OCI Production Deployment (partial)**: backend/Dockerfile, frontend/Dockerfile, frontend/nginx.conf, docker-compose.prod.yml, application-prod.yml, scripts/db-backup.sh, COOKIE_SECURE env var support in AuthController, CORS_ALLOWED_ORIGIN env var in CorsConfig. `scripts/deploy-oci.sh`, `scripts/nginx-ssl.conf` and `.github/workflows/deploy.yml` were never in the repo; H-03 (2026-11-16) dropped those references: deployment is `docker-compose.prod.yml` per [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md), TLS terminates in front of it, and CI smoke-tests the stack instead of deploying it.
- **Password visibility toggles (eye buttons)**: Custom SVGs added to all password inputs across login, register, reset password, and settings pages (both account & security settings).
- **Strong password validations**: Configured `@Pattern` validation checks on backend DTOs (`RegisterRequest`, `ChangePasswordRequest`, `ResetPasswordRequest`) and template-driven/reactive validations on frontend components using standard strong regex pattern (`^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&._#\-]).{8,100}$`).
- **Email verification**: V49 migration adds `email`/`email_verified` columns + `email_verification_tokens` table. `EmailService` sends async verification/password-reset emails via SMTP (Gmail-compatible). `AuthService.verifyEmail()` handles VERIFY_EMAIL + CHANGE_EMAIL tokens. `changeEmail()` creates verification token instead of immediate update. `forgotPassword()`/`resetPassword()` flow with 1hr expiry. Frontend `/verify-email`, `/forgot-password`, `/reset-password` pages. `spring.mail` env vars in docker-compose.prod.yml.
- **Account deletion (W2-05)**: `DELETE /api/users/me` with `{password}`, immediate hard delete per Q-F04. `UserService.deleteAccount()` clears the seven non-cascading references (communities owned, questions, answers, community invites, invite links, bans issued, moderation-log entries) and both participants' conversations before `userRepository.deleteById`. Returns **204** and clears both cookies through `AuthCookieService` (new; `AuthController` delegates to it). Settings has a **Danger Zone** requiring the exact username + current password. 4 backend contract tests + 3 settings specs.
- **Settings quality (W2-03/W2-04)**: five status tokens in both themes; all settings pairs pass AA. One shared 300 ms per-key debounce with a real revert to the last confirmed value, 11 switch labels, focus ring, `role="status"`, nav `aria-current`. Audit at `docs/analysis/F_settings.md`; SET-07 closed, SET-08 remains unscheduled.

### In Progress
(none)

### Blocked
(none)

### Known Issues
- Settings: 10 of 13 settings are never enforced — notification preferences and privacy switches are inert (F_settings SET-08, unscheduled)
- `no-elser` lint rule preferred — use early returns
