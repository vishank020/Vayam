# F — Analysis: settings and account lifecycle

**Project:** Vayam
**Phase:** UNDERSTAND (Wave 2, **W2-02**)
**Scope of this file:** `/settings` (`settings-page.component.ts`), the `user_settings` persistence path (`UserSettingsController` / `UserSettingsService` / `UserSettingsDto`), the consumers that should read those settings (`NotificationService`, `UserService`, profile view), and the settings styles in the component plus the theme tokens in `styles.css`
**Date of analysis:** 2026-10-28
**Supersedes:** `frontend/audit/SETTINGS_AUDIT_REPORT.md` (deleted in `136be46`). That report had three findings; this file confirms all three and records **13 further findings** found by reading the current code.

---

## 0. Conventions, sources and coverage

### 0.1 Citation keys

| Key | Source |
|---|---|
| `SET §x` | This file |
| `PLAN §x` | `docs/PLAN.md` section x |
| `API §x` | `docs/API.md` section x |
| `AGENTS §x` | `AGENTS.md` section x |
| `W2-0x` | `docs/plan/waves.md` story |
| `code <path>` | `frontend/src/app/` or `backend/src/main/java/com/community/` |
| `V<n>` | `backend/src/main/resources/db/migration/V<n>__*.sql` |

- **derived** marks an inference, not something the source states.
- Contrast ratios are computed with the WCAG 2.1 sRGB formula (`L = 0.2126R + 0.7152G + 0.0722B` after linearisation), not eyeballed.
- **Verified-good** behaviour is recorded in §7 so later stories do not "fix" it.

### 0.2 Source coverage

| Source | Coverage |
|---|---|
| `frontend/src/app/features/settings/pages/settings-page/settings-page.component.ts` | Read in full — template (lines 19–456), styles (457–724) and class (726–1033) |
| `frontend/src/app/core/settings.service.ts`, `theme.service.ts`, `anonymous-browsing.service.ts` | Read in full |
| `frontend/src/app/app.routes.ts`, `core/auth.guard.ts` | `/settings` route and guard checked (lines 65–71) |
| `frontend/src/app/shared/components/settings-skeleton.component.ts` | Read in full (no colors of its own) |
| `backend/.../user/UserSettingsController.java`, `UserSettingsService.java`, `dto/UserSettingsDto.java`, `UserSettings.java` | Read in full |
| `backend/.../user/UserService.java` | `getProfileByUsername` (100–140) and `toResponse` (147–183) read |
| `backend/.../notification/NotificationService.java` | Read for preference checks — only block/mute is consulted (line 45) |
| `frontend/src/styles.css` | Token blocks (7–20 dark, 65–78 light), focus ring (105–119), touch rules (173–192) |
| Migrations | `V27` (table + defaults), `V36` (`accent_color`), `V48` (`anonymous_browsing`) |
| What does **not** exist | No `DELETE /api/users/me` (only `DELETE /api/users/me/avatar`); no settings tests (`*Test.java`, `*.spec.ts`); no debounce on toggles; no follow-request model; no accessible name or focus ring for the switches; no screenshots — `/settings` is `authGuard`-protected and no authenticated backend session was started for this story, so evidence is **selector-level plus measured contrast** |

### 0.3 Severity

| Level | Meaning |
|---|---|
| **High** | A user-visible privacy/correctness failure or a false assurance about data exposure. |
| **Medium** | Broken behaviour, WCAG AA failure, or request-storm risk that a story must pin. |
| **Low** | Hygiene, copy, dead code, or a token-level issue already owned by a later wave. |

---

## 1. Surface map

`/settings` is a single standalone component with a left navigation and six sections. All state is in one `settings` object loaded from `GET /api/settings`; every write is a partial `PUT /api/settings` (the service ignores `null` fields, `UserSettingsService` 30–42, so partial payloads are safe).

| # | Field | Column (`V27`/`V36`/`V48`) | Control | Write path | Read by |
|---|---|---|---|---|---|
| 1 | `theme` | `theme` | `<select>` (line 48) | `onThemeChange` → immediate PUT | `ThemeService.applyTheme` (client); the server only stores it |
| 2 | `accentColor` | `accent_color` | `<input type="color">` (62) | `onAccentInput` → `debounceTime(500)` | component writes `--primary` / `--primary-rgb`; text uses `--accent-color` (SET-10) |
| 3 | `notifyComments` | `notify_comments` | `.switch` (79) | `onToggleChange` → immediate PUT | **nothing** |
| 4 | `notifyReplies` | `notify_replies` | `.switch` (92) | same | **nothing** |
| 5 | `notifyMentions` | `notify_mentions` | `.switch` (105) | same | **nothing** |
| 6 | `notifyFollows` | `notify_follows` | `.switch` (118) | same | **nothing** |
| 7 | `notifySystem` | `notify_system` | `.switch` (131) | same | **nothing** |
| 8 | `showEmail` | `show_email` (default `false`) | `.switch` (202) | same | **nothing** — public profile always sends `email: null` (`UserService` 137) |
| 9 | `showWebsite` | `show_website` (default `true`) | `.switch` (163) | same | **nothing** — profile always renders `website` (78–84 of `profile-view`) |
| 10 | `showLocation` | `show_location` (default `true`) | `.switch` (150) | same | **nothing** — profile always renders `location` |
| 11 | `allowDiscovery` | `allow_discovery` (default `true`) | `.switch` (215) | same | **nothing** — `UserService.searchUsers` has no settings filter |
| 12 | `allowFollowRequests` | `allow_follow_requests` (default `true`) | `.switch` (176) | same | **nothing** — there is no follow-request model; follows are immediate |
| 13 | `anonymousBrowsing` | `anonymous_browsing` (default `false`) | `.switch` (189) | `toggleAnonymousMode` → immediate PUT | client-side `AnonymousBrowsingService.interceptAction()` only; the server never reads it |

**Counts.** 13 persisted settings, 13 controls (1 select, 1 color input, 11 switches). At the time of the audit **12 of 13 controls fired one `PUT` per change**; only the accent colour was debounced, at 500 ms. **10 of 13 settings are never read outside the settings module** (SET-08). W2-04 replaced the per-change writes with one shared 300 ms per-key debounce; §12 records the current state.

---

## 2. Save path and debounce

### SET-04 — Twelve controls send one request per interaction; only the accent is debounced — **Medium**

`onToggleChange()` → `saveSingleSetting()` (827–837) issues `updateSettings({ [key]: value })` per click; `theme` does the same via `onThemeChange()` (858–862) and anonymous browsing via its own call (872–887). Only the accent colour is coalesced:

```ts
this.accentColor$.pipe(debounceTime(500), distinctUntilChanged()).subscribe(...)  // 775–780
```

Impact: a user flipping five notification switches generates five requests; there is no per-key coalescing and no ordering guarantee, so a fast on→off→on ends with whichever response the server processed last, not the last click. The response DTO is ignored, so the client never reconciles with the server.

Disposition: **W2-04** — 300 ms trailing debounce on the shared path, one request per key.

**Resolved in W2-04 (2026-10-28).** All 13 controls now go through one path: `onToggleChange()`, `onThemeChange()`, `onAccentInput()` and `toggleAnonymousMode()` call `queueSettingSave(key, value)`, which arms a 300 ms timer per key. A burst on one key produces **one** `PUT` with the last value; a value equal to the server-confirmed value is skipped. Requests for the same key are serialized (`inFlight` plus a 100 ms re-check), and a pending value is flushed if the component is destroyed inside the debounce window. The new spec proves five rapid toggles produce one `PUT`.

### SET-05 — The optimistic revert is a no-op — **Medium** (partly `derived`)

`saveSingleSetting()` snapshots `const previous = this.settings[key]` **after** the handler starts (827–837). The template uses `[(ngModel)]` plus an explicit `(ngModelChange)`:

```html
<input type="checkbox" [(ngModel)]="settings.notifyComments"
       (ngModelChange)="onToggleChange('notifyComments', $event)">   <!-- 79 -->
```

Angular expands `[(ngModel)]` into `[ngModel]` + `(ngModelChange)="settings.x = $event"`, and the generated listener is registered before the explicit one, so the model already holds the new value when `previous` is read. On failure the code writes the same value back: the checkbox stays where the user put it while the server kept the old value. `theme` has the same defect (the theme is applied before the PUT, and a failure leaves it applied).

`derived` on the listener order: W2-04's spec must pin it by failing the request and asserting the control returns to the server value. The anonymous toggle does it correctly (snapshot at 874, mutate at 875–877), which is the pattern to reuse.

Disposition: **W2-04**.

**Resolved in W2-04.** `loadSettings()` snapshots the response into `confirmedValues`, independent of the editable `settings` object. A failed `PUT` writes `confirmedValues[key]` back into the model; theme, accent colour and anonymous browsing additionally reapply their side effects (theme class, `--primary`, local anonymity flag). The new revert spec changes the model first — mirroring the template's listener order — then fails the request and asserts the server value returns. The same test exists for the anonymous toggle and the theme select.

### SET-06 — Anonymous browsing bypasses the shared save path — **Low**

`toggleAnonymousMode()` (872–887) duplicates snapshot, optimistic update, local-service sync, request and revert instead of using `saveSingleSetting()`. Its copy also overpromises: the setting blocks identity-required actions in the client (`interceptAction()`, `anonymous-browsing.service.ts` 37–48) but the server still receives the authenticated JWT, so it is **not** server-side anonymity.

Disposition: **W2-04** — route through the debounced path and rewrite the description to say what it does. Server enforcement stays out of scope and is recorded in §8.

**Resolved in W2-04.** `toggleAnonymousMode()` now updates the local mode, syncs `AnonymousBrowsingService`, and calls `queueSettingSave('anonymousBrowsing', enabled)`, so it shares the debounce, serialization and revert. The description now reads: "Browse without creating new activity in this browser. Posting, commenting and other identity-required actions are paused while this is on." The server still receives the authenticated session, so this remains a client-side convenience, not anonymity (recorded in §8).

### SET-12 — 2FA success text is immediately overwritten — **Low**

`enable2fa()` sets `saveStatus = '2FA enabled successfully.'` and then calls `showSavedStatus()` (1014–1015), which overwrites it with `'Settings saved.'`; `disable2fa()` does the same (1027–1028). `showSavedStatus()` also restarts a 3 s timer while the CSS `fadeOut` animation (687–703) is keyed to the element, so repeated identical messages do not restart the animation.

Disposition: **W2-04**.

**Resolved in W2-04.** `enable2fa()` and `disable2fa()` now call `showStatus('2FA enabled/disabled successfully.')`, which sets the message without the second `showSavedStatus()` overwrite. The generic success path is still `showSavedStatus()`, so every other save keeps the "Settings saved." text.

### SET-13 — Dead settings template/stylesheet and an unused import — **Low**

`settings-page.component.html` contains only `<p>settings-page works!</p>` and `.css` is 0 bytes; both are unreferenced because the component uses inline `template`/`styles`. `RouterLink` is imported and listed in `imports` but no `routerLink` appears in the template.

Disposition: **W2-04**.

**Resolved in W2-04.** Both files were deleted and `RouterLink` was removed from the import list; the component imports only `CommonModule`, `FormsModule` and `SettingsSkeletonComponent`.

### SET-14 — A failed load leaves an empty pane — **Low**

`loadSettings()` sets `settingsLoading = false` on error (809–812) while `settings` stays `null`, so the content block (`*ngIf="!settingsLoading && settings"`, line 35) disappears and only a toast remains; there is no retry.

Disposition: **deferred (Low)** — fold into H-02 or a later settings-polish pass; not part of W2-03/04/05.

---

## 3. Colour and contrast

### SET-01 — Five hardcoded hex values, four `white` keywords and two inline colours bypass the token layer — **Medium**

| Where | Value | Line |
|---|---|---|
| `.save-status` | `background: #dcfce7; color: #166534` | 690–691 |
| `.badge-success` | `#27ae60` + `white` | 705 |
| `.badge-danger` | `#e74c3c` + `white` | 706 |
| `.btn-danger:hover` | `#dc2626` | 634 |
| `.slider:before` | `background-color: white` | 673 |
| `.slider:before` | `box-shadow: 0 2px 4px rgba(0,0,0,0.1)` | 676 |
| `.btn-danger` | `color: white` | 626 |
| Password hints (template, ×2) | `style="color: #e74c3c; …"` | 333, 351 |

The save banner is a light-theme green box in both themes; the badges are light-theme chips in both. There are 40 static `style="…"` attributes in the template, two of which carry colour (the rest are layout — see SET-15).

Disposition: **W2-03** — replace with `--success`/`--danger`/surface tokens; W3-07 later removes the `--primary`/`--accent-color` split.

**Resolved in W2-03 (2026-10-28).** Five status tokens were added to both theme blocks in `styles.css` (`--success-surface`, `--success-strong`, `--danger-surface`, `--danger-strong`, `--on-danger`). The component now contains **zero** hex, `white`, `black` or `rgb()` literals: `.save-status` and `.badge-success` use `--success-surface`/`--success-strong`, `.badge-danger` uses `--danger-surface`/`--danger-strong`, `.btn-danger` uses `--danger`/`--on-danger` with `filter: brightness(0.92)` on hover, both password hints use `var(--danger)`, and the switch uses `--text-muted` (off) / `--accent-color` + `--bg-elevated` (on). The four `white` keywords and the `rgba()` knob shadow are gone. Measured pairs are in §11.

### SET-02 — Four contrast failures (AA) and a switch-state failure — **Medium**

Measured with the current tokens (`styles.css` 7–20 dark, 65–78 light):

| Element | Foreground / background | Ratio | Requirement | Result |
|---|---|---|---|---|
| `Verified` badge (`.badge-success`) | `#ffffff` / `#27ae60` | **2.87** | 4.5 (12 px / 700) | fail |
| `Unverified` badge (`.badge-danger`) | `#ffffff` / `#e74c3c` | **3.82** | 4.5 (12 px / 700) | fail |
| `.btn-danger` in dark theme (`Log Out`, `Disable`, `Cancel`) | `#ffffff` / `--danger #F87171` | **2.77** | 4.5 (14–16 px / 700) | fail |
| Password-mismatch hint, dark theme | `#e74c3c` / `--bg-elevated #222426` | **4.08** | 4.5 (12.8 px) | fail |
| Password-mismatch hint, light theme | `#e74c3c` / `--bg-elevated #FCFBFA` | **3.70** | 4.5 | fail |
| `.save-status` text | `#166534` / `#dcfce7` | 6.49 | 4.5 | pass (but light-only) |
| `.btn-danger:hover` | `#ffffff` / `#dc2626` | 4.83 | 4.5 | pass |

The switch is a separate **1.4.11 non-text** failure. `.slider` uses `--border-color` when off and `--text-main` when on, with a hardcoded white knob (657–685):

| State | Knob / track | Ratio | Result |
|---|---|---|---|
| Light, off | `#ffffff` / `#E3E1DC` | **1.31** | knob indistinguishable |
| Dark, on | `#ffffff` / `#E4E4E4` | **1.27** | knob indistinguishable |
| Light, on | `#ffffff` / `#1F1F1F` | 16.48 | pass |
| Dark, off | `#ffffff` / `#2D2F31` | 13.44 | pass |
| Track vs card (both themes) | `--border-color` / `--bg-elevated` | **1.26 / 1.16** | boundary below 3:1 |

Disposition: **W2-03** — pick token pairs that keep the knob ≥3:1 against both track states and the track ≥3:1 against the card, or give the track an outline. Candidate light chip pairs already measured: `#166534` on `#DCFCE7` = **6.49**, `#991B1B` on `#FEE2E2` = **6.80**, `#B91C1C` on `#FEE2E2` = 5.30. For the solid danger button, white on light `#DC2626` = 4.83 passes; dark `#F87171` needs dark text (`--bg-main` = 6.31), so a `--danger-solid` / `--on-danger` pair is required rather than one `color: white`.

**Resolved in W2-03 (2026-10-28).** Every pair now passes, in both themes, at the sizes used. The switch gained a visible boundary in the off state: a transparent track with a `1.5px solid var(--text-muted)` outline and a `--text-muted` knob (the hardcoded 3 px knob shadow was removed). The on state uses an `--accent-color` track with a `--bg-elevated` knob, so the knob no longer disappears in dark theme. All measurements are in §11.

### SET-03 — `--success` fails AA as text in the light theme — **Low**

`--success` is `#4ADE80` in dark (8.94 on `#222426`) but `#16A34A` in light (**3.19** on `#FCFBFA`). The settings page used it for "2FA is currently enabled." at 0.9 rem / 600 (line 384), so that line failed AA in light. The banner's `#166534` (6.49) is the value that works in light.

Disposition: **deferred** — the token is global; W3-07 owns the palette and H-02 re-measures. W2-03 must not introduce a new `#16A34A` text usage.

**Narrowed in W2-03 (2026-10-28).** The settings page no longer reads `--success` as text: the 2FA line now uses `--success-strong`, which measures 6.90 on `--bg-elevated` in light and 8.94 in dark. The remaining issue is the global `--success` token itself, still owned by W3-07 (palette) and H-02 (re-measure); no settings usage depends on it any more.

### SET-10 — The accent picker writes the legacy token, not the text accent — **Low**

`applySettingsToUI()` and `previewAccentColor()` set only `--primary` and `--primary-rgb` (816–825, 845–852). After P0-06, text and links use `--accent-color` (103 references) while `--primary`/`--primary-rgb` still have 43 references (mostly button and surface fills), so choosing an accent changes buttons but not links or prose. One user choice, two token families.

Disposition: **W3-07** — the story already says "point the Settings accent picker at `--signal`". No change in W2-03/04.

---

## 4. Accessibility

### SET-09 — The switches have no accessible name and no visible focus ring — **Medium**

```html
<label class="switch">
  <input type="checkbox" [(ngModel)]="settings.notifyComments" …>   <!-- 79 -->
  <span class="slider"></span>
</label>
```

- The wrapping `<label>` contains no text (only the span), and the visible `<label>Comments</label>` in `.setting-info` has no `for`/`id` link, so every switch is announced without a name.
- `.switch input { opacity: 0; width: 0; height: 0; }` (651–655) makes the global `:focus-visible` outline (`styles.css` 105–119) invisible: opacity applies to the outline too, and the box is 0×0.
- There is no `role="switch"`/`aria-checked` (a native checkbox is acceptable, but then it needs a name).
- `.save-status` (451–453) has no `role="status"`/`aria-live`, so "Settings saved." is not announced.

Disposition: **W2-04** — bind `id`/`for` or `[attr.aria-label]` from the setting title, add `.switch input:focus-visible + .slider { outline: … }`, and mark the banner `role="status"`. H-02 re-checks keyboard order.

**Resolved in W2-04.** All 11 switches carry an `aria-label` matching their visible title ("Comments", "Replies", "Mentions", "New Followers", "System notifications", "Show Location", "Show Website", "Allow follow requests", "Anonymous Browsing", "Show email on profile", "Allow profile discovery"). The focus ring is drawn on the sibling slider (`.switch input:focus-visible + .slider`), which is visible despite the hidden 0×0 input. The save banner sits inside a persistent `role="status" aria-live="polite"` wrapper, so a message inserted into it is announced. H-02 still owns the end-to-end keyboard-order check.

### SET-16 — Section navigation does not expose its state — **Low**

The six nav buttons (24–29) set `[class.active]` but no `aria-current`/`aria-pressed`, and they omit `type="button"` (harmless today — no `<form>` wraps them — but a future form would submit). The section container also lacks an accessible name that matches the active button.

Disposition: **W2-04**.

**Resolved in W2-04.** Every nav button has `type="button"` and `[attr.aria-current]="activeSection === '<section>' ? 'page' : null"`, so only the active button exposes its state. The redundant `&` in "Privacy & Safety" was encoded as `&amp;`. The section container itself still has no named-region wrapper; H-02 can add landmark semantics if it wants them, but the active state is now programmatic.

### Verified-good (do not change)

- The switch target is 44×24 px inside `.switch`; this is the deliberate P0-08 exception ("the 24 px settings switch track keeps its shape"), not a regression.
- `.settings-nav button.active` is `--text-main` on `--bg-main` (13.74:1 dark, 15.24:1 light).
- Focus is visible on nav buttons, the select, the colour input and all text inputs via the global ring.
- The page collapses to one column at `max-width: 767px` and keeps the card padding at 768–1023 px (708–723).

---

## 5. Account lifecycle

### SET-07 — There is no account deletion — **Medium**

`UserController` exposes `PUT /api/users/me` (38) and `DELETE /api/users/me/avatar` (45) as its only self-service writes; there is no `DELETE /api/users/me`, no cascade design and no Danger Zone in settings. `AUTH-17` in `docs/analysis/A_auth.md` already records the gap.

Disposition: **W2-05** — endpoint with current-password confirmation, cookie clearing, owned-row cascade per the schema, isolation tests and the typed-confirmation UI.

**Resolved in W2-05 (2026-10-28).** `DELETE /api/users/me` takes `{password}` and returns **204** after clearing both HttpOnly cookies. The password is re-checked with the same `BadCredentialsException` path as the other account changes (401 on mismatch). The Danger Zone is a seventh settings section: the user must type their exact username and the current password before the button enables. Four isolation/contract tests cover wrong password, successful deletion and cookie clearing, the non-cascading rows, and another user's survival. Policy and test record are in §13.

### Q-F04 — hard delete or anonymise?

**Resolved in W2-05 — immediate hard delete.** The `users` row and every row that references it are removed in one transaction; there is no grace period and no tombstone. Rows covered by `ON DELETE CASCADE` (posts, comments, votes, saves, follows, blocks, mutes, notifications, reports, projects, profile, settings, email tokens, anonymous mappings) follow the schema. The seven foreign keys created without a cascade are removed explicitly: communities owned by the user, questions and answers authored by the user, community invites, invite links, bans issued and moderation-log entries. Direct messages are deleted for both participants. MinIO objects are not removed (follow-up), and the 30-day grace / anonymise-content alternative in `A_auth` Q-10 is deferred.

### SET-11 — Email-change success copy is wrong — **Low**

`changeEmail()` shows `'Email updated.'` (962), but the backend only creates a `CHANGE_EMAIL` token and mails the new address; nothing changes until the link is clicked (`docs/AUTH.md` §Email change, 111–113). `currentUser.email` correctly stays old, so the toast contradicts the badge next to it. `resendVerificationEmail()` uses the right wording ("Verification link sent…", 982).

Disposition: **W2-04** — "Verification link sent to <new address>; your current email stays active until you confirm."

**Resolved in W2-04.** The success toast now reads `Verification link sent to <address>. Your current email stays active until you confirm.` The address is captured before the field is cleared.

### Verified-good

- The change-password form mirrors the backend policy (`PASSWORD_PATTERN`, 756) and maps 401/403 to "Current password is incorrect." (913–920).
- Username/email changes require the current password and surface backend 400 messages (926–975).
- The `/settings` route is `authGuard`-protected (app.routes.ts 65–71) and the component re-checks `checkAuth()` (788–797).

---

## 6. Settings that are stored but never enforced

### SET-08 — 10 of 13 settings are inert — **High**

The backend reads `user_settings` only inside `UserSettingsController`/`Service`; no other service injects the repository or the entity (`grep` over `backend/src/main` finds zero consumers outside the module). Concretely:

| Setting | Claimed behaviour | Actual behaviour |
|---|---|---|
| `notifyComments` … `notifySystem` (5) | "Get notified when…" | `NotificationService.createNotification` checks **only** block and mute (line 45); every notification is created regardless of preference |
| `showEmail` | "Your email address will be visible on your public profile." | Public profile always sends `email: null` (`UserService` 137); the profile never renders email — the toggle changes nothing either way |
| `showWebsite` | "Display your website link…" | `profile-view` always renders `website` when set (78–84); no settings check anywhere |
| `showLocation` | "Display your location…" | `profile-view` always renders `location`; a user who turns it **off** still publishes it |
| `allowDiscovery` | "Your profile can appear in search results and suggestions." | `UserService.searchUsers` filters by username substring only; no settings join |
| `allowFollowRequests` | "Other users can send you follow requests." | No request model exists; `POST /{userId}/follow` is immediate |

The three that are read: `theme` (client), `accentColor` (client, legacy token) and `anonymousBrowsing` (client-side action interceptor; the server stores but never reads it).

Impact: privacy controls are **false assurances** — turning off location or website does not hide them, the email toggle changes nothing, and notification preferences do not reduce notifications. This is the most serious settings finding and it is broader than a UI fix.

Disposition: **deferred (High)** — enforcing these requires a cross-cutting story (notification preferences in `NotificationService`; profile/search filtering in `UserService`; deciding whether follow requests are implemented or the toggle removed). Waves 1–4 do not contain it. Recorded in `TRACKER.md` §6; the owner must schedule it before the settings page is presented as privacy-complete. W2-03/04 must not claim the toggles work.

---

## 7. Findings summary and disposition

| # | Finding | Severity | Selector / source | Disposition |
|---|---|---|---|---|
| SET-08 | 10 of 13 settings are never read; privacy toggles are false assurances | **High** | `UserSettingsService`; `NotificationService:45`; `UserService:137` | **Deferred** — cross-cutting story; `TRACKER.md` §6 |
| SET-01 | Hardcoded light colours in the settings component | Medium | `.save-status`, `.badge-*`, `.btn-danger:hover`, `.slider:before`, template 333/351 | **Done (W2-03)** — zero colour literals remain |
| SET-02 | AA failures: badges 2.87/3.82, `.btn-danger` dark 2.77, hints 3.70–4.08; switch knob 1.27–1.31 | Medium | `.badge-success`, `.badge-danger`, `.btn-danger`, `.slider` | **Done (W2-03)** — all pairs pass, §11 |
| SET-04 | 12 of 13 controls PUT per change; accent only debounced (500 ms) | Medium | `queueSettingSave`; old `saveSingleSetting` 827–837 | **Done (W2-04)** — 300 ms per-key debounce |
| SET-05 | Optimistic revert is a no-op (model written before `previous` is read) | Medium | `confirmedValues`; new spec | **Done (W2-04)** — revert + 4 specs |
| SET-07 | No account deletion | Medium | `UserController`; no `DELETE /me` before W2-05 | **Done (W2-05)** — endpoint + Danger Zone + 4 tests, §13 |
| SET-09 | Switches unlabeled; focus ring invisible; status not announced | Medium | `.switch input` 651–655; `styles.css` 105–119; `.save-status` 451 | **Done (W2-04)** — labels, ring, `role="status"` |
| SET-03 | `--success` light text 3.19:1 | Low | `styles.css:82`; no settings usage now | **Done (W3-07)** — light `--success #137333` (5.29 / 5.74); H-02 re-measures |
| SET-06 | Anonymous browsing bypasses the shared path; copy overpromises | Low | `toggleAnonymousMode` 872–887 | **Done (W2-04)** — shared path + copy |
| SET-10 | Accent picker writes `--primary`, text uses `--accent-color` | Low | 816–825, 845–852 | **Done (W3-07)** — picker drives `--signal` via `ThemeService.applyAccent()` |
| SET-11 | "Email updated." while the change is pending verification | Low | 952–975 | **Done (W2-04)** |
| SET-12 | 2FA success text overwritten by "Settings saved." | Low | 1014–1015, 1027–1028 | **Done (W2-04)** |
| SET-13 | Dead `settings-page.component.html` (placeholder) / `.css` (0 bytes); unused `RouterLink` import | Low | component files; import line 4 | **Done (W2-04)** — files and import removed |
| SET-14 | Failed load leaves a blank pane, no retry | Low | `loadSettings` 799–814 | **Done (H-02)** — "could not be loaded" + Try again, 1 spec |
| SET-15 | 40 static inline `style="…"` attributes (2 with colour) | Low | template 19–456 | W3-05 (colours done in W2-03) |
| SET-16 | Nav state not exposed; buttons lack `type="button"` | Low | 24–29 | **Done (W2-04)** — `aria-current` + `type` |

**Story load:** W2-03 = SET-01, SET-02 (and the two inline colours from SET-15). W2-04 = SET-04, SET-05, SET-06, SET-09, SET-11, SET-12, SET-13, SET-16 — **all done 2026-10-28**. W2-05 = SET-07 — **done 2026-10-28**. Deferred = SET-03 (W3-07/H-02), SET-08 (new story, `TRACKER.md` §6), SET-10 (W3-07), SET-14 (H-02), SET-15 (W3-05).

---

## 8. Gaps — what the sources do not provide

| Gap | Consequence |
|---|---|
| No server-side enforcement for privacy/notification settings | SET-08 cannot be closed by CSS or the settings component; it needs service-level stories |
| No settings tests of any kind | W2-04 added four component specs (debounce, revert, anonymous path, theme revert); W2-05 added four backend contract tests for deletion |
| No follow-request model | `allowFollowRequests` cannot be honoured without new schema; decide "implement" vs "remove the toggle" |
| No design decision for switch state colours | Resolved in W2-03: off is a `--text-muted` outline + knob on a transparent track, on is `--accent-color` with a `--bg-elevated` knob; §11 records the measured pairs |
| No runtime screenshots | `/settings` needs an authenticated session; this audit records selectors + computed contrast instead. W2-03 recorded the measured pairs (§11) rather than screenshots — no authenticated backend session was started |
| No server-side anonymity | `anonymousBrowsing` is a client interceptor; the JWT still identifies the user (copy fix in W2-04, enforcement out of scope) |

## 9. Open questions

| # | Question | Needed by |
|---|---|---|
| Q-F01 | Do we enforce the five notification preferences, or remove the controls until they work? | Scheduling of SET-08 |
| Q-F02 | Keep `allowFollowRequests` and build a request model, or delete the toggle? | SET-08 |
| Q-F03 | Should `showEmail` ever expose the address, given `getProfileByUsername` deliberately returns `null`? | SET-08 |
| Q-F04 | Account deletion: hard delete or anonymise? Which owned rows cascade (posts, comments, DMs, communities owned by the user)? | W2-05 |
| Q-F05 | 300 ms trailing debounce for every control, including the theme select and accent (currently 500 ms), or keep 500 ms for the colour picker? | **Resolved in W2-04** — one 300 ms trailing debounce for every control |

## 10. Verification hooks for the fixing stories

| Story | Done when |
|---|---|
| W2-03 | **Met 2026-10-28** — zero hex/`white`/`rgb` literals remain in `settings-page.component.ts`; every settings text/background pair measures ≥4.5:1 (≥3:1 for switch state) in both themes at the sizes actually used; measured pairs are recorded in §11. `ng build` green, 21/21 frontend specs green |
| W2-04 | **Met 2026-10-28** — the spec toggles one switch five times inside 300 ms and asserts **one** `PUT`; a failed `PUT` restores the server value for a boolean, the anonymous switch and the theme; all 11 switches have an accessible name; the switch shows a focus ring on the slider; the 2FA/email copy is correct; dead files and the unused import are gone. `ng build` green, **25/25** frontend specs green (§12) |
| W2-05 | **Met 2026-10-28** — `DELETE /api/users/me` requires the current password, cascades per Q-F04, clears both cookies; four contract tests prove a third party cannot delete another account and the non-cascading rows go first; the Danger Zone requires the exact username plus the password. Backend **52/52**, frontend **28/28** (§13) |

## 11. W2-03 token and contrast record

Five tokens were added to `:root` (dark) and `body.light-theme` in `frontend/src/styles.css`:

| Token | Dark | Light | Used by |
|---|---|---|---|
| `--success-surface` | `#26382C` | `#DCFCE7` | `.save-status`, `.badge-success` |
| `--success-strong` | `#4ADE80` | `#166534` | `.save-status`, `.badge-success`, the 2FA status line |
| `--danger-surface` | `#3B2A2C` | `#FEE2E2` | `.badge-danger` |
| `--danger-strong` | `#F87171` | `#991B1B` | `.badge-danger` |
| `--on-danger` | `#181A1B` | `#FFFFFF` | `.btn-danger` text |

Measured with the WCAG 2.1 sRGB formula. The settings content sits on `--bg-elevated` (`#222426` dark, `#FCFBFA` light), so those are the comparison backgrounds.

| Element | Dark | Light | Requirement |
|---|---|---|---|
| `.save-status`, `.badge-success` | **7.15** (`#4ADE80` / `#26382C`) | **6.49** (`#166534` / `#DCFCE7`) | 4.5 |
| `.badge-danger` | **4.89** (`#F87171` / `#3B2A2C`) | **6.80** (`#991B1B` / `#FEE2E2`) | 4.5 |
| `.btn-danger` (rest) | **6.31** (`#181A1B` / `#F87171`) | **4.83** (`#FFFFFF` / `#DC2626`) | 4.5 |
| `.btn-danger` (`brightness(0.92)`) | **5.50** (`#161819` / `#E46868`) | **4.67** (`#EBEBEB` / `#CA2323`) | 4.5 |
| Password hints (`var(--danger)`) | **5.63** (`#F87171` / `#222426`) | **4.67** (`#DC2626` / `#FCFBFA`) | 4.5 |
| 2FA enabled line (`--success-strong`) | **8.94** (`#4ADE80` / `#222426`) | **6.90** (`#166534` / `#FCFBFA`) | 4.5 |
| Switch off — border/knob vs card | **8.93** (`#BCC5D0` / `#222426`) | **5.60** (`#5F6672` / `#FCFBFA`) | 3.0 |
| Switch on — knob vs track | **5.22** (`#222426` / `#818CF8`) | **6.08** (`#FCFBFA` / `#4F46E5`) | 3.0 |

The off-state track is transparent with a `1.5px solid var(--text-muted)` outline, so its boundary is the same measured 8.93/5.60 pair. The on-state track boundary against the card is also 5.22/6.08 because the knob and card share `--bg-elevated`.

**Verification run (2026-10-28):** `npx ng build` succeeded with only the pre-existing per-component style-budget warnings; `npx ng test --watch=false --browsers=ChromeHeadless` reported **21/21 SUCCESS**. No settings screenshot was captured: `/settings` is `authGuard`-protected and no authenticated backend session was running. The measurements above are the recorded evidence.

## 12. W2-04 save-path and accessibility record

### Implementation

- `SettingsPageComponent` keeps `confirmedValues` — the last full server response — separate from the editable `settings` object.
- `queueSettingSave(key, value)` stores the latest value per key and (re)arms a **300 ms** timer. When it fires, `flushSetting()` skips a value that already matches the confirmed value; otherwise it calls `sendSetting()`.
- `sendSetting()` marks the key in flight and sends a one-field `PUT`. Success updates `confirmedValues`; failure restores `confirmedValues[key]` in the model and reapplies the side effects for theme, accent colour and anonymous browsing.
- A key with a request in flight re-checks every **100 ms** so the last value is eventually sent; different keys may overlap.
- `ngOnDestroy()` clears the timers and sends any pending, not-in-flight value, so a click made just before navigation is not lost.
- The accent colour now uses the same 300 ms path instead of its own 500 ms `Subject`; `toggleAnonymousMode()` sets the local mode and uses the same queue.
- The anonymous-browsing description now says what the client actually does: "Browse without creating new activity in this browser. Posting, commenting and other identity-required actions are paused while this is on."
- Accessibility: 11 `aria-label`s, a `.switch input:focus-visible + .slider` ring, a persistent `role="status"`/`aria-live="polite"` wrapper, nav `type="button"` plus `aria-current="page"`.
- Copy: an email change reports that the verification link was sent and the current address stays active; 2FA success uses `showStatus()` and is no longer overwritten by "Settings saved."
- Deleted the dead `settings-page.component.html` (placeholder) and `.css` (0 bytes); removed `RouterLink`, `Subject`, `Subscription`, `debounceTime` and `distinctUntilChanged`.

### Specs — `settings-page.component.spec.ts` (4 cases)

| Case | Proves |
|---|---|
| Five toggles inside 300 ms | no request at 299 ms; exactly one `PUT` at 300 ms with the final value |
| Failed boolean save | the model returns to the confirmed value; an error toast is shown |
| Anonymous toggle failure | the shared debounce is used; local mode and the service revert |
| Theme failure | the model and the applied theme both return to the confirmed value |

**Verification run (2026-10-28):** `npx ng build` succeeded with only the pre-existing style-budget warnings; `npx ng test --watch=false --browsers=ChromeHeadless` reported **25/25 SUCCESS** (21 existing + 4 new).

## 13. W2-05 account-deletion record

### Policy — Q-F04

**Immediate hard delete.** The `users` row and everything that references it are removed in one transaction; there is no grace period, tombstone or anonymised content. Rows with `ON DELETE CASCADE` follow the schema: posts, comments (and nested replies), votes, saves, follows, blocks, mutes, notifications, reports, projects, the profile, settings, email-verification tokens and `post_anonymous_map`.

Seven foreign keys were created **without** a cascade and are removed explicitly before the user row:

| Table | Column | Why it blocks |
|---|---|---|
| `communities` | `owner_id` | no `ON DELETE CASCADE` |
| `questions` | `author_id` | no cascade |
| `answers` | `author_id` | no cascade |
| `community_invites` | `inviter_id` / `invitee_id` | no cascade on either side |
| `community_invite_links` | `created_by` | no cascade |
| `community_bans` | `banned_by` | no cascade |
| `moderation_log` | `actor_id` | no cascade |

Direct messages are deleted for **both** participants (the conversation row, and `messages` follows by cascade); leaving a half-conversation would break the surviving participant's list query. Communities owned by the user disappear with their members, rules, tags, requests and invite links (those all cascade from `communities`). Authored posts, comments, questions and answers are deleted with the account — shared content is not preserved. MinIO objects are **not** deleted by this endpoint (follow-up), and the 30-day grace / anonymise alternative noted in `A_auth` Q-10 is deferred.

### Backend

| Piece | Behaviour |
|---|---|
| `DeleteAccountRequest` | record with `@NotBlank password` |
| `UserService.deleteAccount(userId, password)` | `@Transactional`; re-checks the password with `passwordEncoder.matches` and throws `BadCredentialsException` (→ **401**) before touching anything; runs the seven deletes plus the conversation delete; `userRepository.deleteById` |
| `UserController DELETE /api/users/me` | `@Valid` body, `204 No Content`, clears both cookies |
| `AuthCookieService` | new component that owns set/clear for `access_token` (path `/`, 900 s) and `refresh_token` (path `/api/auth`, 604800 s), so logout and deletion cannot drift; `AuthController` now delegates to it |

`DELETE /api/users/me` falls under `/api/users/**` → `authenticated()`; there is no public path to it.

### Frontend

The settings page gains a seventh section, **Danger Zone**, with two fields: type the exact username (case-sensitive) and the current password. `canDeleteAccount()` gates the button on both, plus `!deleteLoading`. On success the service clears local state, shows a toast and calls `logout()`; on 401 it shows "Current password is incorrect." and keeps the session. The section uses the existing `--danger`/`--danger-surface`/`--danger-strong` tokens and has no new colour literals.

### Tests

| Suite | Case | Proves |
|---|---|---|
| `AccountDeletionContractTest` | wrong password | **401**, user still exists, login still works |
| `AccountDeletionContractTest` | successful delete | **204**, both cookies `Max-Age=0`, user/profile/post/question gone, login **401**, refresh **400** |
| `AccountDeletionContractTest` | non-cascading rows | owned community, question, answer, invite and moderation entry gone; the other user's rows survive |
| `AccountDeletionContractTest` | isolation | deleting one account leaves the other user's post, session and account intact; the shared conversation and its messages are gone |
| `settings-page.component.spec.ts` | confirmation gating | exact username + non-empty password required; case-sensitive; service called once |
| `settings-page.component.spec.ts` | success | calls `deleteAccount(password)`, clears loading, logs out |
| `settings-page.component.spec.ts` | 401 | shows the wrong-password message, keeps the session |

**Verification run (2026-10-28):** `mvnw verify` → **52/52** backend tests, BUILD SUCCESS; `npx ng build` green with only the pre-existing style-budget warnings; `npx ng test --watch=false --browsers=ChromeHeadless` → **28/28 SUCCESS**.

## 14. W3-07 accent record

Closed **SET-03** and **SET-10** (2026-11-02).

- **SET-10.** `--primary`, `--primary-rgb` and `--accent-color` no longer exist. `ThemeService.applyAccent(color)` writes `--signal` and `--on-signal` inline on `body` (on `<html>` the `body.dark-theme` rule would override it); `--signal-strong`, `--signal-wash` and `--signal-wash-strong` are `color-mix()` values declared on `body`, so they follow the chosen colour. The picker therefore moves links, primary buttons, active states, unread badges and the focus ring together (A-18). `--on-signal` is white or ink, whichever contrasts more with the chosen colour.
- **Default.** Every user row stores `#4a6cf7`, the V36 column default, so that value (and empty or non-`#rrggbb` values) means "use the theme signal". The picker shows the colour in effect, offers **Use theme colour** for a custom accent (it saves `#4a6cf7`), and warns when the custom colour is under 4.5:1 against the current page background (for example `#1d4ed8` in dark: 2.7:1). No migration: the backend ignores a `null` accent, and changing the column default would not change existing rows.
- **SET-03.** Light `--success` is now `#137333` (5.29 on paper, 5.74 on surface) and light `--danger` `#B91C1C` (5.75 / 6.24; white on it 6.47). Dark values are unchanged (danger 6.51, success 10.33).
- **Specs.** `theme.service.spec.ts` adds four cases: a custom accent sets `--signal` and the readable `--on-signal` (blue → white, yellow → ink); the stored default and `null` clear the override; non-hex input is ignored; `contrastRatio()` reproduces 16.01 and 6.84.
