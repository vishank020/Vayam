# P0-02 - PLAN verification report

**Date:** 2026-10-27
**Scope:** `docs/PLAN.md` section 2 (F1-F11), section 3 (A-01-A-18) and section 7.4 ("Margin")
**Baseline:** git snapshot `75406ea` for the repository; working tree for the P0-05...P0-08 changes
**Method:** file and line counts, `git ls-tree`/`git show` against `75406ea`, ripgrep, route and migration inspection, and a Node implementation of the WCAG 2.1 sRGB contrast formula. No backend was running; claims about runtime behaviour are read from code, not exercised.

This report answers the owner's request to verify the PLAN's claims before P0-02 sign-off. It separates **facts that check out**, **facts that are wrong or imprecise**, and **judgement calls that cannot be verified**.

---

## 1. Verdict

| Section | Result |
|---|---|
| **section 2 findings** | 9 of 11 are substantively correct. **F1** has one wrong attribution (the README does not say "15 tables"). **F11** has five numeric errors: the spacing count, `--accent-color`, `--primary-rgb`, the shadow count and the radius-value count. |
| **section 3 assumptions** | The factual bases for A-01, A-03, A-05, A-06, A-11, A-12, A-13, A-14 and A-18 check out. A-09 describes a target test stack, not the current one: JUnit 5 and MockMvc arrive with `spring-boot-starter-test`, but Testcontainers is not declared in `pom.xml`. The rest are policy or design decisions, not facts. |
| **section 7.4** | The text colours and the signal pass AA. Two palette claims fail: `--surface` is **1.08:1** on `--paper` (the "1.4:1 step" is geometrically impossible; pure white is only 1.12:1), and `--rule` is **1.53:1 / 1.66:1**, not ~1.8:1. The "402 spacing values" is not reproducible. |

**Bottom line:** the direction is sound. The original text could not be approved as written; the factual corrections are now applied to `docs/PLAN.md`. The owner kept both palette tokens on 2026-10-27 (`--surface #FBFBF8`, `--rule #C7C6BC`), so the design uses rule-led separation rather than a luminance step.

---

## 2. Section 2 findings

### F1 - Documentation drift: partly correct

| Claim | Evidence | Verdict |
|---|---|---|
| README says V1-V36 | `README.md:30` and `README.md:54` | **Correct** |
| README says "15 tables" | No `15 tables` string in `README.md`; the only "Migrations / Tables" table is the V1-V36 migration map | **Wrong attribution** |
| `docs/database-schema.md` omits newer tables | It lists **15** table rows (`users` ... `reports`); the migrations create **32** unique tables | **Correct** |
| Repo has V1-V51 | 51 files matching `V*.sql` | **Correct** |
| Repo has 32 tables | 32 `CREATE TABLE` statements, 32 unique names, no `DROP TABLE` | **Correct** |
| AGENTS repeats V36 while describing V37-V49 | `AGENTS.md:16` says 36 migrations; the migration table ends at V49 | **Correct**, but stale: V50-V51 now exist and are not listed anywhere in AGENTS |

**Correction:** say "README says V1-V36; `docs/database-schema.md` lists 15 of 32 tables", and note that AGENTS stops at V49 while the schema is at V51. The same "15 tables" mistake was in `docs/source/MANIFEST.md:9`; it is fixed there.

### F2 - No automated tests: correct

- `*.spec.ts` and `*Test.java` outside `node_modules`/`target`/`dist`: **0**.
- `.github/workflows/build.yml:28` runs `./mvnw verify -DskipTests --batch-mode`.
- `.github/workflows/build.yml:51` runs `npx ng build`.
- `frontend/package.json` has the Angular `test` script and Karma/Jasmine installed, but no specs.

**Verdict: verified.**

### F3 - Broken links: correct

- `README.md:108` links `PROGRESS.md`; the file does not exist.
- `AGENTS.md:263` links `frontend/audit/SETTINGS_AUDIT_REPORT.md`; the file does not exist.
- **Verdict: verified.**

### F4 - API docs lag the code: correct

`docs/API.md` is 597 lines and covers the base auth/users/posts surface, but a fixed-string search returns **0 hits** for each of: `verify-email`, `forgot-password`, `reset-password`, `/api/auth/username`, `/api/auth/email`, `/api/admin`, `draft`, `qna`, `votes`, `DELETE /api/dm`.

**Verdict: verified.** (The claim is "predates", not "missing every endpoint"; the base surface is present.)

### F5 - Feature surface exceeds the roadmap: correct

Routes exist for `/admin` (`app.routes.ts:156`, `adminGuard`), `/drafts` (`:163`), `/privacy-policy` (`:37`), `/terms-and-conditions` (`:43`), `/verify-email` (`:31`), `/forgot-password` (`:19`) and `/reset-password` (`:25`). Backend Q&A voting exists (`QnaController.voteQuestion/voteAnswer`, `qna_votes` table).

README and `DEVELOPMENT_PLAN.md` have **0** mentions of admin, drafts, legal pages, anonymous browsing, email verification or QnA voting. The only "vote" hits are post/comment upvotes and the upvoted-posts tab.

**Verdict: verified.**

### F6 - DM encryption claim: correct

- `README.md:25`: "DM (E2EE-ready)".
- `backend/src/main/java/com/community/dm/README.md:3`: messages are stored as plaintext; E2EE is planned.
- Public-key endpoints exist (`PUT /api/users/me/public-key`, `GET /api/users/{id}/public-key`, `UserService.updatePublicKey/getPublicKey`).

**Verdict: verified.** "E2EE-ready" is misleading; A-11's "plaintext, do not claim encryption" is the right correction.

### F7 - Deployment references partially missing: correct

Exist: `docker-compose.prod.yml`, `backend/Dockerfile`, `frontend/Dockerfile`, `frontend/nginx.conf`, `backend/src/main/resources/application-prod.yml`.

Missing: `scripts/deploy-oci.sh`, `scripts/nginx-ssl.conf`, `.github/workflows/deploy.yml`. `scripts/db-backup.sh` **does exist**, so it is not part of the missing set.

**Verdict: verified.**

### F8 - Settings audit issues unresolved: correct

- `AGENTS.md` "Known Issues" records hardcoded light colours, no toggle debounce, no account deletion.
- `settings-page.component.ts` has hardcoded light-only colours such as `#dcfce7`/`#166534` and `#fde8e8`/`#c0392b`.
- Only the accent stream is debounced (`debounceTime(500)`); the boolean toggles write immediately.
- No account-deletion endpoint or UI exists (`delete account` search: 0 hits).
- The referenced audit report does not exist.

**Verdict: verified.**

### F9 - No seed dataset: correct

No `data.sql`, `seed*.sql` or fixture SQL; no `INSERT INTO users|posts|communities` outside migrations.

**Verdict: verified.**

### F10 - Strong conventions: correct

`AGENTS.md` documents the cookie JWT, anonymous isolation, Flyway-only, record DTOs, token layer and no-Lombok rules. This is a judgement about quality but the rules are present.

**Verdict: verified as a description of the document.**

### F11 - Design system not wired: mostly correct, five numbers wrong

Baseline is the `75406ea` frontend (`frontend/src`, 82 `.ts`/`.css` files).

| Claim | Measured | Verdict |
|---|---|---|
| Audit score 40/100 | `frontend-audit.md:18` | Correct |
| `--fs-*` 0 consumers | 0 | Correct |
| `--sp-*` 1 consumer | 1 | Correct |
| 492 hardcoded font sizes | 492 lines | Correct |
| 402 hardcoded spacing values | **780** lines contain a hardcoded `padding`/`margin` (`845` declarations; `417` lines use a single px/rem value; `410` a single rem value) | **Not reproducible as stated** |
| 293 radius declarations | 293 | Correct |
| "across 11 values" | 11 distinct **px** values, but **12** numeric values including `50%`; **16** raw declaration values including `0`, `inherit` and two-value shorthands | **Imprecise** |
| 243 inline styles | 243 | Correct |
| `--accent-color` 79 uses | **89** | **Wrong** |
| `--primary` 45 uses | 45 | Correct |
| `--primary-rgb` 28 uses | **29** | **Wrong** |
| 23 `outline: none` | 23 | Correct |
| 0 `:focus-visible` | 0 | Correct |
| 43 uppercase labels | 43 | Correct |
| 55 decorative shadows | **54** `box-shadow` declarations in 30 files; no `drop-shadow`/`text-shadow` | **Wrong by one** |
| 767/768 breakpoint split | 9 x `max-width: 768px` + 32 x `767px` at baseline | Correct |
| 1.12:1 elevation step | Dark `--bg-elevated` `#222426` on `#181A1B` = 1.12; light = 1.05 | Correct for dark |

**Correction:** cite the definition with the number. For spacing, "780 lines / 845 declarations with a hardcoded padding or margin (417 single-value)" is defensible; "402" is not. Use 89, 29, 54 and "12 numeric values" for the rest.

---

## 3. Section 3 assumptions

| ID | Factual basis | Verdict |
|---|---|---|
| A-01 | `DEVELOPMENT_PLAN.md` marks Phases 1-9 complete | Verified |
| A-02 | `AGENTS.md`, `CLAUDE.md`, PLAN exist | Policy; verified as a division of ownership |
| A-03 | 51 migrations `V1`-`V51` | Verified |
| A-04 | `docs/CONTRIBUTING.md` exists | Policy; verified as a documented convention |
| A-05 | `75406ea` is a commit; `docs/source/MANIFEST.md` exists and pins it | Verified |
| A-06 | `docs/API.md`, `AUTH.md`, `DATABASE.md`, `database-schema.md` exist | Verified |
| A-07/A-08 | "code wins", "tests first" | Policy; no factual check |
| A-09 | `spring-boot-starter-test` is present; **JUnit 5, MockMvc and Testcontainers are not declared as such** (JUnit/MockMvc come transitively with the starter; Testcontainers is absent) | **Target, not current state** - keep as a Wave 1 deliverable |
| A-10 | No seed dataset | Policy; verified premise (F9) |
| A-11 | DM README says plaintext; public-key endpoints exist | Verified |
| A-12 | `docker-compose.prod.yml` + Dockerfiles + Nginx exist; the three scripts are missing | Verified |
| A-13 | Angular `^18.2.0`, Karma `~6.4.0`, Jasmine core `~5.1.0` | Verified |
| A-14 | `.claude/skills/frontend-design/SKILL.md` exists | Verified |
| A-15/A-16/A-17 | "Margin", token set, sequencing | Design decisions; not verifiable |
| A-18 | `app.component.ts:137-149` writes `--primary` and `--primary-rgb` from the saved accent | Verified |

---

## 4. Section 7.4 "Margin" claims

Contrast is computed with the WCAG 2.1 sRGB formula. Light surfaces are `--paper #F1F2EE` and `--surface #FBFBF8`; dark is `--ink #121814`.

| Claim | Measured | Verdict |
|---|---|---|
| `--ink` on `--paper` | 16.01:1 | Pass |
| `--muted` AA on paper / surface | 5.28 / 5.73 | **Pass** |
| `--signal` `#B3123C` on paper / surface | 6.09 / 6.60 | **Pass** |
| White on `--signal` | 6.84 | **Pass** |
| Dark `--signal` `#FF6B8A` on ink | 6.62 | **Pass** |
| `--surface` "a real step from paper, not 1.12:1" | **1.08:1** | **Fail, and the stated goal is impossible** |
| `--rule` `#C7C6BC` "~1.8:1" | **1.53:1 on paper; 1.66:1 on surface** | **Fail** |
| Feed measure via `--container-feed` 680px, declared and unused | Declared once (`styles.css:30`), 0 consumers | Pass |
| 55 decorative shadows | 54 | **Off by one** |
| Delete 402 hardcoded spacing values | 780 lines / 845 declarations (see F11) | **Unreproducible** |
| Current dark elevation step 1.12:1 | 1.12 | Pass (dark only; light 1.05) |
| 23 `outline: none`, 0 `:focus-visible` | 23 / 0 at baseline | Pass |

### The two palette problems

**`--surface` cannot be a 1.4:1 step.** `--paper #F1F2EE` has relative luminance 0.884. Pure white against it is `(1.05 / 0.934) = 1.12:1`. No lighter surface can exceed 1.12:1. A 1.4:1 step would require a surface brighter than white. The audit's "real 1.4:1 step" is arithmetically impossible; the PLAN's "not 1.12:1" is also contradicted by the proposed 1.08:1.

The honest options are:

1. **Keep `#FBFBF8` (1.08:1)** and describe separation as coming from the 1px `--rule` plus overlay shadows, which is what the next paragraph of 7.4 already says. This is the recommended correction because it matches the "no decorative shadows" rule and avoids glare.
2. **Use `#FFFFFF` (1.12:1)** for the maximum possible luminance step; still not a "real step" by the audit's own 1.12 threshold.

**`--rule` is not 1.8:1.** `#C7C6BC` gives 1.53:1 on paper and 1.66:1 on surface. To reach the stated ~1.8:1 on paper, the token would need to be about `#B9B8AC` (1.78:1 paper / 1.93:1 surface). Keeping `#C7C6BC` is fine for a quiet hairline, but then the text must say ~1.5-1.7:1, not 1.8:1. This is a design choice, not a typo.

### Stale after P0-06

`PLAN.md` section 7.3 said "the current light accent is 4.13:1 and light muted 4.47:1". Those were the pre-P0-06 values. After P0-06 the light accent is `#4F46E5` (5.81:1) and muted `#5F6672` (5.35:1). The sentence is now past tense.

---

## 5. Judgement calls (not verifiable)

These are direction, not fact, and should not be presented as measurements:

- The 40/100 score and the "generic dashboard"/"template default" verdict.
- "The Settings picker recolors roughly half the UI" (45 + 29 = 74 `--primary*` uses vs 89 `--accent-color` uses is ~45%, so "roughly half" is fair).
- Newsreader vs Source Serif 4, IBM Plex Sans, 70ch, the `/` hero, the "one bold moment" rule.
- "No 8/10/12/16/20/24 radii" as a target (the baseline has all of them).

---

## 6. Corrections applied

- `docs/PLAN.md` F1: correct the "15 tables" attribution and add V50-V51 to the AGENTS drift.
- `docs/PLAN.md` F11: replace 402, 79, 28, 55 and "11 values" with the measured definitions.
- `docs/PLAN.md` 7.3: mark the 4.13/4.47 contrast figures as pre-P0-06.
- `docs/PLAN.md` 7.4: correct `--surface` and `--rule` descriptions and the spacing count.
- `frontend-audit.md`: add a verification errata block and correct the five figures so the source audit does not keep contradicting the measured baseline.
- `docs/source/MANIFEST.md`: fix the README "15 tables" note.
- `docs/plan/waves.md` and `TRACKER.md`: carry the measured counts into W3-03/W3-04 and the known-issues baseline.

## 7. P0-02 decisions (resolved 2026-10-27)

1. **Surface separation:** keep `#FBFBF8` + rule (chosen). It is not a visible luminance step; the rule does the work. `#FFFFFF` (1.12:1 max) was declined.
2. **Rule strength:** keep `#C7C6BC` at 1.53/1.66 (chosen: quiet hairline, consistent with the receding chrome). Darkening to `#B9B8AC` for ~1.8 was declined.
3. **A-09:** Testcontainers remains the Wave 1 target even though it is not in `pom.xml` yet.

Everything else in section 2 and section 7.4 is verified or corrected without changing the direction.
