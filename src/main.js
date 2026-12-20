import { theme } from "./theme.js";
import { openPage, restorePage } from "./inlay.js";
import { sidebar, icon } from "./navigation.js";
import styles from "./style.css" with { type: "text" };
import { client, fingerprint } from "./api.js";
import { can, valid } from "./model.js";
import { box, btn, el, para, clipboard } from "./ui.js";
import { settings, decode, fresh } from "./settings.js";
import { requests, legacy } from "./requests.js";
import { browse, lists } from "./browse.js";
import { detailViews, integrations } from "./details.js";
import { activity } from "./activity.js";
const page = fingerprint(),
  marker = "data-seerr-toolkit",
  root = document.documentElement;
if (page && !root.hasAttribute(marker)) start();
function start() {
  root.setAttribute(marker, "");
  const push = history.pushState.bind(history),
    replace = history.replaceState.bind(history),
    life = new AbortController(),
    errors = [],
    prefix = "seerr-toolkit.v1:" + page.base + ":";
  let session,
    route,
    returningTo,
    version,
    paused = false,
    pending,
    account;
  function listen(node, event, fn, capture = false, signal = life.signal) {
    node.addEventListener(event, fn, { signal, capture });
  }
  function destroy() {
    clearTimeout(pending);
    session?.abort();
    life.abort();
    root.removeAttribute(marker);
  }
  function restart() {
    session?.abort();
    clearTimeout(pending);
    pending = setTimeout(boot, 40);
  }
  function authFail(message = "Signed out") {
    session?.abort();
    const b = el(
      "div",
      { class: "st-ui st-context", "data-st-owned": "" },
      btn(message + " · recheck Seerr", restart),
    );
    const css = el("style", {}, styles);
    document.body.append(css);
    (document.querySelector("main") || document.body).prepend(b);
    session = new AbortController();
    session.signal.addEventListener("abort", () => {
      b.remove();
      css.remove();
    });
  }
  async function boot() {
    route = location.href;
    session?.abort();
    session = new AbortController();
    const { signal } = session,
      api = client(page.base, signal, authFail);
    if (
      page.base &&
      location.pathname !== page.base &&
      !location.pathname.startsWith(page.base + "/")
    )
      return;
    try {
      if (!version) {
        const status = await api.get("status");
        if (
          typeof status.version !== "string" ||
          !/^3\.5\.\d+$/.test(status.version)
        ) {
          destroy();
          return;
        }
        version = status.version;
      }
      if (signal.aborted) return;
      const user = await api.me();
      if (signal.aborted) return;
      const scope = prefix + user.id + ":";
      if (account !== user.id) {
        errors.length = 0;
        account = user.id;
      }
      const c = {
        back(url, depth) {
          returningTo = url;
          history.go(-depth);
        },
        navigate(url, add) {
          const state = history.state;
          // Next's pages router restores the displayed URL from state.as on traversal.
          const entry =
            state?.__N && typeof state.as === "string"
              ? {
                  ...state,
                  as: state.as.split("#")[0] + new URL(url, location.href).hash,
                }
              : state;
          (add ? push : replace)(entry, "", url);
          route = location.href;
        },
        remember: () => {},
        outcomes: new Map(),
        cache: new Map(),
        ...page,
        api,
        user,
        signal,
        version,
        restart,
        on: (n, e, f, b = false, s = signal) => listen(n, e, f, b, s),
        error: (v) => {
          errors.push(v);
          if (errors.length > 6) errors.shift();
        },
        sync: () => {},
      };
      c.verify = async () => {
        try {
          const u = await api.me();
          if (signal.aborted) return false;
          if (u.id !== user.id || u.permissions !== user.permissions) {
            restart();
            return false;
          }
          return true;
        } catch {
          if (!signal.aborted) authFail("Session unavailable");
          return false;
        }
      };
      let first = false,
        corrupt = false,
        denied = false,
        safe = false;
      try {
        const raw = localStorage.getItem(scope + "settings");
        first = raw === null;
        c.data = first ? fresh() : decode(raw);
        safe = localStorage.getItem(scope + "safe") === "true";
        localStorage.setItem(scope + "probe", "1");
        localStorage.removeItem(scope + "probe");
        sessionStorage.setItem(scope + "probe", "1");
        sessionStorage.removeItem(scope + "probe");
      } catch (e) {
        denied = e instanceof DOMException;
        corrupt = !denied;
        c.data = fresh();
      }
      c.p = c.data.prefs;
      c.local = (name, fallback) => {
        try {
          const value = JSON.parse(
            (name === "uncertain" ? sessionStorage : localStorage).getItem(
              scope + name,
            ),
          );
          if (
            value == null ||
            typeof value !== typeof fallback ||
            Array.isArray(value) !== Array.isArray(fallback)
          )
            return fallback;
          if (["hidden", "shortlist"].includes(name))
            return value
              .filter(
                (d) =>
                  valid(d?.id) &&
                  ["movie", "tv", "collection"].includes(d.mediaType) &&
                  typeof d.title === "string",
              )
              .slice(0, 200);
          if (name === "history")
            return value.filter((t) => typeof t === "string").slice(0, 10);
          if (name === "presets")
            return value
              .filter(
                (r) =>
                  Array.isArray(r) &&
                  typeof r[0] === "string" &&
                  r[1] &&
                  typeof r[1] === "object",
              )
              .slice(0, 12);
          return value;
        } catch {
          return fallback;
        }
      };
      c.put = (name, value) => {
        try {
          (name === "uncertain" ? sessionStorage : localStorage).setItem(
            scope + name,
            JSON.stringify(value),
          );
          return true;
        } catch {
          c.toast("Storage unavailable · native controls restored");
          paused = true;
          restart();
          return false;
        }
      };
      c.save = (data) => {
        if (c.put("settings", data)) {
          c.leavePage?.();
          restart();
        }
      };
      c.admin = c.p.operator && can(user, 16);
      const inactive = paused || safe || denied || corrupt || first;
      shell(c, inactive);
      const normal = () => {
        paused = false;
        if (c.put("safe", false)) restart();
      };
      const clear = () => {
        if (
          !confirm(
            "Clear local lists, search history, links and filters for this account?",
          )
        )
          return;
        try {
          c.leavePage?.();
          for (const k of Object.keys(localStorage))
            if (
              k.startsWith(scope) &&
              !["settings", "safe"].includes(k.slice(scope.length))
            )
              localStorage.removeItem(k);
          restart();
        } catch {
          c.toast("Storage inaccessible");
        }
      };
      const diagnostics = () => {
        const h = c.panel("Compatibility");
        const summary = [
          "Seerr Toolkit " + import.meta.version,
          "Seerr " + version,
          "Active · " +
            (inactive
              ? "Native only"
              : Object.keys(c.p)
                  .filter((k) => c.p[k] === true)
                  .join(", ")),
          "Recovery · " +
            (denied
              ? "Storage denied"
              : corrupt
                ? "Invalid preferences"
                : safe
                  ? "Safe mode"
                  : paused
                    ? "Paused"
                    : "Normal"),
          "Card interception · " +
            (legacy()
              ? "Other handler detected"
              : inactive || c.p.native || (!c.p.movies && !c.p.tv)
                ? "Off"
                : "Opted in"),
          "Limited · " +
            (c.admin ? "File import unavailable" : "Operator tools hidden"),
          "Recent errors · " + (errors.join(", ") || "None"),
        ].join("\n");
        h.append(
          el("pre", { style: "white-space:pre-wrap" }, summary),
          btn("Copy support summary", clipboard(summary, c.toast, h)),
          btn("Clear local data", clear),
        );
      };
      c.actions = () => ({
        Tools: [
          [
            "Quick search",
            "Search Seerr by title or return to a recent search.",
            c.search,
          ],
          [
            "Local lists",
            "See your shortlist and restore hidden titles.",
            c.library,
          ],
          ...(c.p.filters && document.querySelector(".st-bar")
            ? [
                [
                  "Filters",
                  "Filter and sort the titles loaded on this page.",
                  c.filters,
                ],
              ]
            : []),
          [
            "Sections",
            "Hide or reorder groups of posters on this page.",
            c.sections,
          ],
          ...(c.p.center
            ? [
                [
                  "My Requests",
                  "Track approvals, check your quota and find older requests.",
                  () => activity(c),
                ],
              ]
            : []),
          ...(c.admin && c.p.center
            ? [
                [
                  "Operator queue",
                  "Check pending, failed and aging requests for all users.",
                  () => activity(c, true),
                ],
              ]
            : []),
          ...(c.admin
            ? [
                [
                  "Service links",
                  "Set trusted destinations for your media and download services.",
                  async () => {
                    if (await c.verify()) integrations(c);
                  },
                ],
              ]
            : []),
        ],
        Help: [
          [
            "Compatibility",
            "Preview a privacy-safe report for troubleshooting.",
            diagnostics,
          ],
          [
            "Pause",
            "Use Seerr without enhancements until you resume or reload.",
            () => {
              c.leavePage?.();
              paused = true;
              restart();
            },
          ],
          [
            "Safe mode",
            "Keep enhancements off across reloads until you choose Resume.",
            () => {
              c.leavePage?.();
              if (c.put("safe", true)) restart();
            },
          ],
          [
            "Clear local data",
            "Remove lists, filters, history and service links for this account.",
            clear,
          ],
        ],
      });
      c.home = (category = "Requests") => {
        c.refreshTheme?.();
        if (c.pageTitle === "Toolkit Settings") return;
        if (!inactive) {
          settings(c, c.actions(), category);
          return;
        }
        const h = c.panel("Toolkit Settings");
        if (denied || corrupt) {
          h.append(
            para(
              denied
                ? "Storage unavailable. Native controls remain active."
                : "Invalid preferences. Reset to recover.",
            ),
            btn("Retry", restart),
            btn("Reset preferences", () => {
              if (confirm("Replace unreadable preferences?")) c.save(fresh());
            }),
            btn("Compatibility", diagnostics),
          );
          return;
        }
        if (paused || safe) {
          h.append(
            para(
              safe
                ? "Safe mode · enhancements stopped"
                : "Paused until resumed or reloaded",
            ),
            btn("Resume", normal, true),
            btn("Compatibility", diagnostics),
          );
          return;
        }
        if (first) {
          h.append(
            el("h2", {}, "Choose how to request"),
            para(
              "One click submits Standard movies and up to five aired TV seasons immediately. Shift+Click opens Seerr options. It cannot cancel a submitted request.",
            ),
            para(
              "Disable Seerr No-Confirm Request before enabling one-click. Only one request handler should run.",
            ),
            box(
              btn("Keep native requests", () => c.save(fresh()), true),
              btn("Enable one-click", () => {
                const data = fresh();
                data.prefs.movies = true;
                data.prefs.tv = true;
                c.save(data);
              }),
              btn("Cancel", c.close),
            ),
          );
          return;
        }
      };
      sidebar(c, inactive);
      if (first && !corrupt && !denied && !paused && !safe) c.home();
      if (inactive) return;
      lists(c);
      detailViews(c);
      for (const [name, fn] of [
        ["Cards", browse],
        ["Requests", requests],
      ])
        try {
          fn(c);
        } catch {
          c.error(name);
        }
      c.mountMenu();
      restorePage(c);
      if (c.p.top) {
        const top = btn("↑ Top", () => scrollTo(0, 0));
        top.className = "st-ui st-top";
        document.body.append(top);
        const update = () => {
          top.hidden = scrollY < innerHeight;
        };
        c.on(window, "scroll", update);
        update();
        signal.addEventListener("abort", () => top.remove());
      }
      if (c.p.keys)
        c.on(document, "keydown", (e) => {
          if (
            e.defaultPrevented ||
            e.isComposing ||
            e.repeat ||
            e.ctrlKey ||
            e.shiftKey ||
            e.metaKey ||
            e.altKey ||
            e.target.closest?.(
              "input,textarea,select,[contenteditable],[role=textbox]",
            ) ||
            document.querySelector(
              "dialog[open],[role=dialog][aria-modal=true]",
            )
          )
            return;
          const action = {
            [c.p.searchKey]: c.search,
            [c.p.toolKey]: c.home,
            [c.p.filterKey]: c.filters,
            [c.p.topKey]: () => scrollTo(0, 0),
          }[e.key];
          if (e.key.length === 1 && typeof action === "function") {
            e.preventDefault();
            action();
          }
        });
      c.on(window, "focus", () => {
        if (!document.hidden) c.verify();
      });
      c.on(document, "visibilitychange", async () => {
        if (document.hidden) {
          c.dock.hidden = true;
          dialogVisibility(true);
        } else if (await c.verify()) {
          c.dock.hidden = false;
          dialogVisibility(false);
        }
      });
      function dialogVisibility(hidden) {
        for (const n of document.querySelectorAll(
          ".st-panel,.st-notices,.st-inlay",
        ))
          n.style.visibility = hidden ? "hidden" : "";
      }
    } catch {
      if (!signal.aborted) {
        if (!version) destroy();
        else authFail("Session unavailable");
      }
    }
  }
  listen(window, "storage", (e) => {
    if (!e.key || (e.key.startsWith(prefix) && /:(settings|safe)$/.test(e.key)))
      restart();
  });
  listen(window, "pagehide", (e) => {
    if (e.persisted) session?.abort();
    else destroy();
  });
  listen(window, "pageshow", (e) => {
    if (e.persisted) restart();
  });
  listen(window, "popstate", () => {
    // An explicit exit already restored the page. Keep any newly opened tool alive.
    const restored = location.href === returningTo;
    returningTo = null;
    if (restored) route = location.href;
    else restart();
  });
  listen(window, "hashchange", () => {
    if (location.href !== route) restart();
  });
  for (const name of ["pushState", "replaceState"]) {
    const prior = history[name];
    function wrap(...args) {
      const v = prior.apply(this, args);
      if (location.href !== route) restart();
      return v;
    }
    history[name] = wrap;
    life.signal.addEventListener("abort", () => {
      if (history[name] === wrap) history[name] = prior;
    });
  }
  boot();
}
function shell(c, inactive) {
  const p = c.p,
    extras = inactive
      ? ""
      : "[data-st-card]{" +
        (p.width
          ? "width:" + Math.max(100, p.width) + "px!important;max-width:100%;"
          : "") +
        (p.gap ? "padding:" + p.gap + "px;" : "") +
        (p.layout === "Normal"
          ? ""
          : "font-size:" +
            (p.layout === "Compact" ? 12 : 17) +
            "px;width:" +
            (p.width || (p.layout === "Compact" ? 135 : 210)) +
            "px!important;max-width:100%;") +
        "}" +
        (p.motion
          ? "[data-st-card] *, .st-ui *{transition:none!important;animation:none!important}"
          : "");
  const style = el(
    "style",
    {},
    styles +
      ".st-ui{--st-size:" +
      { Small: 11, Normal: 12, Large: 14 }[p.density] +
      "px}" +
      extras,
  );
  const dock = (c.dock = box()),
    dialog = el("dialog", {
      class: "st-ui st-panel",
      "aria-label": "Seerr Toolkit",
    }),
    notices = el("div", {
      class: "st-ui st-notices",
      "aria-live": "polite",
      role: "status",
    });
  dock.className = "st-ui st-context st-row";
  const nodes = [dock, dialog, notices, style];
  nodes.forEach((n) => (n.dataset.stOwned = ""));
  document.body.append(dialog, notices, style);
  (document.querySelector("main") || document.body).prepend(dock);
  theme(c, style);
  let panel, returnTo;
  const timers = new Map();
  function remove(n) {
    clearTimeout(timers.get(n));
    timers.delete(n);
    n.remove();
  }
  c.toast = (text, slot) => {
    if (slot)
      for (const n of timers.keys())
        if (n.dataset.slot === slot && n.dataset.msg !== text) remove(n);
    if (c.signal.aborted) return;
    const match = [...timers.keys()].find((n) => n.dataset.msg === text),
      n = match || para(text);
    if (match) {
      clearTimeout(timers.get(n));
      n.dataset.count = String(1 + Number(n.dataset.count || 1));
      n.textContent = text + " ×" + n.dataset.count;
    } else {
      if (timers.size >= 4) remove(timers.keys().next().value);
      n.dataset.msg = text;
      if (slot) n.dataset.slot = slot;
      notices.append(n);
    }
    timers.set(
      n,
      setTimeout(() => remove(n), 6500),
    );
  };
  c.close = () => {
    if (!dialog.open && c.leavePage) return c.leavePage();
    if (!c.leavePage) panel?.abort();
    dialog.close();
    dialog.replaceChildren();
    document.body.append(notices);
    returnTo?.focus?.({ preventScroll: true });
    returnTo = null;
  };
  c.on(dialog, "cancel", (e) => {
    e.preventDefault();
    c.close();
  });
  c.stopPanel = () => panel?.abort();
  c.panel = (title, d) => {
    if (dialog.open) c.close();
    if (!c.leavePage || title !== "Review request") {
      panel?.abort();
      panel = new AbortController();
      c.panelSignal = panel.signal;
    }
    if (!inactive && title !== "Review request") {
      const page = openPage(c, title, d);
      if (page) return page;
    }
    const content = el("div"),
      close = btn("", c.close);
    close.append(icon("close", 22));
    close.setAttribute("aria-label", "Close");
    close.className = "st-close";
    dialog.classList.toggle(
      "st-wide",
      title === "Toolkit Settings" && !inactive,
    );
    dialog.setAttribute("aria-label", title);
    dialog.replaceChildren(
      el(
        "header",
        {},
        el("strong", {}, icon("settings", 22), title),
        box(
          title !== "Toolkit Settings" &&
            title !== "Review request" &&
            btn("Settings", () => c.home()),
          close,
        ),
      ),
      content,
      notices,
    );
    if (!dialog.open) {
      returnTo = document.activeElement;
      dialog.showModal();
    }
    dialog.scrollTop = 0;
    close.focus({ preventScroll: true });
    return content;
  };
  c.signal.addEventListener("abort", () => {
    panel?.abort();
    dialog.close();
    nodes.forEach((n) => n.remove());
    for (const n of timers.keys()) remove(n);
  });
}
