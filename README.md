# Seerr Toolkit

Seerr Toolkit v0.1.0 adds sidebar customization, request tools and browsing shortcuts to Seerr 3.5.x in Firefox. Tested with synthetic Seerr 3.5.2 fixtures. No server installation is required.

[Install with Violentmonkey](https://github.com/StarlightDaemon/seerr-toolkit/releases/latest/download/seerr-toolkit.user.js) · [Release notes and checksums](https://github.com/StarlightDaemon/seerr-toolkit/releases)

## Install and roll back

**Coming from a development build?** Export your preferences, note any custom match rules and disable the old entry first. Install the release once, restore your custom matches and reload. Keep only one copy enabled.

**Future updates** come from GitHub Releases. Enable automatic update checks in Violentmonkey and allow updates for this script. To check immediately, use Violentmonkey’s update command. Only install the file ending in `.user.js`. The smaller `.meta.js` file tells the manager which version is current. For rollback, disable the current entry, install the previous release’s script and pause its updates.

1. In Violentmonkey, note any custom matches from Seerr No-Confirm Request. Disable that script and reload Seerr. Do not run both request handlers.
2. Open [seerr-toolkit.user.js](https://github.com/StarlightDaemon/seerr-toolkit/releases/latest/download/seerr-toolkit.user.js) or use the [bundled file](seerr-toolkit.user.js) and accept the manager's install prompt. If Firefox displays text or downloads it, create a script in Violentmonkey, replace the whole editor with the file contents and save.
3. The included rules cover HTTP(S) on port 5055 for local names and private, link-local or loopback addresses. For a proxy or another port, add a narrow custom match in the new script's Violentmonkey settings, for example `https://media.example.invalid/seerr/*` with your actual hostname and prefix. Transfer any previous custom matches manually. Avoid matching unrelated sites. Reload and sign in.
4. Choose **Keep native requests** or **Enable one-click**. The latter immediately submits eligible Standard requests on unmodified card activation. Choose **My Requests** directly under **Seerr Toolkit** in the left sidebar. Click the section heading to collapse or expand it. In **Toolkit Settings → Sidebar**, drag shortcuts by their handles, hide individual tools or Seerr links, or turn off icons. Visibility works with either order switch off. Toolkit Settings stays available. Enable **Custom Seerr order** to move Seerr links and the entire Seerr Toolkit section. Choose **Save settings** to apply. Settings and tools open as themed pages inside Seerr. On phones, use the sliders icon in the bottom bar to open Tools. For a pop-up, enable **Appearance → Open settings and tools in pop-ups** and save. Choose **Tools** for actions or **Help & recovery** for troubleshooting.
5. To undo, use Pause or Safe mode. To uninstall, first clear local data and reset preferences if desired, then disable or remove Seerr Toolkit, reload and optionally re-enable Seerr No-Confirm Request. Removing the script does not undo server requests. Site storage may outlive uninstall.

No live Seerr instance was used for acceptance. Start with native requests. Review [coverage and limitations](docs/ACCEPTANCE.md) before enabling shortcuts.

- [User guide](docs/USER.md)
- [Developer guide and verified contracts](docs/DEVELOPMENT.md)
- [Decisions](DECISIONS.md) · [Changes](CHANGELOG.md) · [MIT license](LICENSE)

## Local checks

Use Node 24 and set `CHROME_PATH` to a Chrome for Testing executable. No runtime packages are needed.

```sh
npm ci --ignore-scripts
npm run check
```

The self-contained userscript is rebuilt from source. See the developer guide for optional reference and Firefox integration tests.
