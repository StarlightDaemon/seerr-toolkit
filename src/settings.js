import { can } from "./model.js";
import { icon, action } from "./navigation.js";
import {
  sidebarTools,
  orderFields,
  nativeFields,
  nativeLabels,
  validOrder,
  sidebarEditor,
} from "./order.js";
import { settingsCategory } from "./inlay.js";
import { el, btn, box, para, field } from "./ui.js";
export const groups = {
  Requests: {
    movies: ["One-click movies", false],
    tv: ["One-click TV", false],
    limit: ["Aired season limit", 5, 1, 50],
    review: ["Confirm every request", false],
    native: ["Native requests only", false],
  },
  Browse: {
    cards: ["Card tools and badges", true],
    filters: ["Loaded item filters", true],
    sticky: ["Sticky filters", false],
    copies: ["Copy tools", true],
    history: ["Remember searches on this device", false],
    spoilers: ["Mask images and summaries until revealed", false],
  },
  Badges: Object.fromEntries(
    [
      "type",
      "year",
      "language",
      "runtime",
      "rating",
      "date",
      "availability",
      "quality",
      "request",
      "freshness",
    ].map((k) => [
      k,
      [k[0].toUpperCase() + k.slice(1), ["year", "availability"].includes(k)],
    ]),
  ),
  Activity: {
    center: ["Request center", true],
    poll: ["Refresh open request center every minute", false],
    age: ["Attention after days", 7, 1, 365],
    operator: ["Operator tools when authorized", true],
  },
  Appearance: {
    popup: ["Open settings and tools in pop-ups", false],
    layout: ["Layout", "Normal", ["Compact", "Normal", "Comfortable"]],
    width: ["Poster width in pixels (0 = native)", 0, 0, 360],
    gap: ["Extra card spacing in pixels", 0, 0, 32],
    accent: ["Accent", "Seerr", ["Seerr", "Indigo", "Teal", "Amber"]],
    contrast: ["High contrast", false],
    motion: ["Reduce motion", false],
    density: ["Badge density", "Normal", ["Small", "Normal", "Large"]],
    top: ["Return to top button", false],
  },
  Sidebar: {
    ...orderFields,
    ...nativeFields,
    menuIcons: ["Show sidebar icons", true],
    ...Object.fromEntries(
      Object.entries(sidebarTools).map(([label, key]) => [key, [label, true]]),
    ),
  },
  Shortcuts: {
    keys: ["Enable shortcuts outside editors", false],
    searchKey: ["Search", "/"],
    toolKey: ["Toolkit", "t"],
    filterKey: ["Filters", "f"],
    topKey: ["Top", "u"],
  },
};
const options = Object.entries(groups).flatMap(([, v]) => Object.entries(v));
export const defaults = Object.fromEntries(options.map(([k, v]) => [k, v[1]]));
const validName = (n) =>
  typeof n === "string" && /^[\p{L}\p{N} _-]{1,32}$/u.test(n) && n.trim() === n;
export function check(p) {
  if (!p || Object.keys(p).length !== options.length) throw Error("schema");
  for (const [k, [, d, a, b]] of options) {
    const v = p[k];
    if (
      typeof v !== typeof d ||
      (k.endsWith("Order") && !validOrder(k, v)) ||
      (Array.isArray(a) && !a.includes(v)) ||
      (typeof d === "number" && (!Number.isInteger(v) || v < a || v > b)) ||
      (k.endsWith("Key") && !/^[a-z0-9/]$/.test(v))
    )
      throw Error("value");
  }
  if (
    new Set(options.filter(([k]) => k.endsWith("Key")).map(([k]) => p[k]))
      .size !== 4
  )
    throw Error("keys");
  return p;
}
export function decode(raw) {
  if (new Blob([raw]).size > 65536) throw Error("size");
  const data = JSON.parse(raw);
  if (
    data?.version !== 1 ||
    Object.keys(data).length !== 3 ||
    !Array.isArray(data.profiles) ||
    data.profiles.length > 12
  )
    throw Error("version");
  function upgrade(prefs) {
    if (prefs && typeof prefs === "object" && !Object.hasOwn(prefs, "popup")) {
      prefs.popup = false;
      if (prefs.accent === "Indigo") prefs.accent = "Seerr";
    }
    // Builds through dev.5 had no sidebar preferences. Reject partial groups.
    if (
      prefs &&
      typeof prefs === "object" &&
      !Object.keys(groups.Sidebar).some((k) => Object.hasOwn(prefs, k))
    ) {
      for (const k of Object.keys(groups.Sidebar)) prefs[k] = defaults[k];
    }
    if (
      prefs &&
      typeof prefs === "object" &&
      !Object.keys(orderFields).some((k) => Object.hasOwn(prefs, k))
    ) {
      for (const k of Object.keys(orderFields)) prefs[k] = defaults[k];
    }
    if (
      prefs &&
      typeof prefs === "object" &&
      !Object.keys(nativeFields).some((k) => Object.hasOwn(prefs, k))
    ) {
      for (const k of Object.keys(nativeFields)) prefs[k] = defaults[k];
    }
    check(prefs);
  }
  upgrade(data.prefs);
  const names = new Set();
  for (const row of data.profiles) {
    if (
      !Array.isArray(row) ||
      row.length !== 2 ||
      !validName(row[0]) ||
      names.has(row[0])
    )
      throw Error("profile");
    names.add(row[0]);
    upgrade(row[1]);
  }
  return data;
}
export const fresh = () => ({
  version: 1,
  prefs: { ...defaults },
  profiles: [],
});
const descriptions = {
  Requests: "Choose what happens when you press Request on a poster.",
  Browse: "Choose which controls appear while browsing Seerr.",
  Badges: "Show these details below posters when Seerr provides them.",
  Activity: "Follow your requests and choose when to check for changes.",
  Appearance: "Adjust poster spacing, readability and motion.",
  Sidebar:
    "Switch individual links on or off in either list. Enable custom order to rearrange them with the handles or arrows.",
  Shortcuts:
    "Use a different lowercase letter, number or / for each shortcut. Shortcuts stay off while typing.",
  Profiles: "Save a set of preferences or transfer it to another browser.",
  Tools: "Open a task without changing your preferences.",
  Help: "Check compatibility or temporarily return to Seerr’s own controls.",
};
const tips = {
  menuIcons: "Turn off for text-only toolkit shortcuts.",
  menuRequests: "Requires Request center.",
  menuDetails: "On movie, series and collection pages.",
  menuFilters: "When loaded item filters are available.",
  menuQueue: "Requires operator tools and Request center.",
  menuLinks: "Requires operator tools.",
  accent:
    "Seerr follows the site theme. Choose a color to override it for the toolkit.",
  popup: "Leave off to open settings and tools as pages inside Seerr.",
  movies: "Send a Standard movie request without opening Seerr’s dialog.",
  tv: "Request missing aired seasons, up to the limit below.",
  limit: "For longer series, open Seerr’s season picker instead.",
  review: "Show the title, quality and seasons before anything is sent.",
  native: "Turn off all toolkit submissions, including reviewed 4K requests.",
  cards: "Add a Details button and selected badges below each poster.",
  filters: "Filter and sort the titles already loaded on this page.",
  sticky: "Keep filters in view as you scroll.",
  copies: "Copy the title, link or TMDB ID from Details.",
  history: "Keep your last ten toolkit searches in this browser.",
  spoilers: "Blur poster images and summaries until you reveal them.",
  center: "Find My Requests under Tools.",
  poll: "Check for changes only while the request list is open and visible.",
  age: "Flag older pending or processing requests for review.",
  operator: "Show queue and service controls to authorized accounts.",
  freshness: "Show when Seerr last supplied the card data.",
  quality: "Show 4K availability separately from Standard.",
  request: "Show approval separately from library availability.",
  rating: "TMDB score out of ten.",
  keys: "Use the shortcuts below outside text fields and dialogs.",
  width: "Use 0 to keep Seerr’s poster size.",
};
const titles = {
  Browse: "Browsing",
  Badges: "Card badges",
  Shortcuts: "Keyboard shortcuts",
  Help: "Help & recovery",
};
const caption = (k) => titles[k] || k;
const describe = (k, v) =>
  options.find(([name]) => name === k)[1][0] +
  " → " +
  (typeof v === "boolean" ? (v ? "On" : "Off") : v);
export function settings(c, actions, category) {
  let draft = structuredClone(c.data),
    selected = category;
  const host = c.panel("Toolkit Settings", category);
  host.className = "st-settings";
  const side = el("nav", { "aria-label": "Toolkit categories" }),
    body = el("div", { class: "st-page" }),
    summary = el("span", { role: "status" }),
    footer = el("footer"),
    tabs = new Map();
  const mobile = el("select", {
    "aria-label": "Settings category",
    onchange: () => choose(mobile.value),
  });
  const search = el("input", {
    type: "search",
    placeholder: "Find a setting…",
    "aria-label": "Find a setting",
    oninput: render,
  });
  const changed = () => JSON.stringify(draft) !== JSON.stringify(c.data);
  const confirmLeave = () =>
    !changed() || confirm("Discard your unsaved settings and continue?");
  c.confirmLeave = confirmLeave;
  c.panelSignal.addEventListener(
    "abort",
    () => {
      c.confirmLeave = null;
    },
    { once: true },
  );
  const save = btn(
    "Save settings",
    () => {
      try {
        c.save(decode(JSON.stringify(draft)));
      } catch {
        c.toast(
          "Check the value ranges and choose four different shortcut keys.",
        );
      }
    },
    true,
  );
  const cancel = btn("Cancel", c.close);
  function update() {
    const dirty = changed();
    summary.textContent = dirty ? "Unsaved changes" : "Saved on this device";
    save.disabled = !dirty;
    footer.hidden =
      !dirty && ["Tools", "Help"].includes(selected) && !search.value;
  }
  footer.append(summary, box(cancel, save));
  function choose(k) {
    selected = k;
    settingsCategory(c, k);
    search.value = "";
    render();
  }
  for (const k of Object.keys(descriptions)) {
    if (k === "Tools") side.append(el("hr"));
    const b = btn(caption(k), () => choose(k));
    b.prepend(icon(k));
    side.append(b);
    tabs.set(k, b);
    mobile.append(el("option", { value: k }, caption(k)));
  }
  const header = host.closest(".st-inlay")?.querySelector("header");
  if (header) header.lastChild.before(search);
  else side.prepend(search);
  host.append(side, el("div", { class: "st-content" }, mobile, body, footer));
  function render() {
    const p = draft.prefs,
      q = search.value.trim().toLowerCase();
    for (const [k, b] of tabs)
      b.setAttribute("aria-current", String(k === selected && !q));
    mobile.value = selected;
    body.replaceChildren(
      el("h2", {}, q ? "Search results" : caption(selected)),
      para(
        q ? "Matching settings across all categories." : descriptions[selected],
      ),
    );
    if (
      !q &&
      selected === "Requests" &&
      document.getElementById("seerr-no-confirm-request-style")
    )
      body.append(
        para(
          "Seerr No-Confirm Request is active. Disable it and reload before using toolkit requests.",
        ),
      );
    body.scrollTop = 0;
    if (!q && actions[selected]) {
      for (const [label, tip, run] of actions[selected])
        body.append(
          action(label, tip, () => {
            if (confirmLeave()) run();
          }),
        );
      if (selected === "Help")
        body.append(
          para(
            "Seerr Toolkit " + import.meta.version + " · Seerr " + c.version,
          ),
        );
    } else if (!q && selected === "Profiles") profiles();
    else {
      let hits = 0;
      for (const [title, fields] of Object.entries(groups)) {
        if (!q && selected !== title) continue;
        const section = el("div", { class: "st-options" });
        if (title === "Sidebar") section.classList.add("st-sidebar-options");
        const labels = title === "Sidebar" ? nativeLabels(c.base) : null;
        for (const [k, [titleText, , a, b]] of Object.entries(fields)) {
          const label = Object.hasOwn(nativeFields, k)
            ? labels.get(k.slice(4))
            : titleText;
          if (!label) continue;
          if (k.endsWith("Order")) continue;
          if (["menuQueue", "menuLinks"].includes(k) && !can(c.user, 16))
            continue;
          if (
            q &&
            !(caption(title) + " " + label + " " + (tips[k] || ""))
              .toLowerCase()
              .includes(q)
          )
            continue;
          const row = field(
              label,
              p[k],
              (value) => {
                p[k] = value;
                update();
                sync();
              },
              Array.isArray(a) ? a : null,
            ),
            input = row.querySelector("input,select");
          if (input.type === "number") {
            input.min = a;
            input.max = b;
          }
          if (k.endsWith("Key")) input.maxLength = 1;
          const tip = [tips[k], b ? "Range " + a + "–" + b + "." : ""]
            .filter(Boolean)
            .join(" ");
          row.className = "st-setting";
          row.dataset.option = k;
          row.replaceChildren(
            el(
              "span",
              {},
              el("strong", {}, label),
              tip && el("small", {}, tip),
            ),
            input,
          );
          if (title === "Sidebar" && sidebarTools[label])
            row.prepend(icon(label, 20));
          section.append(row);
          hits++;
        }
        if (!section.children.length) continue;
        if (!q && title === "Sidebar")
          sidebarEditor(section, labels, p, icon, update);
        if (q) body.append(el("h3", {}, caption(title)));
        body.append(section);
        if (!q) {
          if (title === "Requests")
            body.append(
              para(
                "Shift + click opens Seerr’s options. It cannot cancel a request already sent.",
              ),
            );
          const reset = btn("Reset " + title, () => {
            for (const k of Object.keys(fields)) p[k] = defaults[k];
            render();
          });
          reset.className = "st-reset";
          body.append(reset);
        }
      }
      if (!hits)
        body.append(
          para("No settings found. Try “movies”, “poster” or “history”."),
        );
    }
    sync();
    update();
  }
  function sync() {
    const disabled = {
      movies: draft.prefs.native,
      tv: draft.prefs.native,
      limit: draft.prefs.native || !draft.prefs.tv,
      review: draft.prefs.native,
      sticky: !draft.prefs.filters,
      poll: !draft.prefs.center,
    };
    for (const row of body.querySelectorAll("[data-option]"))
      row.lastChild.disabled = !!disabled[row.dataset.option];
  }
  function profiles() {
    const name = el("input", {
      placeholder: "Profile name",
      maxLength: 32,
      "aria-label": "Profile name",
    });
    body.append(
      el("h3", {}, "Saved profiles"),
      box(
        name,
        btn("Store draft", () => {
          const n = name.value.trim();
          if (
            !validName(n) ||
            draft.profiles.length >= 12 ||
            draft.profiles.some(([s]) => s === n)
          )
            return c.toast(
              "Choose a unique name of up to 32 characters. Maximum 12 profiles.",
            );
          draft.profiles.push([n, { ...draft.prefs }]);
          render();
        }),
      ),
    );
    for (const [n, v] of draft.profiles)
      body.append(
        box(
          btn("Preview " + n, () => {
            draft.prefs = { ...v };
            choose("Requests");
          }),
          btn("Remove " + n, () => {
            draft.profiles = draft.profiles.filter(([s]) => s !== n);
            render();
          }),
        ),
      );
    const area = el("textarea", {
      "aria-label": "Settings JSON",
      placeholder: "Paste exported settings here",
      maxLength: 65537,
    });
    body.append(
      el("h3", {}, "Import or export"),
      para(
        "Only preferences and profile names are included. Review imports before saving. Maximum 64 KiB.",
      ),
      area,
      box(
        btn("Export draft", () => {
          area.value = JSON.stringify(draft);
          area.select();
        }),
        btn("Review import", () => {
          try {
            const next = decode(area.value),
              diff = Object.keys(defaults)
                .filter((k) => next.prefs[k] !== draft.prefs[k])
                .map((k) => describe(k, next.prefs[k]));
            if (
              confirm(
                "Replace draft? " +
                  (diff.join(", ") || "Same preferences") +
                  " · Profiles: " +
                  next.profiles.map(([n]) => n).join(", "),
              )
            ) {
              draft = next;
              render();
            }
          } catch {
            c.toast("Invalid settings · draft unchanged");
          }
        }),
      ),
      btn("Reset all", () => {
        if (confirm("Reset all preferences and profiles?")) {
          draft = fresh();
          render();
        }
      }),
    );
  }
  render();
}
