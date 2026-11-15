# Vayam — Wave backlog

**Version:** v1.4 · 2026-11-03 · W5-16 added from [`../analysis/L_landing.md`](../analysis/L_landing.md) · v1.3 · 2026-11-02 · Wave 5 added from [`../analysis/R_responsive.md`](../analysis/R_responsive.md) · v1.2 · 2026-10-27 · mirrors the IDs in [`../../TRACKER.md`](../../TRACKER.md) · frontend design remediation from [`frontend-audit.md`](../../frontend-audit.md); its P0 quality floor is Phase 0 work, not Wave 2

The build broken into **stories**, wave by wave. Companion to [`../PLAN.md`](../PLAN.md) §11 (delivery and exit criteria) and [`../../TRACKER.md`](../../TRACKER.md) (what is done).

How to read a story:

- **ID**: `P0-nn` (Phase 0), `W<wave>-nn`, `H-nn` (hardening). `TRACKER.md` ticks these IDs.
- **Layer**: `DB` migration/seed · `API` · `UI` · `TEST` · `DOC` · `OPS`.
- **Rules**: where the acceptance criteria live. `PLAN §10` = `docs/PLAN.md` §10; `A-xx` = assumption in `PLAN.md` §3; `F#` = finding in `PLAN.md` §2; `AUDIT F#` = finding in `frontend-audit.md` §3; `AUDIT P#` = priority block in `frontend-audit.md` §6.
- **Size**: S ≈ ≤ 2 dev-days · M ≈ 3–5 · L ≈ 6–10.
- Every story also meets the **Definition of Done**:
  - tests named by `PLAN §10` added and passing (once the harness exists);
  - no test weakened or deleted to get green;
  - docs/catalogues updated where behaviour or data access changed;
  - `TRACKER.md` ticked and one commit made with the story ID;
  - no known regression in earlier stories.

Every wave ends with the **wave gate** (`PLAN §10`): the full suite across Phase 0 and all earlier waves, plus the wave's **Exit** line below. The next wave does not start until it passes. Commit a story as `<ID>: <story title>`; tag a completed wave `wave-<n>-done`.

Endpoints are specified in [`api-catalogue.md`](api-catalogue.md); data in [`schema-usage.md`](schema-usage.md).

---

## Phase 0 — Documentation baseline and design quality floor

The two foundations that must land before feature work: the docs system and the audit's **P0 quality floor**. The audit's “P0” is a priority, not this phase — but it is small, independent, and contains the two blockers (keyboard focus, unused tokens), so it belongs here rather than behind Wave 1.

| ID | Layer | Story | Done when | Size |
|---|---|---|---|---|
| P0-01 | DOC | Bootstrap `CLAUDE.md`, `TRACKER.md`, `docs/PLAN.md`, `docs/plan/*`, `docs/analysis/` and `docs/source/`. Mirror every story ID into the tracker. | All files exist, IDs match between tracker and this file, and the baseline is ready to commit. | S |
| P0-02 | DOC | Owner review of `PLAN.md` §1–§3 and §7.4: confirm scope, findings F1–F11, assumptions A-01…A-18 and the “Margin” direction. | Every correction is applied; no assumption is left unconfirmed; disputed items become new findings/assumptions, not silent edits. | S |
| P0-03 | DOC | Confirm the analysis areas and citation keys in `docs/analysis/README.md`. | Areas are named, scoped and accepted; the template is ready to copy. | S |
| P0-04 | DOC | Write `docs/analysis/A_auth.md` as the reference analysis: coverage table, findings with citations, gaps, open questions. | File follows the template; every gap maps to a PLAN §3 assumption or a new numbered question; it is the format other files copy. | M |
| P0-05 | UI | **Focus floor.** Introduce `--signal: #B3123C` and replace all 23 `outline: none` declarations with one global `:focus-visible` ring using it; remove conflicting per-component focus shadows. Verify tab order through header → sidebar/bottom nav → feed → post actions → dialogs. | No `outline: none` remains; every interactive control shows a visible ring; a keyboard-only pass is recorded in `TRACKER.md`. | M |
| P0-06 | UI | **Contrast floor.** Fix the AA failures: `--primary` 3.97:1, `--accent-hover` 3.91:1, light `--accent-color` 4.13:1, light `--text-muted` 4.47:1. Hover must not reduce contrast. | Both themes pass AA for body text and links; measured foreground/background/ratio pairs are recorded in `TRACKER.md`. | S |
| P0-07 | UI | **Breakpoint floor.** Collapse `767/768` and `479/480` to one boundary each: mobile ≤767, tablet 768–1023, desktop ≥1024. Remove the duplicate `max-width: 768` / `min-width: 768` systems. | One boundary per pair; no layout change at 767 or 768; 375/768/1024 checks pass. | S |
| P0-08 | UI | **Touch floor.** Scope the `pointer: coarse` 44px rule to `nav`, `[role=button]`, `.action-pill` and standalone links; exclude `p a`. | Inline links in post/answer bodies keep line height and do not become 44px blocks; touch controls still meet 44px. | S |

**Exit**: baseline committed, plan reviewed, analysis format demonstrated by file A, and the audit quality floor (P0-05…P0-08) green: visible focus, AA contrast, one breakpoint pair, scoped touch targets.

---

## Wave 1 — Test foundation

Screens/features: the whole backend and frontend, from the outside — there is no test harness today.

| ID | Layer | Story | Endpoints / tables | Rules | Size |
|---|---|---|---|---|---|
| W1-01 | TEST/DB | Add JUnit 5 + Spring Boot Test + MockMvc + Testcontainers PostgreSQL 16. A context-load test and a migration test that starts from an empty database and applies V1–V51, asserting the expected table count and Flyway history. | Flyway V1–V51 · 32 tables | F2, A-09, A-10 | M |
| W1-02 | TEST/UI | Add the Angular CLI Karma/Jasmine harness (headless). Specs for `core/time-ago.ts` (all boundaries) and `core/post-interaction.util.ts` (vote/save toggle, retract, revert on error). | — | F2, A-13 | S |
| W1-03 | TEST/OPS | Add CI test jobs: backend `./mvnw verify --batch-mode` without `-DskipTests`; frontend `npx ng test --watch=false --browsers=ChromeHeadless`. Mark both as required checks. | `.github/workflows/build.yml` | F2, A-09, A-13 | S |
| W1-04 | TEST/API | Contract tests for the auth surface: register (valid/invalid/duplicate), login success/failure, 2FA temp token + verify, refresh, `me` via cookie and Bearer, logout, email verification, forgot/reset password including single-use and expiry. Assert status, body shape and cookie attributes. | `/api/auth/*` | F4, A-09 | M |
| W1-05 | TEST/API | **Critical suite:** permission/isolation tests. Non-authors cannot edit/delete posts or comments; non-participants cannot read/send DMs; anonymous authors never appear in feed/detail/public profile responses; blocked/muted authors are filtered from the global feed; deleted messages stay soft-deleted. | posts · comments · messages · post_anonymous_map | F5, F6, A-11 | M |

**Exit**: `mvnw test` and `ng test` run green in CI on every push/PR; the isolation suite is required and blocks merges.

---

## Wave 2 — Documentation truth and settings quality

Screens/features: README/AGENTS/API/DATABASE docs, `/settings` and account lifecycle. The audit's P0 quality floor is **Phase 0** (P0-05…P0-08), not this wave; IDs W2-06…W2-09 were retired before execution and must not be reused.

| ID | Layer | Story | Endpoints / tables | Rules | Size |
|---|---|---|---|---|---|
| W2-01 | DOC | Truth pass over existing docs: correct migration/table counts (V1–V51, 32 tables), route/feature lists, missing links (`PROGRESS.md`, settings audit), and AGENTS references to files that do not exist. Bring `docs/API.md` up to date for email verification, reset, username/email change, admin, drafts, QnA votes and DM deletion. | — | F1, F3, F4, F7 | M |
| W2-02 | DOC/UI | Re-run the settings audit against `settings-page.component.ts`; write `docs/analysis/F_settings.md` with findings, screenshots/selectors and a disposition per issue. | `/settings` | F8 | S |
| W2-03 | UI | Replace the remaining hardcoded light colors in settings with theme-aware `var(--*)` tokens; verify both themes and contrast. | `styles.css` · settings styles | F8, AGENTS CSS rule | M |
| W2-04 | UI | Debounce settings toggles with a 300ms trailing delay, keep the optimistic update, and revert on request failure. Add a spec that rapid toggles produce one request. | `PUT /api/settings` | F8 | S |
| W2-05 | API/UI | Account deletion: `DELETE /api/users/me` requiring the current password, cascading owned data per the schema, clearing both auth cookies; a Danger Zone in settings with typed confirmation. Add isolation tests. | `DELETE /api/users/me` · `users` and owned rows | F8, PLAN §9 | L |

**Exit**: docs match the code; each settings-audit issue is fixed or explicitly deferred in `TRACKER.md`; account deletion is tested end to end.

---

## Wave 3 — Make the design system real

Screens/features: `frontend/src/styles.css`, the shared layer and all 48 components. No visual redesign in this wave — token migration only (AUDIT P1).

| ID | Layer | Story | Endpoints / tables | Rules | Size |
|---|---|---|---|---|---|
| W3-01 | UI | **Token layer.** Invert the theme root to light-first (`--paper`), derive dark, and define exactly: `--ink/--paper/--surface/--rule/--muted/--signal`, the 8-step `--fs-*`, the 7-step `--sp-*` (add `--sp-3xl`), `--r-flat/soft/round`, one overlay shadow and the container widths. Update `ThemeService` to toggle the derived dark theme. | `styles.css` · `theme.service.ts` | AUDIT F1, F2, F4, F5, F12; A-16; P1-5,7,8,9 | M |
| W3-02 | UI | **Type scale adoption.** Replace the 492 hardcoded `font-size` declarations with `--fs-*`; map the 19 shipped sizes onto the 8-step scale without changing layout intent. | all component styles | AUDIT F1, §2.2; P1-5; A-16 | L |
| W3-03 | UI | **Spacing adoption.** Replace the 780 lines / 845 declarations with hardcoded `padding`/`margin` (417 single-value) with `--sp-*`; move component max-widths onto the container tokens. | all component styles | AUDIT F1, §2.3; P1-5 | L |
| W3-04 | UI | **Radius and elevation.** Normalize 293 radius declarations to the three `--r-*` tokens; remove the 54 decorative `0 4px 6px rgba(0,0,0,.1)` shadows; keep one shadow on true overlays only. | all component styles | AUDIT F4, F5; P1-8,9 | M |
| W3-05 | UI | **Inline styles.** Move the 243 static `style="…"` declarations into component classes; keep only genuinely dynamic bindings and document each. | 25 components | AUDIT F11; P1-10 | L |
| W3-06 | UI | **Shared stylesheet.** Extract `.action-pill`, `.post-meta`, `.avatar-img/.avatar-initials`, `.flair--job` (and the other duplicated flair variants) into one shared stylesheet; delete the per-component copies. | `shared/` · 7 components | AUDIT F16; AGENTS CSS rule; P1-11 | M |
| W3-07 | UI | **One accent.** Keep one chromatic signal: delete `--primary`, `--primary-rgb`, `--accent-color`, `--accent-hover` and the `--color-*` duplicates; keep `--danger`/`--success`; replace 23 `#e74c3c` and the pastel chips with tokens; point the Settings accent picker at `--signal`. | `styles.css` · settings · 20 components | AUDIT F2, F3, F12, F17; A-18; P1-6,7 | M |

**Exit**: every declared token has a consumer; 0 hardcoded `font-size`/spacing values; ≤3 radius values; shadows only on overlays; 0 static inline styles; each duplicated block has one definition; one accent token drives the entire UI.

---

## Wave 4 — Visual identity

Screens/features: typography across the app, feed measure, a new `/` hero, copy and motion. This is the entire boldness budget (AUDIT P2, A-15).

| ID | Layer | Story | Endpoints / tables | Rules | Size |
|---|---|---|---|---|---|
| W4-01 | UI | **Typography.** Load **Newsreader** (fallback Source Serif 4) for reading and **IBM Plex Sans** for UI — self-hosted or preconnected, no render-blocking `@import`. Apply the 8-step scale, body `1.125rem/1.65`, labels `0.8125rem/600`; delete all 43 `text-transform: uppercase` label declarations except the logo mark. | `styles.css` · `index.html` | AUDIT F6, F7, F18; P2-12,13; A-16 | L |
| W4-02 | UI | **Reading measure.** Set the feed to `--container-feed` (680px / ~70ch), keep post detail ~73ch, and restore in-article heading hierarchy so body `h1` is not a 1.7× jump. Verify at 375/768/1024/1440, and do not widen the Markdown-table overflow (`R_responsive.md` R-01; fixed in W5-02). | `feed-page` · `post-detail` · shared markdown | AUDIT F14; P2-14 | M |
| W4-03 | UI | **Hero at `/`.** Move the default route from a bare feed to one landing moment built on Vayam's signed/anonymous duality (a live “we” statement from real posts, or the duality shown once, plainly). One CTA into the feed; guests and signed-in users both get a clear next step. Keep `/feed` public. | `/` · `app.routes.ts` · new hero component | AUDIT F8; A-15; P2-15 | L |
| W4-04 | DOC/UI | **Copy pass.** One verb per action: “Welcome Back” vs “Sign in”, “Create Post” vs “Create the first post”, toast register, and link names that match their destination. Sentence case, plain verbs. Composer and Share copy belong to W5-04/W5-05/W5-09; do not rewrite them here. | auth · feed · post · toasts | AUDIT F15; P2-16; skill §Writing | M |
| W4-05 | UI | **Motion and chrome.** Replace `transition: all` with explicit properties; fix `.post-item:hover` so padding/margin do not reflow; remove the decorative purple gradient washes; keep the global reduced-motion block and add no entrance animations. | `styles.css` · feed · community detail | AUDIT F13, F17, §2.5; A-17 | S |

**Exit**: two distinct typefaces live; 0 uppercase labels outside the logo; feed measures ≤80ch; `/` hero shipped with one CTA; copy checklist clean; no hover reflow or decorative gradients; responsive and reduced-motion checks pass.

---

## Wave 5 — Phone, tablet and core flows

Screens/features: the app shell (header, tab bar, rail, sidebar), feed card and actions, comments, the composer, DMs, settings and overlays. Source: [`../analysis/R_responsive.md`](../analysis/R_responsive.md) (R-01…R-31, stories R-S1…R-S14). Runs after the Wave 4 gate. No new visual language: everything uses the Wave 3 tokens and the Wave 4 typography.

| ID | Layer | Story | Endpoints / tables | Rules | Size |
|---|---|---|---|---|---|
| W5-01 | API/UI/TEST | **Anonymity fixed at publish.** `updatePost` rejects a changed `isAnonymous` on a published or scheduled post with 400 (drafts may still change). The edit screen shows "Posted as you / Anonymous" read-only. Contract test: flipping either direction on a published post returns 400 and leaves `post_anonymous_map` unchanged; flipping on a draft is allowed. | `PUT /api/posts/{id}` · `posts`, `post_anonymous_map` | A-20; §6.4; R-28 | S |
| W5-02 | UI/TEST | **No sideways scroll.** Community tab strip and tag chips scroll in their own row; questions header and stats wrap; previews clamp instead of `nowrap`; Markdown `table`/`pre` get scroll wrappers; profile fits at 320. Add the Playwright overflow check (mocked API, 360/768/1024, main routes) to CI. | `community-detail` · `question-list` · markdown rendering · `profile-view` · CI | A-21; R-01, R-14 | M |
| W5-03 | UI | **Safe areas and one sheet.** `viewport-fit=cover`; header/tab bar/composer insets; one shared bottom-sheet component (scrim, above the tab bar, Cancel row, Escape and back gesture, guest-aware items) used by the post and comment menus. | `index.html` · shell · `post-actions-menu` · `comment-actions-menu` | A-19, A-21; R-02, R-03, R-11 | M |
| W5-04 | UI/TEST | **Sign-in return and share.** Login honours a same-origin `redirectUrl`; every guest action passes it; phones get a "Sign in to vote" sheet instead of leaving the page. Share calls `navigator.share`, falls back to Copy link, and keeps "Send in a message" for signed-in users; guests can copy a link. Specs for the redirect (including a rejected off-site URL). | `login` · feed · post detail · `share-dm-modal` | R-15, R-16 | S |
| W5-05 | UI/TEST | **Composer correctness.** Inline validation of title and body with focus on the first error; the server's `message` shown beside the actions; uploads start on selection with per-file progress and retry; drafts keep their id and save/publish through `PUT /api/posts/{id}`; confirm before a draft replaces typed text; `canDeactivate` guard plus per-user local autosave; community list = your communities first, restricted ones marked, "Join to post" for the rest; schedule `min`, required date, time zone, outcome-named button; Cancel/back returns to where you came from. | `create-post` · `POST`/`PUT /api/posts` · `/api/storage/upload` | R-25, R-26, R-27, R-29 | M |
| W5-06 | UI | **One post card.** Extract `<app-post-card>` and `<app-post-action-bar>` from the five copies (feed, post detail, community, both profile pages); actions get `aria-label` + `aria-pressed`; the title link is the card's hit area; previews are plain text clamped to three lines; "Show more" replaces Prev/Next; meta row on one line with no empty separator and no duplicate community; comment count includes replies. | 5 components · `shared/` | R-10, R-17, R-18, R-19, R-21 | M |
| W5-07 | UI | **Phone and tablet navigation.** Tab bar per A-19 with labels always on and a Messages badge; header search icon below 1024; navigation rail at 768–1023; remove the hamburger, Menu tab and phone drawer; `.navbar` on `--header-height`; coarse-pointer alignment of header links. | shell · `app-header` · `app-sidebar` · `bottom-nav` | A-19; R-04, R-06, R-07, R-08 | L |
| W5-08 | UI | **Focused-task shells.** DM conversation, composer and auth routes hide the tab bar; chat on `dvh` with `interactive-widget=resizes-content`, 16px input, sticky elements below the header; auth pages without the double `100vh` and with a minimal header. | `dm-chat` · `dm-list` · auth pages · route data | A-19; R-05, R-08 | M |
| W5-09 | UI | **Composer redesign.** One component for create and edit; "To" and type chips at the top; auto-growing body with the formatting row above the keyboard; sticky bottom bar with the identity switch and Post; keyboard-reachable toolbar, labelled content field, fixed link icon; desktop preview beside the editor at ≥1280. Signed-in feed prompt and guest "Sign in to post". | `create-post` · `edit-post` · `markdown-editor` · feed | A-15, A-20; R-24, R-28, R-30; `R_responsive.md` composer wireframe | L |
| W5-10 | UI | **Phone density.** One 16px gutter; edge-to-edge lists; question votes in a row under the body; profile name before actions; questions list title first; guest prompts instead of member-only buttons. | feed · question detail/list · profile · communities | R-09, R-10 | M |
| W5-11 | UI | **Comments on phones.** Collapsed composer that expands on focus; mention list and GIF picker that fit the screen; comment meta aligned with posts (no monospace time); comment vote colours match the post-card states. | `comment-list` · `comment` · `gif-picker` | R-20, R-21, R-22 | M |
| W5-12 | UI | **Feed type filter.** Chips for General / Achievement / Project / Job on the existing `GET /api/posts?type=`; scroll in-row on phones; selection in the URL. ("My communities" scope needs a product decision and a new query; not in this story.) | feed · `GET /api/posts` | R-23 | S |
| W5-13 | UI | **Overlays and settings.** `inset: 0` + `dvh` for every overlay; share-to-DM, project form and notifications as phone sheets; GIF picker clamped; settings as a list of sections with `/settings/:section` routes and back navigation. | overlays · `notification-bell` · `settings-page` · `app.routes.ts` | A-19; R-11, R-12 | M |
| W5-14 | API/TEST | **Server-side post validation.** Bean validation on `CreatePostRequest` (non-blank title and body, lengths matching the columns); reject a past `scheduledAt`; specific 400 messages the composer can show. (Restricting `mediaUrls` to storage objects is H-01.) | `POST`/`PUT /api/posts` | R-31 | S |
| W5-15 | UI | **Large-screen context column.** At ≥1280 the community About panel sits beside the posts, and post detail keeps the community card beside the article. No invented widgets. | `community-detail` · `post-detail` | R-13 | S |
| W5-16 | UI/TEST | **Landing page without app chrome.** `/` gets `chrome: 'landing'` route data (extends W5-08's switch): no sidebar, rail, tab bar, hamburger or header search; header = logo + Sign in; footer with legal links and version. Rebuild `features/home` to `L_landing.md` §4: plain-ink headline, Signed/Anonymous specimen with the real anonymity rule, Join Vayam + Read the feed first, "Recently written" from `GET /api/posts?size=3` (hidden on error/empty), "Where to start" rows. Signed-in behaviour per Q-L01. Playwright: no sidebar and hero centred on `/` at 1440/1024/768/375, sidebar still on `/feed`; specs per §5. | `app.component` · `app-header` · `features/home` · `GET /api/posts` | A-22, A-15, A-20; L-01…L-09 | M |

**Exit**: the Playwright overflow check is green in CI at 360/768/1024 on the main routes; no phone drawer, tab labels always visible, rail at 768–1023; every overlay closes on Escape and on back; Publish never fails silently and no draft is duplicated; login returns to `redirectUrl`; changing anonymity on a published post is rejected by a contract test; `/` renders without sidebar, rail or tab bar with its hero centred on the window; inputs ≥16px; keyboard and touch passes at 375/768/1024/1440 recorded in `TRACKER.md`.

---

## Hardening

| ID | Layer | Story | Done when | Size |
|---|---|---|---|---|
| H-01 | OPS | Security sweep: secret scan, auth-bypass probes, anonymous-leak review, rate-limit/header review, `npm audit` and Maven dependency check. Findings in [`../analysis/S_security.md`](../analysis/S_security.md) (2026-11-15: 3 critical, 12 high); fixed as H-01a…H-01e. | Findings fixed or logged with severity; no critical/high open. | M |
| H-01a | API/TEST | **Anonymity leaks** (SEC-01…07): profile lists, counts and comment lists without other users' anonymous items; every comment on an anonymous post anonymous to everyone (data migration); no actor on notifications for anonymous actions; mute/block/ban do not filter anonymous posts. | `post` · `comment` · `notification` · `user` | Contract tests per leak, red-checked. | M |
| H-01b | API/TEST | **Visibility and authorization** (SEC-08…16): one view rule for private communities and unpublished posts across detail, comments, votes, saves, feeds, search and members; email to its owner only; owner-only storage delete; media URLs limited to storage paths; bans enforced; visibility changes owner/admin only. | `post` · `comment` · `search` · `community` · `storage` · `user` | Contract tests. | M |
| H-01c | API/UI/TEST | **WebSocket** (SEC-17, SEC-18): authenticate STOMP from the HttpOnly cookie at the handshake; reject anonymous CONNECT, non-participant SUBSCRIBE and client SEND to broker prefixes; origins from the CORS list; remove `/api/auth/token`. | `config` · `dm` · `websocket.service` | Tests. | M |
| H-01d | API/TEST | **Sessions and headers** (SEC-19…21, SEC-24): token version and refresh rotation with reuse detection; revoke on logout/password change/reset; auth rate limits; Origin check on unsafe methods; security headers (API + nginx). | `auth` · `config` · `nginx.conf` · migration | Tests. | M |
| H-01e | OPS | **Dependencies** (SEC-22, SEC-23): Spring Boot 3.5.16 (last 3.x) with clean overrides; Angular 21 via `ng update`; no critical/high in `npm audit --omit=dev`; OSV runtime query down to advisories unreachable in Vayam. | `pom.xml` · `package.json` · CI/Docker Node 24 | All suites green. | M |
| H-01f | OPS | **Spring Boot 4.1** (owner decision 2026-11-15): Spring Framework 7, Jackson 3, Hibernate 7, Spring Security 7; MinIO client 8.6 (OkHttp 5). Clears the last three backend advisories and returns to a supported line. | `pom.xml` · backend-wide | OSV runtime query clean; all suites green. | L |
| H-02 | TEST/UI | Performance, accessibility and design regression pass: feed query counts, Lighthouse budgets, keyboard navigation, focus, labels, contrast at 375/768/1024/1440; re-run the audit appendix counts (tokens, radii, inline styles, uppercase). | Budgets and audit counts recorded in `TRACKER.md`; regressions fixed. | M |
| H-03 | OPS | Deployment and backup drill on a clean host using `docker-compose.prod.yml`; restore from `scripts/db-backup.sh`; reconcile or remove the missing OCI/deploy file references in AGENTS. | Runbook passes; AGENTS/docs reflect the real deployment path. | M |

**Exit**: hardening rows green; tag `wave-hardening-done` only after the full suite passes on the production-like stack.
