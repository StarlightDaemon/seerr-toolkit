import { titlePath } from "./inlay.js";
import { btn, el } from "./ui.js";
import { sidebarTools, applyNativeMenu, clearNativeMenu } from "./order.js";
const paths = {
  grip: "M9 5h.4M15 5h.4M9 12h.4M15 12h.4M9 19h.4M15 19h.4",
  up: "M6 15l6-6 6 6",
  down: "M6 9l6 6 6-6",
  Sidebar:
    "M5 3.5h14a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-13a2 2 0 0 1 2-2ZM9 4v16M5.5 8h1M5.5 12h1",
  "My Requests":
    "M8 5H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2M9 3h6l1 4H8l1-4ZM8 14l3 3 5-6",
  "Title details":
    "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM11 11h1v5m-1.5 0h3M12 7.5v.3",
  "Quick search": "M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6",
  "Local lists": "M6 5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16l-6-4-6 4Z",
  Filters: "M3 4h18v3l-7 7v5l-4 2v-7L3 7Z",
  Sections: "M3 4h18v6H3zM3 14h7v6H3zM14 14h7v6h-7z",
  "Operator queue": "M4 6h.5M8 6h12M4 12h.5M8 12h12M4 18h.5M8 18h12",
  "Service links":
    "M10 13a4.5 4.5 0 0 0 6.5 0l3-3a4.6 4.6 0 0 0-6.5-6.5l-1.5 1.5M14 11a4.5 4.5 0 0 0-6.5 0l-3 3A4.6 4.6 0 0 0 11 20.5l1.5-1.5",
  Compatibility:
    "M12 3 4 6v5c0 5 3.5 8.5 8 10 4.5-1.5 8-5 8-10V6ZM8.5 12l2.5 2.5 5-5",
  "Toolkit Settings":
    "M10 2h4l.6 2.6 2.1 1.2 2.5-.8 2 3.5-1.9 1.9v3.2l1.9 1.9-2 3.5-2.5-.8-2.1 1.2L14 22h-4l-.6-2.6-2.1-1.2-2.5.8-2-3.5 1.9-1.9v-3.2L2.8 8.5l2-3.5 2.5.8 2.1-1.2ZM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0Z",
  settings:
    "M4 7h8m4 0h4M4 17h3m4 0h9M12 7a2 2 0 1 0 4 0 2 2 0 1 0-4 0M7 17a2 2 0 1 0 4 0 2 2 0 1 0-4 0",
  Requests: "M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5",
  Browse: "M3 4h7v7H3zM14 4h7v7h-7zM3 15h7v6H3zM14 15h7v6h-7z",
  Badges: "M3 4h10l9 9-9 9-10-10zM8 8h.01",
  Activity: "M2 12h5l3-8 4 16 3-8h5",
  Appearance:
    "M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18zM12 3v18M12 8h7M12 12h9M12 16h7",
  Shortcuts: "M2 5h20v14H2zM6 10h.1M10 10h.1M14 10h.1M18 10h.1M8 15h8",
  Profiles: "M12 3a4 4 0 1 0 0 8 4 4 0 1 0 0-8M4 21v-2a8 5 0 0 1 16 0v2",
  Tools: "M3 8h18v12H3zM8 8V4h8v4M3 13h18M12 12v3",
  Help: "M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18M9 9a3 3 0 1 1 4 3q-1 0-1 2M12 17h.01",
  close: "M6 6l12 12M6 18 18 6",
  next: "M9 6l6 6-6 6",
};
export function icon(name, size = 19) {
  const ns = "http://www.w3.org/2000/svg",
    svg = document.createElementNS(ns, "svg"),
    path = document.createElementNS(ns, "path");
  for (const [k, v] of Object.entries({
    viewBox: "0 0 24 24",
    width: size,
    height: size,
    fill: "none",
    stroke: "currentColor",
    "stroke-width": 1.7,
    "stroke-linecap": "round",
    "stroke-linejoin": "round",
    "aria-hidden": "true",
  }))
    svg.setAttribute(k, v);
  path.setAttribute("d", paths[name]);
  svg.append(path);
  return svg;
}
let groupId = 0;
export function sidebar(c, inactive) {
  const entries = new Map();
  let expanded = c.local("menuExpanded", true);

  function destinations() {
    const { Tools, Help } = c.actions();
    const available = Tools.filter(([, , run]) => typeof run === "function");
    const sorted = available.filter(([name]) => name === "My Requests");
    if (c.currentTitle)
      sorted.push([
        "Title details",
        "Inspect the current title.",
        () => c.preview(c.currentTitle),
      ]);
    sorted.push(
      ...available.filter(([name]) => name !== "My Requests"),
      ...Help.filter(([name]) => name === "Compatibility"),
      [
        "Toolkit Settings",
        "Change preferences and manage profiles.",
        () => c.home(),
      ],
    );
    if (c.p.customTools) {
      const order = c.p.toolOrder.split(",");
      const rank = (name) =>
        order.indexOf(sidebarTools[name] ?? "menuSettings");
      sorted.sort(([a], [b]) => rank(a) - rank(b));
    }
    return sorted.filter(([name]) => c.p[sidebarTools[name]] !== false);
  }
  function current(name) {
    return (
      c.pageTitle === name &&
      (name !== "Title details" ||
        location.hash.endsWith("/" + titlePath(c.currentTitle)))
    );
  }
  function select(nav, name, run) {
    return async () => {
      if (!inactive && !(await c.verify())) return;
      if (!current(name) && c.confirmLeave && !c.confirmLeave()) return;
      nav
        .closest(".sidebar")
        ?.querySelector(".sidebar-close-button button")
        ?.click();
      if (!current(name)) run();
    };
  }
  function create(nav) {
    const toggle = btn("Seerr Toolkit", () => {
      expanded = !expanded;
      c.put("menuExpanded", expanded);
      mount();
    });
    toggle.prepend(icon("settings", 24));
    toggle.append(icon("next", 17));
    toggle.className = "st-menu";
    const group = el("div", {
      class: "st-submenu",
      id: "st-tools-" + ++groupId,
      role: "group",
      "aria-label": "Seerr Toolkit",
    });
    toggle.setAttribute("aria-controls", group.id);
    const node = el(
      "div",
      { class: "st-menu-group", "data-st-owned": "" },
      toggle,
      group,
    );
    node.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && expanded) {
        e.preventDefault();
        toggle.click();
        toggle.focus();
      }
    });
    const anchor = nav.querySelector('a[data-testid^="sidebar-menu-settings"]');
    if (anchor) anchor.after(node);
    else nav.append(node);
    return { node, toggle, group };
  }
  function shortcut(nav, phone) {
    const name = phone && !inactive ? "Seerr Toolkit" : "Toolkit Settings";
    const node = btn(
      name,
      select(nav, name, () =>
        c.home(phone && !inactive ? "Tools" : "Requests"),
      ),
    );
    node.className = "st-menu";
    node.dataset.stOwned = "";
    if (phone) {
      node.classList.add("st-phone");
      node.setAttribute("aria-label", name);
      node.title = name;
      node.replaceChildren(icon("settings", 24));
      nav.append(node);
    } else {
      node.prepend(icon("settings", 24));
      if (nav.tagName === "NAV") nav.append(node);
      else {
        node.classList.add("st-inline");
        nav.prepend(node);
      }
    }
    if (inactive || c.p.popup || !document.querySelector("main"))
      node.setAttribute("aria-haspopup", "dialog");
    return { node };
  }
  function mount() {
    if (c.signal.aborted) return;
    const navs = [...document.querySelectorAll(".sidebar nav")].filter((nav) =>
      nav.querySelector("a[href]"),
    );
    const phone = document.querySelector(
      ".padding-bottom-safe > div.flex:has(> a[href])",
    );
    if (phone) navs.push(phone);
    if (!navs.length)
      navs.push(document.querySelector("main") || document.body);
    for (const [nav, { node }] of entries)
      if (!navs.includes(nav) || node.parentNode !== nav) {
        clearNativeMenu(nav);
        node.remove();
        entries.delete(nav);
      }
    const items = inactive ? [] : destinations();
    const signature = items.map(([label]) => label).join("|");
    for (const nav of navs) {
      if (!entries.has(nav))
        entries.set(
          nav,
          !inactive && nav.tagName === "NAV"
            ? create(nav)
            : shortcut(nav, nav === phone),
        );
      const entry = entries.get(nav);
      const { node, toggle, group } = entry;
      if (!group) {
        if (c.pageTitle) node.setAttribute("aria-current", "page");
        else node.removeAttribute("aria-current");
        continue;
      }
      applyNativeMenu(nav, c);
      if (signature !== entry.signature) {
        entry.signature = signature;
        group.replaceChildren(
          ...items.map(([name, tip, run]) => {
            const b = btn(name, select(nav, name, run));
            if (c.p.menuIcons) b.prepend(icon(name, 20));
            b.title = tip;
            if (c.p.popup && name !== "Filters")
              b.setAttribute("aria-haspopup", "dialog");
            return b;
          }),
        );
      }
      toggle.setAttribute("aria-expanded", String(expanded));
      group.hidden = !expanded;
      node.classList.toggle("st-active", !!c.pageTitle);
      for (const b of group.children) {
        if (current(b.textContent)) b.setAttribute("aria-current", "page");
        else b.removeAttribute("aria-current");
      }
    }
  }
  c.mountMenu = mount;
  mount();
  // Recovery mode has no observer. Seerr mounts its mobile menu on demand.
  let frame;
  const check = () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(mount);
  };
  c.on(document, "click", check, true);
  c.on(window, "resize", check);
  c.signal.addEventListener("abort", () => {
    cancelAnimationFrame(frame);
    for (const [nav, { node }] of entries) {
      clearNativeMenu(nav);
      node.remove();
    }
    entries.clear();
  });
}
export function action(label, description, run) {
  const b = btn("", run);
  b.className = "st-action";
  b.setAttribute("aria-label", label);
  b.append(
    el("span", {}, el("strong", {}, label), el("small", {}, description)),
    icon("next"),
  );
  return b;
}
