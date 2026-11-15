# L — Landing page and sidebar audit

**Date:** 2026-11-03 · **Scope:** `/` (`features/home`, shipped in W4-03) and the app shell around it (`app.component.ts`, `app-sidebar`, `app-header`, `bottom-nav`) · **Method:** Playwright with the mocked guest API (`frontend/e2e/fixtures.ts`) at 1440×900, 1024×768, 768×1024 and 375×812; geometry read from `getBoundingClientRect()`; screenshots reviewed by hand · **Result:** the sidebar should not be on the landing page; 9 findings; a replacement design in §4; story **W5-16**; assumption **A-22**.

No application code was changed by this audit. The design is mocked in [`../design/landing-mockup.html`](../design/landing-mockup.html) (static, open it in a browser).

---

## 1. The question: should the landing page have a sidebar?

**No, at any width.** The sidebar is navigation *inside* the app: it lists places to go once you are using Vayam. The landing page sits in front of the app. It has to say what Vayam is and offer one way in. Five reasons:

1. **It has no "you are here".** On `/` no sidebar item is active (measured: 0 active items at every width), so it is a list of links, not wayfinding.
2. **It spends the boldness budget on chrome.** PLAN A-15 says the chrome recedes and the `/` hero is the one bold moment. A persistent 240px panel is 17% of a 1440 screen and 23% of a 1024 screen, and it is the first thing on the left.
3. **It moves the hero off-centre.** The hero is centred in what is left after the sidebar, not in the window, so it sits 120px right of centre at 1440 and 1024. The header search is centred on the window, so the header and the hero use different axes.
4. **It sends guests to a login wall.** Messages and Settings are `authGuard` routes, yet the sidebar shows them to guests on the page meant to welcome them.
5. **The landing page can do the sidebar's job better.** A first-time visitor needs "what is Feed / Q&A / Communities". That is a sentence beside each link, which a page section can hold and a sidebar cannot.

The same reasoning removes the phone tab bar and the tablet rail (A-19) from `/`. Like the composer and auth pages (W5-08), the landing page is a focused screen with its own exits. The decision is recorded as **PLAN A-22**.

What the sidebar carries today that the landing page must keep: the **Privacy policy** and **Terms and conditions** links and the version. These move to a footer on `/`.

---

## 2. Measurements (current `/`, guest)

| Width | Sidebar | Main column | Hero box | Hero centre vs window centre | Bottom tab bar | Content ends at | Screen left empty |
|---|---|---|---|---|---|---|---|
| 1440 | visible, 240px (17%) | x 240, w 1200 | x 500, w 680 | 840 vs 720 (**+120px**) | hidden | y 565 of 900 | 37% |
| 1024 | visible, 240px (23%) | x 240, w 784 | x 292, w 680 | 632 vs 512 (**+120px**) | hidden | y 565 of 768 | 26% |
| 768 | off-canvas drawer | x 0, w 768 | x 44, w 680 | 384 vs 384 | visible (5 icons) | y 557 of 1024 | 46% |
| 375 | off-canvas drawer | x 0, w 375 | x 16, w 343 | 188 vs 188 | visible (5 icons) | y 559 of 812 | 31% |

Sidebar links shown to a guest: Feed, Q&A, Communities, Messages (auth), Settings (auth), Privacy policy, Terms and conditions. On phones the hamburger and the tab bar's Menu tab open the same drawer.

---

## 3. Findings

| ID | Severity | Finding | Evidence | Fixed by |
|---|---|---|---|---|
| L-01 | High | **App sidebar on the landing page.** A persistent 240px nav panel with no active item, on the one page that is not part of the app. Conflicts with A-15 (chrome recedes, one bold moment). | §2 table; `app.component.ts` renders `<app-sidebar>` on every route | W5-16 (A-22) |
| L-02 | Medium | **Hero is off the window's axis.** `.main-content` has `margin-left: var(--sidebar-width)`, so the 680px hero is centred 120px right of the window centre at ≥1024, while the header search is centred on the window. | hero centre 840 vs 720 (1440), 632 vs 512 (1024) | W5-16 |
| L-03 | Medium | **Guests are shown members-only links.** Messages and Settings are `authGuard` routes and redirect a guest to `/login` from the welcome page. | `app.routes.ts` `dm`, `settings` | W5-16 (no sidebar on `/`); W5-07 for the rest of the app |
| L-04 | Medium | **Two competing primary buttons and no way to join from the hero.** The header's solid ink "Sign up" and the hero's solid signal "Read the feed" pull equally. The hero, the page's only persuasive moment, offers reading but not joining. | 1440 screenshot | W5-16 |
| L-05 | Medium | **Three navigation systems on a phone for a one-button page.** Hamburger, a 5-icon tab bar without labels, and a Menu tab that opens the same drawer as the hamburger. | 375 screenshot | W5-16 (none on `/`); W5-07 elsewhere |
| L-06 | Medium | **No sign that anyone writes here.** The page ends after one screen; 26–46% of the first screen is empty, and the only "content" is a made-up sentence. W4-03 allowed "a live statement from real posts", and the public `GET /api/posts` already returns masked bylines, so real posts can show both signed and anonymous authors. | §2 "content ends at" | W5-16 |
| L-07 | Low | **The duality is shown but not explained.** "Signed by you · or · Anonymous" is a static caption. It does not say what anonymous means or that the choice is fixed at publish (A-20), which is the rule a newcomer most needs (R-28 asks the composer for the same sentence). | `home-page.component.ts` figure | W5-16 |
| L-08 | Low | **Headline uses the one-accent-word treatment.** "Vayam means *we*." puts one word in italic signal, the commonest generated-page tell in the design skill. The headline should be bold through scale and setting, not a coloured word. | `.home-title em` | W5-16 |
| L-09 | Low | **Signed-in members land on the guest pitch.** The logo links to `/`, so a member clicking it sees the marketing page and needs one more click to reach their feed. | `app-header` logo `routerLink="/"` | W5-16 (Q-L01: redirect) |

---

## 4. Design for the landing page

Direction: PLAN §7.4 "Margin", with no new tokens. The page shows what makes Vayam different: **authorship lives in the margin**. Every block on the page uses the same two columns: writing on the left, the byline in a narrow margin column on the right. The landing page is a working sample of the product's layout.

### 4.1 Chrome (A-22)

- **Header:** logo (to `/`) and **Sign in** only. No search, no hamburger and no "Sign up" button. The hero's "Join Vayam" is the only solid button on the screen.
- **No sidebar, rail or tab bar** at any width. `.main-content` has no sidebar margin and no tab-bar bottom padding on `/`.
- **Footer:** "Vayam is Sanskrit for "we"." on the left, Privacy policy, Terms and conditions and the version in the margin column. Bottom padding includes `--safe-bottom`.

### 4.2 Layout

One container (`--container-wide`, 1000px) centred on the **window**. Inside it, a two-column grid: reading column `1fr`, margin column ≈15rem, gap `--sp-3xl`, margin column separated by a 1px `--rule`. Text is left-aligned throughout. Sections are separated by a 1px `--ink` rule; rows inside a section by `--rule`.

```
≥1024                                                     768–1023 and phones
┌──────────────────────────────────────────────┐          ┌──────────────────────┐
│ V VAYAM                              Sign in │          │ V VAYAM      Sign in │
├──────────────────────────────────────────────┤          ├──────────────────────┤
│ Vayam means we.            (Newsreader, ~96) │          │ Vayam means we.      │
│ Students and developers write here … You     │          │ Students and …       │
│ decide whose name goes beside it.            │          │ ──────────────────── │
│ ──────────────────────────────────────────── │          │ I rewrote the whole  │
│ I rewrote the whole parser   │ (A) Your name │          │ parser twice …       │
│ twice before it made sense…  │ note line     │          │ ┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄ │
│                              │ [Signed|Anon] │          │ (A) Your name        │
│ ──────────────────────────────────────────── │          │ note line            │
│ [Join Vayam]  Read the feed first            │          │ [ Signed | Anon    ] │
│ ════════════════════════════════════════════ │          │ [    Join Vayam    ] │
│ Recently written                             │          │  Read the feed first │
│ Post title (link)            │ (RK) Riya K.  │          │ ════════════════════ │
│ two-line plain preview       │ Backend       │          │ Recently written     │
│                              │ 2 hours ago   │          │ (?) Anonymous in …   │
│ ──────────────────────────── │ ───────────── │          │ Post title           │
│ Post title                   │ (?) Anonymous │          │ preview …            │
│ ════════════════════════════════════════════ │          │ ════════════════════ │
│ Where to start                               │          │ Where to start       │
│ Feed                         │ one sentence  │          │ Feed                 │
│ Questions                    │ one sentence  │          │ one sentence         │
│ Communities                  │ one sentence  │          │ …                    │
├──────────────────────────────────────────────┤          ├──────────────────────┤
│ Vayam is Sanskrit for "we".  │ Privacy·Terms │          │ footer, stacked      │
└──────────────────────────────────────────────┘          └──────────────────────┘
```

Below 1024px the margin column becomes a byline row: under the sentence in the hero, **above** the title in post rows (the way a byline reads on a phone). Below 768px: `--sp-md` gutter, the two CTAs stack full width (44px), and the Signed/Anonymous control spans the width.

### 4.3 Sections and copy

1. **Hero.**
   - `h1` "Vayam means we." in Newsreader 500, `clamp(--fs-3xl, 9vw, 6rem)`, line-height 0.95, tracking −0.02em, **all ink, no accent word** (L-08). Scale is the bold moment.
   - Lede (Newsreader `--fs-xl`, ≤30em): "Students and developers write here: posts, questions and notes on what they are building. You decide whose name goes beside it."
2. **Specimen** (the interactive moment). A sample sentence in the reading column ("I rewrote the whole parser twice before it made sense to me. Here is what finally worked."). The margin column holds its byline and a two-option control, **Signed / Anonymous** (`role="group"`, two buttons with `aria-pressed`). Choosing one swaps the byline instantly, with no animation:
   - Signed: avatar "A", "Your name". Note: "Your name and profile sit beside the post."
   - Anonymous: grey "?", "Anonymous". Note: "Other members see "Anonymous". Once it is published, a post stays that way."
   The note sits in an `aria-live="polite"` region. Both sentences describe the real rules: only `PostService` reads `post_anonymous_map` (§6.4), and anonymity is fixed at publish (A-20).
3. **Actions.** Primary **Join Vayam** (`--signal`, to `/register?redirectUrl=/feed`) and the text link **Read the feed first** (to `/feed`). These replace "Read the feed" as the only CTA (L-04).
4. **Recently written** (L-06). The three newest public posts from `GET /api/posts?page=0&size=3`, the existing public endpoint. Each row has the title (Newsreader `--fs-xl`, link to `/posts/:id`) and a plain-text preview clamped to two lines in the reading column. The margin column holds the byline (avatar + name, or "?" + "Anonymous" exactly as the API returns it), the community name and the relative time (`timeAgo`). Loading: three skeleton rows. Error or empty: **the whole section is hidden**. Never show placeholder posts. No vote counts or action icons: this is a preview, not the feed.
5. **Where to start.** Three rows: the link name in Newsreader `--fs-2xl` and one sentence in the margin. This replaces the sidebar's wayfinding with an explanation:
   - **Feed**: "Everything posted across Vayam, newest first."
   - **Questions**: "Ask something specific. Answers are voted on."
   - **Communities**: "Groups for a college, a subject or a stack."
6. **Footer** (§4.1).

### 4.4 Signed-in members (Q-L01)

**Recommended:** a signed-in member who opens `/` is redirected to `/feed` (a `canMatch`/guard on the empty path that reads `AuthService`), and the header logo links to `/feed` when signed in. The landing page exists for people who have not joined; members get the app shell with its sidebar. This revises W4-03's "the same page serves guests and signed-in users", so the owner must confirm it before W5-16 starts. **Confirmed 2026-11-15**: `guestHomeGuard` on the empty path.

**If the owner keeps one page:** the same layout. The header shows the member's avatar menu instead of Sign in, the actions become **Go to your feed** (primary) and **Write a post** (text link), and the footer stays. Still no sidebar.

### 4.5 Rules the build must keep

- Tokens only (`--ink/--paper/--surface/--rule/--muted/--signal`, `--fs-*`, `--sp-*`, `--r-*`). The mockup copies token values only because it is a standalone file.
- One `h1`, `h2` per section, `h3` per post title. Focus order: logo → Sign in → Signed → Anonymous → Join Vayam → Read the feed first → post links → Feed/Questions/Communities → footer links.
- No entrance animation, gradient, eyebrow label, numbered marker, card shadow or icon tile. The only transition is the button's background colour, which falls back to no transition under reduced motion.
- `data.title`/`data.description` on the route unchanged. One API request; no images.

### 4.6 What was considered and rejected

- **Keep the sidebar but collapse it to icons on `/`.** It still puts app navigation in front of a visitor who has not entered the app, and the hero would still be off the window's axis.
- **A stats strip ("1,240 posts · 300 communities").** This is the generic big-number hero, and the counts would need a new endpoint.
- **A live "we" sentence assembled from real posts.** Interesting, but cutting text out of someone's anonymous post into a headline is a privacy risk, and the result is unpredictable. Real posts appear as themselves in "Recently written" instead.

---

## 5. Story and acceptance

Scheduled as **W5-16 — Landing page without app chrome** (`docs/plan/waves.md`). It runs after W5-08, whose route-data switch for hiding the tab bar it extends with a `chrome: 'landing'` value that also drops the sidebar, rail, hamburger and header search.

Done when:

- At 1440/1024/768/375 on `/`: no `.sidebar`, rail or tab bar in the layout; the hero's centre is within 1px of the window centre; 0 horizontal overflow (Playwright, added to the existing overflow route list).
- Every other route keeps its current shell (Playwright: `/feed` at 1440 still shows the sidebar).
- Karma specs: the Signed/Anonymous control updates the byline and `aria-pressed`; "Recently written" renders 3 rows from the mocked endpoint, shows "Anonymous" for an anonymous post, and is absent on error and on an empty page; the guest sees Join Vayam (`/register?redirectUrl=/feed`) and Read the feed first (`/feed`); the footer has Privacy policy and Terms and conditions; Q-L01 behaviour (redirect or member actions) as decided.
- Keyboard pass and both themes checked at 375/768/1024/1440, recorded in `TRACKER.md`.

## 6. Open questions

| ID | Question | Recommendation |
|---|---|---|
| Q-L01 | Should signed-in members opening `/` be redirected to `/feed`? This revises W4-03. | Yes (§4.4). **Answered 2026-11-15: redirect.** |
| Q-L02 | Is "Other members see "Anonymous"" the wording the owner wants for the anonymity guarantee? It is accurate in the app (only `PostService` reads the map; no admin path does), but the author id is still stored, so it must not say "nobody can ever know". | Use it, and share the sentence with the W5-09 composer identity switch so the two never disagree. |
