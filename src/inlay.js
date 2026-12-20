import { btn, el } from "./ui.js";
import { valid } from "./model.js";

const root = "#seerr-toolkit";
export const titlePath = (d) => "title/" + d.mediaType + "/" + d.id;
const slug = (title) => title.toLowerCase().replaceAll(" ", "-");
const routes = new Map(
  [
    "Quick search",
    "Local lists",
    "Sections",
    "My Requests",
    "Operator queue",
    "Service links",
    "Compatibility",
  ].map((title) => [title, slug(title)]),
);
const settingsTitle = "Toolkit Settings";

// Only restore read-only views. Never replay a request, form action or search term.
export function restorePage(c) {
  const hash = location.hash;
  if (hash !== root && !hash.startsWith(root + "/")) return;
  if (c.p.popup || !document.querySelector("main"))
    c.navigate(location.pathname + location.search, false);
  const path = hash.slice(root.length + 1);
  if (!path || path === "tools" || path === "help")
    return c.home(
      path === "tools" ? "Tools" : path === "help" ? "Help" : "Requests",
    );
  const match = /^title\/(movie|tv|collection)\/([1-9]\d*)$/.exec(path);
  if (match && valid(Number(match[2])))
    return c.preview({ mediaType: match[1], id: Number(match[2]) });
  // The same permission-filtered actions drive the menu and history traversal.
  const action = Object.values(c.actions())
    .flat()
    .find(([title]) => routes.get(title) === path);
  if (action) return action[2]();
  c.navigate(root, false);
  c.home();
}

export function settingsCategory(c, category) {
  if (c.pageTitle !== settingsTitle) return;
  const hash =
    root + (["Tools", "Help"].includes(category) ? "/" + slug(category) : "");
  if (location.hash !== hash) c.navigate(hash, false);
}

// Keep the native React tree mounted and retain a single return point for the
// whole visit. Each tool owns its own content, focus and cancellation signal.
export function openPage(c, title, d) {
  const main = document.querySelector("main");
  const path =
    title === settingsTitle
      ? ["Tools", "Help"].includes(d)
        ? slug(d)
        : ""
      : title === "Title details"
        ? titlePath(d)
        : routes.get(title);
  if (!main || path === undefined || c.p.popup) return null;
  const hash = root + (path ? "/" + path : "");
  if (!c.leavePage) {
    const direct =
      location.hash === root || location.hash.startsWith(root + "/");
    const previous = direct
      ? location.pathname + location.search
      : location.href;
    const focus = document.activeElement,
      y = scrollY,
      originalTitle = document.title;
    const page = el("div", {
      class: "st-ui st-inlay max-w-8xl mx-auto px-4",
      "data-st-owned": "",
    });
    main.dataset.stInlay = "";
    main.append(page);
    let depth = 0;
    const escape = (e) => {
      if (
        e.key === "Escape" &&
        !e.defaultPrevented &&
        page.contains(e.target) &&
        !e.target.matches("input[type=search]:not(:placeholder-shown)")
      )
        c.close();
    };
    document.addEventListener("keydown", escape);
    function dispose() {
      document.removeEventListener("keydown", escape);
      c.signal.removeEventListener("abort", dispose);
      delete main.dataset.stInlay;
      page.remove();
      if (document.title === c.pageTitle + " - Seerr")
        document.title = originalTitle;
      c.pageTitle = c.leavePage = c.renderPage = null;
      c.mountMenu();
    }
    c.signal.addEventListener("abort", dispose);
    c.leavePage = () => {
      c.stopPanel();
      dispose();
      if (direct) c.navigate(previous, false);
      else c.back(previous, depth);
      focus?.focus({ preventScroll: true });
      scrollTo(0, y);
    };
    c.renderPage = (name, url) => {
      if (location.hash !== url) {
        c.navigate(url, true);
        depth++;
      }
      c.pageTitle = name;
      c.mountMenu();
      document.title = name + " - Seerr";
      const content = el("div"),
        back = btn("← Back to Seerr", c.close);
      back.className = "st-close";
      const heading = el("h1", { tabIndex: -1 }, name);
      const header = el("header", {}, heading);
      if (name !== settingsTitle) {
        content.className = "st-tool";
        content.dataset.tool = slug(name);
        header.append(
          btn("Tools", () => c.home("Tools")),
          btn("Settings", () => c.home()),
        );
      }
      header.append(back);
      page.replaceChildren(header, content);
      heading.focus({ preventScroll: true });
      scrollTo(0, 0);
      return content;
    };
  }
  return c.renderPage(title, hash);
}
