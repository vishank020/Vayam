# Vayam — Frontend Design Audit

**Audited:** `frontend/src` (48 standalone components, 82 `.ts`/`.css` files)
**Benchmark:** `.claude/skills/frontend-design/SKILL.md`
**Date:** 2026-10-27
**Method:** static analysis of tokens, component styles, templates, and copy. No browser session was run (the app depends on a live backend for most routes), so this is a code-level design audit — no screenshots or interaction testing.

---

## 1. Verdict

Vayam has **good engineering discipline and almost no visual identity**.

Responsive coverage is genuinely thorough, states exist, skeletons exist, safe areas are handled. But the design itself is the default that any Angular dashboard would produce: Inter, a tinted near-black, surfaces separated by a `rgba(0,0,0,.1)` shadow that is invisible on that black, and every navigation label shouted in ALL CAPS.

Worse, the design system is **declared but never wired**. `--fs-*` (the font scale) has **zero consumers**. `--sp-*` (the spacing scale) has **one**. Everything else is a hardcoded value. So the "design system" in `styles.css` and `AGENTS.md` is documentation of an intention, not a description of the software.

**Score: 40 / 100** — unweighted mean of the areas below. Functional, coherent, and completely anonymous.

| Area | Score | |
|---|---|---|
| Subject-matter grounding | 2/10 | Generic social-feed shell; nothing says "written by builders" |
| Typography | 3/10 | Inter only; 43 ALL-CAPS labels; scale is a smear |
| Color | 3/10 | Two competing accent systems; broken elevation; invisible borders |
| Layout & structure | 6/10 | Solid responsive grid, but no hero and no hierarchy device |
| Motion | 6/10 | Restrained; reduced-motion respected; some layout-shifting hovers |
| Craft / quality floor | 5/10 | Responsive pass; keyboard focus fails outright |
| Token discipline | 2/10 | Documented tokens unused; 492 hardcoded sizes; 4 radius scales |
| Copy | 5/10 | Actionable errors and empty states, flat register, inconsistent verbs |

> **Verification errata (2026-10-27, P0-02).** A repo re-count against snapshot `75406ea` changed five figures in this audit. "402 hardcoded spacing values" is not reproducible: the snapshot has **780** lines / **845** declarations with a hardcoded `padding` or `margin` (417 single-value). `--accent-color` appears **89** times, not 79. `--primary-rgb` appears **29** times, not 28. There are **54** `box-shadow` declarations, not 55. The 293 radius declarations cover **12 numeric values** (11 px values + `50%`), not 11. The palette has two arithmetic errors: `--surface #FBFBF8` is **1.08:1** on `--paper` (pure white is only 1.12:1, so the stated 1.4:1 step is impossible), and `--rule #C7C6BC` is **1.53:1** on paper / **1.66:1** on surface, not ~1.8:1. See `docs/analysis/P0-02_plan_verification.md`.

---

## 2. Design parameters as actually built

### 2.1 Color

`:root` holds the **dark** theme; `body.light-theme` overrides it. This inversion matters — every hardcoded color in the app silently assumes dark.

| Token | Dark (default) | Light |
|---|---|---|
| `--bg-main` | `#181A1B` | `#F7F6F2` |
| `--bg-elevated` | `#222426` | `#FCFBFA` |
| `--bg-hover` | `#2A2D2F` | `#EFEEE9` |
| `--text-main` | `#E4E4E4` | `#1F1F1F` |
| `--text-muted` | `#BCC5D0` | `#6B7280` |
| `--border-color` | `#2D2F31` | `#E3E1DC` |
| `--accent-color` | `#818CF8` | `#6366F1` |
| `--primary` | `#4a6cf7` | `#4a6cf7` |
| `--danger` / `--color-error` | `#F87171` / `#ef4444` | `#DC2626` / `#ef4444` |
| `--success` / `--color-success` | `#4ADE80` / `#22c55e` | `#16A34A` / `#22c55e` |

Measured contrast (WCAG 2.1, sRGB):

| Pair | Ratio | Verdict |
|---|---|---|
| `--text-main` on `--bg-main` | 13.74 | pass |
| `--text-muted` on `--bg-main` | 10.01 | pass |
| `--accent-color` on `--bg-main` | 5.85 | pass |
| **`--primary` on `--bg-main`** | **3.97** | **fails AA text** |
| **`--accent-hover` (`#6366F1`) on `--bg-main`** | **3.91** | **fails AA; hover degrades the link** |
| **Light `--accent-color` on light `--bg-main`** | **4.13** | **fails AA text** |
| **Light `--text-muted` on light `--bg-main`** | **4.47** | **marginally fails AA** |
| `--border-color` on `--bg-main` | 1.30 | effectively invisible |
| `--bg-elevated` on `--bg-main` | 1.12 | indistinguishable |
| `--bg-hover` on `--bg-main` | 1.26 | barely perceptible |

### 2.2 Typography

- **Family:** `Inter` alone, weights 400–800, loaded via a render-blocking `@import` at `styles.css:1`. No `preconnect`, no display/body distinction.
- **Declared scale** (`styles.css:40-46`): `--fs-xs .75rem` → `--fs-title 2.8rem`, 7 steps, non-modular (`0.75, 0.85, 0.95, 1.15, 1.5, 2.0, 2.8` → ratios `1.13, 1.12, 1.21, 1.30, 1.33, 1.40`).
- **Actual sizes shipped:** 492 hardcoded `font-size` declarations across ~19 distinct values with ~1.05–1.07 steps (`0.7, 0.75, 0.8, 0.85, 0.9, 0.95, 1.0, 1.05, 1.1, 1.15, 1.2, 1.25, 1.35, 1.4, 1.5, 1.75, 2.0, 2.2, 2.8`). A 1.05 step is not a scale, it is a smear.
- **Line height:** `1.6` globally, `1.7` on `.post-content`, `1.2`/`1.3` on titles and meta.
- **Tracking:** 46 `letter-spacing` declarations, mostly `0.05em` to pair with caps.
- **Caps:** **43 `text-transform: uppercase`** declarations across 12 components.

### 2.3 Spacing, radius, elevation

| System | Declared | In use |
|---|---|---|
| Spacing | `--sp-xs` … `--sp-2xl` (6 steps) | **1 usage** (`.container-responsive`); 780 lines / 845 declarations with hardcoded `padding`/`margin` values (417 single-value) |
| Radius | *none* | **293 declarations, 12 distinct values**: `0, 3, 4, 6, 8, 10, 12, 16, 20, 24, 50%, 9999px` |
| Shadow | *none* | 54 declarations, 30 files, mostly `0 4px 6px rgba(0,0,0,0.1)` |
| Gradient | *none* | 7 — 4 skeleton/cover, 2 `linear-gradient(135deg, var(--primary), #6c5ce7)` decorative banner washes |

Global reset sets `border-radius: 0px` (`styles.css:103`); components override it 293 times.

### 2.4 Layout

```css
--container-max-width: 780px;   /* .container-responsive — 1 consumer  */
--container-narrow:    420px;
--container-feed:      680px;   /* unused */
--container-wide:     1000px;
```
`--header-height: 60px`, `--sidebar-width: 240px`, safe-area insets wired correctly. Ultrawide caps at 900/1000px. Components mostly ignore these and hardcode their own: `.feed-page { max-width: 850px }`, `.post-detail-page { max-width: 680px }`, `share-dm-modal`, etc.

Measured line length at body size:
- Feed: 850px − 32px padding @ `0.95rem` ≈ **100–110 characters** (target < 80).
- Post detail: 680px − 32px @ `1.15rem` ≈ **73 characters** — correct.

### 2.5 Motion

4 keyframes total (`spin`, `fadeOut`, `modalSlideIn`, `slideUp`), 12 `transition: all`, 177 `:hover` rules. `prefers-reduced-motion` is handled correctly in one global block (`styles.css:250-257`). No entrance animations on the feed — which is the right call and one of the few places the code resists the template default.

### 2.6 Breakpoints

| Query | Count |
|---|---|
| `max-width: 767` | 25 |
| `max-width: 768` | 11 |
| `min-width: 768` | 5 |
| `max-width: 1023` | 4 |
| `min-width: 1024` | 2 |
| `max-width: 480` | 2 |
| `max-width: 479` | 1 |
| `max-width: 600` | 2 |
| `min-width: 1440` / `1920` | 1 / 1 |

`767/768` and `479/480` are two adjacent systems one pixel apart. A 768px viewport is simultaneously "≤768" and "≥768".

---

## 3. Findings

### F1 — The design system is fiction · **Blocker**

`--fs-*` is defined in `:root`, redefined at two breakpoints (`styles.css:112-113, 121-122`), and consumed **zero times**. `--fs-title: 2.8rem` never renders. `--sp-*` is consumed once.

*Why it fails the skill:* the skill builds everything on a compact, deliberate token system. A token that nothing reads is worse than no token — it makes every future change look governed while remaining ungoverned.

### F2 — Two accent systems, neither is the brand · **High**

`--accent-color: #818CF8` appears 89 times. `--primary: #4a6cf7` (user-configurable in Settings) appears 45 times, plus `--primary-rgb` 29 times. A user picking a new accent color in Settings recolors roughly **half** the interface.

Meanwhile the actual primary CTA — `Sign Up`, `Create Post` — does not use either. `app-header.component.ts:246` sets `background-color: var(--text-main)` on a `var(--bg-main)` label: an inversion trick. **There is no brand color in any call to action anywhere in the product.**

### F3 — Hardcoded brand red in 20 files · **High**

`#e74c3c` appears 23 times across 20 components — including the unread badge (`bottom-nav.component.ts:97`), login errors, sidebar, DMs, questions, projects. It is the de-facto brand red and it is not a token. Change one and you change nothing.

### F4 — Elevation does not exist on the default theme · **High**

`--bg-elevated` is 1.12:1 against `--bg-main`. `--border-color` is 1.30:1. So cards, the dropdown, the login card, and the sidebar all sit on the page with no optical separation.

The compensation is `box-shadow: 0 4px 6px rgba(0,0,0,0.1)` — a black shadow on `#181A1B`. It renders as nothing. The login card (`login.component.ts:117-123`) sets `background: var(--bg-main)` *and* a shadow, so it is literally invisible as a container.

*Why it fails the skill:* this is anti-pattern #4 — "the same soft grey shadow (rgba(0,0,0,.1)) under each" — arrived at by accident rather than by choice.

### F5 — Four radius languages at once · **High**

The global reset demands sharp corners. `app-header.component.ts` alone ships **four**: `0` (buttons), `4px` (banner button), `12px` (search bar, dropdown), `50%` (avatar, mobile create button — so the create button is a square on desktop and a circle on mobile).

Across the app: 8px ×79, 12px ×64, 6px ×24, 4px ×18, 10px ×6, 16px ×3, 20px ×4, 24px ×1. Radius encodes no hierarchy — 8px is used for inputs, cards, media, and code blocks interchangeably.

### F6 — Every navigation label is shouted · **High**

43 `text-transform: uppercase` declarations. In the header alone: `VAYAM`, `CREATE POST`, `SIGN IN`, `SIGN UP`, `PROFILE`, `SETTINGS`, `DRAFTS`, `LOGOUT`, `DISABLE`. `bottom-nav.component.ts:94` sets tab labels to `0.6rem` + `700` + uppercase + `0.04em` — sub-10px caps.

*Why it fails the skill:* the skill names this explicitly — "Using all caps for labels" — as one of the commonest tells of a generated page. Caps also lengthen German/French locale strings unpredictably and hurt screen-reader pronunciation.

### F7 — Typography carries no personality · **High**

Inter at 400–800 with hierarchy expressed only as size + weight 800. Post titles are `1.35rem/800/-0.02em`; post body is `1.15rem/400/1.7`; the post-detail `h1` inside the body is `2rem` — a **1.7× ratio**, which flattens in-article structure to near-nothing.

There is no display face, no distinction between reading type and interface type, and no typographic gesture that is Vayam's.

### F8 — No first impression · **Medium**

`app.routes.ts` redirects `''` → `/feed`. The first thing anyone sees is a list of posts behind a 60px header. There is no landing moment, no statement of what Vayam is, and the marketing description lives only in `<meta name="description">`.

*Why it fails the skill:* "the hero is the first thing viewers will see… open with the most characteristic thing in the subject's world."

### F9 — Keyboard focus is unusable · **Blocker**

- `outline: none` × **23** in 20 files.
- `:focus-visible` × **0**.
- 22 `:focus` and 1 `:focus-within` rules exist, but they are home-rolled per-component `box-shadow` rings, so keyboard navigation through the header, nav, cards, action pills, dropdowns, and bottom nav is invisible.

*Why it fails the skill:* the quality floor — "visible keyboard focus" — is a build requirement, not a nice-to-have.

### F10 — Touch-target rule is over-broad · **Medium**

```css
@media (pointer: coarse) {
  button, a, [role="button"], input[type="checkbox"], select, label { min-height: 44px; }
  button, a, [role="button"] { min-width: 44px; }
}
```
This hits **inline links inside paragraphs** — a `a` in a post body becomes a 44px-tall, 44px-wide block-ish element, distorting line height and hit areas. The intent is right; the selector is wrong.

### F11 — 243 inline styles bypass the token layer · **High**

`style="..."` appears **243 times across 25 components**, e.g. `feed-page.component.ts` uses `style="border-radius: 12px; margin-bottom: 1rem; cursor: pointer;"` on media wrappers, and `bottom-nav.component.ts` uses inline positioning. These cannot be themed, cannot be overridden by a class, and are the main reason the light theme keeps drifting.

### F12 — Light theme is a bolt-on and shows it · **High**

Dark lives in `:root`; light overrides `body.light-theme`. Consequences found in code:
- `app-header.component.ts:344` — `.text-danger:hover { color: white }` hardcoded.
- Flair chips: `#dcfce7/#166534`, `#fef08a/#854d0e`, `#e0e7ff/#3730a3`, `#e2e8f0/#475569` — light-only pastels applied on the **dark** default surface, duplicated verbatim in `feed-page` and `community-detail` and a third file.
- Light accent at 4.13:1 and light muted at 4.47:1 fail AA.
- Auth error blocks `#fde8e8` / `#e8fde8` pastels in 6 components.

### F13 — Hover causes layout reflow · **Medium**

```css
.post-item:hover { background-color: var(--bg-hover); padding-left: .75rem; padding-right: .75rem;
                   margin-left: -.75rem; margin-right: -.75rem; }
```
Padding and margin change on hover, so text rewraps under the cursor. Combined with 177 `:hover` rules and 12 `transition: all`, this is the "hover transition on every card" default — and here it is also a jank bug.

### F14 — Feed line length · **Medium**

`.feed-page { max-width: 850px }` with `0.95rem` body ≈ 100–110 characters. `--container-feed: 680px` exists for exactly this and is unused by the feed.

### F15 — Copy: one job, two names · **Low**

Good, keep:
- `"Could not load posts."` + `"Try again"` — specific, actionable.
- `"No posts yet. Create the first post."` — an invitation, not a mood.
- `"Session expired. Please sign in again."`

Inconsistent:
- Login `h1` says "Welcome Back", subtitle says "Sign in to your account" — one screen, two names for one job.
- The CTA is "Create Post" in the header, "Create the first post" in the empty state.
- Toasts mix registers: "Failed to load reports", "Failed to update mute status", "Could not post comment. Please try again.", "Could not copy link."
- `Don't have an account? Create one` — the link name (Create one) doesn't match the destination's own label (Sign Up).

### F16 — Component CSS is copy-pasted · **Medium**

Despite the `AGENTS.md` rule "No component CSS duplication":

| Block | Files defining it |
|---|---|
| `.action-pill` | 5 |
| `.post-meta` | 5 |
| `.avatar-img` / `.avatar-initials` | 7 |
| `.flair--job` | 3 |

48 components × inline `styles: []` = no shared stylesheet to fix once.

### F17 — Decorative gradient washes · **Low**

`linear-gradient(135deg, var(--primary), #6c5ce7)` on empty community banners and preview fallbacks (`community-detail.component.ts:630, 641`). A purple gradient as a placeholder is anti-pattern #4's "gradient washes as decoration", and `#6c5ce7` is a hardcoded one-off.

### F18 — Font loading · **Low**

`@import url(fonts.googleapis.com…)` at `styles.css:1` creates a render-blocking CSS→CSS chain. No `<link rel="preconnect">` in `index.html`, no self-hosting. On a slow connection the entire UI is invisible until Google responds.

---

## 4. The AI-default ledger

The skill lists five clusters that read as generated rather than chosen. Which apply here:

| # | Default | Applies? | Evidence |
|---|---|---|---|
| 1 | Warm cream + high-contrast serif + terracotta | **No** | No serif, no terracotta. (Light theme `#F7F6F2` is creams-adjacent but nothing else in the cluster is present.) |
| 2 | Near-black + single acid/vermilion accent | **Partly** | `#181A1B` near-black, but the accent is indigo `#818CF8`, and CTAs are white-on-black. |
| 3 | Broadsheet: hairline rules, zero radius, dense columns | **Partly** | Global `border-radius: 0`, 1.30:1 hairlines — but undermined by 293 radius overrides and 54 shadows. Half-committed, so it reads as inconsistency rather than a stance. |
| 4 | SaaS card kit: uniform radius, same `.1` shadow, gradient washes | **Yes** | 54 × `0 4px 6px rgba(0,0,0,.1)`, 12 radius values, 2 purple gradient washes. |
| 5 | Template chrome: ALL-CAPS eyebrows, `A · B · C` meta, tinted near-black, mono labels, `→` in buttons | **Mostly yes** | 43 uppercase, 5 middle-dot separators, `#181A1B`. The 2 `→` uses are audit-log transitions (`role → role`), which is correct — not a tell. |

Confirmed **absent** (worth protecting): no eyebrow labels above headings, no `01 / 02 / 03` numbered markers, no Angular Material, no gradient backgrounds on the main surfaces.

---

## 5. Recommended direction

The code has an almost-accidental editorial/brutalist instinct: dark, flat, sharp, monochrome-inverted buttons. It is diluted by 293 rounded corners, 54 shadows, and pastel chips.

Do not finish that direction — "near-black + hairline rules + zero radius" is itself on the tell list (ledger #3).

Take a position instead. **Vayam's subject matter is written argument.** Posts, answers, drafts, project write-ups. The artifact users come for is *text*, and the second-most distinctive thing about the product is that the same text can be signed or anonymous. Design for that, not for a card feed.

> **Direction: "Margin."** A reading-first publication layout where the identity of the author is a persistent, quiet second column — signed or anonymous — and the interface recedes to near-invisibility around the writing.

### Type — two families, clearly distinct

| Role | Face | Why |
|---|---|---|
| Post bodies, answers, headings | **Newsreader** (or `Source Serif 4`) | The product's center of gravity is long-form reading. Serif body at `1.125rem/1.65`, max 70ch. |
| UI chrome, labels, controls | **IBM Plex Sans** | Engineering vernacular without being the Inter default; excellent at 12–14px; pairs on a shared humanist skeleton. |

Retire ALL CAPS for labels entirely. Use sentence case at `0.8125rem/600`. Keep caps only for the two-letter logo mark.

### Color — six values, one signal

| Token | Hex | Role |
|---|---|---|
| `--ink` | `#121814` | Primary text and dark-canvas base (carries a green hue, not a flat tint) |
| `--paper` | `#F1F2EE` | Default surface — **light-first**, cool bone, not warm cream |
| `--surface` | `#FBFBF8` | Raised surfaces: 1.08:1 on paper; separation relies on the 1px rule (pure white is only 1.12:1) |
| `--rule` | `#C7C6BC` | Hairlines at 1.53:1 on paper / 1.66:1 on surface; kept 2026-10-27 |
| `--muted` | `#5D6660` | Secondary text, AA on both surfaces |
| `--signal` | `#B3123C` | The **only** chromatic event: primary action, active nav, unread. Nothing else. |

Derive dark from these (invert ink/paper, keep `--signal` at ≥4.5:1). Delete `--primary`, `--accent-color`, `--color-success`, `--color-error`, `--danger`, `--success` and keep exactly one name per meaning.

### Radius — three, and only three

`--r-flat: 0` (rules, media, code), `--r-soft: 6px` (inputs, chips), `--r-round: 999px` (avatars, pills). Nothing else. No `8px`/`10px`/`12px` anywhere.

### Spacing — wire the scale you already wrote

Use the 6 existing `--sp-*` steps and add `--sp-3xl`. Then delete the 780 lines / 845 declarations with hardcoded values (417 single-value). A 4/8/16/24/32/40/64 scale covers every layout in the app.

### Elevation — one rule

No shadows. Separation comes from `--surface` on `--paper` plus a 1px `--rule`. Shadows only on true overlays (dropdown, modal, toast), one value: `0 8px 24px rgba(18,24,20,.12)`.

### Motion — keep what you have

The restraint here is correct. Add nothing. Fix only the reflowing `.post-item:hover` (use `background-color` only).

---

## 6. Prioritized plan

### P0 — quality floor (do first, ship independently)
1. Replace all 23 `outline: none` with a single global `:focus-visible` ring using `--signal`. Verify tab order through header → nav → feed → actions.
2. Fix `--primary` 3.97:1 and `--accent-hover` 3.91:1 contrast. Never darken on hover.
3. Collapse `767/768` and `479/480` to one breakpoint pair.
4. Scope the 44px touch rule to `nav`, `[role=button]`, `.action-pill`, and standalone links — exclude `p a`.

### P1 — make the system real
5. Wire `--fs-*` and `--sp-*` (or delete them). One or the other — a declared-but-unused scale is the root of F1, F5, F9, and F11.
6. Delete `--primary` / `--primary-rgb`. Point the Settings accent picker at `--signal` so customization moves the whole UI.
7. Add `--danger` / `--success` as the only semantic pairs; delete the `--color-*` duplicates; replace 23 × `#e74c3c` with `var(--danger)`.
8. Introduce `--r-flat/soft/round` and normalize 293 radius declarations.
9. Fix elevation: keep `--surface` at 1.08:1 (rule-led separation) and `--rule` at 1.53:1 (decided 2026-10-27), remove the 54 decorative shadows.
10. Move the 243 inline styles into component classes.
11. Extract the 5 duplicated `.action-pill` / `.post-meta` / `.avatar-*` blocks into one shared stylesheet.

### P2 — identity
12. Replace Inter with the Newsreader + IBM Plex Sans pair; rebuild the scale as 12/14/16/18/24/32/40/56.
13. Delete all 43 `text-transform: uppercase` label declarations. Keep caps only in the logo.
14. Set feed measure to 70ch (`--container-feed: 680px`, which already exists).
15. Build one hero for `/` — the most characteristic thing Vayam has. Candidate: a live "we" statement built from real posts, or the signed/anonymous duality shown once, plainly. Choose one; that is the entire boldness budget.
16. Normalize copy: one verb per action across header, empty state, and toast.

---

## 7. What to keep

- The responsive work is real: safe-area insets, `pointer: coarse` intent, ultrawide caps, `flex-wrap` on every meta bar, `max-width: 100%` media guard.
- `prefers-reduced-motion` is handled globally and correctly.
- No entrance animations, no numbered markers, no eyebrow labels, no Angular Material.
- Error and empty states are specific and actionable rather than decorative.
- Skeletons instead of spinners on the feed.

These are the parts a hired designer would not have to redo.

---

## Appendix — reproduce the measurements

```powershell
$files = Get-ChildItem frontend/src -Recurse -Include *.ts,*.css -File

# token adoption
($files | Select-String "var\(--fs-"  | Measure-Object).Count   # 0
($files | Select-String "var\(--sp-"  | Measure-Object).Count   # 1
($files | Select-String "font-size:\s*[0-9.]+(px|rem)" | Measure-Object).Count   # 492

# radius distribution
$files | Select-String "border-radius:\s*([^;]+);" -AllMatches |
  ForEach-Object { $_.Matches } | ForEach-Object { $_.Groups[1].Value.Trim() } |
  Group-Object | Sort-Object Count -Descending

# hardcoded palette
$files | Select-String "#e74c3c" | Group-Object Filename | Sort-Object Count -Descending

# a11y
($files | Select-String "outline:\s*none"   | Measure-Object).Count   # 23
($files | Select-String ":focus-visible"    | Measure-Object).Count   # 0
($files | Select-String "text-transform:\s*uppercase" | Measure-Object).Count  # 43
```
