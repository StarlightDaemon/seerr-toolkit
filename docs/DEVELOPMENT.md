# Development and evidence

## Build

Node 24.23.0 was used. From the task checkout, run the following. The browser suite needs CHROME_PATH pointing to Chrome for Testing. Set EVIDENCE to an absolute output directory if the workspace layout differs. It defaults to ../../evidence. Set REFERENCE_REPO to an existing checkout of Seerr No-Confirm Request containing the v0.3.4 tag for both load orders. The default uses the sibling workspace. Without that checkout the harness reports the skip.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run build
npm run check
```

The build reads the version from package.json for both the userscript title and @version. The repeat build check verifies both fields. The Firefox smoke test checks the full title in Violentmonkey before installation.

The lockfile covers development tools. esbuild bundles one IIFE with the userscript header and MIT notice, with no runtime dependencies, source map, date or local configuration. The check command runs syntax, ESLint, Node model tests, Playwright DOM and browser scenarios against the built file, a metadata scan and byte comparison after rebuilding. For independent clean builds copy only package.json, package-lock.json, LICENSE, eslint.config.js, src, tools and test into two empty directories. Run npm ci and build independently in each, then compare the output with cmp and sha256sum. No generated file is an input.

## Browser boundaries

Chrome uses fresh contexts, an invalid fixture domain, disabled service workers and intercepted page requests. Requests outside the allowed fixture routes fail. POSTs require exact method, path, media ID, type, quality, season list and expected count. No permission to access a deployed instance is implied.

For the optional Firefox smoke test supply Selenium in a disposable Python environment, a compatible geckodriver and the local Violentmonkey XPI. The harness requires loopback port 5055 to be free. It binds only 127.0.0.1, sets an unusable proxy for non-local destinations, disables update and discovery features, installs the extension temporarily in WebDriver's disposable profile and tests the userscript through the manager. It does not access an existing browser profile. Never substitute a real server.

```sh
export GECKODRIVER=/path/to/geckodriver
export VM_XPI=/path/to/violentmonkey.xpi
python test/firefox.py
```

## Architecture

- navigation.js mounts a disclosure button and a labeled shortcut group in each Seerr sidebar. It reuses the same permission-filtered actions as Tools, rechecks account identity before navigation and remembers expansion in the account-scoped menuExpanded key. The sidebarTools mapping associates shortcut labels with stable preference keys. Apply visibility after permission and context checks. All icons are bundled outline SVGs using currentColor. Older preferences and profiles without the sidebar group receive defaults when decoded. The bottom bar opens Tools directly. Inactive sessions offer setup or recovery only. The [official 3.5.2 Sidebar](https://github.com/seerr-team/seerr/blob/v3.5.2/src/components/Layout/Sidebar/index.tsx) blob 5da3719b mounts a separate mobile navigation and restricts its native Settings link to administrators. The toolkit appends its entry for household users and keeps the native link for administrators. The card observer also reconciles remounts. Recovery uses click and resize events without an observer.
- order.js builds two reorderable lists from stable toolkit keys and recognized Seerr routes. Only permitted, present links appear in the native editor. Visibility is keyed by route and defaults to visible. The data-st-nav-hidden attribute hides recognized links independently of ordering. Keep the anchors mounted so the editor can read their translated labels and restore them. Hidden operator slots keep their rank. Stored sequences must be complete permutations of known keys. Existing profiles receive defaults during decode. Toolkit shortcuts render in the chosen order. CSS flex ordering keeps Seerr’s original links, badges and event handlers mounted and is removed on teardown. Browsers without reading-flow support may retain Seerr’s original tab order. Unknown native links remain visible after the recognized links. The phone bottom bar is independent.
- inlay.js mounts a sibling of the native page under [Seerr’s main element](https://github.com/seerr-team/seerr/blob/v3.5.2/src/components/Layout/index.tsx). The inlay keeps React content mounted and temporarily hides it. The layout follows [SettingsTabs](https://github.com/seerr-team/seerr/blob/v3.5.2/src/components/Common/SettingsTabs/index.tsx) with a narrow-screen category picker. The local fragment preserves the path and query. The [admin Settings route](https://github.com/seerr-team/seerr/blob/v3.5.2/src/pages/settings/index.tsx) stays separate. With no main element the toolkit opens a dialog.
- Each tool uses the same host selection as settings. Navigation pushes a fragment for a different page, while refreshing the current title or choosing a settings tab keeps the current history entry. Back and Forward resolve known pages against the signed-in account’s available actions. Title routes accept a media type and positive integer ID. No form data, request review or write actions are restored. Closing or replacing a view stops its polling and cancels pending detail and queue reads.
- theme.js reads computed foreground, font, opaque background and accent colors from the page, primary color variables and Seerr utility classes. It checks contrast and derives neutral controls when necessary. Theme changes on the document, body or main element and stylesheet changes trigger another reading. Unusual color formats, image backgrounds, custom CSS and animated transitions can limit matching. No theme data is sent or stored.
- main.js owns the fingerprinted session, settings and tool pages, fallback dialogs, notices, SPA history wrappers and recovery. Abort signals reset handlers on navigation, account or permission changes. Checked account identity comes from auth/me. Focus and visibility changes trigger a recheck. No live session event is assumed.
- api.js limits concurrent reads to four plus 32 queued, deduplicates ordinary reads, backs off failed HTTP reads and applies a 12-second deadline. Cancellable TV decisions use separate reads. Same-origin credentials and redirect rejection apply to reads and writes. The optional XSRF cookie is forwarded as a header when present. The public settings response has no reliable CSRF-enabled flag. Missing cookie follows Seerr's optional-cookie convention. Ambiguous, malformed and unreadable cookie states stop submission. The server enforces CSRF.
- model.js and requests.js validate decisions, distinguish application refusal from sign-out and guard repeated submissions. Only POST request is written. A pending session marker is created first. Uncertain results remain locked for manual reconciliation. No hidden write retries, service credentials or routing overrides.
- browse.js uses one batched observer and a bounded 600-title cache. It watches existing same-origin XHR list responses and removes its wrapper on teardown. A deliberate list refresh can repeat up to eight recognized same-origin list reads from Resource Timing. Exact card links override image hints. The custom CSS order leaves the underlying React item order intact.
- details.js, activity.js and ui.js render shared controls in pages or dialogs. The center reads a single page and resolves uncached names for up to ten items. It guards results with identity checks before and after reads. Only explicit links leave Seerr. settings.js validates a complete schema before saving, separate from local lists and service configuration.

## Version-matched sources

Reviewed the official [Seerr v3.5.2 source](https://github.com/seerr-team/seerr/tree/v3.5.2) directly through GitHub. The following are tag-relative paths. Blob prefixes identify the inspected files. Runtime checks accept numeric 3.5.x versions only. Other patch releases have not been individually inspected.

| Contract | Official file and blob prefix |
|---|---|
| Next settings, native card structure, hover, list wrappers | [App](https://github.com/seerr-team/seerr/blob/v3.5.2/src/pages/_app.tsx) e11bf14a, [TitleCard](https://github.com/seerr-team/seerr/blob/v3.5.2/src/components/TitleCard/index.tsx) 7f420047, [ListView](https://github.com/seerr-team/seerr/blob/v3.5.2/src/components/Common/ListView/index.tsx) 142d8f77, [Slider](https://github.com/seerr-team/seerr/blob/v3.5.2/src/components/Slider/index.tsx) 3be9c383 |
| Status, public capabilities, CSRF | [Router](https://github.com/seerr-team/seerr/blob/v3.5.2/server/routes/index.ts) d97a69c5, [settings](https://github.com/seerr-team/seerr/blob/v3.5.2/server/lib/settings/index.ts) a52f8cf4, [server](https://github.com/seerr-team/seerr/blob/v3.5.2/server/index.ts) cce36c96 |
| Account, login error, permission bits, quota | [Auth](https://github.com/seerr-team/seerr/blob/v3.5.2/server/routes/auth.ts) f7185e2b, [middleware](https://github.com/seerr-team/seerr/blob/v3.5.2/server/middleware/auth.ts) 326d460d, [permissions](https://github.com/seerr-team/seerr/blob/v3.5.2/server/lib/permissions.ts) edc9f7e1, [user](https://github.com/seerr-team/seerr/blob/v3.5.2/server/routes/user/index.ts) 1b4ec9a6 |
| Queue, request arrays, quality, deduplication and statuses | [Request routes](https://github.com/seerr-team/seerr/blob/v3.5.2/server/routes/request.ts) 2bfdb4bc, [MediaRequest](https://github.com/seerr-team/seerr/blob/v3.5.2/server/entity/MediaRequest.ts) ec2d64aa, [enums](https://github.com/seerr-team/seerr/blob/v3.5.2/server/constants/media.ts) 170109fb |
| Seasons, discovery and collections | [TV](https://github.com/seerr-team/seerr/blob/v3.5.2/server/routes/tv.ts) 865564ba, [TV models](https://github.com/seerr-team/seerr/blob/v3.5.2/server/models/Tv.ts) ef676e4a, [collections](https://github.com/seerr-team/seerr/blob/v3.5.2/server/routes/collection.ts) 0dc46197, [discover](https://github.com/seerr-team/seerr/blob/v3.5.2/server/routes/discover.ts) a949764e, [search](https://github.com/seerr-team/seerr/blob/v3.5.2/server/models/Search.ts) 2193bbe1 |
| Library, service links, download status and file route boundaries | [Media](https://github.com/seerr-team/seerr/blob/v3.5.2/server/entity/Media.ts) 3709e363, [tracker](https://github.com/seerr-team/seerr/blob/v3.5.2/server/lib/downloadtracker.ts) f160f6c8, [media routes](https://github.com/seerr-team/seerr/blob/v3.5.2/server/routes/media.ts) 2295f002 |

The proxy prefix, mock accounts, transfer completion, invented six-file evidence and timing are synthetic. The extra file field is deliberately ignored. No verified read-only inventory is assumed. Native request management is reached via the queue or a title with manage=1. There is no fabricated per-request URL.

## Attribution

Seerr No-Confirm Request v0.3.4 was read locally via git show without a checkout switch. Tag commit 0841d9bdfeabaf41f6cf65d8186e63cfc1300994. The userscript SHA-256 is b288d4e188ca89ad381854dba9ece83353c543c2f6ad7b38f1f102f68006f65d. The local matching expressions, card recognition, error distinctions and regression cases derive from that MIT work, copyright 2026 StarlightDaemon. The full license is in LICENSE and the generated script. Its live acceptance does not transfer to this project. Monit Toolkit, Proxmox Toolkit and Unraid Terminal Toolkit informed grouped controls, privacy and reviewed drafts. No other toolkit is loaded at runtime.

## Publishing a release

With approval to publish, bump the numeric package version and lockfile together, update the README and changelog, and add a nonempty releases/VERSION.md with the exact package version as the filename. Run the full suite and the isolated Firefox check. Commit both generated files with the notes. The metadata file must be exactly the userscript header.

The Publish Seerr Toolkit workflow runs when release notes change on main. A manual run on main can retry a failure. GitHub checks the build, compares it against the committed files and publishes a new tag and release with both files and SHA256SUMS. Existing published versions are left alone. Inspect any interrupted draft before retrying. Ordinary source commits do not change the release feed. The GitHub runner uses its installed Chrome and skips the optional sibling checkout tests. Firefox runs locally.

After publication, download both files from the latest release and run `sha256sum -c SHA256SUMS` alongside them. Check that the version in the metadata matches the release and that Violentmonkey has one enabled entry. Previous development builds need one manual installation.
