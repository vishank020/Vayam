# Vayam — Build tracker

**Read this first when you pick the project up.** It says where we are, what's next, and what changed from the plan.
**Update it at the end of every working session**: tick items, add to the next-up list, and record any deviation from `docs/PLAN.md`.

| | |
|---|---|
| Last updated | 2026-10-28 |
| Current phase | **Wave 3 — make the design system real** — Wave 2 complete; W3-01 token layer next |
| Next milestone | Wave 2 exit met: docs match the code, every settings-audit finding is fixed or deferred, account deletion is tested end to end (52 backend tests, 28 frontend specs); Wave 3 exit: one token layer, no hardcoded type/spacing/radius |
| Plan | [`docs/PLAN.md`](docs/PLAN.md) · **Backlog: [`docs/plan/waves.md`](docs/plan/waves.md)** · API: [`docs/plan/api-catalogue.md`](docs/plan/api-catalogue.md) · Data: [`docs/plan/schema-usage.md`](docs/plan/schema-usage.md) |
| Repo | https://github.com/vishank020/Vayam.git · snapshot `75406ea` (2026-06-19) |

---

## 1. How to run it

Prerequisites: Docker Desktop, JDK 17+ (21 runtime), Node 20+, Maven wrapper (in repo), Angular CLI via `npx ng`.

```bash
docker compose up -d                 # PostgreSQL :5434 + MinIO :9000/:9001
cd backend                           # then set DB_* / JWT_SECRET / ENCRYPTION_SECRET / GIPHY_API_KEY
mvnw.cmd spring-boot:run             # API on :8080
cd frontend && ng serve              # SPA on :4200
```

| What | Where |
|---|---|
| Frontend | http://localhost:4200 |
| Backend API | http://localhost:8080/api |
| PostgreSQL (Docker) | localhost:5434 / `community_db` |
| MinIO | http://localhost:9000 (console :9001) |
| WebSocket | `/ws` (STOMP + SockJS) |
| Test users | No seed/fixture user exists; register through `/register` |

Full setup: [`docs/SETUP.md`](docs/SETUP.md). Production: [`docker-compose.prod.yml`](docker-compose.prod.yml) + `backend/Dockerfile`, `frontend/Dockerfile`, `frontend/nginx.conf`.

---

## 2. Progress

Legend: `[x]` done · `[~]` in progress · `[ ]` not started

### Phase 0 — Documentation baseline and design quality floor
- [x] P0-01 Bootstrap the documentation system (`CLAUDE.md`, `TRACKER.md`, `docs/PLAN.md`, catalogues, source manifest)
- [x] P0-02 Owner review of PLAN §2 findings, §3 assumptions and §7.4 design direction (approved 2026-10-27 after verification; kept `--surface #FBFBF8` and `--rule #C7C6BC`)
- [x] P0-03 Confirm the analysis areas in `docs/analysis/README.md` (A–H confirmed 2026-10-27)
- [x] P0-04 Write analysis A (auth, identity, security) as the reference analysis file (2026-10-27; [`docs/analysis/A_auth.md`](docs/analysis/A_auth.md))
- [x] P0-05 Focus floor: introduce `--signal`; replace 23 `outline: none` with one global `:focus-visible` ring; verify tab order
- [x] P0-06 Contrast floor: fix the four AA failures; hover never reduces contrast; record measured pairs
- [x] P0-07 Breakpoint floor: collapse `767/768` and `479/480` to one boundary each
- [x] P0-08 Touch floor: scope 44px targets to controls, exclude inline `p a` links

> **P0-02 verification — 2026-10-27.** Re-counted §2, §3 and §7.4 against snapshot `75406ea`; report at `docs/analysis/P0-02_plan_verification.md`. Nine of eleven findings stand. F1's "README says 15 tables" was a misattribution (`docs/database-schema.md` is the 15-table source). F11's 402 spacing count is not reproducible: measured **780** lines / **845** declarations (417 single-value); `--accent-color` is **89** not 79, `--primary-rgb` **29** not 28, shadows **54** not 55, radius **12 numeric values** not 11. §7.4's `--surface` is **1.08:1** on paper (a 1.4:1 step is impossible; pure white is 1.12:1) and `--rule` is **1.53 / 1.66**, not 1.8. Corrections applied to `docs/PLAN.md`, the audit errata, `docs/source/MANIFEST.md`, `docs/plan/waves.md` and this tracker. Owner decision (2026-10-27): keep `--surface #FBFBF8` (1.08:1, rule-led separation) and `--rule #C7C6BC` (1.53/1.66); the white-surface and darker-rule alternatives were declined. A-09 is a target, not current state: Testcontainers is not in `pom.xml` at the time of P0-02 (superseded by W1-01, which adds it).

> **P0-04 auth analysis — 2026-10-27.** The reference analysis is [`docs/analysis/A_auth.md`](docs/analysis/A_auth.md): **19 findings** (1 critical, 4 high, 10 medium, 4 low), **14 open questions** (Q-01…Q-14) and **18 Wave 1 test targets**. Headline findings: the `TEMP_2FA` token is a normal access token, so a password-only login can reach every non-admin authenticated endpoint and can re-enroll 2FA with an attacker-controlled secret — a full account takeover (AUTH-01); the frontend never calls `/api/auth/refresh`, so a 15-minute access token ends the session despite a 7-day refresh cookie (AUTH-02); logout/password change/reset do not revoke tokens (AUTH-04); `GET /api/auth/token` hands the access token to JavaScript for STOMP (AUTH-06). The two documentation contradictions a reviewer would rely on are `SameSite=Strict` (actually `None`/`Lax`) and "emails stored as hash only" (V49 stores the raw address).

> **P0-08 touch pass — 2026-10-27.** The `pointer: coarse` rule no longer targets every `a` and `label`. It now applies `min-height: 44px` to `button`, `[role="button"]`, `select`, `.checkbox-label`, `.radio`, `.radio-label`, and anchors outside prose; `min-width: 44px` stays on `button`, `[role="button"]`, `.nav-tab` and `.action-pill`. Removed `label` and `input[type="checkbox"]` from the rule: form labels lose their 44px empty block (25.6px on `/register` instead of 44), checkboxes render at their real 13×13 instead of being stretched, and the 24px settings switch track keeps its shape. Prose links are excluded inside `p`, `li`, `.post-content`, `.comment-body`, `.body-preview`, `.md-preview-content`, `.question-body` and `.answer-body`. Verified with CDP touch emulation (`matchMedia('(pointer: coarse)') === true`) at 375px: `.checkbox-label` 59px, submit button 44px, logo/nav links 44px, back link 44px, inline Markdown links 19.2px with `min-height: 0`; no horizontal overflow. `ng build` green.

> **P0-07 breakpoint pass — 2026-10-27.** All `max-width: 768px` queries are now `767px` (9 occurrences across 8 files; the header's two mobile blocks were merged into one) and both `max-width: 480px` queries are now `479px`; the header's dead 480 search block was deleted because the search bar is already hidden below 768. The app-component bottom-nav padding moved from `max-width: 768px` to `max-width: 1023px` because the bottom nav is visible from 0 to 1023px. Final inventory: 5 × `max-width: 1023px`, 2 × `479px`, 2 × `600px`, 32 × `767px`, 2 × `min-width: 1024px`, 4 × `min-width: 768px and max-width: 1023px`, 1 × `pointer: coarse`. `ng build` green; Playwright computed styles at 375/479/480/768/1024 report no horizontal overflow, search hidden below 768, sidebar full-width below 768, bottom nav visible below 1024. Playwright's fractional DPR reports 767 as 767.2, so the 767 boundary was verified at an inner width of 766.

> **P0-06 contrast pass — 2026-10-27.** Measured in the browser with the WCAG 2.1 sRGB formula on `/login` (375×812, Playwright), in both themes. Tokens changed: dark `--accent-hover` `#6366F1` → `#A5B4FC` (3.91 → **8.76**); light `--text-muted` `#6B7280` → `#5F6672` (4.47 → **5.35**); light `--accent-color` `#6366F1` → `#4F46E5` (4.13 → **5.81**); light `--accent-hover` `#4F46E5` → `#4338CA` (5.81 → **7.31**). All four audit failures now pass AA. `--primary` is no longer used as a text colour: **24** `color: var(--primary)` declarations across 12 components moved to `var(--accent-color)`; a page scan on `/login` finds **0** elements rendering text in `rgb(74,108,247)`. Added `--accent-strong` (`#4F46E5` dark / `#3730A3` light) for solid button hover so lightening `--accent-hover` does not put white text on a pale fill (white on `--accent-strong` = **6.29 / 9.93**). Global link hover no longer uses `opacity: 0.8` (which reduced contrast); inline links underline instead. Markdown body links now use the accent tokens instead of hardcoded `#A5B4FC`/`#C7D2FE`, which also fixes their light-theme contrast. A page-wide scan of visible leaf text on `/login` reports one residual outside the audit’s four: white on a solid `--primary` button (`#4a6cf7`) = **4.39:1**; W3-07 retires `--primary` and should carry the fix. `ng build` green.

> **P0-05 keyboard pass — 2026-10-27.** `ng build` green; `ng serve` at 375×812 and 1440×900 on `/login`, with the first Tab checked on `/register`, `/forgot-password` and `/reset-password`. Tab order at 375: hamburger → logo → Sign In → Sign Up → username → password → password toggle → “Create one” → footer; the closed sidebar is removed from the tab order with `visibility: hidden`. At 1440: logo → search → Sign In → Sign Up → sidebar Feed → Q&A → Communities → Messages → Settings → Privacy. Every stop reported `:focus-visible = true` and `outline: solid 2px var(--signal)` (`#FF6B8A` dark, `#B3123C` light). All 23 `outline: none` declarations are gone; authenticated screens were not exercised because no backend was running, but the ring is global in `styles.css` and no component overrides `outline`.

### Wave 1 — Test foundation
- [x] W1-01 Backend test harness: JUnit 5 + Spring Boot Test + Testcontainers PostgreSQL; migration smoke test from an empty DB (2026-10-27; 3 tests green)
- [x] W1-02 Frontend test harness: Angular CLI Karma/Jasmine; specs for `timeAgo()` and `post-interaction.util.ts` (2026-10-27; 21 tests green)
- [x] W1-03 CI test jobs: stop skipping backend tests; run frontend tests on every push/PR (2026-10-27; workflow updated, branch protection still owner action)
- [x] W1-04 Auth contract tests: register, login, 2FA verify, refresh, me, logout, email verification, password reset (2026-10-27; 31 auth tests green)
- [x] W1-05 Permission/isolation suite: posts, comments, DMs, anonymous mapping; this suite blocks merges (2026-10-27; 14 tests green, total suite 48)

> **W1-01 backend harness — 2026-10-27.** Testcontainers PostgreSQL 16 (`postgres:16-alpine`) with `@ServiceConnection`; `test` profile in `backend/src/test/resources/application-test.yml`. Three tests green: `ApplicationContextTest.contextLoads`, `MigrationSmokeTest.appliesEveryMigration` (51 applied, V51 current, none pending, 51 successful history rows) and `MigrationSmokeTest.createsTheApplicationTables` (exactly the 32 application tables). The first context start takes ~31 s (image + 51 migrations + Hibernate validate); the second class reuses the cached context in ~1 s. The container is a `@Bean` in `TestcontainersConfiguration`, not a `@Container` field, because a static field is stopped after the first class while the cached context keeps pointing at the dead port. Testcontainers is pinned to **1.21.3** (Boot 3.2.5 manages 1.19.7, which cannot negotiate with Docker Engine 29); surefire sets `-Dapi.version=1.44` because Docker Engine 29 rejects the default 1.32 with a 400. Run instructions and conventions: [`backend/src/test/README.md`](backend/src/test/README.md).

> **W1-02 frontend harness — 2026-10-27.** The Angular 18 Karma/Jasmine target already existed (`@angular-devkit/build-angular:karma`, `tsconfig.spec.json`, zone.js/testing polyfills) but had no specs; `test.ts` is not needed. Added `src/app/core/time-ago.spec.ts` (9 specs: 10 s / 1 m / 1 h / 1 d / 1 w / 5 w / 12 mo boundaries, future timestamps) and `src/app/core/post-interaction.util.spec.ts` (12 specs: vote insert/retract/switch, failure revert, non-negative counts, save/unsave and failure revert, event suppression). **21 specs green** with `npx ng test --watch=false --browsers=ChromeHeadless` (Chrome 155, `CHROME_BIN` set locally). Mutation check: changing the 10 s and 5 w thresholds and corrupting the downvote switch fails 4 specs, so the suite is not vacuous; no production code changed. Run notes in [`frontend/README.md`](frontend/README.md).

> **W1-03 CI test jobs — 2026-10-27.** `.github/workflows/build.yml` now runs `./mvnw verify --batch-mode` (no `-DskipTests`) for the `Backend` job and `npx ng test --watch=false --browsers=ChromeHeadless` before `npx ng build` for the `Frontend` job. `mvnw` keeps mode `100755`; Docker (Testcontainers) and Chrome are preinstalled on `ubuntu-latest`. Both commands were run locally before the change. **Branch protection is not enabled on `main`** (GitHub returns 404): the owner must mark `Backend` and `Frontend` as required checks. That is a remote repository setting, not something a workflow file can do; no remote change was made. `AGENTS.md` §CI was corrected — it claimed the pipeline was build-only and that no tests existed.

> **W1-04 auth contract tests — 2026-10-27.** 31 new tests across `AuthFlowContractTest` (16), `AuthSecurityContractTest` (9) and `TwoFactorContractTest` (6); total suite now **34 tests**, all green, `mvnw verify` clean. Email is replaced by `RecordingEmailService` (`@Primary` in `TestEmailConfiguration`) so no test needs Brevo or the network; `AuthTestSupport` provides registration/login/cookie/TOTP helpers. Four production fixes were required, each proven by running its test against the old code first (6/6 and 2/2 failed): **AUTH-01** — the JWT filter never authenticates `TEMP_2FA`, and `/2fa/enable` returns **409** when a factor is already enrolled; **AUTH-03** — an invalid token clears the context and continues the chain instead of 401-ing `permitAll` routes (a bad cookie is expired, a bad Bearer header is not); **AUTH-09** — `verifyEmail` rejects `RESET_PASSWORD` tokens (400, address stays unverified); **AUTH-15 (partial)** — `resend-verification` for a verified address returns **400**, not 500. Deferred with their §14 rows: refresh replay (AUTH-04), unauthenticated writes 403-vs-401 (AUTH-11, W1-05), `/admin` reload (AUTH-12, W1-02), `check-auth` removal (AUTH-13). Status appended to [`docs/analysis/A_auth.md`](docs/analysis/A_auth.md) §14.

> **W1-05 permission/isolation suite — 2026-10-27.** **14 new tests**, total suite **48 green**, `mvnw verify` clean. `support/ApiTestSupport` now holds the shared HTTP fixtures (registration, cookies, verified users, email tokens); `isolation/IsolationTestSupport` adds posts, comments and conversations. `PostIsolationContractTest` (8): non-author edit/delete is 403, anonymous posts hide author fields in feed/detail/profile while the author still sees them, anonymous comments hide the commenter from strangers but not from the commenter/post author, block and mute filter the blocker's/muter's feed only (idempotent, one-directional; anonymous feed unaffected), self-block/self-mute are 400. `ConversationIsolationContractTest` (3): non-participants cannot read/send/mark read (and the list stays scoped), only the sender edits/deletes, soft delete keeps one row with `isDeleted=true` and `[Message deleted]` and blocks later edits. `WriteGuardContractTest` (3): unauthenticated writes under the public prefixes return **401**, corrupt cookies do not 500, public GETs stay open. Production fixes: `/api/communities/**`, `/api/questions/**`, `/api/posts/**` are now **GET-only permitAll** with an `AuthenticationEntryPoint` (AUTH-11; previously `POST` produced 400/500), cross-user writes throw `AccessDeniedException` → **403**, and `notifyParticipants` now reads usernames by query instead of touching a detached lazy `participant.user` (HTTP message send used to 500 with `LazyInitializationException`). Red-check: removing the participant guard, anonymous masking, block/mute filters and GET-only matchers fails 5 + 2 tests; the lazy-load failure was observed before the fix.

### Wave 2 — Documentation truth and settings quality
- [x] W2-01 Documentation truth pass: reconcile README, AGENTS, DATABASE, database-schema and API with the actual V1–V51 schema and routes (2026-10-27; README, AGENTS, API, AUTH, DATABASE, database-schema, ARCHITECTURE, api-catalogue updated)
- [x] W2-02 Re-run the settings audit and write `docs/analysis/F_settings.md` (2026-10-28; 16 findings, disposition per finding)
- [x] W2-03 Tokenize remaining hardcoded light colors in settings (2026-10-28; five status tokens, all settings pairs pass AA, zero colour literals)
- [x] W2-04 Debounce settings toggles with a short trailing delay and fix the save-path accessibility (2026-10-28; shared 300 ms per-key debounce, real revert, 11 labels, 4 specs)
- [x] W2-05 Account deletion: backend endpoint + settings UI with current-password confirmation (2026-10-28; `DELETE /api/users/me`, hard delete per Q-F04, 7 non-cascading tables cleared explicitly, cookie clearing centralized, Danger Zone, 4 backend + 3 frontend tests)

> **W2-01 documentation truth pass — 2026-10-27.** Reconciled every count and path against the code. `AGENTS.md` now says **51 migrations / 32 tables**, documents `post_type` as VARCHAR(50), lists the full `notification_type` enum, the GET-only public prefixes, the 401/403 split, the real frontend routes and the V37–V51 migration rows; it no longer claims deploy scripts or a settings-audit file that do not exist. `README.md` was rebuilt with the current feature/route tables, test commands (48 backend / 21 frontend) and known issues. `docs/API.md` was rebuilt from the 21 controllers (auth, users, settings, communities, posts, comments, notifications, Q&A, DMs, projects, search, storage, anonymous, GIF, admin, WebSocket, errors) and now includes 2FA, email verification/change, password reset, admin, drafts and DM edit/soft delete. `docs/AUTH.md` documents the actual cookie attributes (`SameSite=None` in prod / `Lax` in dev, `Secure=COOKIE_SECURE`, 900 s / 604800 s), the `TEMP_2FA` challenge (no cookies until verify), raw email + SHA-256 hash, and 401/403 semantics; the `SameSite=Strict` and "hash only" claims are gone. `docs/DATABASE.md` and `docs/database-schema.md` now cover all **32 tables** (including the `muter_id`/`muted_id` columns), the `post_type` → VARCHAR change and the full migration history V1–V51. `docs/ARCHITECTURE.md` and `docs/plan/api-catalogue.md` were updated for the current modules, contract coverage and the corrected `/api/users/me/projects`, `/api/posts/{postId}/comments` and storage paths. PLAN §2 **F1, F2, F3, F4 and F5 are closed**; F7 (missing deploy files) stays with H-03. No production code changed in this story.

> **W2-02 settings audit — 2026-10-28.** [`docs/analysis/F_settings.md`](docs/analysis/F_settings.md) re-runs the audit that the deleted `frontend/audit/SETTINGS_AUDIT_REPORT.md` used to hold. **16 findings** (1 high, 6 medium, 9 low) with selectors and measured WCAG ratios. The deleted report's three issues are all confirmed: hardcoded light colours (**SET-01**; five hex values, four `white` keywords, two inline `#e74c3c` hints), no toggle debounce (**SET-04**; 12 of 13 controls send one `PUT` per change, only the accent is debounced at 500 ms), and no account deletion (**SET-07**; `DELETE /api/users/me` does not exist). New findings: **SET-08 (high) — 10 of the 13 persisted settings are never read outside the settings module**, so the five notification preferences and the five privacy switches are inert; turning off "Show Location" still publishes the location, because `UserProfile` returns it unconditionally and `NotificationService` only checks block/mute. Also recorded: the optimistic revert is a no-op because `[(ngModel)]` writes before `previous` is captured (**SET-05**), the switches have no accessible name and their focus ring is invisible on a 0×0 `opacity: 0` input (**SET-09**), badge and destructive-button contrast fails AA (2.87, 3.82, 2.77), and the switch knob disappears in one state per theme (1.27–1.31 against the track). Disposition: **W2-03** owns SET-01/SET-02, **W2-04** owns SET-04/05/06/09/11/12/13/16, **W2-05** owns SET-07; SET-03 and SET-10 move to W3-07, SET-15 to W3-05, SET-14 to H-02, and SET-08 needs a cross-cutting enforcement story (recorded in §6). No application code changed in this story.

> **W2-03 settings colour tokens — 2026-10-28.** Closed SET-01/SET-02 and narrowed SET-03. `frontend/src/styles.css` gains five status tokens in both theme blocks: `--success-surface`, `--success-strong`, `--danger-surface`, `--danger-strong`, `--on-danger`. `settings-page.component.ts` now has **zero** hex/`white`/`black`/`rgb()` literals — the save banner and success badge use `--success-surface`/`--success-strong`, the danger badge uses `--danger-surface`/`--danger-strong`, `.btn-danger` uses `--danger` with `--on-danger` (light `#FFFFFF` on `#DC2626` 4.83, dark `#181A1B` on `#F87171` 6.31) and `filter: brightness(0.92)` on hover, both password hints use `var(--danger)`, and the 2FA line uses `--success-strong` (light 6.90, dark 8.94). The switch no longer disappears: off is a transparent track with a `1.5px solid var(--text-muted)` outline and knob (5.60 light / 8.93 dark against the card), on is an `--accent-color` track with a `--bg-elevated` knob (6.08 / 5.22). All measured pairs are in `F_settings.md` §11. `ng build` green with only the pre-existing style-budget warnings; `ng test --watch=false --browsers=ChromeHeadless` **21/21 SUCCESS**. SET-03 remains a global-token issue for W3-07/H-02, but no settings usage depends on `--success` any more.

> **W2-04 settings save path and accessibility — 2026-10-28.** Closed SET-04/05/06/09/11/12/13/16. All 13 controls now share `queueSettingSave(key, value)`: a **300 ms** per-key trailing timer, one `PUT` for a burst, and a skip when the value matches the server-confirmed snapshot. Same-key requests are serialized (`inFlight` plus a 100 ms re-check); different keys may overlap; pending values are flushed in `ngOnDestroy()`. `confirmedValues` keeps the last server response, so a failed save restores the model **and** the side effects (theme class, `--primary`, anonymous local mode) — the old code captured `previous` after `[(ngModel)]` had already written the new value. The accent colour's private 500 ms `Subject` is gone; `toggleAnonymousMode()` uses the shared queue; its description no longer promises server-side anonymity. Accessibility: 11 `aria-label`s on the switches, `.switch input:focus-visible + .slider` focus ring, a persistent `role="status"`/`aria-live="polite"` wrapper for the save banner, and `type="button"` + `aria-current="page"` on the six nav buttons. Copy fixes: email change says a verification link was sent and the current address stays active; 2FA success uses `showStatus()` so "Settings saved." no longer overwrites it. Deleted the dead `settings-page.component.html`/`.css` and the unused `RouterLink`/RxJS operators. New `settings-page.component.spec.ts` (4 cases): five toggles inside 300 ms → one `PUT`; failed boolean reverts; anonymous path reverts; failed theme reverts model and applied theme. `ng build` green with only the pre-existing style-budget warnings; `ng test --watch=false --browsers=ChromeHeadless` **25/25 SUCCESS**. SET-08 remains the high-severity unscheduled finding; the privacy switches are still inert server-side.

> **W2-05 account deletion — 2026-10-28.** Closed SET-07 and resolved **Q-F04** as an **immediate hard delete**, with no grace period or tombstone. `DELETE /api/users/me` takes `{password}`, re-checks it through `BadCredentialsException` (**401** on mismatch), returns **204** and clears both HttpOnly cookies. The `users` row and its cascading rows go in one transaction; the **seven** foreign keys created without `ON DELETE CASCADE` are removed explicitly first — communities owned, questions, answers, community invites, invite links, bans issued and moderation-log entries — and conversations are deleted for **both** participants. Authored posts/comments/Q&A are deleted with the account. MinIO object cleanup is a follow-up; the 30-day grace / anonymise alternative is deferred. New `AuthCookieService` owns set/clear for both cookies, and `AuthController` now delegates to it so logout and deletion cannot drift. Settings gains a seventh **Danger Zone** section: exact case-sensitive username plus current password, disabled button, 401 message, toast + logout on success. New `AccountDeletionContractTest` (4): wrong password leaves the account and login intact; success removes the user/profile/post/question, zeroes both cookie ages, and makes login **401** / refresh **400**; the non-cascading rows are gone while another user's community and question survive; deleting one account leaves another user's post, session and account intact while removing the shared conversation and messages. New settings specs (3): confirmation gating, success logout, 401 message. `mvnw verify` **52/52**, `ng test --watch=false --browsers=ChromeHeadless` **28/28**, `ng build` green with only the pre-existing style-budget warnings. Policy, table list and test record: `F_settings.md` §13.

> IDs **W2-06…W2-09 were retired before execution** and moved to **P0-05…P0-08** (Phase 0), so the audit's quality floor lands before Wave 1. Do not reuse those IDs.

### Wave 3 — Make the design system real
- [ ] W3-01 Token layer: light-first root, 8-step type + 7-step spacing scales, 3 radii, overlay-only shadow; update ThemeService
- [ ] W3-02 Type scale adoption: replace 492 hardcoded font sizes with `--fs-*`
- [ ] W3-03 Spacing adoption: replace 780 lines / 845 declarations with hardcoded padding/margin (417 single-value) with `--sp-*`
- [ ] W3-04 Radius and elevation: 3 radius tokens; remove 54 decorative shadows
- [ ] W3-05 Inline styles: move 243 static inline styles into component classes
- [ ] W3-06 Shared stylesheet: extract `.action-pill`, `.post-meta`, `.avatar-*`, `.flair-*`
- [ ] W3-07 One accent: delete `--primary`/`--accent-color`/`--color-*`; replace `#e74c3c` and pastel chips; picker drives `--signal`

### Wave 4 — Visual identity
- [ ] W4-01 Typography: Newsreader + IBM Plex Sans, self-hosted/preconnected; delete ALL CAPS labels except the logo
- [ ] W4-02 Reading measure: feed at ~70ch, post detail ~73ch, restore in-article heading hierarchy
- [ ] W4-03 Hero at `/`: signed/anonymous landing moment with one CTA; keep `/feed` public
- [ ] W4-04 Copy pass: one verb per action; sentence case; link names match destinations
- [ ] W4-05 Motion and chrome: no `transition: all`, no hover reflow, no decorative gradient washes

### Hardening
- [ ] H-01 Security sweep: secrets, auth bypass, anonymous leak, rate limits, headers, dependency audit
- [ ] H-02 Performance, accessibility and design regression pass at 375/768/1024/1440px; feed query counts; Lighthouse budgets; re-run audit appendix counts
- [ ] H-03 Verify deployment and backup runbooks against `docker-compose.prod.yml`; reconcile missing `scripts/*` and deploy workflow references

### Wave gate results

| Date | Wave | Suites run | Result | Notes (regressions found, fixes, deferred items) |
|---|---|---|---|---|
| 2026-10-27 | 1 | `mvnw verify` (48 backend), `ng test --watch=false --browsers=ChromeHeadless` (21), `ng build` | green | W1-01…W1-05 complete; tag `wave-1-done` at `bca21cb`. Branch protection on `main` still requires the owner to mark `Backend` and `Frontend` as required checks. Deferred by design: AUTH-04 (refresh replay), AUTH-12 (`/admin` reload), AUTH-13 (`check-auth` removal). |
| 2026-10-28 | 2 | `mvnw verify` (52 backend), `ng test --watch=false --browsers=ChromeHeadless` (28), `ng build` | green | W2-01…W2-05 complete; Wave 2 exit met (docs match the code, every settings finding fixed or deferred, account deletion tested end to end); tag `wave-2-done`. Deferred: SET-08 (high, unscheduled), SET-03/SET-10 → W3-07, SET-14 → H-02, SET-15 → W3-05, MinIO object cleanup after account deletion. |

**Commit convention:** `<story ID>: <story title>` (for example `P0-05: focus floor`) — one story per commit. Wave done: commit `Wave <n> complete`, tag `wave-<n>-done`.

---

## 3. Next up (in order)

1. **Wave 3 — make the design system real** (`docs/plan/waves.md`): start with **W3-01 token layer** — light-first root, the 8-step type and 7-step spacing scales, three radii, one overlay shadow, and `ThemeService` toggling the derived dark theme. Then W3-02 type adoption, W3-03 spacing adoption, W3-04 radius/elevation, W3-05 inline styles, W3-06 shared stylesheet, W3-07 one accent.
2. **SET-08 — enforce the settings that are stored but never read** (high, not yet scheduled): notification preferences in `NotificationService`, profile/search visibility in `UserService`, and a decision on `allowFollowRequests`. Needs its own story outside Waves 1–4 — see `TRACKER.md` §6.

---

## 4. Deviations from the plan (and why)

| Date | Plan said | We did | Why |
|---|---|---|---|
| 2026-10-27 | Template assumes a greenfield project with raw inputs copied into `docs/source/` | Applied the kit to an existing built project; sources are frozen by git snapshot `75406ea` and listed in `docs/source/MANIFEST.md` instead of copied | The repo predates the kit; copying 1,400+ lines would create duplicate sources that drift. The snapshot hash is the immutable reference. |
| 2026-10-27 | Template uses `W<wave>-<nn>: <title>` for commits | Keep it for tracked stories; other work uses the conventional commits in `docs/CONTRIBUTING.md` | CONTRIBUTING.md already defines commit style; tracked stories need IDs for `git log` traceability. |
| 2026-10-27 | Template makes `CLAUDE.md` the single source of truth | `CLAUDE.md` is the process entry point; `AGENTS.md` stays the code-convention source | Avoid duplicating ~300 lines of stack conventions and creating two sources that drift. |
| 2026-10-27 | P0-06: retune `--primary` until its text contrast passes | Removed `--primary` as a text colour (24 declarations → `--accent-color`), kept it as a surface token, and added `--accent-strong` for solid-button hover | No single colour is both ≥4.5:1 as text on `#181A1B` and ≥4.5:1 behind white button text. Splitting the roles fixes both without changing the button design. |

---

## 5. Rules for anyone working here

- **`TRACKER.md` wins over any stale count or claim elsewhere.** If another document disagrees, fix the document or record the deviation here first.
- **The schema baseline is V1–V51.** Migrations are forward-only; never edit an applied migration.
- **Anonymous data is isolated.** `post_anonymous_map` is never joined in public queries.
- **Authorization is central.** All access rules live in `SecurityConfig`; no `@PreAuthorize`.
- **Assumptions A-01… in `docs/PLAN.md` §3 settle the open questions.** Change one only by updating PLAN §3 and adding a deviation row here.
- **Report exactly what was run.** The backend suite is **52 tests** (`mvnw verify`, Testcontainers PostgreSQL 16) and the frontend is **28 specs** (`ng test --browsers=ChromeHeadless`). Never weaken or delete a test to get green.
- **Wave gate before the next wave.** Full suite over Phase 0 + all earlier waves; record the row above; tag only when green.

---

## 6. Known issues / notes

- **Settings audit (F8):** the audit is written at [`docs/analysis/F_settings.md`](docs/analysis/F_settings.md) (W2-02, 16 findings). **W2-03 closed SET-01/SET-02** (no colour literals; all pairs pass AA, measured in §11), **W2-04 closed SET-04/05/06/09/11/12/13/16** (shared 300 ms debounce, real revert, labels/ring/status, copy and dead-file cleanup, §12), and **W2-05 closed SET-07** (hard delete, `DELETE /api/users/me`, Danger Zone, §13). Still open: **high, unscheduled SET-08 — 10 of the 13 settings are stored but never read**, so the notification preferences and the privacy switches (`showEmail`, `showWebsite`, `showLocation`, `allowDiscovery`, `allowFollowRequests`) do not enforce anything; `showLocation` off still publishes the location. SET-08 needs a cross-cutting enforcement story before the page can claim to be private. Deferred by ownership: SET-03/SET-10 → W3-07, SET-14 → H-02, SET-15 → W3-05.
- **Frontend design audit (F11):** `frontend-audit.md` (2026-10-27) scores the UI **40/100**. Two blockers: the token system is declared but unused (`--fs-*` 0 consumers, `--sp-*` 1) and keyboard focus is invisible (23 `outline: none`, 0 `:focus-visible`). Baselines: 492 hardcoded font sizes, 780 lines / 845 declarations with hardcoded spacing (417 single-value), 293 radius declarations, 243 static inline styles, 54 decorative shadows, 43 uppercase labels. The **P0-05…P0-08** quality floor is now green (visible focus, AA contrast, one breakpoint pair, scoped touch targets); W3-01…W3-07 (token system) and W4-01…W4-05 (identity) remain under the “Margin” direction (PLAN §7.4). Do not patch one-off colors outside those stories.
- **Contrast residual:** the default solid `--primary` button is white on `#4a6cf7` = **4.39:1**, just under AA. The audit’s four failures are fixed; W3-07 retires `--primary` and must choose the solid fill from the measured pair. Until then a custom accent colour can produce an arbitrary ratio.
- **Documentation drift (F1–F4): closed by W2-01.** README/AGENTS/DATABASE/API/AUTH/ARCHITECTURE now match V1–V51 and the 21 controllers; the broken `PROGRESS.md` and `frontend/audit/SETTINGS_AUDIT_REPORT.md` links are gone, and the test suites exist (52 backend / 28 frontend).
- **Missing deployment files (F7):** AGENTS.md lists `scripts/deploy-oci.sh`, `scripts/nginx-ssl.conf` and `.github/workflows/deploy.yml`; only `scripts/db-backup.sh` and `.github/workflows/build.yml` exist. H-03 reconciles or removes the references. `docker-compose.prod.yml` and both Dockerfiles are present.
- **DM encryption wording (F6):** `backend/.../dm/README.md` states messages are stored as plaintext and E2EE is planned. Do not describe DMs as encrypted.
- **Port conflict:** native PostgreSQL often occupies 5432; Docker PostgreSQL is mapped to **5434** for this reason.
- **Working tree note:** the documentation baseline (`CLAUDE.md`, `TRACKER.md`, `docs/PLAN.md`, `docs/plan/`, `docs/analysis/`, `docs/source/`, `frontend-audit.md`, `AGENTS.md`) was committed on 2026-10-27. `.gitignore` remains a pre-existing modification; `.opencode/` and `docs/INTERVIEW.md` are intentionally untracked.
