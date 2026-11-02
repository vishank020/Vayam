# R — Analysis: responsive layout, phone and tablet

**Project:** Vayam
**Phase:** UNDERSTAND (between W4-01 and W4-02); scheduled as **Wave 5** (W5-01…W5-15) in PLAN v1.3
**Scope of this file:** the app shell (`app.component.ts`, `app-header`, `app-sidebar`, `bottom-nav`), every guest-reachable route measured in a real browser, and the feed card, post actions (like, dislike, save, share), comment thread, the signed-in feed and the post composer measured on a phone (signed-in screens via a mocked session in the test browser), and the signed-in screens (DMs, settings, composer, notifications, overlays) read from code
**Date of analysis:** 2026-11-02
**Relates to:** `frontend-audit.md` (visual system, 2026-10-27), `TRACKER.md` §6 (the 375px overflows logged in W3-04, W3-06 and W4-01), H-02 (regression pass at 375/768/1024/1440)

---

## 0. Method and coverage

**Measured.** Playwright drove Chromium 156 against `ng serve` + the local API at ten viewports: 320, 360, 375, 390, 414, 768, 820 and 1024 with touch emulation (`hasTouch`, `isMobile` below 1024), and 1280 and 1440 with a mouse. Each route was probed for: document scroll width vs. viewport, the outermost elements past the right edge, interactive elements under 44px on touch, form controls under 16px (iOS focus zoom), text under 12px, visible navigation chrome, and the reading measure of the first body paragraph. Screenshots were taken at 375, 768, 1024 and 1440.

**Routes measured (as a guest):** `/`, `/feed`, `/communities`, `/c/tcetdeveloper`, `/c/w306cmvz0qcmh`, `/questions`, `/questions/:id`, a long post with a Markdown table, a short post, `/u/:username`, `/search?q=dev`, `/login`, `/register`, `/privacy-policy`. The drawer and the post action sheet were opened at 390 and 768.

**Read from code only.** `/dm`, `/dm/:id`, `/settings`, `/posts/new`, `/drafts`, the notification panel, the GIF picker and the share-to-DM modal. Local registration fails without a mail key (`AuthService.sendVerificationEmail` throws when `EmailService` returns `false` with sending disabled), so no signed-in session was available. Findings in this group are marked **(code)** and should be confirmed in the browser before they are fixed.

**What already works.** No form control is below 16px on any measured route (no iOS focus zoom outside the DM composer, see R-05). No text is below 12px. The `pointer: coarse` rule from P0-08 lifts almost every control to 44px: at 390 the feed has two undersized targets (the 32px-wide avatar link and the guest "Sign In" link's width), down from 88 at 1280 with a mouse. Feed, communities list, search, login, register and privacy have no horizontal overflow at any width.

---

## 1. Measurements

### 1.1 Horizontal overflow (document scroll width; `ok` = fits)

| Route | 320 | 360–414 | 768 | 820 | 1024 | 1280+ |
|---|---|---|---|---|---|---|
| `/c/:slug` (both) | **474** | **474–475** | ok | ok | ok | ok |
| `/questions` | **463** | **463** | ok | ok | ok | ok |
| post with Markdown table | **828** | **828–829** | **856** | **883** | **1104** | ok |
| `/u/:username` | **327** | ok | ok | ok | ok | ok |
| every other measured route | ok | ok | ok | ok | ok | ok |

On a phone this is worse than a sideways scrollbar. Mobile browsers widen the layout viewport to the content, so the **fixed header and bottom nav stretch with it**: at 375 on `/c/tcetdeveloper` the guest **Sign Up** button and the bottom-nav **Menu** tab sit at x≈451 (off-screen), and on the table post the bottom nav leaves the screen entirely. Culprits:

- `/c/:slug` — the tab strip (`.tabs button`, `white-space: nowrap`) and the tag filter chips set `main` to 474px; banner, Join button and description stretch with it.
- `/questions` — the "Ask Question" button in the header row, the stats row (`votes` / `answers`) and `.body-preview { white-space: nowrap }` (already noted in TRACKER §6).
- Markdown posts — `table` is 796px wide inside `app-post-detail` with no scroll wrapper, at every width below 1280.
- Profile — 7px at 320 only. The 432px overflow that W3-06 recorded at 375 is gone.

### 1.2 Navigation chrome by width

| Width | Header | Left nav | Bottom nav | Drawer |
|---|---|---|---|---|
| < 480 | 60px, hamburger + logo + actions | — | 5 icon-only tabs (labels hidden) | full-width, opened by hamburger **or** Menu tab |
| 480–767 | same | — | 5 tabs with labels | full-width |
| 768–1023 | 60px, hamburger + squashed search + actions | — | 5 tabs spread across 768–1023px | 240px |
| ≥ 1024 | 60px, full search | 240px fixed sidebar | — | — |

### 1.3 Reading width (first body paragraph)

| Screen | 390 | 768 | 1440 |
|---|---|---|---|
| Feed preview | 310px (~44ch, 40px inset each side) | 688px (~98ch) | 648px (~93ch) inside a 1200px area |
| Post detail | 326px | 648px (~72ch) | 648px (~72ch) |
| Question detail | **234px (~26ch)** | 538px | 546px |
| Community description | (overflowing) | 704px (~88ch) | 868px (~109ch) |

---

## 2. Findings

Severity: **Blocker** (content or navigation unreachable), **High** (core task degraded on phone/tablet), **Medium** (clearly wrong, workaround exists), **Low** (polish).

### Broken on phones

**R-01 · Blocker — four page types scroll sideways and push the chrome off-screen.** See §1.1. Fix the causes, not the symptom: let the community tab strip and tag chips scroll inside their own `overflow-x: auto` row; wrap the questions header and stats; drop `nowrap` from `.body-preview` in favour of a two-line clamp; wrap rendered Markdown `table` and `pre` in a scroll container (`display: block; overflow-x: auto` on the element or a wrapper added by the Markdown pipe). Do **not** put `overflow-x: hidden` on `main` or `body`. That hides the content and breaks `position: sticky`.

**R-02 · High — safe-area insets are inert.** `index.html` sets `width=device-width, initial-scale=1` without `viewport-fit=cover`, so every `env(safe-area-inset-*)` in `styles.css`, `bottom-nav` and `app.component.ts` resolves to 0 on iOS. The bottom nav sits on the home indicator, and the header has no top inset either way. Add `viewport-fit=cover`, then pad the header top with `--safe-top` and audit every `position: fixed; bottom: 0` element (bottom nav, DM composer, action sheets).

**R-03 · High — the action sheet is drawn under the bottom nav.** At ≤767px `post-actions-menu` (and `comment-actions-menu`, same pattern) becomes a fixed bottom sheet at `z-index: 1000`; the bottom nav is `1001`, so the last row ("Add to collection") is hidden behind the tabs (measured at 390). It also has no scrim, no close control and no safe-area padding, and it offers guests Follow post / Follow author / Save / Report. Fix: one shared sheet primitive with a scrim, a z-index above the nav, a visible Cancel row, `padding-bottom: calc(var(--sp-md) + var(--safe-bottom))`, Escape and back-gesture dismissal (R-11), and guest-aware items.

**R-04 · High — the phone drawer traps the user.** Opening Menu at 390 gives a full-width drawer (`z-index: 1100`) that covers the bottom nav, so the tab that opened it disappears. There is no close button, **Escape does not close it** (measured), focus stays on the trigger behind the scrim, and the page underneath still scrolls (`body` overflow is `visible`). The only ways out are tapping a link or the dimmed 56px header strip. For guests it lists Messages and Settings, which both lead to the login wall. R-06 removes the drawer on phones; if it stays anywhere, it needs a close button, Escape, focus move/return, scroll lock and guest-aware items.

**R-05 · High (code) — the DM conversation is sized for a desktop.** `dm-chat.component.ts`:
- Height is `calc(100vh - header - 56px)`. `100vh` is the largest viewport on iOS/Android, so the thread runs under the URL bar and the keyboard. Use `100dvh` and add `interactive-widget=resizes-content` to the viewport meta so the keyboard resizes the layout.
- The composer is `position: fixed; bottom: 56px` with no safe-area term, so it overlaps the bottom nav on iPhones once R-02 is fixed.
- The message input is `font-size: var(--fs-sm)` (14px), so **iOS zooms the page on focus**. Inputs must be ≥16px.
- The back link and the DM list header are `position: sticky; top: 0` / `top: 56px` inside a document that scrolls under a fixed 56–60px header, so they slide under it.
- The bottom nav stays visible inside a conversation, costing 56px of thread and placing the composer mid-screen. Chat should hide the tab bar and own the full height, with the back link as its only navigation.

### Navigation model

**R-06 · High — phones have two navigation systems that duplicate each other.** The bottom nav has Feed, Communities, Q&A, Search and Menu; Menu opens a drawer whose first three items are Feed, Q&A and Communities again. The header hamburger opens the same drawer, giving two triggers for one surface. Messages, the main reason to come back to a social app, is two taps deep behind an unlabelled badge dot. Below 480px the tab labels are hidden (`.tab-label { display: none }`) although each tab has ~78px, and the `?` and two-figure icons are not self-explanatory. See §3 for the proposed model.

**R-07 · Medium — tablets get the phone shell stretched.** From 768 to 1023 the app keeps the hamburger, a five-tab bar spread across the full width and a full-width content column (feed at ~98 characters per line). This range is iPad portrait and most Android tablets. A navigation rail (72–80px, icon + label) fits here, with content centred at the reading measure, which frees the bottom of the screen.

**R-08 · Medium — the header is out of step with the layout.**
- `.navbar { height: 60px }` is hardcoded while `--header-height` drops to 56px below 768, so the header overlaps the content and the drawer by 4px.
- On touch devices the global `pointer: coarse` rule raises the logo and the guest "Sign In" link to 44px without centring their text, so both sit visibly higher than the hamburger and "Sign Up" (screens at 768 and 1024). The uncommitted logo-mark change in the working tree (2026-11-02) makes `.logo` `inline-flex; align-items: center`, which should fix the logo half. Re-measure after it lands. "Sign In" (`.nav-link`) is unchanged.
- At 768–1023 the search field is squeezed to ~60px and shows a single "S". Below 1024 search should be an icon that goes to `/search` (as the bottom-nav tab already does), not a field.
- Auth routes (`/login`, `/register`, `/forgot-password`, `/reset-password`, `/verify-email`) keep the full header with its own Sign In / Sign Up and the bottom nav around the form. Their `min-height: 100vh` sits inside `main`, which already has `min-height: calc(100vh - header)` and a header offset, so the page always scrolls (code). Give these routes a minimal shell: logo and close/back only.

### Phone layout

**R-09 · Medium — phones lose a fifth of their width to nested insets.** `main` pads 16px, then each card pads another 16px plus a border, so feed text is 310px wide on a 390px screen. Profile and the communities list put bordered cards inside the padded page; question detail puts a vote column inside a card inside the page, leaving **234px (~26 characters)** for the question body. On phones lists should run edge to edge with one 16px gutter and hairline separators. Question votes go in a horizontal row under the body, as the feed's action bar already does.

**R-10 · Medium — screen-level order and density.**
- Profile (phone): Follow and Message are full-width buttons *above* the person's name. Name and handle come first; the two actions sit side by side under them.
- Questions list: the votes/answers row renders above the title and right-aligned. Title first, then the preview, then the counts in the meta line.
- Feed and profile cards: the meta row wraps into three lines (`u/name` · tag chip · `5h ago` · `in c/…`) and the time sits lower than the name (seen at 375 and 768). A text-only post is ~250px tall on a phone. Put the tag on the title line or the action line and hold the meta to one line, so a phone shows about three posts per screen instead of two.
- Community post previews print raw Markdown (`## Final Skeleton Loading Audit ### Shared…`). Strip Markdown for previews, as the feed does.
- Guests see a primary "Create Community" button and member-only actions in sheets. Show guests a single "Sign in to …" prompt instead.

### Overlays and secondary surfaces (code)

**R-11 · Medium — overlays ignore phone conventions.**
- `post-actions-menu` and `profile.component` modal overlays use `width: 100vw; height: 100vh`; `anonymous-exit-modal` uses `height: 100vh`; `share-dm-modal` caps at `max-height: 80vh` and has **no** mobile rules; `project-form` uses `90vh`. Use `inset: 0` and `dvh`. On phones, show share-to-DM and the project form as full-screen sheets with a header close button.
- The notification panel is `position: absolute; right: 0; width: min(340px, 100vw - 1rem)` anchored to the bell. On a phone the bell is not at the right edge (the avatar is), so the panel's left edge likely starts off-screen. Confirm, then make it a full-width sheet below 768.
- The GIF picker is a fixed `320px` absolute popover anchored right, wider than the content area at 320–360.
- No overlay responds to the browser back gesture, so Android back leaves the page instead of closing the sheet. Push a history entry when a sheet or drawer opens and close it on `popstate`.

**R-12 · Medium (code) — settings on a phone is a wall of seven wrapped buttons.** Below 768 the section nav becomes `flex-wrap` buttons with `min-width: 100px`, three rows deep above the content. Settings is a drill-down: a list of sections, each its own screen with a back arrow and its own URL (`/settings/privacy`). That also makes deep links and the back gesture work.

### Large screens

**R-13 · Low — 1280+ is a phone column in a big room.** At 1440 the feed is 648px centred in a 1200px area, with ~275px of empty space on each side and a sidebar that is two-thirds empty. Keeping one reading column is the right call (W4-02). The improvement is to use real content in the spare room where it exists: on `/c/:slug` the About panel (description, rules, members) can sit as a right column at ≥1280 instead of behind a tab, and post detail can keep the community card beside the article. Do not invent widgets to fill space.

**R-14 · Low — breakpoints and tests.** Per-component media queries use `max-width: 767px` and `min-width: 768px` and `max-width: 1023px` consistently after P0-07, but 34 files each restate them and four large ones (`register`, `comment-list`, `notification-bell`, `share-dm-modal`) have none. There is no automated responsive check: the Karma suite cannot measure layout, so every overflow in TRACKER §6 was found by hand. Add a Playwright smoke check that fails when `scrollWidth > clientWidth` at 360/768/1024 on the main routes.

### Feed, post actions and comments

Measured on `/feed` and on post `389000bc-…` (3 comments, 2 replies) at 390 with touch, plus the guest flows for like and share. Read: `feed-page`, `post-detail`, `post-interaction.util.ts`, `comment`, `comment-list`, `share-dm-modal`, `login`, `shared/styles/post-card.css`.

**What works.** Every action pill is 52×44 and every comment vote is 44×44 on touch. Votes and saves are optimistic and roll back on error (`post-interaction.util.ts`). Replies stop at one level of nesting, so a reply keeps 294px of text width at 390 instead of shrinking with depth. Nothing on the post-with-comments page overflows.

**R-15 · High — signing in never brings you back.** `login.component.ts` always navigates to `/feed` after login (lines 246 and 261) and never reads the `redirectUrl` that `auth.guard.ts` and the comment list's "Log in" link both pass. A guest who taps Like, Save, Comment or a DM link signs in and lands at the top of the feed, with the post and their scroll position lost. Guest Like/Dislike/Save in the feed and on post detail go to `/login` with no `redirectUrl` at all. Fix: honour `redirectUrl` (same-origin paths only), pass it from every guest action, and on phones show a small "Sign in to vote" sheet instead of leaving the page.

**R-16 · High — Share is broken for guests and ignores the phone's share sheet.** On post detail a guest tapping Share is sent to `/login` (measured). Copying a link to a public post needs no account. In the feed the share-to-DM modal opens for guests and then hits a DM endpoint they cannot use. Even signed in, Share means "send as a DM or copy the link". On phones the expected behaviour is the system share sheet. Fix: call `navigator.share({ title, url })` where it exists (all current iOS/Android browsers), fall back to Copy link, and offer "Send in a message" as a separate option for signed-in users.

**R-17 · Medium — the action bar is unlabelled for touch and assistive tech.** Like, Dislike, Comments, Save and Share carry only `title` attributes, which touch screens never show and screen readers do not reliably announce. None has `aria-label` or `aria-pressed`, so a screen reader hears "2, button" for Like. Below 768 Save and Share also drop their text, leaving five unlabelled icons. Comment votes are the same: the accessible name is just the count ("1", "0"). Like's count sits 2–4px from Dislike's icon, so it is not obvious which number belongs to which icon. Fix: `aria-label="Like, 2 likes"` plus `aria-pressed` on toggles, and a visible gap between the vote pair and the other actions.

**R-18 · Medium — five copies of the post card and action bar.** The card markup and its vote/save/share handlers are repeated in `feed-page`, `post-detail`, `community-detail`, `profile-view` and `profile`. W3-06 unified their CSS in `shared/styles/post-card.css`, but the templates have drifted: the community feed prints raw Markdown in previews while `/feed` renders it, and the meta rows differ between screens. Every fix in this section would otherwise be made five times. Extract `<app-post-card>` and `<app-post-action-bar>` before the R-10 density work.

**R-19 · Medium — feed cards on touch.**
- The whole card is a click target (`.post-item (click)="openPost"`) wrapping nine links and buttons. On a phone a near-miss on the avatar, a chip or the gap between action pills opens the post. Let the title link be the target, stretched over the card with a pseudo-element, and keep the controls above it.
- `.post-item:hover` changes padding and margins (`transition: all`). On touch, hover sticks after a tap, so the tapped card visibly jumps sideways (W4-05 owns the fix; it matters more on phones).
- The feed uses Prev / "1 / 3" / Next pagination. On a phone that means scrolling to the bottom, tapping Next and starting again at the top, with the previous page gone. A "Show more" button that appends (or infinite scroll with a visible end) fits a feed. Keep page URLs if deep links to page N matter.
- Previews run `marked.parse` on the first 500 characters of raw Markdown, so a cut can land inside a table or a code fence and headings render at heading size in the card. Previews should be plain text: strip Markdown, then clamp to three lines.

**R-20 · Medium — comment composer and thread on phones.**
- Signed-in users get a three-row Markdown editor with a toolbar, avatar, "Post comment" and "GIF" *above* the thread. On a phone that pushes the first comment below the fold on every post. Collapse it to a one-line "Add a comment" field that expands on focus. Above 768 the inline editor is fine.
- The @mention dropdown opens upward (`bottom: 100%`) at a fixed 220–250px. In the reply form, opened low on the screen with the keyboard up, it competes with the fixed header for the remaining space (code).
- The GIF picker is a 320px popover anchored right (R-11). In a reply form indented under a comment it starts off the left edge at 360 (code).
- Guests see "Log in to join the conversation", which is right, but the link is broken by R-15.

**R-21 · Low — post and comment meta.**
- Post detail prints `u/author / / time` when a post has no community, because the second separator is unconditional (`post-detail.component.ts` meta row). Posts in a community show the community twice: in the meta line and again above the title.
- The action bar says **3** comments on a thread of **5**: `comment-list` emits `comments.length` (top-level only) as `totalCount`.
- Comment timestamps use `font-family: monospace; letter-spacing: 0.05em` (`comment.component.ts`), the only monospace UI text in the app. Comment author names sit above the line of the `• 4mo ago` that follows them, the same misalignment as the feed meta (R-10).
- A decorative black bar and about 100px of empty space sit between the post's action bar and "Comments" on phones.

**R-22 · Low — comment votes use a different colour language.** Post votes use `post-card.css` (signal for a like, neutral for a dislike, per the W3-07 deviation that "a downvote is not an error"). Comment votes use `--success` green and `--danger` red (`comment.component.ts`). Use the post-card states for both.

### How different people see the feed

Read: `PostController.getFeed`, `PostService.getFeed`, `PostRepository.find*Feed*`, `feed-page`. Rendered signed-in at 390/768/1440 with a mocked session (only `/api/auth/me`, drafts, settings and unread counts were faked in the test browser; nothing was written).

| Viewer | What `/api/posts` returns | What the screen adds |
|---|---|---|
| Guest | Every published post that is global or in a **public** community, newest first | Sign In / Sign Up in the header; votes, save and share send to `/login` (R-15, R-16) |
| Signed in | The same, **plus** posts from private communities they belong to, **minus** authors they blocked or muted, newest first | "+" (phone) or "Create Post" (desktop) in the header, bell, avatar. Otherwise the screen is identical to the guest's |
| Anonymous browsing on | Same as signed in | Banner; actions go through `interceptAction()` first |

**R-23 · Medium — one feed for everyone, with nothing to steer it.** The route description promises "posts and discussions from communities you follow", but the query is the whole site, newest first: joining a community does not change what you see, only what you are *allowed* to see. The API already accepts `?type=GENERAL|ACHIEVEMENT|PROJECT|JOB`; the page never sends it. There is no "My communities" scope, no type filter and no sort. Steps, smallest first: (1) a type filter row (chips, scrolling in-row on phones) using the existing parameter; (2) an "All / My communities" switch, which needs a repository query filtered by membership; (3) only then consider ranking. Each is a product decision; (1) is UI-only.

**R-24 · Medium — signed-in users get no invitation to post from the feed.** The only way into the composer from `/feed` is the unlabelled "+" at the top-right of the header on phones, the furthest point from a right thumb. The empty-feed state links guests to `/posts/new`, which bounces them to login. Add a one-line "Share something with your communities…" prompt at the top of the feed for signed-in users. It opens the composer. Guests get "Sign in to post" instead.

### Creating a post

Read: `create-post.component.ts`, `edit-post.component.ts`, `markdown-editor.component.ts`, `CreatePostRequest`, `PostService.createPost/updatePost`, `PostController`. Rendered at 390, 768 and 1440 with the mocked session. At 390 the script filled the form and pressed Publish; `POST /api/posts` was intercepted, never sent, and answered with the backend's real "You must be a member to post in this community" message.

**Measured at 390.** The form is 1,316px tall. **Publish sits at y=993 on an 844px screen**, behind the bottom nav, which stays visible while composing. The title input is 38px tall (the coarse-pointer rule covers buttons, not inputs). The editor's 16px text and 44px toolbar buttons pass. The toolbar wraps, so the Preview tab drops to a second line. The link button shows an empty box (`🔗` has no glyph in the UI font). The `Content` label points at `id="content"`, which does not exist. Every toolbar button and the Write/Preview tabs have `tabindex="-1"`, so the keyboard cannot reach them.

**R-25 · High — Publish fails silently or vaguely.**
- **Title only, then Publish: nothing happens.** No request, no message, no focus move (measured). `submit()` returns early when content is empty, but the button is enabled because only the title is `required`.
- **Server errors are replaced by "Failed to create post."** The backend says exactly what is wrong: not a member, banned, restricted community (moderators only), email not verified, tag from another community. The composer throws all of that away. The one message it shows sits *below the drafts list* (y=771 of 844 after scrolling), far from the button that caused it.
- Upload failures say "Failed to upload media." without naming the file. Files upload one after another only when Publish is pressed, with no progress shown, so a 10MB video on a phone looks like a frozen button. If the third upload fails, the first two are already stored and are orphaned.
- Fix: validate both fields inline before submit, with field-level messages and focus on the first error; show the server's `message` next to the action bar; upload each file on selection with its own progress and retry.

**R-26 · High — drafts duplicate and overwrite.**
- Every "Save Draft" calls `POST /api/posts` with `saveAsDraft: true`, so saving twice makes two drafts. Loading a draft and pressing Publish creates a *new* post and leaves the draft behind. `PUT /api/posts/{id}` already updates a draft and publishes it (`PostService` lines 321–323), so this is frontend-only: keep the draft id and use PUT.
- Tapping a draft replaces whatever is typed without asking (measured), and copies only title, content, type and community. Anonymous, tag and media are dropped.
- Save Draft does nothing without a title, and gives no message. A successful save gives no confirmation either.
- Leaving the page with unsaved text gives no warning (measured). The bottom nav, header links and back gesture are all one tap from losing a post. Add a `canDeactivate` guard plus a local autosave (per-user `localStorage` key, wrapped in try/catch) that is offered back on return.

**R-27 · High — the community picker offers communities you cannot post in.** The select lists `listPublic(0, 100)`, every public community, while the backend requires membership (and for restricted communities, a moderator role). It omits the private communities you *are* in. Pick a public community you haven't joined and you get "Failed to create post." List the user's own communities first, mark restricted ones, and offer "Join to post" for others. The 100-item cap also silently hides communities past the 100th.

**R-28 · Medium — anonymous posting is a footnote.** Posting signed or anonymous is Vayam's defining choice (PLAN A-15; W4-03 builds the home page around it), yet in the composer it is a checkbox between the selects and "Schedule for later", with no explanation of who can see what. The choice belongs next to the Publish button, shown as the author line readers will see ("Mock User" vs "Anonymous"), with one sentence on what anonymous means. The sentence must match the real guarantee (`post_anonymous_map` is author-only), so confirm the wording before shipping. Separately, `edit-post` lets an author switch an existing post between signed and anonymous. Switching from anonymous to signed reveals the author of a post people have already read anonymously. **Decided 2026-11-02 by the owner: not allowed.** Anonymity is fixed once a post is published or scheduled; drafts may still change (PLAN A-20, story W5-01).

**R-29 · Medium — scheduling is unguarded.** `datetime-local` has no `min`, so past times are accepted; the server stores them as `SCHEDULED` too. Ticking "Schedule for later" with no date publishes immediately. The time zone is not shown. The button still says "Publish post" when a schedule is set. Set `min` to now plus a few minutes, require the date when the box is ticked, show the local time zone, and label the button "Schedule for Tue 4 Nov, 18:00". The toast should say the same.

**R-30 · Medium — two composers that disagree.** `edit-post` is a separate, smaller form: no media, no tag, no community, no schedule, its own copy of the error handling. Post type is a bare select with no hint of what Achievement, Project or Job change (they set the feed flair). One composer component with a create mode and an edit mode, plus chips with a one-line hint for type, removes the drift.

**R-31 · Low — server-side validation is missing.** `CreatePostRequest` has no constraints: blank title and content are accepted, there is no length limit (an over-long title will fail at the database as a 500 if the column is bounded), and `mediaUrls` accepts any URL, not only objects from `/api/storage/upload`. Restricting media URLs is a security item for H-01; the rest belongs with R-25 so client and server agree on limits.

**Proposed composer** (design direction, for R-S11). The page is a focused task: no bottom nav or sidebar links, and it opens from the "+" or the feed prompt.

```
Phone (<768), keyboard closed                 Phone, keyboard open
┌──────────────────────────────────┐          ┌──────────────────────────────────┐
│ ✕ Cancel      New post   Drafts 2│          │ ✕ Cancel      New post   Drafts 2│
├──────────────────────────────────┤          ├──────────────────────────────────┤
│ To: Everyone ▾   Type: Project ▾ │          │ Looking for a ROS teammate       │
│                                  │          │ We need one person who knows ROS │
│ Title                            │          │ and has a free weekend|          │
│ Looking for a ROS teammate       │          ├──────────────────────────────────┤
│                                  │          │ B  I  🔗  </>  ❝  •  1.  Preview │ ← rides above keyboard
│ Body (grows as you type)         │          ├──────────────────────────────────┤
│ We need one person who…          │          │        ( keyboard )              │
│                                  │          └──────────────────────────────────┘
│ ┌────┐ ┌────┐  + Add             │
│ │img │ │img │  photo or video    │  each thumbnail: progress, retry, alt text
│ └────┘ └────┘                    │
│ ▸ Schedule                       │  collapsed; opens date + time zone
├──────────────────────────────────┤
│ (MO) Posting as Mock User ⇄      │  identity switch: you / Anonymous
│ [ Save draft ]       [ Post ]    │  sticky, above the safe area
└──────────────────────────────────┘
```

- **The bottom bar is the decision point:** who you post as, and Post. It is sticky, in thumb reach, and stays visible above the keyboard (use the `visualViewport` resize or `interactive-widget=resizes-content`, R-05). The button label states the outcome: "Post", "Post anonymously", "Schedule for Tue 18:00".
- **"To" lists your communities first.** Inside a community it is fixed, and Cancel returns to that community, not the feed.
- **Formatting is a single row that rides above the keyboard**, not a toolbar that wraps above the field.
- **Desktop (≥1024)** keeps the same order in a single column at the reading measure, with the action bar sticky at the bottom of the column. Preview sits beside the editor at ≥1280 instead of behind a tab.

---

## 3. Navigation decision (phone and tablet)

Worked through the mobile navigation checklist rather than adopting the nearest default.

| Question | Answer for Vayam |
|---|---|
| Top-level destinations used often and equally? | Feed, Communities, Q&A, Messages. Search is frequent but is a task, not a place. Notifications are a glance. Profile, settings, drafts and the anonymous toggle are "you" things. |
| More than five? | Four places plus "you". That fits a tab bar, and a drawer is not needed. |
| Where is the primary action? | Reading is primary; posting is secondary and contextual (feed, community, question). It does not earn a tab or a FAB. |
| Tablet? | Rail at 768–1023, sidebar at ≥1024. |
| Deep links and back? | Every tab, setting section and post has a URL already; overlays need to join the back stack (R-11). |

**Proposed model.**

```
Phone (<768), signed in
┌──────────────────────────────────┐
│ Vayam              🔍   🔔   ＋   │  header: search icon, bell, create
├──────────────────────────────────┤
│                                  │
│   content, edge to edge, 16px    │
│                                  │
├──────────────────────────────────┤
│ Feed  Communities  Q&A  Messages  You │  labels always on; Messages badge
└──────────────────────────────────┘
"You" → profile page with links to settings, drafts, anonymous mode, sign out, legal.
Guest: Feed · Communities · Q&A · Sign in   (no Messages, no You)
Chat, composer, auth: tab bar hidden; header shows back + title.

Tablet (768–1023)
┌────┬──────────────────────────────┐
│ ▣  │ Vayam        [ search…   ]  🔔 ＋ │
│Feed├──────────────────────────────┤
│ ▣  │                              │
│Comm│   content at reading measure  │
│ ▣  │                              │
│Q&A │                              │
│ ▣  │                              │
│Msgs│                              │
│ ◯  │                              │
│You │                              │
└────┴──────────────────────────────┘

Desktop (≥1024): current sidebar, plus a right column on community and post detail at ≥1280 (R-13).
```

This removes the hamburger, the Menu tab and the phone drawer, and with them R-04 and the duplicate Feed/Q&A/Communities links. It replaces "Search" in the tab bar with Messages. Search stays one tap away in the header, which is where people look for it.

---

## 4. Proposed stories

Ordered so each lands independently and the worst breakage goes first. Sizes as in `docs/plan/waves.md`.

| ID | Story | Closes | Size |
|---|---|---|---|
| R-S1 | **No sideways scroll.** Community tab strip and chips scroll in-row; questions header/stats wrap; preview clamp; Markdown `table`/`pre` scroll wrappers; profile at 320. Add the Playwright overflow check (360/768/1024) to CI. | R-01, R-14, TRACKER §6 overflow notes | M |
| R-S2 | **Safe areas and the sheet primitive.** `viewport-fit=cover`; header/nav/composer insets; one shared bottom sheet (scrim, z-order above nav, Cancel, Escape, back gesture, guest-aware items) used by post and comment menus. | R-02, R-03, part of R-11 | M |
| R-S3 | **Phone and tablet navigation.** Tab bar Feed/Communities/Q&A/Messages/You (guest variant), labels always on, header search icon below 1024, rail at 768–1023, drawer and hamburger removed, `.navbar` on `--header-height`, coarse-pointer alignment fixed. | R-04, R-06, R-07, R-08 (header) | L |
| R-S4 | **Focused-task shells.** Chat, composer and auth routes hide the tab bar; chat on `dvh` with `interactive-widget`, 16px input, header-aware sticky; auth pages without the double `100vh`. | R-05, R-08 (auth) | M |
| R-S5 | **Phone density pass.** Single 16px gutter, edge-to-edge lists, horizontal question votes, profile order, questions list order, one-line meta, Markdown-free previews, guest prompts. | R-09, R-10 | M |
| R-S6 | **Overlays and settings.** `inset: 0` + `dvh` everywhere; share-to-DM, project form and notifications as phone sheets; GIF picker clamp; settings as list → section with `/settings/:section` routes. | R-11, R-12 | M |
| R-S7 | **Large-screen context column** on community and post detail at ≥1280. | R-13 | S |
| R-S8 | **Sign-in return and share.** Login honours a same-origin `redirectUrl`; every guest action passes it; phone "Sign in to vote" sheet; Share uses `navigator.share`, falls back to Copy link, keeps "Send in a message" for signed-in users. | R-15, R-16 | S |
| R-S9 | **One post card.** Extract `<app-post-card>` / `<app-post-action-bar>` from the five copies; labelled, `aria-pressed` actions; title-link hit area instead of the whole-card click; plain-text 3-line previews; "Show more" instead of Prev/Next; meta row fixed (separator, duplicate community, one line). Do before R-S5. | R-17, R-18, R-19, R-21 (post) | M |
| R-S10 | **Comments on phones.** Collapsed composer that expands on focus; mention list and GIF picker that fit the screen; total comment count including replies; comment meta and vote colours aligned with posts. | R-20, R-21 (comments), R-22 | M |

| R-S11 | **Composer that tells the truth.** Inline validation for title and body; server `message` shown beside the action bar; upload on select with per-file progress, retry and alt text; drafts kept by id and published with `PUT`; confirm before a draft replaces typed text; `canDeactivate` guard and local autosave; community list = your communities (+ "Join to post"); schedule `min`, required date, time zone, outcome-named button; Back/Cancel returns to where you came from. | R-25, R-26, R-27, R-29 | M |
| R-S12 | **Composer redesign.** Focused-task shell (no tab bar); "To" + type chips at the top; auto-growing body with a formatting row above the keyboard; sticky bottom bar with the identity switch and Post; one component for create and edit; keyboard-reachable toolbar, labelled content field, link icon fixed. Decide anonymity switching on edit first. | R-28, R-30, R-24 | L |
| R-S13 | **Feed steering.** Type filter chips on the existing `?type=`; signed-in "share something" prompt and guest "Sign in to post". "My communities" scope only after a product decision and a new query. | R-23, R-24 | S (+M for scope) |
| R-S14 | **Server-side post validation.** Bean validation on `CreatePostRequest` (non-blank, lengths matching the column); reject past `scheduledAt`; restrict `mediaUrls` to storage objects (with H-01). | R-31 | S |

**Order.** R-S1 → R-S2 → R-S8 (small, fixes two broken flows) → **R-S11** (the composer is broken in ways users hit on their first post) → R-S9 → R-S3 → R-S4 → R-S12 → R-S5 → R-S10 → R-S13 → R-S6 → R-S14 (with H-01) → R-S7.

**Fit with the plan.** R-S5's feed measure overlaps **W4-02** (reading measure), so do R-S1 and R-S2 first, then decide whether W4-02 absorbs the feed part of R-S5. The rest has no home in `waves.md` today. H-02 only *checks* 375/768/1024/1440, it does not fix. **Scheduled 2026-11-02 as Wave 5**, after the Wave 4 gate: W5-01 anonymity fixed at publish (new, A-20) · W5-02 = R-S1 · W5-03 = R-S2 · W5-04 = R-S8 · W5-05 = R-S11 · W5-06 = R-S9 · W5-07 = R-S3 · W5-08 = R-S4 · W5-09 = R-S12 (+ feed prompt from R-S13) · W5-10 = R-S5 · W5-11 = R-S10 · W5-12 = R-S13 type filter · W5-13 = R-S6 · W5-14 = R-S14 · W5-15 = R-S7.

---

## 5. Reproduce

The measurement scripts live outside the repo (session scratchpad). R-S1 should turn them into the CI check. The probe is: for each route × viewport, `document.documentElement.scrollWidth > clientWidth`; list the outermost visible elements whose `getBoundingClientRect().right > clientWidth` and that have no clipping/scrolling ancestor; count `a[href], button, input, select, textarea, [role=button]` under 44px with touch emulation; list form controls with computed `font-size < 16px`.
