# Focus - Timer website

Public landing, support and privacy pages for the macOS app. Plain HTML, CSS and
JavaScript; no build step or production dependencies.

The home page also contains a lightweight, local-only interactive product tour
(`landing.css`, `native-demo.css` and `demo.js`). It makes no network requests for demo data, uses no
cookies or storage, and loads no external fonts, analytics or media. Support and
privacy retain their separate, existing layout in `styles.css`.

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

The home page's three stylesheets and `demo.js` share an explicit `?v=` revision
in `index.html`. Bump **all four URLs together** when changing the landing-page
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
fallback, local links, no third-party requests/storage, and panel clipping at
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
