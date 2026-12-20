# Using Seerr Toolkit

## Sidebar shortcuts

After setup, **Seerr Toolkit** opens expanded in the left sidebar. Choose **My Requests** directly or jump to Quick search, Local lists, Sections, Compatibility or Toolkit Settings. The selected page is highlighted. Select the heading to collapse or expand the section. The browser remembers your choice for this Seerr account. With keyboard focus inside the group, Escape collapses it and returns focus to the heading.

Under **Toolkit Settings → Sidebar**, switch individual shortcuts on or off and choose **Save settings**. Hiding a shortcut leaves the underlying feature enabled. Toolkit Settings stays in the menu so you can always restore hidden items. Turn off **Show sidebar icons** for text-only shortcuts. **Reset Sidebar** restores all available shortcuts and icons after saving. These choices are included in saved profiles and exported settings.

### Hide Seerr links

In **Toolkit Settings → Sidebar**, turn off the switch beside a Seerr link and choose **Save settings**. Leave **Custom Seerr order** off if you prefer Seerr’s original order. Hidden links stay in this editor so you can turn them back on individually. Hiding Seerr’s **Settings** link leaves **Seerr Toolkit → Toolkit Settings** available, even if you hide every native link.

These switches affect only the sidebar for this account in this browser. They leave permissions, direct page access and the phone bottom bar unchanged. **Reset Sidebar** also resets both lists’ order and icon preferences.

### Rearrange the sidebar

In **Toolkit Settings → Sidebar**, each list has its own order switch.

- **Custom toolkit order** starts on. Move shortcuts within the expandable section, including Toolkit Settings. Visibility switches keep working independently.
- **Custom Seerr order** starts off. Turn it on to move Seerr’s standard left-menu links and the whole Seerr Toolkit section. Only links Seerr supplies to your account appear. The phone bottom bar stays in its original order.

Drag the six-dot handle and release at the highlighted line, or use the up and down buttons. With the handle focused, press ↑ or ↓. Choose **Save settings** to apply both lists. **Cancel** discards the draft. Turning a switch off and saving restores that list’s default order while remembering your arrangement. **Reset Sidebar** resets both arrangements, switches, icons and shortcut visibility when saved. Orders are local to this browser and account and travel with exported profiles.

The list follows your permissions and preferences. Turning off Request center hides My Requests and Operator queue. Operator queue and Service links require operator access. Filters appears when a filter bar is available. Title details appears on a movie, series or collection page and returns to that title even after you inspect another one.

On a phone with a bottom bar, tap the sliders icon to open Tools. In a slide-out sidebar, choosing a destination dismisses the sidebar. During setup, Pause or Safe mode, use **Toolkit Settings** to finish setup or resume.

## First run and preferences

The default leaves Seerr's Request button alone. Cancel dismisses the first-run choice without saving it. One-click is separate for movies and TV. Open **Toolkit Settings** from the left sidebar. Seerr’s own Settings link stays separate. If no sidebar is present, look for an inline entry near the top of the page. Search across categories with Find a setting. **Requests** opens first. Turn off Native requests only to make one-click switches available. Changes, section resets, profile edits and imports are drafts until **Save settings**. Cancel drops the draft. Reset all asks first and removes profiles when saved.

Toolkit Settings and tools open inside Seerr with the sidebar and search available. Use **Tools** to open My Requests, Quick search, Local lists or Sections. Authorized operators also see Operator queue and Service links when enabled. Compatibility opens from **Help & recovery**. Filters stay beside the posters they control.

On a tool page, **Tools** returns to the tool list, **Settings** opens preferences and **Back to Seerr** exits the toolkit. Browser Back and Forward move between pages. Reloading a page such as `#seerr-toolkit/my-requests` opens that view with fresh data. Save before leaving. Navigation can reset filters, unsaved edits and selections. Reloading a title opens Standard and never repeats a submission.

For the previous window layout, enable **Appearance → Open settings and tools in pop-ups** and save. The existing pop-up preference applies to all tools. First-run setup, recovery and request confirmation still use dialogs. Canceling a request review over a title page keeps that page open.

**Appearance → Accent → Seerr** follows the site’s colors and typeface. The toolkit uses neutral colors when it cannot find a readable accent. Indigo, Teal and Amber override the accent. The old default Indigo becomes Seerr on upgrade. Existing Teal and Amber choices stay in place. High contrast overrides the theme with black and white.

Under **Profiles**, store up to 12 uniquely named profiles. Preview a profile to load its switches into the draft and inspect the change summary. Export draft generates version 1 JSON in the text box. Copy it to a local file. Paste JSON and choose Review import to see changes before replacing the draft. Maximum 64 KiB. Only settings and profile names are portable. Use non-sensitive profile names. Links, lists, searches, filters, account information and request history stay out of exports.

## Request a title

- On a supported poster, click Request or focus it and press Enter. Standard is the only one-click quality. Requests use Seerr's routing, permissions, approval, quota and blocklist rules. Check the notice for pending approval, approved, duplicate or refusal. Repeated notices collapse and at most four are visible.
- Shift+Click opens native options and abandons an outstanding lookup for that title. It cannot cancel a submitted request. Other modified clicks, watchlist, hide and title links retain native behavior. Use native options for advanced routing. **Native requests only** disables toolkit submission, including reviewed actions.
- For a movie or series page choose **Title details**. From a card choose **Details**. A separate 4K choice appears only for configured, authorized accounts. Confirm the title, quality and exact seasons before submitting. Use Seerr to cancel, approve, report issues or re-request.
- The default TV limit is five aired, nonempty seasons. A larger series opens Seerr's dialog even if just one season is missing. Specials, future and empty seasons are skipped. An unreadable or ambiguous lookup opens native options when possible. Sign-in failures stop the operation. Choose **Select missing aired**, adjust individual seasons and review. Partial and already requested seasons are excluded. A changed selection needs a new review. Aired count reads episode dates on demand, independently from announced totals.
- Uncertain means the server may have received the request. The toolkit does not retry. Refresh the title, compare My Requests and use **I checked My Requests** only after verifying the result. A tab-session lock survives a reload, not a new tab. Before retrying after a tab closure, check Seerr.
- A collection page offers **Review missing**. Open each movie independently. Shortlisting is local and never sends a request.

## Where to find things

| To do this | Choose in Toolkit Settings |
|---|---|
| Change one-click behavior, confirmation or season limit | Requests |
| Hide poster controls or turn on search history | Browsing |
| Choose metadata below posters | Card badges |
| Set refresh and attention reminders | Activity |
| Adjust size, color or spacing | Appearance |
| Reorder Seerr links and toolkit shortcuts, change visibility and icons | Sidebar |
| Enable or remap keys | Keyboard shortcuts |
| Search, open lists, view requests or arrange sections | Tools |
| Pause, enter safe mode or preview diagnostics | Help & recovery |

## Browse

Open Filters above loaded cards. Combine type, years, genre (name on detailed records, numeric ID on list records), language code, minimum TMDB rating, release, availability, request and available quality. Standard availability and request status are independent of 4K. Hide available or requested, show missing or partial, or dim excluded items. Unknown means insufficient data. Dimmed exclusions are outside the match count and random picks. Sorting is ascending within supported rows. Clear filters restores server order. Chips remove individual criteria. Named presets retain up to 12 combinations. Active criteria are stored by view, excluding search terms.

Only loaded cards count. Seerr sometimes creates a title link only on hover or tap. Hover or focus the native card to expose it. If the initial lists loaded before the toolkit, **Refresh recent lists** reads up to eight recognized recent list URLs on this page's origin. Some fields require explicit Details. No poster-by-poster background requests. Random preview opens identified matches without submitting. **Local lists** restores hidden titles and manages a shortlist, each bounded at 200. Neither changes Seerr's watchlist. Quick search opens native search and offers destinations. Its last ten searches are recorded only with history enabled. Disabling history stops recording. Clear history removes previous entries.

Availability, requests, transfer status and playback are separate. Refresh in Details updates the cached title and its badges. Use library links when Seerr supplies them. A completed transfer, six reported files or an approved request alone cannot establish playback. Copy title, URL or ID from Details. If the clipboard is unavailable, select the manual text.

## Activity and investigation

**My Requests** fetches ten at a time. Expand **Search and filter this page** to search by title or request number, sort or select Needs attention. Summaries and changes cover the displayed page. Age defaults to seven days and only flags work to check. Refresh manually or opt into one-minute refresh while the center is open and visible. Check my quota uses your own account. A failed read is shown as unavailable.

Operators with Manage Requests or administrator access can inspect the broader queue by requester, open native management and issues, and view request timestamps, Seerr and service identifiers and transfer evidence. If Processing persists, check each season, refresh, then compare the import and library in the authorized service. No file inventory is inferred. Configure trusted HTTP(S) base URLs under Service links. Do not enter keys or credentials. For Radarr or Sonarr use the server corresponding to the title. A known external slug can open a title. Otherwise open the service and search manually. Plex, Emby and Jellyfin also support this fallback. No service is probed. External navigation is deliberate and referrer-free.

## Appearance, keyboard and recovery

Normal layout uses Seerr's card sizing. Adjust width, spacing, density, contrast, accent and reduced motion independently. Sections applies to recognized section wrappers and slider headings. Position is zero-based. Restore sections removes overrides. Optional spoiler masking blurs recognized card images and summaries and detail synopses. Reveal spoilers temporarily removes the mask. Shortcuts are off initially. Defaults are / for search, T for toolkit, F for filters and U for top, without modifiers. Use Tab and Enter in settings and Escape to return. Avoid keys reserved by your browser.

In **Help & recovery**, Pause ends enhancements until resumed or reloaded. Safe mode persists and leaves recovery available. Compatibility offers a sanitized report preview and manual copy. Clear local data removes lists, filters, links, sections and history for this account. It preserves preferences and unresolved request safeguards. If settings are unreadable, use the recovery reset. If site storage is denied, native behavior remains. Unsupported pages or unreadable status receive no request handler. Check matches, base path, sign-in, script conflicts and Seerr version first.

Data is scoped to this origin, path prefix and account. Site storage is accessible to other scripts on that origin. This is not a secure vault. No telemetry, remote code or notification permissions. The old handler captures window clicks before document listeners. Its style marker becomes visible only after activity. Separate userscript worlds and first clicks can defeat detection, so keep only one handler active.
