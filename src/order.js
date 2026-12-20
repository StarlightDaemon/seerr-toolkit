import { btn, el } from "./ui.js";
// Labels are shared with the tool actions. Preference keys stay stable in exports.
export const sidebarTools = {
  "My Requests": "menuRequests",
  "Title details": "menuDetails",
  "Quick search": "menuSearch",
  "Local lists": "menuLists",
  Filters: "menuFilters",
  Sections: "menuSections",
  "Operator queue": "menuQueue",
  "Service links": "menuLinks",
  Compatibility: "menuCompatibility",
};

const nativeRoutes = new Map([
  ["/", "discover"],
  ["/discover/movies", "movies"],
  ["/discover/tv", "series"],
  ["/requests", "requests"],
  ["/blocklist", "blocklist"],
  ["/issues", "issues"],
  ["/users", "users"],
  ["/settings", "settings"],
]);
export const nativeFields = Object.fromEntries(
  [...nativeRoutes.values()].map((id) => [
    "nav_" + id,
    ["Seerr " + id[0].toUpperCase() + id.slice(1), true],
  ]),
);
export const orderFields = {
  customTools: ["Custom toolkit order", true],
  customNative: ["Custom Seerr order", false],
  toolOrder: [
    "Toolkit order",
    [...Object.values(sidebarTools), "menuSettings"].join(","),
  ],
  nativeOrder: ["Seerr order", [...nativeRoutes.values(), "toolkit"].join(",")],
};
export function validOrder(key, value) {
  const keys = orderFields[key][1].split(",");
  const items = value.split(",");
  return (
    items.length === keys.length &&
    new Set(items).size === keys.length &&
    items.every((k) => keys.includes(k))
  );
}

// Keep Seerr's links mounted, including their badges, click handlers and route state.
function nativeEntries(nav, base) {
  const entries = new Map();
  for (const node of nav.children) {
    if (node.matches(".st-menu-group"))
      entries.set("toolkit", { node, label: "Seerr Toolkit" });
    if (!node.matches("a[href]") || node.origin !== location.origin) continue;
    let path = node.pathname;
    if (base && (path === base || path.startsWith(base + "/")))
      path = path.slice(base.length);
    const key = nativeRoutes.get(path.replace(/\/$/, "") || "/");
    if (!key || entries.has(key)) continue;
    const text = Array.from(node.childNodes)
      .filter((n) => n.nodeType === 3)
      .map((n) => n.textContent)
      .join("")
      .trim();
    entries.set(key, {
      node,
      label:
        text ||
        node.getAttribute("aria-label") ||
        node.textContent.trim() ||
        key,
    });
  }
  return entries;
}
// Hidden links stay mounted so the editor can offer them again.
export function nativeLabels(base) {
  const labels = new Map();
  for (const nav of document.querySelectorAll(".sidebar nav")) {
    for (const [id, { label }] of nativeEntries(nav, base))
      labels.set(id, label);
  }
  return labels;
}
export function applyNativeMenu(nav, c) {
  const order = c.p.customNative ? c.p.nativeOrder.split(",") : null;
  const keys = new Map();
  for (const [id, { node }] of nativeEntries(nav, c.base)) keys.set(node, id);
  nav.toggleAttribute("data-st-ordered", !!order);
  for (const node of nav.children) {
    const id = keys.get(node);
    node.toggleAttribute(
      "data-st-nav-hidden",
      !!id && c.p["nav_" + id] === false,
    );
    const rank = order && id ? String(order.indexOf(id)) : "";
    if (node.style.getPropertyValue("--st-nav-order") !== rank)
      node.style.setProperty("--st-nav-order", rank);
  }
}
export function clearNativeMenu(nav) {
  if (nav.tagName !== "NAV") return;
  delete nav.dataset.stOrdered;
  for (const node of nav.children) {
    node.removeAttribute("data-st-nav-hidden");
    node.style.removeProperty("--st-nav-order");
  }
}

function moveControl(label, svg, fn) {
  const b = btn("", fn);
  b.setAttribute("aria-label", label);
  b.title = label;
  b.append(svg);
  return b;
}

// Reorder only visible slots. A temporarily unavailable operator link keeps its place.
function orderList(p, key, toggle, items, icon, update) {
  const list = el("div", { class: "st-order-list", "data-list": key });
  const status = el("span", { class: "st-order-status", role: "status" });
  const rows = new Map();
  const natural = [...items.keys()];
  const sequence = () =>
    p[toggle] ? p[key].split(",").filter((id) => items.has(id)) : natural;
  function draw() {
    const ids = sequence();
    ids.forEach((id, index) => {
      const { row, grip, up, down } = rows.get(id);
      grip.disabled = !p[toggle];
      up.disabled = !p[toggle] || !index;
      down.disabled = !p[toggle] || index === ids.length - 1;
      list.append(row);
    });
  }
  function move(id, target) {
    const ids = sequence();
    const old = ids.indexOf(id);
    if (!p[toggle] || target < 0 || target >= ids.length || old === target)
      return;
    ids.splice(old, 1);
    ids.splice(target, 0, id);
    let index = 0;
    p[key] = p[key]
      .split(",")
      .map((k) => (items.has(k) ? ids[index++] : k))
      .join(",");
    draw();
    update();
    const { grip } = rows.get(id);
    grip.focus({ preventScroll: true });
    grip.scrollIntoView({ block: "nearest" });
    status.textContent =
      items.get(id).label +
      " moved to position " +
      (target + 1) +
      " of " +
      ids.length;
  }
  for (const [id, { label, content }] of items) {
    const shift = (delta) => move(id, sequence().indexOf(id) + delta);
    const grip = moveControl("Reorder " + label, icon("grip", 20), () => {});
    grip.className = "st-grip";
    grip.title = "Drag to reorder or use the up and down arrow keys";
    grip.onkeydown = (e) => {
      if (e.key === "ArrowUp" || e.key === "ArrowDown") {
        e.preventDefault();
        shift(e.key === "ArrowUp" ? -1 : 1);
      }
    };
    const up = moveControl("Move " + label + " up", icon("up", 16), () =>
      shift(-1),
    );
    const down = moveControl("Move " + label + " down", icon("down", 16), () =>
      shift(1),
    );
    const row = el(
      "div",
      { class: "st-order-item", "data-slot": id },
      grip,
      content,
      el("div", { class: "st-step" }, up, down),
    );
    rows.set(id, { row, grip, up, down });
    grip.onpointerdown = (e) => {
      if (e.button !== 0 || !e.isPrimary) return;
      grip.setPointerCapture(e.pointerId);
      row.classList.add("st-moving");
      const ghost = el(
        "span",
        { class: "st-drag-label", "aria-hidden": "true", hidden: true },
        label,
      );
      row.append(ghost);
      const source = sequence().indexOf(id);
      let target = source,
        mark,
        frame,
        y = e.clientY,
        x = e.clientX;
      const scroller = list.closest("dialog")
        ? list.closest(".st-page")
        : document.scrollingElement;
      function locate() {
        mark?.classList.remove("st-before", "st-after");
        const bounds = list.getBoundingClientRect();
        ghost.hidden = false;
        ghost.style.left =
          Math.max(8, Math.min(x + 16, innerWidth - ghost.offsetWidth - 8)) +
          "px";
        ghost.style.top =
          Math.max(
            8,
            Math.min(
              y - ghost.offsetHeight - 10,
              innerHeight - ghost.offsetHeight - 8,
            ),
          ) + "px";
        if (
          x < bounds.left ||
          x > bounds.right ||
          y < bounds.top - 16 ||
          y > bounds.bottom + 16
        ) {
          target = source;
          return;
        }
        const nodes = [...list.children];
        target = nodes.findIndex((n) => y < n.getBoundingClientRect().bottom);
        if (target === -1) target = nodes.length - 1;
        mark = nodes[target];
        if (target !== source)
          mark.classList.add(target < source ? "st-before" : "st-after");
      }
      function scroll() {
        if (!row.isConnected) return;
        const view =
          scroller === document.scrollingElement
            ? { top: 0, bottom: innerHeight }
            : scroller.getBoundingClientRect();
        const speed = y < view.top + 48 ? -9 : y > view.bottom - 48 ? 9 : 0;
        if (speed) {
          scroller.scrollTop += speed;
          locate();
        }
        frame = requestAnimationFrame(scroll);
      }
      frame = requestAnimationFrame(scroll);
      grip.onpointermove = (ev) => {
        x = ev.clientX;
        y = ev.clientY;
        locate();
      };
      function finish(ev) {
        if (ev.pointerId !== e.pointerId) return;
        cancelAnimationFrame(frame);
        ghost.remove();
        row.classList.remove("st-moving");
        mark?.classList.remove("st-before", "st-after");
        grip.onpointermove =
          grip.onpointerup =
          grip.onlostpointercapture =
            null;
        if (ev.type === "pointerup") move(id, target);
      }
      grip.onpointerup = grip.onlostpointercapture = finish;
    };
  }
  draw();
  return { list, status, draw };
}

export function sidebarEditor(section, labels, p, icon, update) {
  const fields = new Map(
    [...section.children].map((n) => [n.dataset.option, n]),
  );
  const toolItems = new Map();
  for (const [label, k] of Object.entries(sidebarTools)) {
    if (fields.has(k)) toolItems.set(k, { label, content: fields.get(k) });
  }
  toolItems.set("menuSettings", {
    label: "Toolkit Settings",
    content: el(
      "span",
      { class: "st-order-name" },
      icon("Toolkit Settings", 20),
      "Toolkit Settings",
    ),
  });
  const native = new Map();
  for (const [id, label] of labels) {
    const content =
      id === "toolkit"
        ? el("span", { class: "st-order-name" }, label)
        : fields.get("nav_" + id);
    native.set(id, { label, content });
  }
  const columns = el("div", { class: "st-order-columns" });
  for (const [key, toggle, items] of [
    ["toolOrder", "customTools", toolItems],
    ["nativeOrder", "customNative", native],
  ]) {
    const control = fields.get(toggle);
    const { list, status, draw } = orderList(
      p,
      key,
      toggle,
      items,
      icon,
      update,
    );
    control.querySelector("input").addEventListener("change", draw);
    columns.append(
      el(
        "div",
        {},
        control,
        items.size
          ? list
          : el("p", {}, "Open Seerr’s sidebar to find its links."),
        status,
      ),
    );
  }
  section.replaceChildren(fields.get("menuIcons"), columns);
}
