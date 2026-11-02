# Analysis index

**Version:** v1.2 · 2026-10-28 · areas confirmed in P0-03; F written in W2-02

One file per area, written against `_TEMPLATE_analysis.md`. Phase **UNDERSTAND**: these files are what `docs/PLAN.md` cites instead of re-reading the code.

**Status:** confirmed in **P0-03** (2026-10-27). **A** is the worked reference, written in **P0-04** (`A_auth.md`); **F** was re-run in **W2-02** (2026-10-28) after the original report was deleted. B, C, D, E, G and H follow in later waves.

| Area | File | Scope | Primary sources | Status |
|---|---|---|---|---|
| A | `A_auth.md` | Registration, login, refresh, logout, 2FA, email verification, password reset, username/email change, cookie/JWT handling, `SecurityConfig` permissions | `auth/`, `config/SecurityConfig.java`, `user/UserSettingsController.java`, `docs/AUTH.md`, migrations V1, V6, V27, V34, V49 | **Reference written (P0-04)** — 19 findings, 14 open questions, Wave 1 test targets |
| B | `B_content.md` | Posts, anonymous mapping, comments, votes, saves, drafts, scheduled/pinned posts, follow, block, mute, report | `post/`, `comment/`, `follow/`, `block/`, `mute/`, `report/`, migrations V7–V9, V19–V23, V26, V33, V35, V37, V45 | Not started |
| C | `C_communities.md` | Community CRUD, roles, invites, join requests, rules, bans, tags, moderation log, reports/admin | `community/`, `admin/`, `report/`, migrations V4, V28, V30–V32, V38–V39, V42–V44 | Not started |
| D | `D_features.md` | Q&A, DMs, projects, search, storage, GIF | `qna/`, `dm/`, `project/`, `search/`, `storage/`, `gif/`, migrations V5, V14, V17–V18, V41, V46–V47, V50–V51 | Not started |
| E | `E_frontend.md` | Shell, routes, guards/interceptor, settings, responsive tokens, accessibility, state patterns | `frontend/src/app/app.routes.ts`, `core/`, `features/`, `styles.css`, `AGENTS.md` | Not started |
| F | `F_settings.md` | Settings/account audit: what each setting actually does, hardcoded colours and contrast, toggle debounce and revert, accessibility, account deletion, theme behaviour | `features/settings/`, `core/settings.service.ts`, `user/UserSettings*`, `notification/NotificationService`, `user/UserService`, `styles.css` | **Written (W2-02), closed in W2-03/04/05** — 16 findings (SET-01…SET-16), SET-07 fixed, SET-08 deferred; §13 records account deletion |
| G | `G_operations.md` | Build, CI, Docker, Nginx, MinIO, mail, backup/restore, deployment gaps | `docker-compose*.yml`, `Dockerfile`s, `frontend/nginx.conf`, `.github/workflows/`, `scripts/`, `docs/SETUP.md` | Not started |
| H | `H_design.md` | Frontend design system: tokens, type, color, radius, spacing, elevation, focus, responsiveness, copy, motion | `frontend-audit.md`, `.claude/skills/frontend-design/SKILL.md`, `frontend/src/styles.css`, component styles, `docs/PLAN.md` §7.4 | Source audit exists; analysis not started |
| R | `R_responsive.md` | Responsive layout at 320–1440: overflow, navigation model (tab bar, drawer, rail), safe areas, sheets and overlays, phone density, DM/settings/auth shells | Playwright measurements of guest routes at ten widths; `app.component.ts`, `app-header`, `app-sidebar`, `bottom-nav`, `dm-chat`, `settings-page`, overlay components, `index.html` | **Written 2026-11-02** — 31 findings (R-01…R-31, incl. feed card, post actions, comments, feed by viewer and the post composer), 14 proposed stories (R-S1…R-S14), not yet scheduled |

## Phase 0 artifacts

| File | What it is | Status |
|---|---|---|
| `P0-02_plan_verification.md` | Claim-by-claim verification of `PLAN.md` §2, §3 and §7.4 against snapshot `75406ea`; records the corrections and the palette decision | Written 2026-10-27; signed off the same day (kept `--surface #FBFBF8` and `--rule #C7C6BC`) |

## Rules

1. **Read the code, not only the docs.** README/AGENTS/DATABASE are known to lag (PLAN §2 F1–F4); cite the file and line you actually opened.
2. **Coverage table first.** A file is not done until §0.2 says what was read and what does not exist.
3. **Mark inferences `derived`.** A guess must never read like a fact.
4. **Gaps become assumptions.** Every gap or `Q-##` must map to an `A-##` in `PLAN.md` §3, or the plan is not settled.
5. **No duplication.** Cross-reference `PLAN §x`, `API §x`, `migration V<n>`; do not paste whole tables or endpoint lists.
6. **One area per file.** Keep the section numbering stable so stories can cite `B §5.2`.
