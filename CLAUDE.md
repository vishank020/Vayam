# Vayam

**Last updated:** 2026-10-27 · process entry point (status lives in [`TRACKER.md`](TRACKER.md))

Community platform for college students and developers: communities, posts (including anonymous posts), Q&A, project portfolios, direct messages, notifications and search. Spring Boot 4.1 API + Angular 21 SPA + PostgreSQL 16, with MinIO object storage and STOMP/WebSocket realtime.

- **Start every session by reading [`TRACKER.md`](TRACKER.md).** It holds the current phase, next up, deviations and known issues. Update it before you finish.
- Plan: [`docs/PLAN.md`](docs/PLAN.md) — assumptions A-01… in §3; frontend design direction in §7.4. Backlog: [`docs/plan/waves.md`](docs/plan/waves.md). API status: [`docs/plan/api-catalogue.md`](docs/plan/api-catalogue.md). Data map: [`docs/plan/schema-usage.md`](docs/plan/schema-usage.md).
- Frontend design audit: [`frontend-audit.md`](frontend-audit.md) — 2026-10-27 baseline (40/100); its P0 quality floor is Phase 0 (P0-05…P0-08), then Waves 3–4. Read it before touching visual CSS.
- Responsive and core-flow audit: [`docs/analysis/R_responsive.md`](docs/analysis/R_responsive.md) (2026-11-02, 320–1440px). It is the source for Wave 5 (PLAN A-19…A-21). Read it before touching layout, navigation, overlays or the composer.
- Requirement detail: [`docs/analysis/`](docs/analysis/). Frozen inputs: [`docs/source/`](docs/source/).
- **Code conventions: [`AGENTS.md`](AGENTS.md).** It is the single source of truth for stack rules, API gotchas, migrations and production setup. This file and `PLAN.md` govern process and status, not code style.

## Hard rules

1. **AGENTS.md conventions win.** Do not duplicate or silently diverge from them; if a convention changes, update AGENTS.md and note it in `TRACKER.md` §4.
2. **Flyway only.** `ddl-auto: validate`; migrations are forward-only, `V{n}__{description}.sql`, never edit an applied migration. Current baseline: **V1–V53**.
3. **Anonymous isolation.** Never join `post_anonymous_map` in public feed or detail queries. Author resolution is an author-only path.
4. **All authorization lives in `SecurityConfig`.** No `@PreAuthorize`, no `@EnableMethodSecurity`, no `@CrossOrigin`.
5. **No secrets in the repo.** All secrets come from environment variables; no stack traces in API responses.
6. **No Angular Material and no hardcoded CSS values.** Use the `var(--*)` tokens in `frontend/src/styles.css`.
7. **Do not claim tests passed.** Report exactly what you ran. The suites exist: **108 backend tests** (`mvnw verify`, Testcontainers PostgreSQL 16) and **136 frontend specs** (`ng test --watch=false --browsers=ChromeHeadless`). Never weaken or delete a test to get green.

## Commands

Run from the repo root unless noted.

- `docker compose up -d` — PostgreSQL (:5434) and MinIO (:9000/:9001) for local development.
- `cd backend; $env:DB_USERNAME="community_user"; $env:DB_PASSWORD="community_pass"; $env:DB_URL="jdbc:postgresql://localhost:5434/community_db"; $env:JWT_SECRET="change-me-at-least-32-chars-long!"; $env:ENCRYPTION_SECRET="change-me-at-least-32-chars-long!"; $env:GIPHY_API_KEY=""; mvnw.cmd spring-boot:run` — backend on :8080.
- `cd frontend; ng serve` — frontend on :4200.
- `cd backend; mvnw.cmd package -DskipTests` — backend build only (no tests).
- `cd frontend; npm ci; npx ng build` — frontend production build.
- `cd backend; mvnw.cmd verify` — backend suite: 108 tests on Testcontainers PostgreSQL 16. Docker must be running.
- `cd frontend; npx ng test --watch=false --browsers=ChromeHeadless` — frontend suite: 136 specs.
- `cd frontend; npx playwright test` — browser checks: 115 cases (39 overflow: 13 routes × 360/768/1024; 5 phone action sheet; 4 guest sign-in and share; 3 post-card hit area; 5 navigation by width; 6 focused shells; 5 composer; 6 phone density; 4 comments; 1 feed filter; 5 overlays and settings; 3 context column; 7 landing page; 18 accessibility: axe WCAG AA on 25 routes × 4 widths × 2 themes, plus toasts; 4 layout shift), mocked API, starts its own `ng serve` on :4300.
- `cd frontend; node perf/lighthouse.mjs` — Lighthouse budgets (mobile and desktop, 4 routes) on the production build; local only, exits 1 on a miss.
- `scripts/deploy-smoke.sh` (Git Bash/Linux, Docker running) — builds and starts `docker-compose.prod.yml` as project `vayam-smoke` on :8088 with throwaway secrets, checks it through nginx, removes it. Deploy, backup and restore: [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md).
- CI (`.github/workflows/build.yml`) runs `./mvnw verify --batch-mode`, then the frontend specs, the Playwright checks and `ng build`, then the deployment smoke, on push/PR to `main`.

## Workflow (story loop and wave gate)

- One story at a time, in `docs/plan/waves.md` order. Do not start a story until the previous one is ticked.
- Per story: build → test what the story defines → tick `TRACKER.md` → commit. If the story changes endpoints or data access, update `docs/plan/api-catalogue.md` / `docs/plan/schema-usage.md`.
- **Commit convention:** tracked stories use `W<wave>-<nn>: <story title>` (also `P0-nn`, `H-nn`). Other work uses the conventional commits in `docs/CONTRIBUTING.md`. One story = one commit.
- **Push policy:** commit locally after each story; push only when the owner asks. Never force-push.
- **Wave gate:** when a wave's last story is ticked, run the full suite over Phase 0 and every earlier wave, check the wave's exit criteria, record the result in `TRACKER.md` "Wave gate results", then commit `Wave <n> complete` and tag `wave-<n>-done`. No next wave until it is green.
- A test that fails twice: stop and report. Never weaken or delete a test to get green.
- Deviations go in `TRACKER.md` §4 (date | plan said | we did | why). Never rewrite the plan to match reality.

## Conventions

- **New endpoint** → implement in the owning `backend/src/main/java/com/community/<module>/` package, document it in `docs/API.md`, and add or update its row in `docs/plan/api-catalogue.md`.
- **New screen/route** → add it to `frontend/src/app/app.routes.ts` with `data.title`/`data.description`; reuse the shell, shared components and design tokens; verify at 375px, 768px, 1024px and 1440px.
- **New table/column/migration** → next free `V{n}`; update `docs/DATABASE.md`, `docs/database-schema.md` and `docs/plan/schema-usage.md`; add the migration test required by PLAN §10.
- **New convention** → update `AGENTS.md` (code) or this file (process), not both.
- **Docs status** → `TRACKER.md` is authoritative for what is done. Live docs were reconciled with V1–V51 and the controllers in W2-01; if a number disagrees with a migration or controller, the code wins and the doc must be fixed.
