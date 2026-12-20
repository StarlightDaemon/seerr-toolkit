# Local acceptance · 0.1.0

**Verdict** — Installable local candidate. All nine groups have working controls and synthetic coverage. Live acceptance remains outstanding. Remaining coverage is listed below.

Built on construct-linux with Node 24.23.0. SHA-256 of seerr-toolkit.user.js from the local task checkout and repeat build:

```text
32102420cd437985e48bfff0d65c04b9e508058f2f00aea0f2902ba600baa7e9
```

## Evidence by feature

Browser references below are line ranges in [test/browser.js](../test/browser.js) for this candidate. Unit references are named by feature in [test/model.test.js](../test/model.test.js). The browser runner injects the actual distribution into the [synthetic page](../test/fixture.js). It checks outbound destinations and rejects unexpected writes or payloads. All results below refer to local tests.

| ID | Entry and default | Evidence and result | Limits |
|---|---|---|---|
| F01 | First run, Toolkit Settings, Pause. Native card requests, Normal density | Pass · unit F01, browser 774–868 and 968–989. Desktop sidebar insertion, household remount, mobile menu close, category search, dependent controls, cancel, save, draft profile round trip, invalid JSON/schema/size, recovery, denied storage, section reset and lookup pause | Profile names are included. Reset all is confirmation-gated and wasn't exercised end to end |
| F02 | Native request button after opt-in, reviewed Details. Standard, limit five | Pass · unit F02, browser 869–981, Firefox smoke. Rapid duplicates, Shift, keyboard, both v0.3.4 load orders, proxy, XSRF, approved/pending/duplicate, refusal, sign-out, rate limiting, bad bodies, redirect, transport failure and timeout. 4K allowed and hidden for unauthorized accounts | Detection depends on the old script's visible marker and capture order. Reconciliation requires the user to check Seerr. Locks are per tab, not cross-device |
| F03 | Title details, Select missing aired, Review missing. No selection or bulk submission | Pass · unit F03, browser 943–1044. Zero, one, five, six and seven aired seasons, partial, special, future, mismatched ID, changed eligibility and reviewed [1,3]. Seven opened native options with zero writes | Dates use UTC days. Partial coverage is excluded. No per-episode submission |
| F04 | Details and Refresh. Year and availability badges on | Pass · browser 1045–1080. Processing, completed transfer, six announced and six aired, unknown playback. Availability refresh updated both copies. Manual clipboard fallback passed | Deliberately ignores the synthetic reportedFiles field. No verified file inventory or playback probe. Playback link availability depends on Seerr |
| F05 | Filters, Local lists and Quick search. No active criteria, history off | Pass · unit F04/05, browser 1081–1172 and 1354–1366. Combined criteria, manual list refresh, loaded counts, append/recycle, route restore, preset, CSS order reset, local hide/undo, history opt-in and random preview with zero writes | Identifying initial posters can require hover, touch or manual list refresh. Metadata varies by result. Sorting is within CSS rows. No search of unloaded pages |
| F06 | My Requests. Polling off, attention at seven days | Pass · browser 1173–1233. Quota, aging, status change, empty page, failed response, visibility timer, expiration and delayed prior-account response | Ten per page. Summary and filters are page-local. Timer registration and cancellation verified without waiting an entire minute. Native queue link does not deep-link to a single record |
| F07 | Appearance, Tools and Keyboard shortcuts. Normal native layout, shortcuts off | Pass · browser 1275–1330. Keyboard open, Escape and focus return, section restore, spoiler reveal, reduced-motion option, 360 px layout, CSS 200% zoom with long text | CSS zoom is a layout simulation. Physical touch, actual browser zoom, screen readers and every native theme remain manual. Toolkit uses Seerr-style dark chrome. Section overrides use view positions |
| F08 | Operator queue, Service links and Details. No configured destinations | Pass · unit F08, browser 1045–1080 and 1173–1274. Household versus admin, no unauthorized queue reads, missing service IDs, unsafe link rejection, revocation and zero direct service calls | Links need trusted matching service bases. Library fallback opens the configured service for manual search. Native queue and issues handle consequential actions. No live service navigation verified |
| F09 | Compatibility, Clear local data, Safe mode. Local only | Pass · browser 56–64, 1234–1274 and 1326–1353. Synthetic private strings excluded from report, export and console checks. Malformed series, disabled card module, safe mode and working native button | Report is a sanitized snapshot. No automatic upload. Profile names are user-provided, so avoid sensitive names |

## Sidebar and navigation

Browser 272–344 checks native visibility with both order modes, cancellation, proxy paths, reload, remount, translated labels, recovery after hiding every native link, reset and zero server writes.

Browser 345–453 exercises pointer drag on both lists, insertion feedback, keyboard and button moves, cancellation, save, reload, proxy paths, remounting, default and custom order switches, reset, phone width and the pop-up editor. Unit coverage includes existing settings, saved profiles, duplicate, missing and unknown order keys. No physical touch device or live Seerr instance was used.

Browser 454–519 checks ten distinct, decorative SVGs across household, operator and title contexts, hiding individual shortcuts, text-only mode, cancellation, reload, access via Tools and reset. Unit tests cover migration and validation of the new preferences in both settings and profiles.

Browser 520–584 covers direct tool access, active highlighting, keyboard collapse and focus, reload persistence, unsaved settings, operator visibility, disabled features and pop-up mode. The collection check verifies that the sidebar returns to the parent title after inspecting a member. The fixture tests both a removable drawer and a separate phone bar. Actual Seerr menu spacing and scrolling still need live review.

## Page navigation and theme

Browser 585–655 exercises My Requests under a proxy prefix, opening a title, stopping the poll timer, Back, Forward, reload, phone layout, blocked operator access, optional dialogs and cancellation of request review without a write. Feature flows also assert that the other tools appear under main with no dialog open.

Browser 656–773 covers the inlay, switching to a pop-up and back, native navigation, browser history, reload and phone access. The synthetic light theme changes the background, font, text and primary accent while the page is open. Assertions check the page, sidebar, pop-up, return to dark mode and neutral fallback. The upgrade test covers stored settings and profiles from the previous build, including legacy accent choices. These checks use synthetic CSS and navigation. Third-party theme packages and a live Next.js router remain unverified.

## Cross-cutting checks

- Chrome for Testing 158.0.8127.107, headless Playwright. Lookalike made zero API calls. Unsupported version stopped after status. Repeated initialization, failure, route changes, proxy prefix and identity changes exercised. Real React rendering, cookie policy and reverse-proxy rewriting remain unverified.
- Browser 1367–1398. 200 cards, duplicate initialization and 20 history changes made 22 reads, one version check and 21 account reads. No poster reads or writes. Before teardown there were 200 card tools, one sidebar entry, one card observer and zero polling timers. After pagehide all four counts were zero. These are scoped UI and timer counts, not a heap or all-listener census.
- Firefox 153.9.0 and Violentmonkey 2.50.0. [test/firefox.py](../test/firefox.py) verified the versioned title in the install prompt and installed the file in a temporary profile on loopback. With the update URLs redirected to loopback, the manager fetched the metadata and updated from 0.1.0 to a simulated 0.1.1 in a single installed entry. The test checked the visible shortcuts for SVG icons, collapsed and expanded Seerr Toolkit, then opened My Requests directly from the synthetic sidebar. The test verified the page fragment, returned to Seerr, dragged both menu lists, hid Movies, saved and checked both visibility and order. Opt-in and five rapid clicks yielded exactly one synthetic Standard movie POST and a pending approval notice. Selenium issued a deprecation warning about its extension installer. The full Chrome matrix was not repeated in Firefox.
- Ten Node tests, ESLint, syntax, metadata and repeat build checks passed. Offline npm ci was performed in a new worktree. The rebuild matched byte for byte. Both URLs target the latest Seerr Toolkit release. No dependency on the separate userscript.
- Local non-shipping workspace evidence lives under evidence/release/ at the workspace root. See check.log, firefox.log, visibility.png, hidden.png, drag.png, order-editor.png, ordered.png, order-mobile.png, order-popup.png, menu.png, sidebar-settings.png, collapsed.png, sidebar.png, tools.png, desktop.png, light.png, popup.png, mobile.png, zoom.png, series.png, requests.png, requests-mobile.png, queue.png and firefox.png.

## Remaining checks

Before live acceptance, obtain authorization. On an approved instance check real card hover and infinite scroll, default and proxy routes, account visibility, opt-in behavior, quota and actual library links. If a real write is separately authorized, verify approval and downstream routing for that title. No live requests, deployments or release actions were performed. No decision on repository visibility is required for local use.
