# Vayam — Development Plan

<!-- Single decision document: WHAT we are building and HOW.
     Sections are numbered because stories, the tracker and commits cite them.
     No open questions survive: gaps are settled by numbered assumptions in §3. -->

| | |
|---|---|
| **Product** | Vayam — a community platform for college students and developers (communities, posts incl. anonymous, Q&A, projects, DMs, notifications, search) |
| **Stack** | Angular 21 (standalone, strict TS, plain CSS; H-01e) · Spring Boot 4.1.2 (Java 17 source / 21 runtime, Maven; H-01f) · PostgreSQL 16 + Flyway + pgcrypto · MinIO · STOMP/WebSocket |
| **Data / source of truth** | PostgreSQL is the source of truth, built only by Flyway migrations **V1–V53** (33 tables; V52 is data-only, H-01a; V53 adds `refresh_tokens`, H-01d). Media lives in MinIO. No production data in the repo; no seed dataset yet. |
| **Open questions** | None blocking. Every gap is settled by an assumption in §3. |
| **Plan version** | v1.4 · 2026-11-03 — landing page audit `docs/analysis/L_landing.md`: no app chrome on `/` (A-22), story W5-16. v1.3 · 2026-11-02 — **Wave 5 (phone, tablet and core flows)** added after Wave 4 from the responsive audit `docs/analysis/R_responsive.md`; anonymity is fixed at publish (A-20). v1.2 · 2026-10-27 — audit P0 quality floor moved from Wave 2 into Phase 0 (P0-05…P0-08) |

### Document map

| File | Contents |
|---|---|
| `docs/PLAN.md` | This plan — scope, findings, assumptions, architecture, design, gates, delivery |
| `docs/plan/waves.md` | Backlog: Phase 0, Waves 1–5, hardening, with done-when and exit criteria |
| `docs/plan/api-catalogue.md` | Endpoint conventions + contract-test status; canonical detail in `docs/API.md` |
| `docs/plan/schema-usage.md` | Feature → table map, additive data rules, test-data setup |
| `docs/analysis/` | Analysis files (**[A] [B] …**), one per area; `_TEMPLATE_analysis.md` is the format |
| `docs/source/` | Frozen source inputs and their manifest (snapshot `75406ea`) |
| `frontend-audit.md` | Frontend design audit (2026-10-27): 18 findings, score 40/100, prioritized P0–P2 remediation; basis for §7.4 |
| `docs/analysis/L_landing.md` | Landing page and sidebar audit (2026-11-03): 9 findings (L-01…L-09), the "no sidebar on `/`" decision and the landing design; mockup at `docs/design/landing-mockup.html`; basis for A-22 and W5-16 |
| `docs/analysis/R_responsive.md` | Responsive and core-flow audit (2026-11-02): 31 findings (R-01…R-31) measured at 320–1440, navigation model, composer redesign; basis for Wave 5, A-19…A-21 and §7.3 |
| `.claude/skills/frontend-design/SKILL.md` | Design benchmark used by the audit (typography, color, layout, quality floor) |
| `AGENTS.md` | Code conventions, API gotchas, commands, production notes — authoritative for code |
| `docs/API.md`, `docs/AUTH.md` | Existing endpoint and auth reference (known to lag the code; see F4) |
| `docs/DATABASE.md`, `docs/database-schema.md` | Existing schema reference (known to lag V37–V51; see F1) |
| `docs/ARCHITECTURE.md`, `docs/SETUP.md`, `docs/CONTRIBUTING.md` | Existing architecture, setup and contribution docs |

---

## 1. What we are building

Vayam is a web community platform. Users register, build a profile, join or create communities, publish posts (optionally anonymous), comment and vote, follow/block/mute each other, ask and answer questions, showcase projects, search globally, receive realtime notifications and exchange direct messages.

**Roles**

| Role | What they can do |
|---|---|
| Guest | Browse the public feed, public profiles, communities, posts and Q&A; search; open login/register |
| Authenticated user | Everything a guest can do, plus create content, vote, save, follow, block, mute, report, DM, manage settings and 2FA |
| Community OWNER / MOD / MEMBER | Owner manages community and roles; mods moderate members/content; members participate |
| Admin | Admin dashboard (reports, content moderation, user lookup/mute) guarded by `adminGuard` |

**Implemented v1 surface** (verified against routes and migrations, not against the stale README): auth incl. refresh, email verification, password reset, 2FA, username/email change; profiles and settings; communities with roles, invites, rules, bans, tags and moderation log; posts with anonymous mapping, drafts, scheduled/pinned posts, votes, saves, media; nested comments with votes; follow, block, mute, report; notifications over STOMP; Q&A with votes, editing and accepted answers; DMs with realtime delivery, read receipts and soft delete; projects; global search; MinIO uploads; GIF picker; admin.

**Not in this phase**

| Item | Plug-in point later |
|---|---|
| End-to-end encrypted DMs | Messages are plaintext today (`dm/README.md`); add Web Crypto client encryption and keep ciphertext in `messages.body` |
| Dedicated notification history page | Bell dropdown + STOMP already exist; add a routed page reusing `NotificationService` |
| Native mobile apps | Responsive SPA is the current client; API is client-agnostic |
| i18n / multi-language content | UI copy is in component templates today; extract to a content layer first |
| Horizontal scale / multi-region | Modular monolith + single PostgreSQL; revisit only after performance budgets in H-02 |

---

## 2. What the documents tell us

| # | Finding | How we handle it |
|---|---|---|
| F1 | **Documentation drift.** README says V1–V36; `docs/database-schema.md` lists 15 of the **32** tables; the repo is at **V1–V51**. AGENTS.md repeats V36 while later describing V37–V49 features, so V50–V51 are not documented there at all. | `TRACKER.md` is authoritative for status. W2-01 reconciles counts and tables; until then no story may copy numbers from README/AGENTS. |
| F2 | **No automated tests.** Zero `*.spec.ts` and zero `*Test.java`; CI runs `verify -DskipTests` and `ng build`. | Wave 1 builds the harness, contract tests and the permission/isolation suite before any new feature work (A-08). |
| F3 | **Broken links.** README links `PROGRESS.md`; AGENTS links `frontend/audit/SETTINGS_AUDIT_REPORT.md`. Neither exists. | W2-01 fixes the links; W2-02 recreates the settings audit at the documented path. |
| F4 | **API docs lag the code.** `docs/API.md` predates email verification, password reset, username/email change, admin, drafts, QnA votes/edits and DM deletion. | W1-04 pins the auth subset with contract tests; W2-01 brings `docs/API.md` up to date. |
| F5 | **Feature surface exceeds the roadmap.** Admin, drafts, legal pages, anonymous browsing, email verification and QnA voting exist but are absent from README/DEVELOPMENT_PLAN. | Scope is the code, not the old roadmap (A-01). W2-01 updates the surface list. |
| F6 | **DM encryption claim.** README says “E2EE-ready”; `dm/README.md` says plaintext with E2EE planned; public-key endpoints exist. | Describe DMs as realtime but **not encrypted** (A-11). E2EE stays out of this phase. |
| F7 | **Deployment references are partially missing.** `docker-compose.prod.yml`, both Dockerfiles, `frontend/nginx.conf` and `application-prod.yml` exist; AGENTS also cites `scripts/deploy-oci.sh`, `scripts/nginx-ssl.conf` and `.github/workflows/deploy.yml`, which do not. | Prod compose is the deployment contract (A-12); H-03 verifies or removes the stale references. |
| F8 | **Settings audit issues are unresolved.** AGENTS records hardcoded light colors, no toggle debounce and no account deletion; the referenced audit report is missing. | W2-02 re-runs the audit; W2-03/04/05 close the three issues or log deferrals. **Closed in Wave 2:** audit at `docs/analysis/F_settings.md`; colours, debounce/accessibility and account deletion are fixed; SET-08 is explicitly deferred in `TRACKER.md` §6. |
| F9 | **Test data is undefined.** No seed script or fixture dataset; local users are registered by hand. | Tests use Testcontainers + per-test SQL fixtures (A-10); no global dev seed is added in this phase. |
| F10 | **Strong existing conventions.** AGENTS.md documents the non-obvious rules (cookie JWT, anonymous isolation, Flyway-only, DTO records, CSS tokens, no Lombok in new code). | AGENTS.md stays the code source of truth (A-02); this plan cites it rather than duplicating it. |
| F11 | **The frontend design system is declared but not wired.** The 2026-10-27 audit scores the UI **40/100**: `--fs-*` has **0 consumers** and `--sp-*` has **1**; 492 hardcoded font sizes, 780 lines / 845 declarations with a hardcoded `padding` or `margin` (417 single-value), 293 radius declarations across 12 numeric values and 243 inline styles. Two competing accent systems (`--accent-color` 89 uses, `--primary` 45 + `--primary-rgb` 29) mean the Settings picker recolors roughly half the UI. 23 `outline: none` and **0** `:focus-visible` make keyboard focus unusable; 43 uppercase labels, 54 decorative shadows, a 767/768 breakpoint split and a 1.12:1 elevation step complete the “template default” look. Two findings are blockers: **AUDIT F1** (unused tokens) and **AUDIT F9** (keyboard focus). | Adopt the **“Margin”** direction. The quality floor (focus, contrast, breakpoints, touch targets) is **Phase 0** work — stories **P0-05…P0-08** — because it contains both blockers and must land before feature work. Then **Wave 3** makes the token system real (type/spacing/radius/elevation/inline styles/one accent) and **Wave 4** adds identity (Newsreader + IBM Plex Sans, 70ch measure, `/` hero, copy, motion). See §7.4; source `frontend-audit.md`; assumptions A-14…A-18. |

---

## 3. Working assumptions (taken from the documents)

| ID | Topic | Assumption | Basis |
|---|---|---|---|
| A-01 | Baseline | The existing code is the v1 baseline; this plan does not schedule a rewrite. “Phase 9 complete” means feature-complete for v1, with quality work remaining. | README, DEVELOPMENT_PLAN.md, `app.routes.ts` |
| A-02 | Convention ownership | `AGENTS.md` governs code conventions; `CLAUDE.md` + this plan govern process and status. No rule is duplicated across them. | AGENTS.md, template R6 |
| A-03 | Schema | Schema **V1–V51** is the frozen baseline. Migrations are forward-only; no migration is edited or renumbered. | `backend/src/main/resources/db/migration/` |
| A-04 | Commit convention | Tracked stories use `W<wave>-<nn>: <title>` / `P0-nn` / `H-nn`; all other commits use conventional commits. | Template §workflow, docs/CONTRIBUTING.md |
| A-05 | Source freeze | `docs/source/` freezes the input docs by git snapshot `75406ea` + `MANIFEST.md`, not by copying them. The manifest is immutable; live docs may still be corrected in W2-01. | Template R1 adapted to an existing repo |
| A-06 | Canonical API/schema detail | `docs/API.md`, `docs/AUTH.md`, `docs/DATABASE.md` remain the detailed references. The plan catalogues track **status** and cross-reference them; they do not duplicate every field. | Template R6 (one home per fact) |
| A-07 | Doc truth | Where docs and code disagree, the code + migrations win until the doc is corrected under W2-01, and the disagreement is recorded in `TRACKER.md` §6. | F1–F4 |
| A-08 | Priority | No new feature work starts until Wave 1 (test foundation) is green; quality and documentation outrank new scope. | F2, F4 |
| A-09 | Backend testing | JUnit 5 + Spring Boot Test + MockMvc + Testcontainers PostgreSQL 16. No external API-test tool. | Standard Spring Boot 3.2 stack |
| A-10 | Test data | Testcontainers migrates a clean schema per suite; fixtures are SQL/Java builders scoped to the test. No global seed dataset in this phase. | F9 |
| A-11 | DM encryption | DMs are server-readable plaintext; E2EE is out of scope and must not be claimed in docs or UI. | `backend/.../dm/README.md` |
| A-12 | Deployment | `docker-compose.prod.yml` + Nginx frontend container is the supported production path. Missing OCI/deploy scripts are either recreated or removed in H-03. | `docker-compose.prod.yml`, Dockerfiles, F7 |
| A-13 | Frontend testing | Angular CLI default Karma + Jasmine. If CI cannot run a headless browser, switch that job to Playwright-driven Chromium rather than dropping the tests. | Angular 18 toolchain |
| A-14 | Design authority | `frontend-audit.md` + `.claude/skills/frontend-design/SKILL.md` govern visual direction. `AGENTS.md` still governs code mechanics; where the two touch CSS, the audit's token names and quality floor win. | `frontend-audit.md`, skill |
| A-15 | Visual direction | Adopt **“Margin”**: a reading-first publication layout where signed/anonymous authorship is a persistent, quiet second column and the chrome recedes. Writing (posts, answers, drafts, project write-ups) is the product's center of gravity. One bold moment only: the `/` hero. | `frontend-audit.md` §5 |
| A-16 | Target token set | Light-first `--paper` / `--ink` / `--surface` / `--rule` / `--muted` / `--signal`; one derived dark theme; Newsreader (or Source Serif 4) for reading + IBM Plex Sans for UI; 8-step type scale; 7-step spacing scale; exactly three radii; shadows only on true overlays. | `frontend-audit.md` §5 |
| A-17 | Design sequencing | AUDIT P0 quality floor lands in **Phase 0** (P0-05…P0-08) before the test foundation, because its two blockers (unused tokens, invisible focus) are correctness issues, not polish. P1 token migration in **Wave 3**; P2 identity in **Wave 4**. Every design story must preserve the existing responsive work, reduced-motion block, skeletons and error/empty states. | `frontend-audit.md` §6, §7 |
| A-18 | Accent customization | The Settings accent picker writes `--signal` (and a derived hover value), not `--primary` / `--accent-color`. Customization moves the whole UI or it is removed. | AUDIT F2, P1-6 |
| A-19 | Phone and tablet navigation | Below 768px a labelled tab bar (**Feed, Communities, Q&A, Messages, You**; guests get Feed, Communities, Q&A, Sign in) replaces the bottom-nav “Menu” tab, the header hamburger and the phone drawer. Search, notifications and create live in the header. 768–1023px uses a navigation rail; ≥1024px keeps the sidebar. Focused tasks (DM conversation, composer, auth pages) hide the tab bar. Overlays close on Escape and on the browser back gesture. | `R_responsive.md` §3, R-04, R-06, R-07 |
| A-20 | Anonymity is fixed at publish | Whether a post is signed or anonymous is chosen in the composer and **cannot change once the post is published or scheduled**. A draft may still change, because nobody has read it. `PUT /api/posts/{id}` rejects a change to `isAnonymous` on a non-draft post with 400; the edit screen shows the choice read-only. Decided by the owner 2026-11-02. | Owner decision; `R_responsive.md` R-28 |
| A-21 | Responsive authority | `docs/analysis/R_responsive.md` governs layout for phones and tablets the way `frontend-audit.md` governs the visual system: 0 horizontal overflow on the main routes at 320–1440, ≥16px form text, safe-area insets live (`viewport-fit=cover`), every fixed-bottom element clears the safe area and the tab bar. A Playwright overflow check enforces the first rule in CI (A-13 permits Playwright-driven Chromium). | `R_responsive.md` §0, §1, R-01, R-02, R-14 |
| A-22 | Landing page has no app chrome | `/` is in front of the app, not part of it: no sidebar, rail, tab bar, hamburger or header search at any width. The header carries the logo and Sign in; a footer carries the legal links and version the sidebar used to hold. The page is centred on the window and uses the Margin two-column layout (writing left, authorship in the margin). Every other route keeps the A-19 shell. Signed-in members opening `/` go to `/feed`, and the header logo points to `/feed` for them (Q-L01, **confirmed by the owner 2026-11-15**). Proposed 2026-11-03; built in W5-16. | `L_landing.md` §1, §4; L-01…L-09 |

---

## 4. Architecture

### 4.1 Principles

- **Modular monolith.** One Spring Boot deployable, packages per domain (`auth`, `user`, `community`, `post`, `comment`, `follow`, `notification`, `qna`, `dm`, `project`, `search`, `storage`, `block`, `mute`, `report`, `admin`, `email`, `anon`, `gif`).
- **Cookie-first auth.** HttpOnly `access_token` (15m) + `refresh_token` (7d); the frontend never stores tokens and asks `GET /api/auth/me` for auth state. `Authorization: Bearer` is also accepted.
- **Database is the contract.** Flyway owns the schema; JPA validates it. Native PostgreSQL enums with explicit VARCHAR casts where required.
- **Anonymous is a data-isolation problem, not a display flag.** `posts.is_anonymous` + `post_anonymous_map`; the map is never joined by public queries.
- **Realtime is additive.** REST is the source of truth; STOMP pushes notifications and DM messages.
- **Plain CSS design system.** One token layer in `frontend/src/styles.css` drives color, type, spacing, radius and elevation; no Angular Material, no hardcoded spacing/colors. The target system is §7.4 (currently declared but unused — AUDIT F1).

### 4.2 Component diagram

```mermaid
flowchart LR
  B[Browser<br/>Angular 18 SPA] -->|REST /api| A[Spring Boot API]
  B <-->|STOMP /ws| W[WebSocket handler]
  A -->|JPA| P[(PostgreSQL 16<br/>Flyway V1–V51)]
  A -->|S3 API| M[(MinIO)]
  A -->|SMTP| E[Email provider]
  A -->|HTTPS| G[GIPHY API]
  W --> P
```

### 4.3 Components

| Layer | Components |
|---|---|
| Frontend shell | `app-header`, `app-sidebar`, `bottom-nav`, toast container, auth interceptor, route guards, `ThemeService`, `SidebarService` |
| Frontend features | auth, feed, post, comment, communities, qna, dm, profile, project, notification, search, settings, admin, drafts, legal, anonymous, shared |
| Backend API | 21 controllers across 18 domain packages; `SecurityConfig`, `CorsConfig`, `GlobalExceptionHandler`, `WebSocketConfig`, `StompAuthChannelInterceptor` |
| Data | 32 tables, GIN full-text indexes, native enums, pgcrypto, triggers for `updated_at` |
| Storage | MinIO buckets for avatars and post media; presigned download URLs |

### 4.4 Key flows

**Anonymous post creation** — `POST /api/posts` with `isAnonymous=true` writes `posts.is_anonymous` and a `post_anonymous_map` row; responses anonymize the author unless the requester is the author. Editing toggles the map row in `PostService.updatePost()`.

**Login + 2FA** — `POST /api/auth/login` sets both cookies on success. When 2FA is enabled it returns `{ requires2fa: true, tempToken }`; `POST /api/auth/login/verify` completes the session. Refresh rotates the access cookie; logout clears both with `Max-Age=0`.

**Realtime DM** — the client connects to `/ws` with the JWT, subscribes to the conversation topic, and receives messages pushed by `ConversationController`; REST history remains authoritative, and duplicates are dropped client-side.

### 4.5 Environments

| Environment | How it runs |
|---|---|
| Local dev | `docker compose up -d` (Postgres :5434, MinIO :9000) + `mvnw spring-boot:run` + `ng serve` (proxy to :8080) |
| CI | GitHub Actions `build.yml`: JDK 17 Maven build and Node 20 Angular build. Wave 1 adds test jobs. |
| Production | `docker-compose.prod.yml`: Postgres, MinIO, backend container, Nginx frontend container; only 80/443 exposed; `COOKIE_SECURE=true`; secrets from `.env` |

### 4.6 Cost

Sized for a single small VM running the four containers plus object storage — **derived**: no paid service is required except optional GIPHY and SMTP. No autoscaling, CDN or managed database in this phase. Confirm the target budget before H-03.

### 4.7 Architecture decisions

| ADR | Decision | Why not the alternative |
|---|---|---|
| ADR-01 | Modular monolith, one deployable | Microservices add operational cost with no current scaling need |
| ADR-02 | JWT in HttpOnly cookies | `localStorage` tokens are exposed to XSS; cookies + same-origin Nginx remove the token from JS |
| ADR-03 | Flyway-only schema | `ddl-auto: update` hides drift and makes environments unreproducible |
| ADR-04 | Anonymous mapping table, never joined publicly | A boolean alone cannot resolve the author safely for edits/deletes |
| ADR-05 | Plain CSS tokens, no component library | The visual system is already tokenised; Material would add weight and override work |
| ADR-06 | Docs-first memory (`TRACKER.md` + this plan) | Chat history is not durable; stale docs are the observed failure mode (F1–F4) |

---

## 5. Tech stack and repository

| Layer | Choice |
|---|---|
| Frontend | Angular 21 standalone components (since H-01e), strict TS, inline templates/styles, RxJS services, function guards/interceptor |
| Backend | Spring Boot 4.1.2 (since H-01f; Jackson 3, Hibernate 7, Security 7), Spring Security, Spring Data JPA, Bean Validation, Java 17 source / 21 runtime, Maven wrapper |
| Database | PostgreSQL 16, Flyway, pgcrypto, native enums, GIN indexes |
| Realtime | STOMP over WebSocket with SockJS, `/topic` + `/queue`, JWT channel interceptor |
| Storage | MinIO (S3-compatible) |
| Email | Spring Mail / SMTP (Gmail-compatible), async sending |
| CI/CD | GitHub Actions build; production via Docker Compose |

```text
vayam/
├── backend/            Spring Boot API, Dockerfile, src/main/resources/db/migration (V1–V51)
├── frontend/           Angular SPA, Dockerfile, nginx.conf
├── docs/               existing reference docs + this plan system
│   ├── analysis/       analysis files and template
│   ├── plan/           waves, api-catalogue, schema-usage
│   └── source/         frozen-source manifest
├── scripts/            db-backup.sh
├── .github/workflows/  build.yml
├── docker-compose.yml / docker-compose.prod.yml
├── AGENTS.md           code conventions (authoritative)
├── CLAUDE.md           process entry point
└── TRACKER.md          live status
```

---

## 6. Backend design

### 6.1 Modules

| Package | Responsibility |
|---|---|
| `auth` | Register/login/refresh/logout, 2FA, password reset, email verification, username/email change, JWT filter and token provider |
| `user` | Users, profiles, settings, follow counts, public profile lookup, blocks/mutes/reports entry points |
| `community` | CRUD, members, roles, invites, join requests, rules, bans, tags, moderation log |
| `post` | CRUD, global/community feeds, anonymous mapping, saves, votes, drafts, scheduled/pinned posts, media |
| `comment` | Nested comments, pagination, `isAuthor`, votes |
| `follow` / `block` / `mute` / `report` | Social graph and safety primitives |
| `notification` | Persistence + STOMP push; `actorId` resolved to username at query time |
| `qna` | Questions, answers, votes, accepted answer, full-text search |
| `dm` | Conversations, participants, messages, read receipts, soft delete, STOMP chat |
| `project` | Per-user project portfolio |
| `search` | Global GIN-backed search across posts, communities, users, questions |
| `storage` | MinIO upload/download/delete and presigned URLs |
| `email` | Async verification and password-reset mail |
| `admin` | Admin dashboard endpoints |

### 6.2 API conventions

- Base path `/api`; JSON bodies; `ErrorResponse` = `{status, error, message, timestamp}` via `GlobalExceptionHandler`; validation adds an `errors` map.
- `GET /api/auth/me` is the auth probe. Both the cookie and `Authorization: Bearer` are accepted.
- Pagination is page/size on feed, comments and messages; no cursor API in this phase.
- Permissions live in `SecurityConfig` (`permitAll` for public reads, `authenticated` for writes); no method-level security.
- Detailed endpoint list: `docs/API.md`. Contract status: `docs/plan/api-catalogue.md`.

### 6.3 Auth and permissions

HttpOnly cookies (`access_token` 15m, `refresh_token` 7d), BCrypt passwords, SHA-256 email lookup + raw email for verification, TOTP 2FA, single-use reset tokens (1h), verification tokens for new/changed email. Anonymous browsing is a setting; public reads do not require a principal. Community roles and admin are checked in services/guards, not annotations.

### 6.4 Content and anonymity rules

- `post_anonymous_map` is written/removed only by `PostService`; never joined in public feed/detail queries.
- A post's anonymity is fixed once it is published or scheduled (A-20); only drafts may switch between signed and anonymous.
- `Post.mediaUrls` maps `String[]` → PostgreSQL `TEXT[]`.
- Edits set `updatedAt`; UI treats `updatedAt > createdAt + 1s` as edited.
- Reports store `reported_user_id` and a `VARCHAR(1000)` reason.
- Blocks and mutes are one-directional; feed filtering excludes blocked/muted authors from the global and community feeds.

### 6.5 Realtime

`/ws` (SockJS), STOMP CONNECT carries the JWT; `StompAuthChannelInterceptor` validates it. `/user/queue/notifications` for notifications, `/topic/chat/{conversationId}` for messages. REST remains authoritative for history.

### 6.6 Files, mail, jobs

Avatars and post media go to MinIO; only URLs/keys are stored in PostgreSQL. Verification/reset mail is sent asynchronously; a mail failure must not roll back registration. No dedicated job scheduler is in scope; scheduled posts are a persisted state, not a background worker.

---

## 7. Frontend design

### 7.1 Shell and routes

Sticky header (search, notifications, user menu, hamburger ≤1023px), overlay sidebar with backdrop, bottom navigation on mobile, toast container. The landing page `/` uses none of this shell (A-22, W5-16): logo + Sign in header, footer, no sidebar/rail/tab bar. Routes: `/` (landing page, W4-03; redesign in `docs/analysis/L_landing.md` §4), `/feed`, `/login`, `/register`, `/forgot-password`, `/reset-password`, `/verify-email`, `/privacy-policy`, `/terms-and-conditions`, `/profile`, `/u/:username`, `/settings`, `/communities`, `/communities/new`, `/communities/:id`, `/communities/join/:code`, `/c/:slug`, `/questions`, `/questions/new`, `/questions/:id`, `/posts/new`, `/posts/:id`, `/posts/:id/edit`, `/dm`, `/dm/:id`, `/admin`, `/drafts`, `/search`, `** → /feed`.

### 7.2 Patterns

- Standalone components, function-based `authGuard`/`adminGuard`, `auth.interceptor.ts` with `withCredentials: true`.
- Services in `core/` own HTTP and state (`AuthService` with a 30s TTL cache, `NotificationService`, `DmService`, `WebSocketService`).
- Shared interaction logic in `core/post-interaction.util.ts` (optimistic vote/save toggle).
- Markdown via `marked@14.1.4` through `MarkdownEditorComponent` (Write/Preview, toolbar, mention/GIF hooks).
- Relative times via `timeAgo()`; never Angular's `Date` pipe.
- Inline templates/styles per component; no Angular Material.

### 7.3 Responsive and accessibility

**Responsive audit (2026-11-02, `R_responsive.md`):** four page types overflow at 320–414px (community header tabs, questions list, Markdown tables (which still overflow at 1024px) and profile at 320px), dragging the fixed header and bottom nav off-screen. `viewport-fit=cover` is missing, so safe-area insets are inert. The phone sheet renders under the bottom nav. The phone drawer cannot be dismissed by Escape or a close control. DM chat is sized with `100vh`. The composer fails silently and duplicates drafts. Wave 5 fixes these under A-19…A-21.


Breakpoints: 0–767 mobile, 768–1023 tablet, 1024+ desktop, 1440+/1920+ container caps. Tokens for spacing/type/safe areas; 44px touch targets under `pointer: coarse`; all flex headers wrap; media capped at `max-width: 100%`. Accessibility target: keyboard-operable dialogs/menus, labelled inputs, visible focus, contrast checked at 375/768/1024/1440 (H-02).

**Audit corrections (AUDIT F9/F10/F12):** replace the 23 `outline: none` rules with one global `:focus-visible` ring; collapse the `767/768` and `479/480` pairs to one boundary each; scope the 44px rule to navigation, `[role=button]`, `.action-pill` and standalone links so inline `p a` links keep their line height. Light theme must pass AA (AUDIT F12) — before P0-06 the light accent was 4.13:1 and light muted 4.47:1; P0-06 closed both.

### 7.4 Design direction — “Margin” (adopted 2026-10-27)

Source: [`frontend-audit.md`](../frontend-audit.md) · benchmark: [`.claude/skills/frontend-design/SKILL.md`](../.claude/skills/frontend-design/SKILL.md).

**Thesis.** Vayam's subject is written argument: posts, answers, drafts, project write-ups. The same text can be signed or anonymous. Design for *reading*, not for a card feed. The interface recedes; the writing and the authorship signal carry the identity. The current UI is a generic dashboard shell with a token system that nothing consumes (AUDIT F1).

**Color — six values, one signal (light-first).**

| Token | Value | Role |
|---|---|---|
| `--ink` | `#121814` | Primary text; dark-canvas base when inverted (green-tinted, not flat black) |
| `--paper` | `#F1F2EE` | Default surface — cool bone, **not** warm cream |
| `--surface` | `#FBFBF8` | Raised surfaces; 1.08:1 on paper, so separation comes from the 1px rule (a lighter surface cannot exceed 1.12:1) |
| `--rule` | `#C7C6BC` | Hairlines at 1.53:1 on paper / 1.66:1 on surface; quiet by design and paired with spacing (kept 2026-10-27) |
| `--muted` | `#5D6660` | Secondary text; AA on paper and surface |
| `--signal` | `#B3123C` | The only chromatic event: primary action, active nav, unread, focus ring |

Keep exactly one semantic pair for state: `--danger` / `--success`. Delete `--primary`, `--primary-rgb`, `--accent-color`, `--accent-hover` and the `--color-*` duplicates. Dark is derived by inverting `ink`/`paper` and keeping `--signal` at ≥4.5:1. The Settings accent picker drives `--signal` (A-18).

**Type — two families, clearly distinct.**

| Role | Face | Setting |
|---|---|---|
| Reading: post bodies, answers, article headings | **Newsreader** (fallback: Source Serif 4) | `1.125rem / 1.65`, max **70ch** |
| UI: chrome, labels, controls, meta | **IBM Plex Sans** | labels `0.8125rem / 600`, sentence case |

Scale: `12 / 14 / 16 / 18 / 24 / 32 / 40 / 56` (`--fs-xs` … `--fs-4xl`). Retire ALL CAPS for labels entirely; caps survive only in the logo mark. Self-host or preconnect the fonts — no render-blocking `@import` (AUDIT F18).

**Structure.**

- **Radius:** exactly three — `--r-flat: 0` (rules, media, code), `--r-soft: 6px` (inputs, chips), `--r-round: 999px` (avatars, pills). No 8/10/12/16/20/24 values.
- **Spacing:** wire the existing scale and add `--sp-3xl`: `4 / 8 / 16 / 24 / 32 / 40 / 64`. Delete the 780 lines / 845 declarations that contain a hardcoded padding or margin (417 are single-value).
- **Elevation:** no decorative shadows. Separation is `--surface` on `--paper` plus a 1px `--rule`. Shadows only on true overlays (dropdown, modal, toast): `0 8px 24px rgba(18,24,20,.12)`.
- **Layout:** feed measure **70ch** via `--container-feed` (680px, already declared and unused); post detail stays ~73ch; ultrawide caps stay.
- **Motion:** keep the existing restraint and the global `prefers-reduced-motion` block. Add no entrance animations. Fix `.post-item:hover` so padding/margin do not reflow; replace `transition: all` with explicit properties.
- **Chrome:** no gradient washes (`linear-gradient(…, #6c5ce7)`), no second accent, no card-kit uniformity, no all-caps eyebrows.

**Quality floor (build requirement, not polish).**

1. Every interactive element shows a `:focus-visible` ring using `--signal`; tab order verified through header → nav → feed → actions → bottom nav.
2. Text contrast ≥ 4.5:1 (≥ 3:1 for large text) in both themes; hover never reduces contrast.
3. Line length < 80ch for reading surfaces.
4. 44px targets on touch **controls**, not inline paragraph links.
5. Reduced motion respected; no layout-shifting hover.
6. No static inline styles; dynamic values are the only exception.

**Sequencing (A-17).**

| Audit priority | Stories | Outcome |
|---|---|---|
| **P0 quality floor** | P0-05…P0-08 (Phase 0) | Focus, contrast, one breakpoint pair, scoped touch targets |
| **P1 make the system real** | W3-01…W3-07 | Token layer wired; 3 radii; overlay-only shadows; no inline styles; one accent |
| **P2 identity** | W4-01…W4-05 | Newsreader + IBM Plex Sans; sentence-case labels; 70ch feed; `/` hero; copy and motion cleanup |

**Keep — do not regress (AUDIT §7):** safe-area insets, the `pointer: coarse` intent, ultrawide container caps, `flex-wrap` on meta/action bars, the `max-width: 100%` media guard, the global `prefers-reduced-motion` block, skeletons on the feed, specific error/empty states, and the absence of entrance animations, numbered markers, eyebrow labels and Angular Material.

**Anti-goals:** no new feature scope in these waves; do not “finish” the near-black/hairline/zero-radius look (it is itself a template tell); do not add a second bold gesture — the `/` hero is the entire boldness budget.

---

## 8. Data plan

- **Schema:** 32 tables across V1–V51. Identity (`users`, `user_profiles`, `user_settings`, `anonymous_identities`, `email_verification_tokens`), communities (`communities`, `community_members`, `community_invites`, `community_invite_links`, `community_join_requests`, `community_rules`, `community_bans`, `community_tags`, `moderation_log`), content (`posts`, `post_anonymous_map`, `comments`, `post_votes`, `comment_votes`, `post_saves`), social (`follows`, `blocks`, `mutes`, `reports`, `notifications`), Q&A (`questions`, `answers`, `qna_votes`), messaging (`conversations`, `conversation_participants`, `messages`), projects (`projects`).
- **Migrations:** `V{n}__{description}.sql`, forward-only. Never edit an applied file. `ddl-auto: validate`; `CREATE OR REPLACE FUNCTION update_updated_at_column()` is the shared trigger helper.
- **Additive rule:** new tables/columns need a migration, an entry in `docs/DATABASE.md` + `docs/database-schema.md`, a row in `schema-usage.md`, and a clean-DB migration test.
- **Test data (A-10):** Testcontainers PostgreSQL per suite, Flyway from empty, SQL/Java fixtures per test. No global seed. Local manual users are created through `/register`.
- **Retention/backup:** `scripts/db-backup.sh` (pg_dump → local + MinIO). Restore is verified in H-03.

Detailed ERD and columns: `docs/DATABASE.md`. Feature → table map: `docs/plan/schema-usage.md`.

---

## 9. Security

| Risk | Control |
|---|---|
| Token theft via XSS | HttpOnly cookies; no token in JS/localStorage; same-origin Nginx in prod |
| Password compromise | BCrypt, strong-password regex, optional TOTP 2FA, single-use reset tokens (1h) |
| Email enumeration | Forgot-password always returns 200; identical response shape |
| Anonymous author leak | `post_anonymous_map` never joined in public queries; author-only resolution |
| IDOR / cross-user access | Principal checks in services; permission/isolation suite (W1-05) blocks merges |
| CSRF | Same-site cookies + same-origin deployment; CORS restricted to the configured origin |
| Secret leakage | All secrets from env vars; no stack traces in responses |
| Abuse | Block/mute/report, community bans, moderation log, admin review |
| File upload abuse | MinIO keys server-generated; size/type checks in `storage` |
| Dependency risk | `npm audit` / Maven checks in H-01 |

---

## 10. Testing and quality gates

| Level | Scope | Current state | Gate |
|---|---|---|---|
| Static | Backend compile, Angular strict build | Exists | Must pass |
| Unit | Rules/services/utilities | **None** | Must pass from W1-01/02 |
| Integration | Real PostgreSQL via Testcontainers, Flyway from empty | **None** | Must pass |
| Contract | Auth first, then endpoints touched by a story | **None** | Must pass |
| **Permission / isolation** | Cross-user reads/writes, anonymous mapping, DM participation | **None** | **Blocks merge** (W1-05) |
| E2E | Happy path + key negatives per screen | **None** | Pass once harness exists |
| Migration | Empty DB → V51; fixtures load | **None** | Must pass (W1-01) |
| Responsive | 0 horizontal overflow on the main routes at 360/768/1024 (Playwright, mocked API); safe areas; ≥16px inputs | Manual measurements in `R_responsive.md` §1 | Must pass from W5-02 |
| Accessibility | 375/768/1024/1440, keyboard, visible focus, AA contrast | Manual only; audit found 0 `:focus-visible` (AUDIT F9) | Must pass from P0-05; re-checked in H-02 |
| Design-system QA | Token adoption, ≤3 radii, overlay-only shadows, no uppercase labels, no static inline styles | Audit baseline: 40/100 (F11) | Gates at Phase 0 exit, Wave 3 and Wave 4 |
| Performance | Feed query counts, Lighthouse budgets | Not measured | H-02 |
| **Wave gate** | Full suite over Phase 0 + all earlier waves, then exit criteria | Not yet applicable | **Blocks the next wave** |

Per story: add the tests its Definition of Done names, then run the fast suite for everything built so far. Never weaken or delete a test to get green; two failures in a row means stop and report.

---

## 11. Delivery plan

**Team:** one developer + AI sessions. **Cadence:** one story per commit, one wave per demonstrable milestone.

```mermaid
gantt
  dateFormat  YYYY-MM-DD
  axisFormat  %b %d
  section Phase 0
  Docs + quality floor         :p0, 2026-10-27, 7d
  section Wave 1
  Test foundation             :w1, after p0, 10d
  section Wave 2
  Docs + settings             :w2, after w1, 10d
  section Wave 3
  Design system               :w3, after w2, 15d
  section Wave 4
  Visual identity             :w4, after w3, 10d
  section Wave 5
  Phone, tablet, core flows   :w5, after w4, 30d
  section Hardening
  Security/perf/deploy        :h, after w5, 7d
```

| Wave | Scope | Exit criteria |
|---|---|---|
| **Phase 0** | Bootstrap this documentation system; review plan; agree analysis areas; write analysis A; land the audit quality floor (AUDIT P0: focus, contrast, breakpoints, touch targets) | Baseline committed; PLAN findings/assumptions confirmed; analysis format agreed; P0-05…P0-08 green with a keyboard pass recorded |
| **Wave 1** | Backend/frontend test harness, CI test jobs, auth contract tests, permission/isolation suite | `mvnw test` + `ng test` run in CI; isolation suite green and blocking |
| **Wave 2** | Documentation truth pass; settings audit, color tokens, toggle debounce, account deletion | Docs match V1–V51 and the real routes; settings issues closed or deferred in `TRACKER.md`; account deletion tested end to end |
| **Wave 3** | Make the design system real (AUDIT P1): type/spacing/radius/elevation tokens, inline-style removal, shared CSS, one accent | 0 unused `--fs`/`--sp`; ≤3 radii; no decorative shadows; no static inline styles; duplicated blocks extracted; one accent token |
| **Wave 4** | Visual identity (AUDIT P2): Newsreader + IBM Plex Sans, sentence-case labels, 70ch measure, `/` hero, copy and motion cleanup | Two typefaces; 0 uppercase labels outside the logo; 70ch feed; `/` hero shipped; copy audit clean; no hover reflow |
| **Wave 5** | Phone, tablet and core flows (`R_responsive.md`): anonymity fixed at publish, no sideways scroll, safe areas and one sheet primitive, sign-in return and share, composer correctness and redesign, one post card, tab bar/rail navigation, focused-task shells, phone density, comments on phones, feed type filter, overlays and settings, server-side post validation, large-screen context column | Overflow check green in CI at 360/768/1024; no phone drawer and labelled tabs; every overlay closes on Escape and back; composer never fails silently and never duplicates a draft; login honours `redirectUrl`; anonymity change on a published post rejected by a contract test; keyboard and touch pass at 375/768/1024/1440 recorded |
| **Hardening** | Security sweep, performance/a11y/design regression, deployment + backup verification | H-01…H-03 ticked with evidence; wave gate row green |

**Definition of Done (every story):** scoped to one story; tests named by PLAN §10 added and passing; no weakened tests; docs/catalogues updated; `TRACKER.md` ticked; one commit with the story ID; no known regression. Design stories additionally preserve the responsive work, reduced motion, skeletons and error/empty states, and must not increase the hardcoded-value counts measured by the audit appendix.

**Commit convention:** `<story ID>: <title>` (for example `P0-05: focus floor`); `Wave <n> complete` + tag `wave-<n>-done` after a green gate. Other work follows `docs/CONTRIBUTING.md`.

**Deviation policy:** every divergence from this plan is recorded in `TRACKER.md` §4 with date, what the plan said, what was done and why. The plan is not silently rewritten.
