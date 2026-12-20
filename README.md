# Seerr Toolkit

Firefox and Violentmonkey development build 0.1.0-dev.9 for Seerr 3.5.x. The target contract is 3.5.2. This is a separate userscript with no update feed. No server installation is required.

## Install and roll back

**Updating an existing install?** The script title now includes the version. Installing a new title separately can leave two active copies. Replace the contents of the existing Violentmonkey entry with the new file, save and reload. Your existing preferences and profiles carry over. Older builds cannot read the new display options, so export your old settings first if you expect to downgrade.

1. In Violentmonkey, note any custom matches from Seerr No-Confirm Request. Disable that script and reload Seerr. Do not run both request handlers.
2. Open [seerr-toolkit.user.js](https://raw.githubusercontent.com/StarlightDaemon/seerr-toolkit/main/seerr-toolkit.user.js) or use the [bundled file](seerr-toolkit.user.js) and accept the manager's install prompt. If Firefox displays text or downloads it, create a script in Violentmonkey, replace the whole editor with the file contents and save.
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
