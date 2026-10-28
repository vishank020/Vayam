# Vayam — Community Platform

A platform for college students and developers to connect, create communities, share projects, post anonymously, and message securely.

**Status (2026-10-28):** Waves 1 and 2 complete; Wave 3 (design-system token adoption) is in progress with **W3-01 token layer**, **W3-02 type scale** and **W3-03 spacing** landed. **52 backend tests** and **34 frontend specs** run in CI. The schema is **V1–V51 (32 tables)**. See [`TRACKER.md`](TRACKER.md) for the authoritative story status.

---

## Features

### Backend

| Component | Details |
|-----------|---------|
| Auth | Register/login/refresh/logout with HttpOnly JWT cookies; BCrypt passwords; email verification + change; password reset; TOTP 2FA |
| Users & safety | Profiles, avatars/cover, follow, block, mute, report, account settings |
| Communities | CRUD, OWNER/MOD/ADMIN roles, invites, invite links, join requests, rules, bans, tags, moderation log, analytics |
| Posts | Global/community feeds, drafts, scheduled/pinned posts, anonymous posts (`post_anonymous_map`), media, votes, saves, reports |
| Comments | Nested replies, anonymous comments, votes, author-only edit/delete |
| Q&A | Questions + answers, drafts, edit/delete, accept answer, votes, full-text search/filter |
| Notifications | Follow/comment/like/mention/invite/answer types, unread count, STOMP push |
| DMs | Conversations, participant-only messaging, read receipts, unread badge, edit/soft delete, STOMP chat |
| Projects | Per-user portfolio CRUD |
| Search | PostgreSQL GIN full-text across posts, communities and users |
| Storage | MinIO upload/download/presigned URLs/delete |
| GIF picker | GIPHY API integration with graceful degradation |
| Admin | Report queue, report resolution, post/comment removal, user mute, user search |
| Anonymous sessions | `anonymous_identities` scaffold + session/heartbeat endpoints |

### Frontend

| Route | Details |
|-------|---------|
| `/login`, `/register` | Username/email/password; password visibility toggles; strong-password validation |
| `/forgot-password`, `/reset-password` | Email reset link (1-hour single-use token) |
| `/verify-email` | Marks `VERIFY_EMAIL` / `CHANGE_EMAIL` tokens used |
| `/feed` | Paginated feed, relative timestamps, edited badge, post types, vote/save |
| `/posts/new`, `/posts/:id`, `/posts/:id/edit` | Markdown editor, media, community, anonymous toggle, drafts |
| `/drafts` | Draft and scheduled posts |
| `/profile`, `/u/:username` | Own profile editing; public profile with follow/block/report; tabs for posts/comments/saved/upvoted |
| `/settings` | Appearance, notifications, privacy, security (2FA), account (username/email/password) |
| `/communities`, `/communities/new`, `/communities/join/:code`, `/communities/:id`, `/c/:slug` | List/detail/create/join, invites, rules, moderation |
| `/questions`, `/questions/new`, `/questions/:id` | Ask/list/detail, Markdown, search/filter, voting, accept answer |
| `/dm`, `/dm/:id` | Conversation list + real-time chat |
| `/admin` | `ADMIN`-only report/moderation console |
| `/search` | Global search with type filter |
| `/privacy-policy`, `/terms-and-conditions` | Legal pages |
| `/` | Redirects to `/feed`; unknown routes also redirect to `/feed` |

### Database — 51 Flyway migrations, 32 tables

| Migrations | What they add |
|------------|---------------|
| V1–V6 | `users`, pgcrypto, `anonymous_identities`, `user_profiles`, `communities`, drop legacy profile columns |
| V7–V13 | `posts`, `post_anonymous_map`, `comments`, `follows`, `notifications` (native enum + cast) |
| V14–V18 | DMs, `blocks`, `reports`, `projects`, search indexes |
| V19–V24 | Comment/post votes, media URLs, notification actor (`actor_id`), nested comments |
| V25–V31 | Profile website/location, saves, settings, community rules/join requests/invite links, cover, bans, invite notifications |
| V32–V36 | Moderation log, scheduled/pinned posts, TOTP, mutes, accent color |
| V37–V44 | Reported post, admin seed, report status, `post_type` → VARCHAR, answer status, community slug, tags |
| V45–V51 | Feed/search indexes, Q&A votes, anonymous browsing, email verification, Q&A notification types, message edit/delete flags |

Full schema: [`docs/DATABASE.md`](docs/DATABASE.md) and [`docs/database-schema.md`](docs/database-schema.md).

---

## Testing

| Suite | Command | What it covers |
|-------|---------|----------------|
| Backend | `cd backend; mvnw.cmd verify` | JUnit 5 + MockMvc + Testcontainers PostgreSQL 16; 52 tests: auth flows/security/2FA, post-comment-DM isolation, account deletion, 401/403 write guards, migrations |
| Frontend | `cd frontend; npx ng test --watch=false --browsers=ChromeHeadless` | Karma/Jasmine; 34 specs for `timeAgo()`, the shared vote/save logic, the settings save path, account deletion and the light-first theme |
| Build | `ng build` | Production Angular build |

Docker must be running for the backend suite (the first run pulls `postgres:16-alpine`). Layout and conventions: [`backend/src/test/README.md`](backend/src/test/README.md) and [`frontend/README.md`](frontend/README.md). CI: [`.github/workflows/build.yml`](.github/workflows/build.yml) runs both suites on push/PR to `main`.

---

## Responsive Design

All pages are responsive across mobile (320–767px), tablet (768–1023px), desktop (1024–1439px) and ultrawide (1440px+).

- **CSS variables**: layout, spacing, font, radius and safe-area tokens in `frontend/src/styles.css`
- **Mobile nav drawer**: `translateX(-100%)` sidebar with backdrop, hamburger in the header
- **Touch optimization**: 44px minimum targets for controls via `@media (pointer: coarse)`; prose links keep their line height
- **Safe area**: notched-device support via `env(safe-area-inset-*)`
- **`flex-wrap: wrap`**: headers, meta lines and action bars wrap instead of overflowing
- **Media overflow**: global `max-width: 100%` for `img, video, iframe, embed`

Known gap: the token layer is declared but not yet adopted by components. Wave 3 (`docs/plan/waves.md`) owns that migration; see [`frontend-audit.md`](frontend-audit.md).

---

## Quick Start

### 1. Infrastructure

```bash
docker compose up -d
```

### 2. Backend (port 8080)

```powershell
cd backend
$env:DB_USERNAME="community_user"; $env:DB_PASSWORD="community_pass"; $env:DB_URL="jdbc:postgresql://localhost:5434/community_db"; $env:JWT_SECRET="change-me-at-least-32-chars-long!"; $env:ENCRYPTION_SECRET="change-me-at-least-32-chars-long!"; $env:GIPHY_API_KEY=""; mvnw.cmd spring-boot:run
```

### 3. Frontend (port 4200)

```bash
cd frontend
ng serve
```

Open <http://localhost:4200>. Full setup, SMTP configuration and troubleshooting: [`docs/SETUP.md`](docs/SETUP.md).

---

## Documentation

| Document | What it covers |
|----------|----------------|
| [`TRACKER.md`](TRACKER.md) | Current status, next stories, known issues (read this first) |
| [`docs/PLAN.md`](docs/PLAN.md) | Scope, findings, assumptions, delivery plan |
| [`docs/plan/waves.md`](docs/plan/waves.md) | Story backlog and acceptance criteria |
| [`docs/plan/api-catalogue.md`](docs/plan/api-catalogue.md) | Endpoint conventions and contract-test status |
| [`docs/plan/schema-usage.md`](docs/plan/schema-usage.md) | Feature → table mapping |
| [`docs/API.md`](docs/API.md) | All REST + WebSocket endpoints |
| [`docs/AUTH.md`](docs/AUTH.md) | JWT cookie flow, 2FA, email verification, reset |
| [`docs/DATABASE.md`](docs/DATABASE.md) | ERD, schema decisions, migration history |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | System design and module dependencies |
| [`docs/SETUP.md`](docs/SETUP.md) | Full local environment setup |
| [`docs/CONTRIBUTING.md`](docs/CONTRIBUTING.md) | Branch, commit, PR and docs-update process |
| [`AGENTS.md`](AGENTS.md) | Code conventions and commands (source of truth for code style) |
| [`frontend-audit.md`](frontend-audit.md) | 2026-10-27 design audit and remediation direction |
| [`docs/analysis/A_auth.md`](docs/analysis/A_auth.md) | Auth/identity/security analysis and test targets |

---

## Known Issues

- **Design tokens not adopted**: components still hardcode most font sizes, spacing, radii and colors; Wave 3 is the migration.
- **Contrast residual**: white text on the default solid `--primary` button is 4.39:1; W3-07 retires `--primary`.
- **Deployment automation absent**: `scripts/deploy-oci.sh`, `scripts/nginx-ssl.conf` and `.github/workflows/deploy.yml` are referenced historically but not in the repo; H-03 reconciles this. `scripts/db-backup.sh`, `docker-compose.prod.yml` and both Dockerfiles exist.
- **DM bodies are plaintext**: E2EE is planned, not implemented.
- **Port conflict**: native PostgreSQL often occupies 5432, so Docker PostgreSQL is mapped to **5434**.
- **CSS budget warnings**: several large component stylesheets exceed the Angular default budget; pre-existing and non-blocking.
