# Vayam

A community platform for college students and developers: build communities, share projects, ask and answer questions, and talk in real time — under your own name or anonymously.

A Spring Boot API owns identity, content and moderation; an Angular single-page app renders it; PostgreSQL holds the state under Flyway-managed migrations; MinIO stores uploads. There is no external UI kit and no third-party identity provider.

Two ideas shape the product:

- **Signed and anonymous are first-class together.** Anonymous posts keep their author in `post_anonymous_map`, a table public queries never join — not even to filter.
- **Access rules live in one place.** Every URL rule is declared in `SecurityConfig`; services enforce ownership. There is no `@PreAuthorize` scattered through controllers.

## What you can do

- **Join under your own name or post anonymously** — register, verify your email, enable TOTP 2FA, and post or comment anonymously; a post's anonymity is fixed once it is published.
- **Build communities** — roles (owner/admin/mod/member), invites and invite links, join requests, rules, tags, bans and a moderation log; public and private communities.
- **Publish and discuss** — a global and per-community feed with Markdown posts, media, drafts, scheduled and pinned posts, nested comments, votes, saves and sharing.
- **Ask questions and accept answers** — Q&A with drafts, edit/delete, voting and full-text search.
- **Find things** — GIN-backed search across posts, communities, users and questions.
- **Message in real time** — participant-only conversations with read receipts, an unread badge, edit and soft delete, pushed over STOMP.
- **Stay in control of your footprint** — block, mute, report, sign out everywhere, and delete your account with a password confirmation.
- **Moderate as an admin** — a report queue with resolution, post/comment removal and user search.

It works from 320px phones to wide desktops (tab bar, rail or sidebar by width), in light and dark themes, and is checked against WCAG 2.2 AA in CI.

## Built with

| Layer | Stack |
|---|---|
| Backend | Spring Boot 4.1 (Spring Framework 7, Spring Security 7, Hibernate 7), Java 17 source / 21 runtime |
| Frontend | Angular 21, plain CSS on a token-based design system, `marked` for Markdown |
| Data | PostgreSQL 16, Flyway (V1–V53, 33 tables), Hibernate `validate` only |
| Storage and realtime | MinIO (S3 API; Chainguard's image, since MinIO's own are no longer pullable) for uploads, STOMP over WebSocket for notifications and chat |
| Mail | Brevo HTTP API |
| Tests | JUnit 5 + MockMvc + Testcontainers PostgreSQL 16; Karma/Jasmine; Playwright with axe-core |

## Status

All planned work is done: Phase 0, Waves 1–5 and Hardening (security sweep, performance and accessibility pass, deployment and backup drill), each closed by a full-suite gate and tagged (`wave-1-done` … `wave-hardening-done`). [`TRACKER.md`](TRACKER.md) is the authoritative record of what is done, what is next and what is knowingly broken.

## Quick start

Prerequisites: Docker, JDK 17+ (21 recommended), Node 24.

```bash
docker compose up -d          # PostgreSQL on :5434, MinIO on :9000/:9001
```

```powershell
.\start.ps1                   # API on :8080, with development values for every variable
```

```bash
cd frontend
npm ci
npm start                     # SPA on :4200
```

Open <http://localhost:4200>. **Signing up needs mail:** registration only succeeds once the verification email goes out, so set `BREVO_API_KEY` and `BREVO_FROM_EMAIL` before starting the API (details and every other variable: [`docs/SETUP.md`](docs/SETUP.md)).

## Testing

| Suite | Command | Covers |
|---|---|---|
| Backend | `cd backend; mvnw.cmd verify` | 108 tests on Testcontainers PostgreSQL 16 (Docker must be running): auth and 2FA contracts, isolation and anonymity, visibility, sessions, query budgets, migrations |
| Frontend unit | `cd frontend; npx ng test --watch=false --browsers=ChromeHeadless` | 136 specs |
| Browser | `cd frontend; npx playwright test` | 115 checks with a mocked API: no sideways scroll at 360/768/1024, navigation, overlays, composer, axe WCAG AA on 25 routes × 4 widths × 2 themes, layout shift |
| Performance | `cd frontend; node perf/lighthouse.mjs` | Lighthouse budgets, mobile and desktop (local only) |
| Deployment | `scripts/deploy-smoke.sh` | Builds and starts the production stack and checks it through nginx |

CI ([`.github/workflows/build.yml`](.github/workflows/build.yml)) runs all of them except Lighthouse on every push and pull request to `main`.

## Deployment

Two deployments exist; the runbook is [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md).

- **Single origin** — `docker-compose.prod.yml` on one host: nginx serves the SPA and proxies `/api` and `/ws` to the API; PostgreSQL and MinIO stay internal; TLS terminates in front. Includes backup (`scripts/db-backup.sh`) and restore (`scripts/db-restore.sh`), drilled end to end.
- **Vercel + Render** — the SPA on Vercel (`frontend/vercel.json`, built with `--configuration production,render`) calling the API on Render.

## Known limitations

- **Most settings are stored but not enforced.** Ten of the thirteen persisted settings are never read outside `/settings`, so the notification preferences and privacy switches currently change nothing (`SET-08`).
- **Signups need a mail provider.** Without a Brevo key the app runs but refuses every registration.
- **Projects are read-only in the UI.** Profiles list a user's projects, but there is no screen to add or edit them yet.
- **Direct messages are plaintext at rest.** End-to-end encryption is planned, not implemented.
- **Mobile first paint is slow on poor networks** (Lighthouse mobile LCP 2.7–3.9 s): the app renders nothing until Angular boots.
- **Uploads are outside the backup scripts** — the database is backed up; the MinIO bucket must be mirrored separately.

The full list is in [`TRACKER.md`](TRACKER.md) §6.

## Documentation

| Document | Start here if you want to know… |
|---|---|
| [`TRACKER.md`](TRACKER.md) | Where the project is right now — read this first |
| [`docs/SETUP.md`](docs/SETUP.md) | How to run it locally, including mail and storage |
| [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) | How to deploy, update, back up and restore it |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | How the modules, routes and data flows fit together |
| [`docs/API.md`](docs/API.md) | Every REST and WebSocket endpoint |
| [`docs/AUTH.md`](docs/AUTH.md) | JWT cookies, 2FA, email verification, password reset, sessions |
| [`docs/DATABASE.md`](docs/DATABASE.md) | ERD, tables, schema decisions, migration history |
| [`docs/PLAN.md`](docs/PLAN.md) · [`docs/plan/waves.md`](docs/plan/waves.md) | Findings, assumptions, story backlog and acceptance criteria |
| [`AGENTS.md`](AGENTS.md) | Code conventions and commands |
| [`docs/CONTRIBUTING.md`](docs/CONTRIBUTING.md) | Branch, commit and documentation process |

## Contributing

Branch, commit and PR conventions are in [`docs/CONTRIBUTING.md`](docs/CONTRIBUTING.md). Tracked stories use `<ID>: <story title>` commits, so `git log` maps to the backlog.
