# Focus - Timer website

Public landing, support and privacy pages for the macOS app. Plain HTML, CSS and
JavaScript; no build step or production dependencies.

The home page also contains a lightweight interactive product tour
(`landing.css`, `native-demo.css` and `demo.js`). Demo input stays in memory; it
loads no external fonts or media. Limited automatic home-page analytics
are isolated in `analytics.js` (see below). Support and privacy retain their
separate layout in `styles.css` and send no analytics.

### Limited website analytics

- PostHog EU project **Focus Timer — Website**, ID **363387**, in the existing
  organization. Use <https://eu.posthog.com/project/363387> for product analytics.
  Do not change the organization's other projects/settings.
- `analytics.js` calls the documented public capture API directly; no browser SDK,
  remote scripts, automatic capture, replay, feature flags or person identification.
  Its public write-only project token is expected in client source. Never add a
  personal/secret API key.
- New visitors are measured automatically without a banner. The footer's
  **Turn off website analytics** control stops collection and can re-enable it.
  Global Privacy Control / Do Not Track disable collection and cannot be bypassed
  by that control. A still-valid decline from the old consent banner is respected
  unless the visitor explicitly turns analytics on.
- Only an explicit on/off choice is stored, under
  `focus-timer-analytics-opt-out-v1`. No storage is written for a fresh default
  visit. Old `focus-timer-analytics-consent-v1` values are read only for migration.
  No analytics cookies or persistent visitor IDs; blocked storage means the
  footer preference lasts only for this page.
- Events use one random in-memory ID per page load, never linked to app installs.
  Each milestone and action type is counted at most once per page load.
  Opt-out clears that ID, aborts pending fetches where possible and stops future
  events, including in other open tabs. Delivered events cannot be recalled.
  There is no backfill, queue or retry.
- Ordered main funnel:
  `$pageview` → `website_demo_started` (timer menu opened) →
  `website_demo_setup_viewed` → `website_demo_focus_started` →
  `website_demo_break_reached` → `website_demo_completed`.
  Break reached covers both movement-enabled and movement-off branches; the
  separate `website_demo_movement_viewed` event measures actual suggestion-panel
  exposure without falsely counting the movement-off path.
- `website_app_store_clicked` means download link clicked, **not** installed.
  Use a separate pageview → store-click funnel so visitors downloading directly
  are not incorrectly required to complete the tour.
- `website_demo_action` carries only allowlisted `demo_action` values:
  `try_demo`, `replay`, `session_cancelled`, `notification_dismissed`,
  `movement_toggled`, `another_suggestion`, `next_target`, `movement_dismissed`,
  `target_editor_opened`, `target_changed`, `target_reset`. Counts measure whether
  a page load performed an action, not every repeated click or edited value.
  A completed tour is not native app use, a focus session or exercise completion.
- Event properties: fixed canonical home URL, `page: home`,
  `environment: production|preview`, `analytics_version: automatic-v2`,
  classified `referral_source`, and allowlisted
  `utm_source`, `utm_medium`, `utm_campaign`. Unknown values become `other`.
  Full URLs/query strings/fragments, raw referrers, click IDs, typed session names,
  targets, email addresses and arbitrary DOM text are never passed.
- Supported campaign values: sources `reddit`, `google`, `newsletter`, `linkedin`;
  mediums `cpc`, `social`, `email`, `referral`; campaigns `launch`,
  `movement-breaks`, `mac-focus`, `beta`. Extend these lists deliberately with tests.
  Example: `/?utm_source=reddit&utm_medium=social&utm_campaign=movement-breaks`.
- Every event sets `$process_person_profile: false`, `$geoip_disable: true`,
  `$ip: null`. Project-level IP discard is an additional server safeguard.
  The server still receives transport IPs; do not claim otherwise.
- Payloads include an explicit event timestamp so request-arrival order does not
  reorder funnel steps. Filter new reports to **`environment = production`** and
  **`analytics_version = automatic-v2`**, to separate the new model from legacy
  consenting traffic. Local verification uses
  `preview`; browser tests intercept capture requests instead of sending them.
  Distinct IDs count page loads, **not** unique people or returning users.
- The [Website discovery — production dashboard](https://eu.posthog.com/project/363387/dashboard/1141225)
  contains the ordered [Demo progression funnel](https://eu.posthog.com/project/363387/insights/nX9AllE6),
  the separate [App Store click-through funnel](https://eu.posthog.com/project/363387/insights/Qph9zhdG),
  [Demo interactions by action](https://eu.posthog.com/project/363387/insights/srIE0u8K),
  and the total-count trend
  [Website discovery milestones](https://eu.posthog.com/project/363387/insights/trvrW0uD).
  Both funnels are sequential with a one-hour window. All four reports filter
  production/automatic-v2 and exclude preview traffic. PostHog labels funnel
  aggregation "Unique users", but our ephemeral distinct IDs mean **page loads**,
  not unique people. Reload and opt-out/re-enable start new IDs.
  PostHog's auto-generated starter dashboard is not tailored to this privacy model;
  do not interpret its DAU/retention/country widgets as measurements we support.
- Before publication, re-read the project IP/autocapture/replay controls, verify
  live ingestion with preview events, and review policy accuracy. Automatic
  collection is an owner-directed change, not proof of a legal exemption or an
  independently completed legal-basis assessment. Retention uses
  the service's existing settings; no custom retention schedule is assumed.
  Native app analytics are out of scope and the app's no-analytics wording remains.

The header's **How it works** link intentionally targets `#interactive-demo`,
not the benefits section after it. The adjacent **Try a little workday** action
starts/restarts the guided sample; narrow headers retain a shorter **Try the demo**
entry point rather than hiding it. Download links remain in the hero and closing
sections on small screens. Keep the sample before the benefits so navigation does
not inadvertently bypass the product demonstration. No interaction is forced.

### Brand assets

- `assets/focus-timer.svg` uses the selected Equinocci white-background artwork
  from `images/branding/focus-timer/source.svg` in the app repository.
- `assets/favicon.svg` uses `SVG/Favicon - Sense fons.svg` from the supplied
  `Logo Equinocci.zip`. Both assets preserve the original path geometry and
  navy (`#173857`), mid-blue (`#306f99`) and sky (`#57c3ff`) gradient stops;
  only SVG metadata/style packaging is simplified for standalone web use.
- `landing.css` defines those three brand colors as tokens. Navy and mid-blue
  are used for readable text/buttons, with sky blue and pale blue surfaces for
  decorative accents. The same logo and favicon appear on support/privacy.

### Product UI fidelity

The website brand palette does **not** recolor the app's native windows.
`native-demo.css` recreates their macOS dark appearance separately:

- **Session panel:** matched against
  `AppStore/assets/screenshots/macOS/en-US/1.1-start-session-arrow-originals/Current-start-session.png`
  and `FocusTimer/English.lproj/MainMenu.xib` (window 26). Desktop width is
  426 CSS pixels. The real title, description/duration row, movement toggle,
  rotation arrow and Cancel/OK layout are retained. The sample contains Desk
  Breaks and Yoga, versus three rotation targets in the reference screenshot.
- **Status menu:** labels/order come from `MainMenu.xib` menu 10 and the inserted
  `Movement Break…` item in `BreakMovementCoordinator.swift`. Only starting a
  session is interactive in this short tour; utility commands are reference text.
- **Menu-bar icons:** `assets/menu-focus.png` and `assets/menu-break.png` are the
  app's actual `FocusTimer/images/focusTimer.png` and `focusTimerBreak.png`.
- **Notification:** title/body match the Free-version start notification in
  `GrowlController.m`. Compact 336-pixel banner geometry, 32-pixel icon, translucent
  material and hover-to-dismiss control reference Apple's macOS 26
  [View app notifications](https://support.apple.com/guide/mac-help/view-app-notifications-mh40609/26/mac/26)
  illustration (`S0855_ReceiveNotifications.png`). The website uses a dark-material
  adaptation of that reference, **not** a screenshot-verified capture of this
  app's notification on the owner's Mac. No Apple screenshot is shipped or
  hotlinked. The old opaque card and invented "now" label are removed. The sample
  now includes a separated **Website demo only** action, `Skip ahead to your
  break`, with an asterisk button highlighting the explanation in the **No need to
  wait** guidance directly beneath the desktop. It adds an orange outline and
  light tint without fragment navigation, focus transfer, scrolling or layout
  changes. The highlight clears when the tour advances or resets.
  It uses the same transition as the existing tour control and respects the
  movement-off setting. For discoverability, this website sample deliberately
  stays visible until skipped/dismissed instead of imitating banner auto-dismiss.
  Closing it does not stop focus time. Neither the shortcut nor that persistence
  is presented as a Mac app feature. Actual system appearance/duration still depend
  on macOS and notification settings. Reduced motion disables the entry animation;
  reduced transparency uses an opaque fill.
- **Movement window:** native title bar, collection/break-remaining header,
  vertical scrollable details and Another suggestion / Next target / Dismiss
  footer follow `BreakMovementSuggestionView` / `MovementDetailView` in
  `BreakMovementViews.swift` and the desk movement reference image in
  `1.1-round2-originals/Current-desk-movement-preview.png`. Desktop uses a
  540 × 650 resizable-window example. The current code's Beginner amount defaults
  (2 sets/repeats, 8 reps or a 15-second hold, 30-second rest), not older
  screenshot-specific targets, are used. Amount presets are independent of
  movement difficulty: Chair pose still displays its actual Intermediate badge.
  The example calculations use each movement's rep/setup times, preserve full
  rests and reduce sets/repeats to fit; there is no exercise countdown.
- Dismiss/close hides the suggestion while the five-minute break clock keeps
  running; disabling Movement breaks in setup skips the suggestion entirely.

Known, explicitly disclosed differences: the exercise picker is preset and
disabled in the tour; media is original illustrative artwork, **not** the app's
vendor videos; descriptions are shortened; tour-completion controls live
**outside** the native windows. The sample artwork is static, with no Play
illustration control; the caption beneath it explains that the Mac app uses video.
The additional
notification shortcut is explicitly labelled as demo-only; its asterisk highlights
the nearby No need to wait explanation in place. The original Skip ahead control
remains below.
Next target cycles Desk Breaks → Yoga → Desk Breaks. Another suggestion changes
only the movement within the current collection. Each target remembers its last
suggestion to avoid repeating it immediately on return. The four examples are:

| Rotation target | Sample movements (all Free in the app) |
| --- | --- |
| Desk Breaks | Seated shoulder rolls; Standing calf raise |
| Yoga | Floor cat-cow; Chair pose |

The demo stores editable targets separately for each movement until replay/reload.
The header, difficulty badge, illustration and rep/hold controls all change with
the selected suggestion. The rotation arrow denotes the **next** target, matching
the app; neither suggestion button resets the normal break clock.
Smaller screens use narrower windows and wrapping buttons for readability;
font rendering and system chrome cannot be pixel-identical across browsers/OSes.
This is a reference-based recreation, not a live macOS app or an exhaustive UI.

## Landing-page release gate

**Publication needs owner authorization.** Pushing to `main` triggers the existing
Pages deployment. Consult
`docs/history/README.md` in the app repository for current release evidence,
not the draft page's release copy. Before publishing:

- Confirm version 1.1 is downloadable in the campaign's target storefront.
- Review release wording and the free/full claims against the released app.
  The demo itself is deliberately simplified and must remain labelled as a preview.
- Check the App Store link on desktop and mobile. Its app ID is `6819719002`.
- The four movement examples are verified free Desk Breaks / Yoga catalog entries.
  They use original illustrative SVGs, **not** licensed vendor footage. The
  illustrations are explicitly labelled and are not substitutes for the app's
  demonstrations or instructions. Confirm public-web rights before replacing
  them with any purchased footage, posters or screenshots containing that media.
- Confirm the one-time upgrade price in the released app. The page deliberately
  does not invent or hard-code a price.

The demo has no artificial workout completion, exercise timer, or accelerated
focus countdown. "Skip ahead" is an explicit website-only tour control. Session
names remain in memory and are inserted as text, never interpreted as HTML.

- Home: https://ebisbe.github.io/focus-timer-site/
- Support: https://ebisbe.github.io/focus-timer-site/support/
- Privacy: https://ebisbe.github.io/focus-timer-site/privacy/
- Contact: focustimer.support@proton.me

## Publish once

In this repository on GitHub, open **Settings → Pages**. Under **Build and deployment → Source**, choose **GitHub Actions**. The workflow in `.github/workflows/pages.yml` publishes the static files on every push to `main`.

Open **Actions → Deploy website to GitHub Pages** to see deployment progress. To publish without changing content, select **Run workflow → main → Run workflow**. If a run failed before the Pages source was changed, use **Re-run all jobs** on that run after changing the setting. After the deployment completes, check both public pages before using their URLs in App Store Connect.

## Edit and preview

Edit `index.html`, `support/index.html`, `privacy/index.html`, or `styles.css` directly. From this directory, run:

```sh
python3 -m http.server 8000
```

Visit http://localhost:8000/. Relative links work both locally and under the GitHub Pages project path. Keep the privacy policy consistent with the shipping app, and update its effective date when the policy changes.

### Keep preview assets in sync

The home page's three stylesheets, `analytics.js` and `demo.js` share an explicit `?v=` revision
in `index.html`. Bump **all five URLs together** when changing the landing-page
HTML/CSS/JS bundle. This prevents an already-open browser from combining fresh
markup with an older cached stylesheet or script; fresh-context screenshots
alone will not catch that failure. No build step or server configuration is needed.
Regression coverage checks the shared revision and rejects legacy unversioned
CSS/JS while verifying the notification's actual computed button styles.

## Optional browser checks

Production still needs no Node installation or build. For development checks only,
with Node 20 or later:

```sh
npm install
npx playwright install chromium
npm test
```

The tests start their own temporary local HTTP server. They cover the guided
tour, keyboard navigation, custom input, reset, reduced motion, a no-JavaScript
fallback, local links, no unexpected third-party resources, automatic analytics
schema/opt-out/privacy-signal/failure handling, and panel clipping at
320, 390, 768, 1024 and 1440 pixels. To check another installed browser engine,
use `BROWSER=webkit npm test` or `BROWSER=firefox npm test` after installing it
with Playwright.

## Maintain from the app repository

The app repository includes this repository as its `website/` Git submodule. Clone the app with `git clone --recurse-submodules`, or initialize an existing checkout with `git submodule update --init website`.

To change the website from the app checkout:

```sh
git -C website switch main
# Edit the website files, then review and commit the intended changes.
git -C website add index.html support/index.html privacy/index.html styles.css
git -C website commit -m "Update website content"
git -C website push origin main
git add website
git commit -m "Update website submodule"
```

The website commit must be pushed before sharing the updated app submodule reference. To pull website updates into the app, use `git submodule update --remote website`, review the changes, and commit the updated reference.
