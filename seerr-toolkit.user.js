// ==UserScript==
// @name         Seerr Toolkit v0.1.0
// @namespace    urn:starlightdaemon:seerr-toolkit
// @version      0.1.0
// @updateURL    https://github.com/StarlightDaemon/seerr-toolkit/releases/latest/download/seerr-toolkit.meta.js
// @downloadURL  https://github.com/StarlightDaemon/seerr-toolkit/releases/latest/download/seerr-toolkit.user.js
// @license      MIT
// @description  Browse, review requests and inspect availability in Seerr 3.5.x.
// @include      /^https?:\/\/(?:(?:10|127)(?:\.\d{1,3}){3}|(?:192\.168|169\.254|172\.(?:1[6-9]|2\d|3[01]))(?:\.\d{1,3}){2}):5055\//
// @include      /^https?:\/\/\[(?:::1|f[cd][0-9a-f]{2}:[0-9a-f:]+|fe[89ab][0-9a-f]:[0-9a-f:]+)\]:5055\//
// @include      /^https?:\/\/(?:[a-z0-9-]+|(?:[a-z0-9-]+\.)+(?:local|localhost|lan|home\.arpa))\.?:5055\//
// @grant        none
// @inject-into  page
// @run-at       document-end
// @noframes
// ==/UserScript==
/*
MIT License

Copyright (c) 2026 StarlightDaemon

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/
(() => {
  // src/ui.js
  function el(tag, attrs = {}, ...kids) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k.startsWith("on")) node.addEventListener(k.slice(2), v);
      else if (k === "class") node.className = v;
      else if (k.startsWith("aria-") || k.startsWith("data-"))
        node.setAttribute(k, v);
      else node[k] = v;
    }
    node.append(...kids.filter((v) => v != null && v !== false));
    return node;
  }
  var box = (...kids) => el("div", { class: "st-row" }, ...kids);
  var para = (t) => el("p", {}, t);
  var btn = (label2, fn, primary = false) => el(
    "button",
    { type: "button", class: primary ? "st-main" : "", onclick: fn },
    label2
  );
  var link = (name, href, external = false) => el(
    "a",
    {
      href,
      ...external ? {
        target: "_blank",
        rel: "noopener noreferrer",
        referrerPolicy: "no-referrer"
      } : {}
    },
    name
  );
  function field(name, value, change, choices) {
    const check2 = typeof value === "boolean";
    const input = choices ? el(
      "select",
      {},
      ...choices.map((v) => el("option", { value: v }, v || "Any"))
    ) : el("input", {
      type: check2 ? "checkbox" : typeof value === "number" ? "number" : "text"
    });
    input.setAttribute("aria-label", name);
    if (check2) input.checked = value;
    else input.value = value ?? "";
    input.addEventListener(
      "change",
      () => change(
        check2 ? input.checked : typeof value === "number" ? Number(input.value) : input.value
      )
    );
    return check2 ? el("label", {}, input, " ", name) : el("label", { class: "st-field" }, name, input);
  }
  function clipboard(value, toast, host) {
    return async () => {
      try {
        await navigator.clipboard.writeText(value);
        toast("Copied");
      } catch {
        const t = el("textarea", {
          readOnly: true,
          value,
          "aria-label": "Copy manually"
        });
        host.append(para("Clipboard unavailable. Copy manually."), t);
        t.select();
      }
    };
  }

  // src/theme.js
  function luminance(color) {
    const match = /^rgb\((\d+), (\d+), (\d+)\)$/.exec(color);
    if (!match) return null;
    const [r, g, b] = match.slice(1).map((n) => {
      const x = Number(n) / 255;
      return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
  function contrast(a, b) {
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  }
  function theme(c, style) {
    const sheet = style.sheet;
    if (!sheet) return;
    const vars = sheet.cssRules[sheet.insertRule(
      ".st-ui,.st-menu,.sidebar nav:has(.st-menu) {}",
      sheet.cssRules.length
    )].style;
    const probe = el(
      "span",
      { hidden: true, "data-st-owned": "" },
      el("span", { class: "text-indigo-400" }),
      el("span", { class: "bg-indigo-600" }),
      el("span", {
        style: "background-color:var(--color-primary,var(--primary-color,transparent))"
      })
    );
    const root3 = document.documentElement;
    const scheme = matchMedia("(prefers-color-scheme: dark)");
    function refresh() {
      const main = document.querySelector("main") || document.body;
      let surface;
      for (let n = main; n; n = n.parentElement) {
        const bg = getComputedStyle(n).backgroundColor;
        if (luminance(bg) !== null) {
          surface = bg;
          break;
        }
      }
      const native = getComputedStyle(main);
      const high = c.p.contrast;
      surface = high ? "rgb(0, 0, 0)" : surface || ((luminance(native.color) ?? 1) > 0.45 ? "rgb(23, 23, 23)" : "rgb(255, 255, 255)");
      const base = luminance(surface), dark = base < 0.179;
      const readable = (v, ratio) => luminance(v) !== null && contrast(base, luminance(v)) >= ratio;
      const ink = high ? "white" : readable(native.color, 4.5) ? native.color : dark ? "white" : "black";
      if (probe.parentElement !== main) main.append(probe);
      const [text, fill, primary] = Array.from(
        probe.children,
        (n) => getComputedStyle(n)
      );
      const custom = {
        Indigo: ["rgb(165, 180, 252)", "rgb(67, 56, 202)"],
        Teal: ["rgb(94, 234, 212)", "rgb(15, 118, 110)"],
        Amber: ["rgb(252, 211, 77)", "rgb(146, 64, 14)"]
      }[c.p.accent];
      const link2 = document.querySelector(
        ".sidebar nav a[href]:not([aria-current=page]):not([class*=bg-gradient])"
      );
      const candidates = custom || [
        primary.backgroundColor,
        text.color,
        fill.backgroundColor
      ];
      const accent = high ? ink : candidates.find((v) => readable(v, 4.5)) || ink;
      const solid = high ? ink : (custom || [primary.backgroundColor, fill.backgroundColor, text.color]).find((v) => readable(v, 3)) || accent;
      for (const [key2, value] of Object.entries({
        surface,
        ink,
        accent,
        solid,
        "on-solid": (luminance(solid) ?? (dark ? 1 : 0)) > 0.179 ? "black" : "white",
        scheme: dark ? "dark" : "light",
        font: native.fontFamily,
        menu: link2 ? getComputedStyle(link2).color : "inherit",
        control: "color-mix(in srgb,var(--st-ink) 8%,var(--st-surface))",
        muted: high ? ink : "color-mix(in srgb,var(--st-ink) 76%,var(--st-surface))",
        edge: high ? ink : "color-mix(in srgb,var(--st-ink) 22%,var(--st-surface))"
      }))
        vars.setProperty("--st-" + key2, value);
    }
    let frame;
    function queue() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(refresh);
    }
    const observer = new MutationObserver(queue);
    for (const n of [
      root3,
      document.body,
      document.getElementById("__next"),
      document.querySelector("main")
    ].filter(Boolean))
      observer.observe(n, {
        attributes: true,
        attributeFilter: ["class", "style", "data-theme", "data-color-mode"]
      });
    observer.observe(document.head, {
      childList: true,
      subtree: true,
      characterData: true
    });
    c.on(scheme, "change", queue);
    c.on(
      document,
      "load",
      (e) => {
        if (e.target.tagName === "LINK") queue();
      },
      true
    );
    c.signal.addEventListener("abort", () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      probe.remove();
    });
    c.refreshTheme = refresh;
    refresh();
  }

  // src/model.js
  var media = [
    "Unknown",
    "Unknown",
    "Pending",
    "Processing",
    "Partial",
    "Available",
    "Blocklisted",
    "Deleted"
  ];
  var states = [
    "Unknown",
    "Pending approval",
    "Approved",
    "Declined",
    "Failed",
    "Completed"
  ];
  var valid = (n) => Number.isSafeInteger(n) && n > 0;
  var quality = (k) => k ? "4K" : "Standard";
  var can = (u, mask) => !!(u.permissions & (2 | mask));
  var permitted = (u, kind, k, cfg) => k ? cfg[kind === "movie" ? "movie4kEnabled" : "series4kEnabled"] === true && can(u, 1024 | (kind === "movie" ? 2048 : 4096)) : can(u, 32 | (kind === "movie" ? 262144 : 524288));
  var loggedOut = (s, b) => s === 401 || s === 403 && b?.error === "You do not have permission to access this endpoint" && typeof b.message !== "string";
  function result(s, b, p) {
    if (loggedOut(s, b)) return "Signed out";
    if (s === 403) return "Denied \xB7 check permissions, quota or blocklist";
    if (s === 429) return "Rate limited \xB7 wait before trying again";
    if (s === 409 || s === 202 && p.mediaType === "tv")
      return "Already requested or available";
    if (s === 201 && valid(b?.id) && [1, 2].includes(b.status) && (!("is4k" in b) || b.is4k === p.is4k) && (!b.media || b.media.tmdbId === p.mediaId) && (!b.type || b.type === p.mediaType))
      return b.status === 1 ? "Pending approval" : "Requested \xB7 approved";
    return "Uncertain \xB7 check My Requests before trying again";
  }
  function grid(d, k = false, now = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10)) {
    if (!Array.isArray(d.seasons)) throw Error("seasons");
    const seen = /* @__PURE__ */ new Set(), info = d.mediaInfo, field2 = k ? "status4k" : "status";
    return d.seasons.map((s) => {
      const n = s?.seasonNumber, count = s?.episodeCount;
      if (!Number.isSafeInteger(n) || n < 0 || seen.has(n) || !Number.isSafeInteger(count) || count < 0)
        throw Error("seasons");
      seen.add(n);
      const date = s.airDate, known = /^\d{4}-\d\d-\d\d$/.test(date) && Number.isFinite(Date.parse(date)) && new Date(date).toISOString().startsWith(date);
      const status = info?.seasons?.find((v) => v.seasonNumber === n)?.[field2];
      const covered = info?.requests?.some(
        (r) => r.is4k === k && ![3, 5].includes(r.status) && r.seasons?.some((v) => v.seasonNumber === n)
      );
      const inconsistent = info && (info[field2] === 5 && status !== 5 || [2, 3].includes(info[field2]) && !info.requests?.length && !info.seasons?.length || info.requests?.some(
        (r) => r.is4k === k && ![3, 5].includes(r.status) && !Array.isArray(r.seasons)
      ));
      const state = !n ? "Special" : !known || !count ? "Unknown" : date > now ? "Future" : info?.[field2] === 6 ? "Blocklisted" : status === 5 ? "Available" : status === 4 ? "Partial" : covered || [2, 3].includes(status) ? "Requested" : status === 6 ? "Blocklisted" : status != null && ![1, 7].includes(status) ? "Unknown" : inconsistent || info && (!Array.isArray(info.seasons) || !Array.isArray(info.requests)) ? "Unknown" : "Missing";
      return {
        n,
        count,
        state,
        eligible: n > 0 && known && date <= now && count > 0,
        ambiguous: n > 0 && count > 0 && (!known || state === "Unknown")
      };
    }).sort((a, b) => a.n - b.n);
  }
  function safeUrl(s) {
    try {
      if (typeof s !== "string" || !/^https?:\/\/[^/]/i.test(s) || /[\s\\]/.test(s))
        return;
      const u = new URL(s);
      if (!u.username && !u.password && !/[?&#](api[_-]?key|token|password|auth|access_token)=/i.test(s))
        return u.href;
    } catch {
      return;
    }
  }
  function facts(d) {
    const m = d.mediaInfo, date = d.releaseDate || d.firstAirDate, score = d.voteAverage;
    return {
      type: d.mediaType,
      year: date?.slice(0, 4) || d.year,
      date,
      language: d.originalLanguage,
      runtime: d.runtime ? d.runtime + " min" : void 0,
      rating: typeof score === "number" ? score : void 0,
      genre: [
        ...(d.genres || []).flatMap((g) => [g.name, g.id]),
        ...d.genreIds || []
      ].join(", "),
      availability: media[m?.status] || (!m && d.verified ? "Missing" : "Unknown"),
      quality: m?.status4k ? "4K " + media[m.status4k] : void 0,
      request: states[m?.requests?.find((r) => !r.is4k)?.status] || (m?.hasActiveRequest || [2, 3].includes(m?.status) ? "Requested" : d.verified && !m ? "None" : "Unknown")
    };
  }
  function matches(f, x) {
    const unknown = !f.availability || f.availability === "Unknown";
    const requested = !["None", "Unknown", "Declined"].includes(f.request);
    return (!x.type || x.type === f.type) && (!x.min || +f.year >= +x.min) && (!x.max || +f.year <= +x.max) && (!x.rating || f.rating >= +x.rating) && (!x.language || f.language === x.language) && (!x.genre || f.genre?.toLowerCase().split(", ").some(
      (v) => /^\d+$/.test(x.genre) ? v === x.genre : v.includes(x.genre.toLowerCase())
    )) && (!x.release || f.date && (x.release === "Released" ? f.date <= (/* @__PURE__ */ new Date()).toISOString().slice(0, 10) : f.date > (/* @__PURE__ */ new Date()).toISOString().slice(0, 10))) && (!x.availability || x.availability === f.availability) && (!x.quality || (x.quality === "4K" ? f.quality === "4K Available" : f.availability === "Available")) && (!x.request || (x.request === "Requested" ? requested : x.request === "Unknown" ? f.request === "Unknown" : f.request === "None")) && (!x.hideAvailable || f.availability !== "Available") && (!x.hideRequested || !requested) && (!x.onlyMissing || ["Missing", "Partial", "Deleted"].includes(f.availability)) && (!x.unknown || unknown);
  }
  function identify(path, base) {
    if (!path?.startsWith(base + "/")) return;
    const m = /^\/(movie|tv|collection)\/(\d+)\/?$/.exec(path.slice(base.length));
    if (m && valid(+m[2])) return { mediaType: m[1], id: +m[2] };
  }
  var key = (d) => d.mediaType + ":" + d.id;

  // src/inlay.js
  var root = "#seerr-toolkit";
  var titlePath = (d) => "title/" + d.mediaType + "/" + d.id;
  var slug = (title) => title.toLowerCase().replaceAll(" ", "-");
  var routes = new Map(
    [
      "Quick search",
      "Local lists",
      "Sections",
      "My Requests",
      "Operator queue",
      "Service links",
      "Compatibility"
    ].map((title) => [title, slug(title)])
  );
  var settingsTitle = "Toolkit Settings";
  function restorePage(c) {
    const hash = location.hash;
    if (hash !== root && !hash.startsWith(root + "/")) return;
    if (c.p.popup || !document.querySelector("main"))
      c.navigate(location.pathname + location.search, false);
    const path = hash.slice(root.length + 1);
    if (!path || path === "tools" || path === "help")
      return c.home(
        path === "tools" ? "Tools" : path === "help" ? "Help" : "Requests"
      );
    const match = /^title\/(movie|tv|collection)\/([1-9]\d*)$/.exec(path);
    if (match && valid(Number(match[2])))
      return c.preview({ mediaType: match[1], id: Number(match[2]) });
    const action2 = Object.values(c.actions()).flat().find(([title]) => routes.get(title) === path);
    if (action2) return action2[2]();
    c.navigate(root, false);
    c.home();
  }
  function settingsCategory(c, category) {
    if (c.pageTitle !== settingsTitle) return;
    const hash = root + (["Tools", "Help"].includes(category) ? "/" + slug(category) : "");
    if (location.hash !== hash) c.navigate(hash, false);
  }
  function openPage(c, title, d) {
    const main = document.querySelector("main");
    const path = title === settingsTitle ? ["Tools", "Help"].includes(d) ? slug(d) : "" : title === "Title details" ? titlePath(d) : routes.get(title);
    if (!main || path === void 0 || c.p.popup) return null;
    const hash = root + (path ? "/" + path : "");
    if (!c.leavePage) {
      let dispose = function() {
        document.removeEventListener("keydown", escape);
        c.signal.removeEventListener("abort", dispose);
        delete main.dataset.stInlay;
        page2.remove();
        if (document.title === c.pageTitle + " - Seerr")
          document.title = originalTitle;
        c.pageTitle = c.leavePage = c.renderPage = null;
        c.mountMenu();
      };
      const direct = location.hash === root || location.hash.startsWith(root + "/");
      const previous = direct ? location.pathname + location.search : location.href;
      const focus = document.activeElement, y = scrollY, originalTitle = document.title;
      const page2 = el("div", {
        class: "st-ui st-inlay max-w-8xl mx-auto px-4",
        "data-st-owned": ""
      });
      main.dataset.stInlay = "";
      main.append(page2);
      let depth = 0;
      const escape = (e) => {
        if (e.key === "Escape" && !e.defaultPrevented && page2.contains(e.target) && !e.target.matches("input[type=search]:not(:placeholder-shown)"))
          c.close();
      };
      document.addEventListener("keydown", escape);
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
        const content = el("div"), back = btn("\u2190 Back to Seerr", c.close);
        back.className = "st-close";
        const heading = el("h1", { tabIndex: -1 }, name);
        const header = el("header", {}, heading);
        if (name !== settingsTitle) {
          content.className = "st-tool";
          content.dataset.tool = slug(name);
          header.append(
            btn("Tools", () => c.home("Tools")),
            btn("Settings", () => c.home())
          );
        }
        header.append(back);
        page2.replaceChildren(header, content);
        heading.focus({ preventScroll: true });
        scrollTo(0, 0);
        return content;
      };
    }
    return c.renderPage(title, hash);
  }

  // src/order.js
  var sidebarTools = {
    "My Requests": "menuRequests",
    "Title details": "menuDetails",
    "Quick search": "menuSearch",
    "Local lists": "menuLists",
    Filters: "menuFilters",
    Sections: "menuSections",
    "Operator queue": "menuQueue",
    "Service links": "menuLinks",
    Compatibility: "menuCompatibility"
  };
  var nativeRoutes = /* @__PURE__ */ new Map([
    ["/", "discover"],
    ["/discover/movies", "movies"],
    ["/discover/tv", "series"],
    ["/requests", "requests"],
    ["/blocklist", "blocklist"],
    ["/issues", "issues"],
    ["/users", "users"],
    ["/settings", "settings"]
  ]);
  var nativeFields = Object.fromEntries(
    [...nativeRoutes.values()].map((id) => [
      "nav_" + id,
      ["Seerr " + id[0].toUpperCase() + id.slice(1), true]
    ])
  );
  var orderFields = {
    customTools: ["Custom toolkit order", true],
    customNative: ["Custom Seerr order", false],
    toolOrder: [
      "Toolkit order",
      [...Object.values(sidebarTools), "menuSettings"].join(",")
    ],
    nativeOrder: ["Seerr order", [...nativeRoutes.values(), "toolkit"].join(",")]
  };
  function validOrder(key2, value) {
    const keys = orderFields[key2][1].split(",");
    const items = value.split(",");
    return items.length === keys.length && new Set(items).size === keys.length && items.every((k) => keys.includes(k));
  }
  function nativeEntries(nav, base) {
    const entries = /* @__PURE__ */ new Map();
    for (const node of nav.children) {
      if (node.matches(".st-menu-group"))
        entries.set("toolkit", { node, label: "Seerr Toolkit" });
      if (!node.matches("a[href]") || node.origin !== location.origin) continue;
      let path = node.pathname;
      if (base && (path === base || path.startsWith(base + "/")))
        path = path.slice(base.length);
      const key2 = nativeRoutes.get(path.replace(/\/$/, "") || "/");
      if (!key2 || entries.has(key2)) continue;
      const text = Array.from(node.childNodes).filter((n) => n.nodeType === 3).map((n) => n.textContent).join("").trim();
      entries.set(key2, {
        node,
        label: text || node.getAttribute("aria-label") || node.textContent.trim() || key2
      });
    }
    return entries;
  }
  function nativeLabels(base) {
    const labels2 = /* @__PURE__ */ new Map();
    for (const nav of document.querySelectorAll(".sidebar nav")) {
      for (const [id, { label: label2 }] of nativeEntries(nav, base))
        labels2.set(id, label2);
    }
    return labels2;
  }
  function applyNativeMenu(nav, c) {
    const order = c.p.customNative ? c.p.nativeOrder.split(",") : null;
    const keys = /* @__PURE__ */ new Map();
    for (const [id, { node }] of nativeEntries(nav, c.base)) keys.set(node, id);
    nav.toggleAttribute("data-st-ordered", !!order);
    for (const node of nav.children) {
      const id = keys.get(node);
      node.toggleAttribute(
        "data-st-nav-hidden",
        !!id && c.p["nav_" + id] === false
      );
      const rank = order && id ? String(order.indexOf(id)) : "";
      if (node.style.getPropertyValue("--st-nav-order") !== rank)
        node.style.setProperty("--st-nav-order", rank);
    }
  }
  function clearNativeMenu(nav) {
    if (nav.tagName !== "NAV") return;
    delete nav.dataset.stOrdered;
    for (const node of nav.children) {
      node.removeAttribute("data-st-nav-hidden");
      node.style.removeProperty("--st-nav-order");
    }
  }
  function moveControl(label2, svg, fn) {
    const b = btn("", fn);
    b.setAttribute("aria-label", label2);
    b.title = label2;
    b.append(svg);
    return b;
  }
  function orderList(p, key2, toggle, items, icon2, update) {
    const list = el("div", { class: "st-order-list", "data-list": key2 });
    const status = el("span", { class: "st-order-status", role: "status" });
    const rows = /* @__PURE__ */ new Map();
    const natural = [...items.keys()];
    const sequence = () => p[toggle] ? p[key2].split(",").filter((id) => items.has(id)) : natural;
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
    function move(id, target2) {
      const ids = sequence();
      const old = ids.indexOf(id);
      if (!p[toggle] || target2 < 0 || target2 >= ids.length || old === target2)
        return;
      ids.splice(old, 1);
      ids.splice(target2, 0, id);
      let index = 0;
      p[key2] = p[key2].split(",").map((k) => items.has(k) ? ids[index++] : k).join(",");
      draw();
      update();
      const { grip } = rows.get(id);
      grip.focus({ preventScroll: true });
      grip.scrollIntoView({ block: "nearest" });
      status.textContent = items.get(id).label + " moved to position " + (target2 + 1) + " of " + ids.length;
    }
    for (const [id, { label: label2, content }] of items) {
      const shift = (delta) => move(id, sequence().indexOf(id) + delta);
      const grip = moveControl("Reorder " + label2, icon2("grip", 20), () => {
      });
      grip.className = "st-grip";
      grip.title = "Drag to reorder or use the up and down arrow keys";
      grip.onkeydown = (e) => {
        if (e.key === "ArrowUp" || e.key === "ArrowDown") {
          e.preventDefault();
          shift(e.key === "ArrowUp" ? -1 : 1);
        }
      };
      const up = moveControl(
        "Move " + label2 + " up",
        icon2("up", 16),
        () => shift(-1)
      );
      const down = moveControl(
        "Move " + label2 + " down",
        icon2("down", 16),
        () => shift(1)
      );
      const row = el(
        "div",
        { class: "st-order-item", "data-slot": id },
        grip,
        content,
        el("div", { class: "st-step" }, up, down)
      );
      rows.set(id, { row, grip, up, down });
      grip.onpointerdown = (e) => {
        if (e.button !== 0 || !e.isPrimary) return;
        grip.setPointerCapture(e.pointerId);
        row.classList.add("st-moving");
        const ghost = el(
          "span",
          { class: "st-drag-label", "aria-hidden": "true", hidden: true },
          label2
        );
        row.append(ghost);
        const source = sequence().indexOf(id);
        let target2 = source, mark, frame, y = e.clientY, x = e.clientX;
        const scroller = list.closest("dialog") ? list.closest(".st-page") : document.scrollingElement;
        function locate() {
          mark?.classList.remove("st-before", "st-after");
          const bounds = list.getBoundingClientRect();
          ghost.hidden = false;
          ghost.style.left = Math.max(8, Math.min(x + 16, innerWidth - ghost.offsetWidth - 8)) + "px";
          ghost.style.top = Math.max(
            8,
            Math.min(
              y - ghost.offsetHeight - 10,
              innerHeight - ghost.offsetHeight - 8
            )
          ) + "px";
          if (x < bounds.left || x > bounds.right || y < bounds.top - 16 || y > bounds.bottom + 16) {
            target2 = source;
            return;
          }
          const nodes = [...list.children];
          target2 = nodes.findIndex((n) => y < n.getBoundingClientRect().bottom);
          if (target2 === -1) target2 = nodes.length - 1;
          mark = nodes[target2];
          if (target2 !== source)
            mark.classList.add(target2 < source ? "st-before" : "st-after");
        }
        function scroll() {
          if (!row.isConnected) return;
          const view = scroller === document.scrollingElement ? { top: 0, bottom: innerHeight } : scroller.getBoundingClientRect();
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
          grip.onpointermove = grip.onpointerup = grip.onlostpointercapture = null;
          if (ev.type === "pointerup") move(id, target2);
        }
        grip.onpointerup = grip.onlostpointercapture = finish;
      };
    }
    draw();
    return { list, status, draw };
  }
  function sidebarEditor(section, labels2, p, icon2, update) {
    const fields = new Map(
      [...section.children].map((n) => [n.dataset.option, n])
    );
    const toolItems = /* @__PURE__ */ new Map();
    for (const [label2, k] of Object.entries(sidebarTools)) {
      if (fields.has(k)) toolItems.set(k, { label: label2, content: fields.get(k) });
    }
    toolItems.set("menuSettings", {
      label: "Toolkit Settings",
      content: el(
        "span",
        { class: "st-order-name" },
        icon2("Toolkit Settings", 20),
        "Toolkit Settings"
      )
    });
    const native = /* @__PURE__ */ new Map();
    for (const [id, label2] of labels2) {
      const content = id === "toolkit" ? el("span", { class: "st-order-name" }, label2) : fields.get("nav_" + id);
      native.set(id, { label: label2, content });
    }
    const columns = el("div", { class: "st-order-columns" });
    for (const [key2, toggle, items] of [
      ["toolOrder", "customTools", toolItems],
      ["nativeOrder", "customNative", native]
    ]) {
      const control = fields.get(toggle);
      const { list, status, draw } = orderList(
        p,
        key2,
        toggle,
        items,
        icon2,
        update
      );
      control.querySelector("input").addEventListener("change", draw);
      columns.append(
        el(
          "div",
          {},
          control,
          items.size ? list : el("p", {}, "Open Seerr\u2019s sidebar to find its links."),
          status
        )
      );
    }
    section.replaceChildren(fields.get("menuIcons"), columns);
  }

  // src/navigation.js
  var paths = {
    grip: "M9 5h.4M15 5h.4M9 12h.4M15 12h.4M9 19h.4M15 19h.4",
    up: "M6 15l6-6 6 6",
    down: "M6 9l6 6 6-6",
    Sidebar: "M5 3.5h14a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-13a2 2 0 0 1 2-2ZM9 4v16M5.5 8h1M5.5 12h1",
    "My Requests": "M8 5H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2M9 3h6l1 4H8l1-4ZM8 14l3 3 5-6",
    "Title details": "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM11 11h1v5m-1.5 0h3M12 7.5v.3",
    "Quick search": "M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6",
    "Local lists": "M6 5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16l-6-4-6 4Z",
    Filters: "M3 4h18v3l-7 7v5l-4 2v-7L3 7Z",
    Sections: "M3 4h18v6H3zM3 14h7v6H3zM14 14h7v6h-7z",
    "Operator queue": "M4 6h.5M8 6h12M4 12h.5M8 12h12M4 18h.5M8 18h12",
    "Service links": "M10 13a4.5 4.5 0 0 0 6.5 0l3-3a4.6 4.6 0 0 0-6.5-6.5l-1.5 1.5M14 11a4.5 4.5 0 0 0-6.5 0l-3 3A4.6 4.6 0 0 0 11 20.5l1.5-1.5",
    Compatibility: "M12 3 4 6v5c0 5 3.5 8.5 8 10 4.5-1.5 8-5 8-10V6ZM8.5 12l2.5 2.5 5-5",
    "Toolkit Settings": "M10 2h4l.6 2.6 2.1 1.2 2.5-.8 2 3.5-1.9 1.9v3.2l1.9 1.9-2 3.5-2.5-.8-2.1 1.2L14 22h-4l-.6-2.6-2.1-1.2-2.5.8-2-3.5 1.9-1.9v-3.2L2.8 8.5l2-3.5 2.5.8 2.1-1.2ZM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0Z",
    settings: "M4 7h8m4 0h4M4 17h3m4 0h9M12 7a2 2 0 1 0 4 0 2 2 0 1 0-4 0M7 17a2 2 0 1 0 4 0 2 2 0 1 0-4 0",
    Requests: "M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5",
    Browse: "M3 4h7v7H3zM14 4h7v7h-7zM3 15h7v6H3zM14 15h7v6h-7z",
    Badges: "M3 4h10l9 9-9 9-10-10zM8 8h.01",
    Activity: "M2 12h5l3-8 4 16 3-8h5",
    Appearance: "M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18zM12 3v18M12 8h7M12 12h9M12 16h7",
    Shortcuts: "M2 5h20v14H2zM6 10h.1M10 10h.1M14 10h.1M18 10h.1M8 15h8",
    Profiles: "M12 3a4 4 0 1 0 0 8 4 4 0 1 0 0-8M4 21v-2a8 5 0 0 1 16 0v2",
    Tools: "M3 8h18v12H3zM8 8V4h8v4M3 13h18M12 12v3",
    Help: "M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18M9 9a3 3 0 1 1 4 3q-1 0-1 2M12 17h.01",
    close: "M6 6l12 12M6 18 18 6",
    next: "M9 6l6 6-6 6"
  };
  function icon(name, size = 19) {
    const ns = "http://www.w3.org/2000/svg", svg = document.createElementNS(ns, "svg"), path = document.createElementNS(ns, "path");
    for (const [k, v] of Object.entries({
      viewBox: "0 0 24 24",
      width: size,
      height: size,
      fill: "none",
      stroke: "currentColor",
      "stroke-width": 1.7,
      "stroke-linecap": "round",
      "stroke-linejoin": "round",
      "aria-hidden": "true"
    }))
      svg.setAttribute(k, v);
    path.setAttribute("d", paths[name]);
    svg.append(path);
    return svg;
  }
  var groupId = 0;
  function sidebar(c, inactive) {
    const entries = /* @__PURE__ */ new Map();
    let expanded = c.local("menuExpanded", true);
    function destinations() {
      const { Tools, Help } = c.actions();
      const available = Tools.filter(([, , run]) => typeof run === "function");
      const sorted = available.filter(([name]) => name === "My Requests");
      if (c.currentTitle)
        sorted.push([
          "Title details",
          "Inspect the current title.",
          () => c.preview(c.currentTitle)
        ]);
      sorted.push(
        ...available.filter(([name]) => name !== "My Requests"),
        ...Help.filter(([name]) => name === "Compatibility"),
        [
          "Toolkit Settings",
          "Change preferences and manage profiles.",
          () => c.home()
        ]
      );
      if (c.p.customTools) {
        const order = c.p.toolOrder.split(",");
        const rank = (name) => order.indexOf(sidebarTools[name] ?? "menuSettings");
        sorted.sort(([a], [b]) => rank(a) - rank(b));
      }
      return sorted.filter(([name]) => c.p[sidebarTools[name]] !== false);
    }
    function current(name) {
      return c.pageTitle === name && (name !== "Title details" || location.hash.endsWith("/" + titlePath(c.currentTitle)));
    }
    function select(nav, name, run) {
      return async () => {
        if (!inactive && !await c.verify()) return;
        if (!current(name) && c.confirmLeave && !c.confirmLeave()) return;
        nav.closest(".sidebar")?.querySelector(".sidebar-close-button button")?.click();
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
        "aria-label": "Seerr Toolkit"
      });
      toggle.setAttribute("aria-controls", group.id);
      const node = el(
        "div",
        { class: "st-menu-group", "data-st-owned": "" },
        toggle,
        group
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
        select(
          nav,
          name,
          () => c.home(phone && !inactive ? "Tools" : "Requests")
        )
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
      const navs = [...document.querySelectorAll(".sidebar nav")].filter(
        (nav) => nav.querySelector("a[href]")
      );
      const phone = document.querySelector(
        ".padding-bottom-safe > div.flex:has(> a[href])"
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
      const signature = items.map(([label2]) => label2).join("|");
      for (const nav of navs) {
        if (!entries.has(nav))
          entries.set(
            nav,
            !inactive && nav.tagName === "NAV" ? create(nav) : shortcut(nav, nav === phone)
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
            })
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
    let frame;
    const check2 = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(mount);
    };
    c.on(document, "click", check2, true);
    c.on(window, "resize", check2);
    c.signal.addEventListener("abort", () => {
      cancelAnimationFrame(frame);
      for (const [nav, { node }] of entries) {
        clearNativeMenu(nav);
        node.remove();
      }
      entries.clear();
    });
  }
  function action(label2, description, run) {
    const b = btn("", run);
    b.className = "st-action";
    b.setAttribute("aria-label", label2);
    b.append(
      el("span", {}, el("strong", {}, label2), el("small", {}, description)),
      icon("next")
    );
    return b;
  }

  // src/style.css
  var style_default = `[data-st-hide],
[data-st-section="hidden"],
.st-ui [hidden] {
  display: none !important;
}
[data-st-dim] {
  opacity: 0.27 !important;
}
[data-st-card],
[data-st-section],
:is(li, div):has(> [data-st-card]) {
  order: var(--st-order, revert);
}
[data-st-stack] {
  display: flex !important;
  flex-direction: column;
}
[data-st-mask] [data-st-card] img,
[data-st-mask] [data-testid="title-card-title"] + div,
[data-st-mask] .media-overview-left p,
[data-st-mask] .media-poster img {
  filter: blur(19px) !important;
}
.st-ui {
  font:
    400 14px/1.5 var(--st-font, system-ui),
    sans-serif;
  color: var(--st-ink);
  background: var(--st-surface);
  color-scheme: var(--st-scheme);
  overflow-wrap: anywhere;
  box-sizing: border-box;
  --st-hover: color-mix(in srgb, var(--st-ink) 14%, var(--st-surface));
}
.st-ui * {
  box-sizing: border-box;
}
.st-ui :is(button, a, input, select, textarea, summary) {
  font: inherit;
  color: inherit;
  border: 1px solid var(--st-edge);
  border-radius: 9px;
  padding: 8px 12px;
  background: var(--st-control);
  max-width: 100%;
  min-width: 0;
  text-decoration: none;
}
.st-ui :is(button, summary, a) {
  cursor: pointer;
  min-height: 40px;
}
.st-ui :is(button, a, summary):hover {
  background: var(--st-hover);
  border-color: var(--st-accent);
}
.st-ui :focus-visible {
  outline: 3px solid var(--st-accent);
  outline-offset: 2px;
}
.st-ui button:disabled {
  opacity: 0.5;
  cursor: default;
}
.st-ui .st-main {
  background: var(--st-solid);
  color: var(--st-on-solid);
  font-weight: 700;
}
.st-ui h2,
.st-ui h3,
.st-ui legend {
  font-weight: 700;
  font-size: 1.12em;
  color: var(--st-accent);
  margin: 6px 0;
}
.st-ui h2 {
  font-size: 1.45em;
}
.st-ui p {
  margin: 9px 0;
  color: var(--st-muted);
}
.st-ui label {
  display: inline-flex;
  gap: 8px;
  align-items: center;
  min-height: 42px;
  padding: 4px;
  max-width: 100%;
  flex-wrap: wrap;
}
.st-ui input {
  width: 10em;
}
.st-ui input[type="checkbox"] {
  width: 19px;
  height: 19px;
  accent-color: var(--st-accent);
}
.st-ui textarea {
  width: 100%;
  min-height: 90px;
}
.st-ui fieldset {
  min-width: 0;
  padding: 10px;
  border: 1px solid var(--st-edge);
  border-radius: 14px;
  margin: 12px 0;
}
.st-row,
.st-card {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
  align-items: center;
  margin: 6px 0;
}

[data-st-sort] {
  display: flex !important;
}
[data-st-sort] > * {
  flex: none;
}
.st-card {
  white-space: normal;
  font-size: var(--st-size, 12px);
  background: transparent;
  color: inherit;
  line-height: 1.35;
}
.st-card button {
  font-size: 13px;
  padding: 4px 9px;
  min-height: 34px;
}
.st-notices {
  position: fixed;
  right: 15px;
  bottom: 18px;
  z-index: 2147483630;
  padding: 5px;
  max-width: calc(100vw - 30px);
  border-radius: 14px;
  box-shadow: 0 8px 30px #0006;
}
.st-notices {
  top: 12px;
  bottom: auto;
  max-width: min(400px, 90vw);
  pointer-events: none;
  background: none;
  box-shadow: none;
}
.st-notices p {
  background: var(--st-control);
  border-left: 4px solid var(--st-accent);
  border-radius: 8px;
  padding: 12px;
  color: var(--st-ink);
}
.st-ui.st-panel {
  position: fixed;
  inset: 0 0 0 auto;
  width: 100%;
  height: 100%;
  max-height: 100%;
  max-width: 520px;
  margin: 0;
  overflow: auto;
  padding: 0 20px 32px;
  border: none;
  border-left: 1px solid var(--st-edge);
  overscroll-behavior: contain;
}
.st-panel::backdrop {
  background: rgb(0 0 0 / 55%);
}
.st-panel > header {
  position: sticky;
  top: 0;
  background: inherit;
  z-index: 1;
  border-bottom: 1px solid var(--st-edge);
  padding: 10px 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 5px;
  flex-wrap: wrap;
}
.st-panel > header strong {
  font-size: 17px;
}
.st-bar {
  padding: 8px;
  border-radius: 14px;
  margin: 12px 0;
  width: 100%;
  grid-column: 1/-1;
}
.st-sticky {
  position: sticky;
  top: 64px;
  z-index: 30;
  max-height: 60vh;
  overflow: auto;
}
@media (max-width: 480px) {
  .st-ui.st-panel {
    padding: 0 12px 20px;
  }
  .st-ui :is(button, summary, a) {
    min-height: 44px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .st-ui * {
    transition: none !important;
    animation: none !important;
  }
}

.st-ui.st-card button {
  color: var(--st-ink);
}
.st-ui.st-panel > div:not(.st-notices) > button {
  margin: 3px;
}
.st-ui.st-panel fieldset {
  min-inline-size: 0;
}
.st-ui.st-panel legend {
  max-width: 100%;
  overflow-wrap: anywhere;
}

/* Follow the native sidebar spacing, independent of the user's admin role. */
.sidebar nav .st-menu,
.st-menu.st-inline {
  display: flex;
  align-items: center;
  gap: 12px;
  box-sizing: border-box;
  width: 100%;
  padding: 8px;
  font: inherit;
  font-size: 1.125rem;
  font-weight: 500;
  line-height: 1.5rem;
  text-align: left;
  color: var(--st-menu, inherit);
  background: transparent;
  border: 0;
  border-radius: 6px;
  cursor: pointer;
}
.sidebar .st-menu:hover,
.sidebar .st-menu:focus-visible {
  background: color-mix(in srgb, currentColor 12%, transparent);
}
.st-menu svg,
.st-ui svg {
  flex: none;
}
.st-menu.st-inline {
  width: fit-content;
  background: var(--st-control);
  color: var(--st-ink);
  font-size: 1rem;
  margin: 8px 0;
}
.st-ui.st-context {
  background: none;
  width: fit-content;
}
.st-context:empty {
  display: none;
}
.st-ui label.st-field {
  display: inline-flex;
  flex-direction: column;
  align-items: stretch;
  gap: 5px;
  color: var(--st-muted);
  font-size: 13px;
}
.st-field :is(input, select) {
  width: 100%;
  color: var(--st-ink);
}
.st-filter-fields {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(155px, 100%), 1fr));
  gap: 6px 12px;
  align-items: end;
}
.st-filter-fields > .st-row {
  grid-column: 1/-1;
}
.st-panel > header strong,
.st-settings nav button,
.st-panel .st-close {
  display: flex;
  align-items: center;
  gap: 11px;
}
.st-panel > header strong svg,
.st-settings h2 {
  color: var(--st-accent);
}
.st-panel .st-close {
  border: 0;
  background: none;
  padding: 8px;
  justify-content: center;
  color: var(--st-muted);
  min-width: 40px;
}
.st-ui.st-panel.st-wide {
  inset: 0;
  margin: auto;
  width: min(900px, 94%);
  max-width: none;
  height: min(700px, 92%);
  padding: 0;
  overflow: hidden;
  border-radius: 18px;
  border: 1px solid var(--st-edge);
  box-shadow: 0 30px 90px #0008;
}
.st-wide[open] {
  display: flex;
  flex-direction: column;
}
.st-wide > header {
  padding: 10px 22px;
  flex: none;
  background: var(--st-control);
  border-color: var(--st-edge);
}
.st-wide > header strong {
  font-size: 19px;
}
.st-settings {
  display: grid;
  grid-template-columns: 225px minmax(0, 1fr);
  min-height: 0;
  flex: 1;
}
.st-settings nav {
  background: var(--st-control);
  border-right: 1px solid var(--st-edge);
  padding: 20px 12px;
  overflow: auto;
}
.st-settings nav input {
  width: 100%;
  background: var(--st-surface);
  margin: 0 0 16px;
  border-color: var(--st-edge);
}
.st-settings nav button,
.st-settings .st-reset {
  width: 100%;
  background: none;
  border: 0;
  color: var(--st-muted);
  text-align: left;
  font-weight: 500;
}
.st-settings nav button {
  margin: 2px 0;
  min-height: 43px;
}
.st-settings nav button[aria-current="true"] {
  background: color-mix(in srgb, var(--st-accent) 16%, transparent);
  color: var(--st-accent);
}
.st-settings nav hr {
  border: 0;
  border-top: 1px solid var(--st-edge);
  margin: 14px 8px;
}
.st-content {
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
}
.st-content > select {
  display: none;
}
.st-page {
  overflow: auto;
  overscroll-behavior: contain;
  padding: 24px 30px;
  flex: 1;
}
.st-page h2 {
  color: var(--st-ink);
  font-size: 23px;
  letter-spacing: -0.45px;
  margin: 0;
}
.st-page h3 {
  margin-top: 22px;
}
.st-page p,
.st-settings small {
  color: var(--st-muted);
  line-height: 1.5;
}
.st-page p {
  margin: 4px 0 18px;
}
.st-options {
  margin: 4px 0 15px;
}
.st-ui label.st-setting,
.st-ui button.st-action {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
  flex-wrap: nowrap;
  border: 0;
  border-bottom: 1px solid var(--st-edge);
  padding: 15px 0;
  min-height: 58px;
}
.st-settings strong {
  font-weight: 600;
  font-size: 15px;
  color: var(--st-ink);
}
.st-settings small {
  font-size: 13px;
  display: block;
  margin-top: 3px;
}
.st-setting input:not([type="checkbox"]),
.st-setting select {
  width: auto;
  max-width: 43%;
  flex: none;
}
.st-setting input:not([type="checkbox"]) {
  width: 82px;
  text-align: center;
}
.st-setting input[type="checkbox"] {
  appearance: none;
  display: grid;
  place-items: center start;
  width: 42px;
  height: 24px;
  padding: 3px;
  border: 0;
  border-radius: 20px;
  background: color-mix(in srgb, var(--st-ink) 45%, var(--st-surface));
  cursor: pointer;
  flex: none;
  margin: 0;
}
.st-setting input[type="checkbox"]::after {
  content: "";
  display: block;
  background: var(--st-surface);
  width: 18px;
  height: 18px;
  border-radius: 50%;
  box-shadow: 0 1px 3px #0004;
}
.st-setting input[type="checkbox"]:checked {
  background: var(--st-solid);
}
.st-setting input[type="checkbox"]:checked::after {
  background: var(--st-on-solid);
  transform: translateX(18px);
}
.st-setting:has(:disabled) {
  opacity: 0.58;
}
.st-settings .st-reset {
  width: auto;
  font-size: 13px;
  padding: 6px 8px;
  color: var(--st-accent);
}
.st-settings button.st-action {
  background: transparent;
  width: 100%;
  text-align: left;
  border-radius: 0;
  padding-inline: 8px;
}
.st-settings .st-action:hover {
  background: var(--st-hover);
}
.st-settings footer {
  padding: 12px 26px;
  display: flex;
  gap: 10px;
  align-items: center;
  justify-content: space-between;
  border-top: 1px solid var(--st-edge);
  background: var(--st-control);
}
.st-settings footer > span {
  color: var(--st-muted);
  font-size: 13px;
}
.st-settings footer .st-row {
  margin: 0;
}
.st-settings footer .st-main {
  background: var(--st-solid);
  color: var(--st-on-solid);
  border: 0;
}
.st-settings footer .st-main:hover {
  filter: brightness(1.17);
}
.st-settings footer .st-main:disabled {
  opacity: 0.65;
}
@media (max-width: 1023px) {
  .sidebar nav .st-menu {
    font-size: 1rem;
  }
}
@media (max-width: 710px) {
  .st-ui.st-panel.st-wide {
    width: 100%;
    height: 100%;
    border: 0;
    border-radius: 0;
  }
  .st-wide > header {
    padding: 6px 14px;
  }
  .st-settings {
    display: flex;
    flex-direction: column;
  }
  .st-settings nav {
    padding: 8px 14px;
    border: none;
    overflow: visible;
  }
  .st-settings nav :is(button, hr) {
    display: none;
  }
  .st-settings nav input {
    margin: 0;
  }
  .st-content {
    flex: 1;
  }
  .st-content > select {
    display: block;
    margin: 5px 14px;
    flex: none;
    font-weight: 600;
  }
  .st-page {
    padding: 14px 18px;
  }
  .st-settings footer {
    padding: 10px 14px;
    flex-wrap: wrap;
  }
  .st-settings footer .st-row {
    margin-left: auto;
  }
  .st-settings footer > span {
    display: none;
  }
  .st-ui label.st-setting {
    gap: 10px;
  }
}
@media (max-width: 300px), (max-height: 450px) {
  .st-ui.st-panel.st-wide[open] {
    display: block;
    overflow: auto;
  }
  .st-wide:not([open]) {
    display: none !important;
  }
  .st-page {
    overflow: visible;
  }
  .st-ui label.st-setting {
    flex-wrap: wrap;
  }
  .st-settings footer {
    position: static;
  }
}
.st-ui.st-top:not([hidden]) {
  position: fixed;
  bottom: 18px;
  right: 18px;
  z-index: 35;
  padding: 10px 15px;
  border-radius: 10px;
  cursor: pointer;
  color: var(--st-ink);
}
.st-ui.st-card {
  gap: 6px;
  align-items: center;
  justify-content: space-between;
  font-weight: 500;
}
.st-ui.st-card button {
  background: transparent;
  border: 0;
  color: var(--st-accent);
  padding: 3px 0;
  min-height: 30px;
  font-size: 13px;
}
.st-ui.st-card button:hover {
  text-decoration: underline;
}
.st-ui.st-card span:empty {
  display: none;
}
.st-ui.st-bar {
  background: transparent;
  padding: 0;
}
.st-bar summary span {
  font-weight: 400;
  color: var(--st-muted);
  font-size: 13px;
  margin-left: 8px;
}
.st-bar summary {
  font-weight: 600;
}
.st-bar[open] {
  background: var(--st-surface);
  padding: 12px;
}
.st-bar[open] summary {
  background: transparent;
  border: none;
  padding: 0;
}
.st-ui .st-season {
  justify-content: space-between;
  padding-block: 6px;
  border-bottom: 1px solid var(--st-edge);
}
.st-fold {
  margin: 14px 0;
}
.st-queue-fields {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(174px, 100%), 1fr));
  align-items: end;
  gap: 8px;
  padding-block: 12px;
}
.st-queue-fields .st-field input,
.st-queue-fields .st-field select {
  width: 100%;
}
.st-panel > header .st-row {
  margin: 0;
}
.st-settings nav input::placeholder {
  color: var(--st-muted);
}
@media (min-width: 711px) {
  .st-ui label.st-setting {
    padding-block: 10px;
  }
  .st-page {
    padding-block: 20px;
  }
  .st-options + p {
    margin-bottom: 6px;
  }
}

main[data-st-inlay] > :not(.st-inlay) {
  display: none !important;
}
body:has(main[data-st-inlay])
  .sidebar
  nav
  a:is([class*="bg-gradient"], [aria-current="page"]):not(:hover) {
  background: transparent;
  color: var(--st-menu, inherit);
}
.sidebar nav .st-menu[aria-current="page"] {
  background: var(--st-solid);
  color: var(--st-on-solid);
}
.st-ui.st-inlay {
  background: var(--st-surface);
  font-family: inherit;
  padding: 24px 16px 100px;
}
.st-inlay > header {
  display: flex;
  align-items: center;
  gap: 16px;
  flex-wrap: wrap;
}
.st-inlay h1:focus {
  outline: none;
}
.st-inlay h1 {
  font-size: 36px;
  line-height: 1.2;
  letter-spacing: -0.03em;
  font-weight: 700;
  margin: 0 auto 0 0;
  color: var(--st-ink);

  outline: none;
}
.st-inlay header input {
  width: 230px;
  background: var(--st-control);
}
.st-inlay .st-close {
  background: none;
  border: 0;
  color: var(--st-muted);
  font-weight: 500;
}
.st-inlay .st-settings {
  display: block;
}
.st-inlay .st-settings nav {
  display: flex;
  background: none;
  border: 0;
  border-bottom: 1px solid var(--st-edge);
  margin: 24px 0 36px;
  gap: clamp(14px, 1.25vw, 28px);
  padding: 0;
  overflow-x: auto;
  scrollbar-width: thin;
}
.st-inlay nav :is(svg, hr) {
  display: none;
}
.st-inlay .st-settings nav button {
  flex: none;
  width: auto;
  color: var(--st-muted);
  margin: 0;
  padding: 15px 0;
  border-radius: 0;
  border-bottom: 2px solid transparent;
  white-space: nowrap;
}
.st-inlay .st-settings nav button[aria-current="true"],
.st-inlay nav button:hover {
  background: none;
  color: var(--st-accent);
  border-color: currentColor;
}
.st-inlay nav button:focus-visible {
  outline-offset: -3px;
}
.st-inlay .st-page {
  overflow: visible;
  padding: 0;
}
.st-inlay .st-page h2 {
  font-size: 21px;
  font-weight: 600;
}
.st-inlay .st-settings small {
  font-size: 14px;
}
.st-inlay .st-settings footer {
  padding: 16px 0;
  background: none;
  border: 0;
}
.st-inlay .st-settings footer .st-main {
  background: var(--st-solid);
  font-weight: 500;
}
.st-inlay .st-setting {
  padding-block: 16px;
  border-color: var(--st-edge);
}
@media (max-width: 710px) {
  .st-ui.st-inlay {
    padding: 16px 4px 100px;
  }
  .st-inlay h1 {
    font-size: 24px;
  }
  .st-inlay .st-close {
    padding: 0;
    font-size: 13px;
  }
  .st-inlay > header {
    gap: 8px;
  }
  .st-inlay header input {
    order: 3;
    width: 100%;
  }
  .st-inlay .st-settings nav {
    display: none;
  }
  .st-inlay .st-content > select {
    margin: 12px 0 24px;
    width: 100%;
  }
}
.st-menu.st-phone {
  display: flex;
  align-items: center;
  justify-content: center;
  color: inherit;
  background: transparent;
  border: 0;
  padding: 4px;
}
.st-menu.st-phone[aria-current="page"] {
  color: var(--st-accent);
}

/* Tool pages share Seerr\u2019s content width and scroll with the document. */
.st-inlay .st-tool {
  margin-top: 24px;
  padding-top: 22px;
  border-top: 1px solid var(--st-edge);
  min-width: 0;
}
.st-tool > p,
.st-tool fieldset p {
  color: var(--st-muted);
}
.st-tool > h2,
.st-tool > h3 {
  color: var(--st-ink);
  margin-top: 1.5rem;
}
.st-tool > :first-child {
  margin-top: 0;
}
.st-tool .st-row {
  gap: 10px;
  margin-block: 12px;
}
.st-tool .st-fold summary {
  width: fit-content;
  color: var(--st-accent);
  background: transparent;
  border: 0;
  padding-inline: 0;
}
.st-tool .st-queue-fields {
  margin-bottom: 14px;
}
.st-tool .st-request-list {
  margin-top: 24px;
}
.st-request-list article {
  border-top: 1px solid var(--st-edge);
  padding: 16px 0;
}
.st-tool .st-request-list article {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 8px 20px;
}
.st-tool .st-request-list article > div:first-child {
  flex: 1 1 22rem;
  min-width: 0;
}
.st-tool .st-request-list h3 {
  color: var(--st-ink);
  font-size: 1.1rem;
  margin: 0;
}
.st-tool .st-request-list p {
  margin: 4px 0;
}
.st-tool .st-request-list p:last-child {
  color: var(--st-muted);
}
.st-tool .st-request-list .st-row {
  margin: 0;
}
.st-tool .st-formats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 19rem), 1fr));
  gap: 16px;
  margin: 18px 0;
}
.st-tool .st-formats fieldset {
  min-inline-size: 0;
  margin: 0;
  padding: 12px 18px;
}
.st-tool[data-tool="quick-search"] input {
  flex: 1;
  width: auto;
  max-width: 38rem;
}
.st-tool[data-tool="service-links"] .st-field {
  display: flex;
  width: min(100%, 40rem);
  margin-block: 16px;
}
.st-tool[data-tool="service-links"] input {
  width: 100%;
}
.st-tool[data-tool="compatibility"] pre {
  padding: 16px;
  background: var(--st-control);
  border-radius: 8px;
  line-height: 1.7;
}
.st-tool[data-tool="local-lists"] .st-row,
.st-tool[data-tool="sections"] .st-row {
  justify-content: space-between;
  border-bottom: 1px solid var(--st-edge);
  padding-bottom: 12px;
}
.st-tool > button {
  margin: 4px 8px 4px 0;
}
@media (max-width: 710px) {
  .st-inlay:has(.st-tool) h1 {
    width: 100%;
    margin-bottom: 8px;
  }
  .st-inlay:has(.st-tool) header button {
    font-size: 13px;
    padding-inline: 8px;
  }
  .st-inlay:has(.st-tool) header .st-close {
    margin-left: auto;
  }
  .st-tool fieldset {
    min-inline-size: 0;
  }
}

.sidebar nav .st-menu-group {
  color: var(--st-menu, inherit);
}
.sidebar nav .st-menu-group .st-menu {
  margin: 0;
  gap: 10px;
}
.st-menu-group .st-menu svg:last-child {
  margin-left: auto;
}
.st-menu-group .st-menu[aria-expanded="true"] svg:last-child {
  transform: rotate(90deg);
}
.st-menu-group.st-active .st-menu[aria-expanded="false"],
.st-submenu button[aria-current="page"] {
  background: var(--st-solid);
  color: var(--st-on-solid);
}
.st-submenu:not([hidden]) {
  display: grid;
  gap: 3px;
  margin: 6px 0 0 19px;
  padding-left: 12px;
  border-left: 1px solid color-mix(in srgb, currentColor 23%, transparent);
}
.st-submenu[hidden] {
  display: none !important;
}
.st-submenu button {
  display: flex;
  box-sizing: border-box;
  align-items: center;
  gap: 10px;
  font: inherit;
  font-size: 0.94rem;
  font-weight: 500;
  line-height: 1.3;
  color: inherit;
  text-align: left;
  border: 0;
  border-radius: 6px;
  padding: 8px 10px;
  margin: 0;
  min-height: 36px;
  width: 100%;
  background: transparent;
  cursor: pointer;
}
.st-submenu button:not([aria-current]):hover {
  background: color-mix(in srgb, currentColor 12%, transparent);
}
.st-menu-group button:focus-visible {
  outline: 2px solid currentColor;
  outline-offset: 1px;
}

.st-submenu button svg {
  flex: none;
}
.st-sidebar-options .st-setting > span {
  flex: 1;
  min-width: 0;
}
.st-sidebar-options .st-setting svg {
  color: var(--st-muted);
}
.st-ui .st-sidebar-options label.st-setting {
  gap: 12px;
  padding-block: 12px;
}
.sidebar nav > a[data-st-nav-hidden] {
  display: none !important;
}
.sidebar nav[data-st-ordered] {
  display: flex;
  flex-direction: column;
  reading-flow: flex-visual;
  gap: 1rem;
}
.sidebar nav[data-st-ordered] > * {
  order: var(--st-nav-order, 99);
  margin-block: 0 !important;
  flex: none;
}
.st-order-columns {
  display: grid;
  gap: 20px 32px;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 23rem), 1fr));
  margin-top: 14px;
}
.st-order-columns > div {
  min-width: 0;
}
.st-order-item,
.st-order-name,
.st-step {
  display: flex;
  align-items: center;
}
.st-order-name,
.st-order-item label.st-setting {
  flex: 1;
  gap: 12px;
  min-width: 0;
}
.st-order-name {
  font-size: 15px;
  font-weight: 600;
}
.st-order-name svg {
  color: var(--st-muted);
}
.st-order-item {
  gap: 8px;
  padding: 4px 0;
  min-height: 54px;
  border-bottom: 1px solid var(--st-edge);
  position: relative;
}
.st-ui .st-order-item label.st-setting {
  border: 0;
  min-height: 0;
  padding: 4px 0;
}
.st-order-item .st-setting small {
  font-size: 12px;
  margin-top: 0;
}
.st-ui .st-order-item button {
  display: grid;
  place-items: center;
  background: none;
  border: 0;
  color: var(--st-muted);
  margin: 0;
  padding: 0;
  width: 27px;
  min-height: 34px;
}
.st-ui .st-order-item button:enabled:hover {
  color: var(--st-accent);
  background: var(--st-hover);
}
.st-ui .st-order-item button:disabled {
  opacity: 0.3;
}
.st-ui .st-order-item .st-grip:enabled {
  touch-action: none;
  cursor: grab;
  user-select: none;
}
.st-grip svg {
  stroke-width: 3.5;
}
.st-order-item.st-moving {
  background: var(--st-control);
}
.st-ui .st-order-item.st-moving button {
  cursor: grabbing;
}
.st-before {
  box-shadow: inset 0 3px var(--st-accent);
}
.st-after {
  box-shadow: inset 0 -3px var(--st-accent);
}
.st-order-status {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}
@media (max-width: 420px) {
  .st-step {
    flex-direction: column;
  }
  .st-ui .st-step button {
    min-height: 28px;
  }
  .st-order-item {
    gap: 4px;
  }
  .st-ui .st-order-item label.st-setting {
    gap: 6px;
    flex-wrap: nowrap;
  }
  .st-order-item .st-setting svg,
  .st-order-name svg {
    display: none;
  }
}
.st-order-item .st-drag-label {
  position: fixed;
  z-index: 10;
  pointer-events: none;
  max-width: calc(100vw - 16px);
  border: 1px solid var(--st-accent);
  border-radius: 7px;
  background: var(--st-surface);
  color: var(--st-ink);
  font-weight: 600;
  padding: 6px 12px;
  box-shadow: 0 5px 18px rgb(0 0 0 / 30%);
}
`;

  // src/api.js
  function fingerprint() {
    try {
      const next = JSON.parse(
        document.querySelector('script#__NEXT_DATA__[type="application/json"]').textContent
      );
      const cfg = next.props.currentSettings;
      if (!["movie4kEnabled", "series4kEnabled", "partialRequestsEnabled"].every(
        (k) => typeof cfg[k] === "boolean"
      ))
        return;
      const asset = document.querySelector('script[src*="/_next/"]')?.getAttribute("src");
      const base = (next.assetPrefix || asset?.split("/_next/")[0] || "").replace(
        /\/$/,
        ""
      );
      if (base && (!/^([/][\w-]+)+$/.test(base) || !location.pathname.startsWith(base + "/") && location.pathname !== base))
        return;
      return { base, cfg };
    } catch {
      return;
    }
  }
  function client(base, signal, expired) {
    const reads = /* @__PURE__ */ new Map(), queue = [], cool = /* @__PURE__ */ new Map();
    let active = 0;
    const pump = () => {
      while (active < 4 && queue.length) {
        active++;
        queue.shift()().finally(() => {
          active--;
          pump();
        });
      }
    };
    async function send(path, body, cancel) {
      const timer = new AbortController(), timeout = setTimeout(() => timer.abort(), 12e3);
      try {
        const headers = { Accept: "application/json" };
        if (body) {
          const cookies = document.cookie.split(/;\s*/).filter((s) => s.startsWith("XSRF-TOKEN="));
          if (cookies.length > 1) throw Error("csrf");
          if (cookies.length) {
            const v = decodeURIComponent(cookies[0].slice(11));
            if (!v || /[\r\n]/.test(v)) throw Error("csrf");
            headers["X-XSRF-TOKEN"] = v;
          }
          headers["Content-Type"] = "application/json";
        }
        const r = await fetch(base + "/api/v1/" + path, {
          method: body ? "POST" : "GET",
          mode: "same-origin",
          credentials: "same-origin",
          redirect: "error",
          cache: "no-store",
          headers,
          body: body ? JSON.stringify(body) : void 0,
          signal: AbortSignal.any([
            signal,
            timer.signal,
            ...cancel ? [cancel] : []
          ])
        });
        const data = await r.json().catch(() => null);
        signal.throwIfAborted();
        cancel?.throwIfAborted();
        if (loggedOut(r.status, data)) {
          if (body) return [r.status, data];
          expired();
          throw Error("auth");
        }
        if (body) return [r.status, data];
        if (!r.ok || !data || typeof data !== "object") {
          if (cool.size > 64) cool.clear();
          cool.set(path, Date.now() + (r.status === 429 ? 3e4 : 2e3));
          throw Error("read");
        }
        return data;
      } finally {
        clearTimeout(timeout);
      }
    }
    function get(path, cancel) {
      if (signal.aborted || cancel?.aborted || cool.get(path) > Date.now())
        return Promise.reject(Error("stopped"));
      if (!cancel && reads.has(path)) return reads.get(path);
      if (queue.length >= 32) return Promise.reject(Error("busy"));
      const p = new Promise((resolve, reject) => {
        queue.push(() => send(path, null, cancel).then(resolve, reject));
        pump();
      });
      if (!cancel) {
        reads.set(path, p);
        p.then(
          () => reads.delete(path),
          () => reads.delete(path)
        );
      }
      return p;
    }
    return {
      get,
      expired,
      post: (p) => send("request", p),
      async me() {
        const u = await get("auth/me");
        if (!valid(u.id) || !Number.isSafeInteger(u.permissions) || u.permissions < 0)
          throw Error("account");
        return { id: u.id, permissions: u.permissions };
      }
    };
  }

  // src/settings.js
  var groups = {
    Requests: {
      movies: ["One-click movies", false],
      tv: ["One-click TV", false],
      limit: ["Aired season limit", 5, 1, 50],
      review: ["Confirm every request", false],
      native: ["Native requests only", false]
    },
    Browse: {
      cards: ["Card tools and badges", true],
      filters: ["Loaded item filters", true],
      sticky: ["Sticky filters", false],
      copies: ["Copy tools", true],
      history: ["Remember searches on this device", false],
      spoilers: ["Mask images and summaries until revealed", false]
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
        "freshness"
      ].map((k) => [
        k,
        [k[0].toUpperCase() + k.slice(1), ["year", "availability"].includes(k)]
      ])
    ),
    Activity: {
      center: ["Request center", true],
      poll: ["Refresh open request center every minute", false],
      age: ["Attention after days", 7, 1, 365],
      operator: ["Operator tools when authorized", true]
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
      top: ["Return to top button", false]
    },
    Sidebar: {
      ...orderFields,
      ...nativeFields,
      menuIcons: ["Show sidebar icons", true],
      ...Object.fromEntries(
        Object.entries(sidebarTools).map(([label2, key2]) => [key2, [label2, true]])
      )
    },
    Shortcuts: {
      keys: ["Enable shortcuts outside editors", false],
      searchKey: ["Search", "/"],
      toolKey: ["Toolkit", "t"],
      filterKey: ["Filters", "f"],
      topKey: ["Top", "u"]
    }
  };
  var options = Object.entries(groups).flatMap(([, v]) => Object.entries(v));
  var defaults = Object.fromEntries(options.map(([k, v]) => [k, v[1]]));
  var validName = (n) => typeof n === "string" && /^[\p{L}\p{N} _-]{1,32}$/u.test(n) && n.trim() === n;
  function check(p) {
    if (!p || Object.keys(p).length !== options.length) throw Error("schema");
    for (const [k, [, d, a, b]] of options) {
      const v = p[k];
      if (typeof v !== typeof d || k.endsWith("Order") && !validOrder(k, v) || Array.isArray(a) && !a.includes(v) || typeof d === "number" && (!Number.isInteger(v) || v < a || v > b) || k.endsWith("Key") && !/^[a-z0-9/]$/.test(v))
        throw Error("value");
    }
    if (new Set(options.filter(([k]) => k.endsWith("Key")).map(([k]) => p[k])).size !== 4)
      throw Error("keys");
    return p;
  }
  function decode(raw) {
    if (new Blob([raw]).size > 65536) throw Error("size");
    const data = JSON.parse(raw);
    if (data?.version !== 1 || Object.keys(data).length !== 3 || !Array.isArray(data.profiles) || data.profiles.length > 12)
      throw Error("version");
    function upgrade(prefs) {
      if (prefs && typeof prefs === "object" && !Object.hasOwn(prefs, "popup")) {
        prefs.popup = false;
        if (prefs.accent === "Indigo") prefs.accent = "Seerr";
      }
      if (prefs && typeof prefs === "object" && !Object.keys(groups.Sidebar).some((k) => Object.hasOwn(prefs, k))) {
        for (const k of Object.keys(groups.Sidebar)) prefs[k] = defaults[k];
      }
      if (prefs && typeof prefs === "object" && !Object.keys(orderFields).some((k) => Object.hasOwn(prefs, k))) {
        for (const k of Object.keys(orderFields)) prefs[k] = defaults[k];
      }
      if (prefs && typeof prefs === "object" && !Object.keys(nativeFields).some((k) => Object.hasOwn(prefs, k))) {
        for (const k of Object.keys(nativeFields)) prefs[k] = defaults[k];
      }
      check(prefs);
    }
    upgrade(data.prefs);
    const names = /* @__PURE__ */ new Set();
    for (const row of data.profiles) {
      if (!Array.isArray(row) || row.length !== 2 || !validName(row[0]) || names.has(row[0]))
        throw Error("profile");
      names.add(row[0]);
      upgrade(row[1]);
    }
    return data;
  }
  var fresh = () => ({
    version: 1,
    prefs: { ...defaults },
    profiles: []
  });
  var descriptions = {
    Requests: "Choose what happens when you press Request on a poster.",
    Browse: "Choose which controls appear while browsing Seerr.",
    Badges: "Show these details below posters when Seerr provides them.",
    Activity: "Follow your requests and choose when to check for changes.",
    Appearance: "Adjust poster spacing, readability and motion.",
    Sidebar: "Switch individual links on or off in either list. Enable custom order to rearrange them with the handles or arrows.",
    Shortcuts: "Use a different lowercase letter, number or / for each shortcut. Shortcuts stay off while typing.",
    Profiles: "Save a set of preferences or transfer it to another browser.",
    Tools: "Open a task without changing your preferences.",
    Help: "Check compatibility or temporarily return to Seerr\u2019s own controls."
  };
  var tips = {
    menuIcons: "Turn off for text-only toolkit shortcuts.",
    menuRequests: "Requires Request center.",
    menuDetails: "On movie, series and collection pages.",
    menuFilters: "When loaded item filters are available.",
    menuQueue: "Requires operator tools and Request center.",
    menuLinks: "Requires operator tools.",
    accent: "Seerr follows the site theme. Choose a color to override it for the toolkit.",
    popup: "Leave off to open settings and tools as pages inside Seerr.",
    movies: "Send a Standard movie request without opening Seerr\u2019s dialog.",
    tv: "Request missing aired seasons, up to the limit below.",
    limit: "For longer series, open Seerr\u2019s season picker instead.",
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
    width: "Use 0 to keep Seerr\u2019s poster size."
  };
  var titles = {
    Browse: "Browsing",
    Badges: "Card badges",
    Shortcuts: "Keyboard shortcuts",
    Help: "Help & recovery"
  };
  var caption = (k) => titles[k] || k;
  var describe = (k, v) => options.find(([name]) => name === k)[1][0] + " \u2192 " + (typeof v === "boolean" ? v ? "On" : "Off" : v);
  function settings(c, actions, category) {
    let draft = structuredClone(c.data), selected = category;
    const host = c.panel("Toolkit Settings", category);
    host.className = "st-settings";
    const side = el("nav", { "aria-label": "Toolkit categories" }), body = el("div", { class: "st-page" }), summary = el("span", { role: "status" }), footer = el("footer"), tabs = /* @__PURE__ */ new Map();
    const mobile = el("select", {
      "aria-label": "Settings category",
      onchange: () => choose(mobile.value)
    });
    const search = el("input", {
      type: "search",
      placeholder: "Find a setting\u2026",
      "aria-label": "Find a setting",
      oninput: render
    });
    const changed = () => JSON.stringify(draft) !== JSON.stringify(c.data);
    const confirmLeave = () => !changed() || confirm("Discard your unsaved settings and continue?");
    c.confirmLeave = confirmLeave;
    c.panelSignal.addEventListener(
      "abort",
      () => {
        c.confirmLeave = null;
      },
      { once: true }
    );
    const save = btn(
      "Save settings",
      () => {
        try {
          c.save(decode(JSON.stringify(draft)));
        } catch {
          c.toast(
            "Check the value ranges and choose four different shortcut keys."
          );
        }
      },
      true
    );
    const cancel = btn("Cancel", c.close);
    function update() {
      const dirty = changed();
      summary.textContent = dirty ? "Unsaved changes" : "Saved on this device";
      save.disabled = !dirty;
      footer.hidden = !dirty && ["Tools", "Help"].includes(selected) && !search.value;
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
      const p = draft.prefs, q = search.value.trim().toLowerCase();
      for (const [k, b] of tabs)
        b.setAttribute("aria-current", String(k === selected && !q));
      mobile.value = selected;
      body.replaceChildren(
        el("h2", {}, q ? "Search results" : caption(selected)),
        para(
          q ? "Matching settings across all categories." : descriptions[selected]
        )
      );
      if (!q && selected === "Requests" && document.getElementById("seerr-no-confirm-request-style"))
        body.append(
          para(
            "Seerr No-Confirm Request is active. Disable it and reload before using toolkit requests."
          )
        );
      body.scrollTop = 0;
      if (!q && actions[selected]) {
        for (const [label2, tip, run] of actions[selected])
          body.append(
            action(label2, tip, () => {
              if (confirmLeave()) run();
            })
          );
        if (selected === "Help")
          body.append(
            para(
              "Seerr Toolkit 0.1.0 \xB7 Seerr " + c.version
            )
          );
      } else if (!q && selected === "Profiles") profiles();
      else {
        let hits = 0;
        for (const [title, fields] of Object.entries(groups)) {
          if (!q && selected !== title) continue;
          const section = el("div", { class: "st-options" });
          if (title === "Sidebar") section.classList.add("st-sidebar-options");
          const labels2 = title === "Sidebar" ? nativeLabels(c.base) : null;
          for (const [k, [titleText, , a, b]] of Object.entries(fields)) {
            const label2 = Object.hasOwn(nativeFields, k) ? labels2.get(k.slice(4)) : titleText;
            if (!label2) continue;
            if (k.endsWith("Order")) continue;
            if (["menuQueue", "menuLinks"].includes(k) && !can(c.user, 16))
              continue;
            if (q && !(caption(title) + " " + label2 + " " + (tips[k] || "")).toLowerCase().includes(q))
              continue;
            const row = field(
              label2,
              p[k],
              (value) => {
                p[k] = value;
                update();
                sync();
              },
              Array.isArray(a) ? a : null
            ), input = row.querySelector("input,select");
            if (input.type === "number") {
              input.min = a;
              input.max = b;
            }
            if (k.endsWith("Key")) input.maxLength = 1;
            const tip = [tips[k], b ? "Range " + a + "\u2013" + b + "." : ""].filter(Boolean).join(" ");
            row.className = "st-setting";
            row.dataset.option = k;
            row.replaceChildren(
              el(
                "span",
                {},
                el("strong", {}, label2),
                tip && el("small", {}, tip)
              ),
              input
            );
            if (title === "Sidebar" && sidebarTools[label2])
              row.prepend(icon(label2, 20));
            section.append(row);
            hits++;
          }
          if (!section.children.length) continue;
          if (!q && title === "Sidebar")
            sidebarEditor(section, labels2, p, icon, update);
          if (q) body.append(el("h3", {}, caption(title)));
          body.append(section);
          if (!q) {
            if (title === "Requests")
              body.append(
                para(
                  "Shift + click opens Seerr\u2019s options. It cannot cancel a request already sent."
                )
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
            para("No settings found. Try \u201Cmovies\u201D, \u201Cposter\u201D or \u201Chistory\u201D.")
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
        poll: !draft.prefs.center
      };
      for (const row of body.querySelectorAll("[data-option]"))
        row.lastChild.disabled = !!disabled[row.dataset.option];
    }
    function profiles() {
      const name = el("input", {
        placeholder: "Profile name",
        maxLength: 32,
        "aria-label": "Profile name"
      });
      body.append(
        el("h3", {}, "Saved profiles"),
        box(
          name,
          btn("Store draft", () => {
            const n = name.value.trim();
            if (!validName(n) || draft.profiles.length >= 12 || draft.profiles.some(([s]) => s === n))
              return c.toast(
                "Choose a unique name of up to 32 characters. Maximum 12 profiles."
              );
            draft.profiles.push([n, { ...draft.prefs }]);
            render();
          })
        )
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
            })
          )
        );
      const area = el("textarea", {
        "aria-label": "Settings JSON",
        placeholder: "Paste exported settings here",
        maxLength: 65537
      });
      body.append(
        el("h3", {}, "Import or export"),
        para(
          "Only preferences and profile names are included. Review imports before saving. Maximum 64 KiB."
        ),
        area,
        box(
          btn("Export draft", () => {
            area.value = JSON.stringify(draft);
            area.select();
          }),
          btn("Review import", () => {
            try {
              const next = decode(area.value), diff = Object.keys(defaults).filter((k) => next.prefs[k] !== draft.prefs[k]).map((k) => describe(k, next.prefs[k]));
              if (confirm(
                "Replace draft? " + (diff.join(", ") || "Same preferences") + " \xB7 Profiles: " + next.profiles.map(([n]) => n).join(", ")
              )) {
                draft = next;
                render();
              }
            } catch {
              c.toast("Invalid settings \xB7 draft unchanged");
            }
          })
        ),
        btn("Reset all", () => {
          if (confirm("Reset all preferences and profiles?")) {
            draft = fresh();
            render();
          }
        })
      );
    }
    render();
  }

  // src/requests.js
  var cardSelector = '[data-testid="title-card"]';
  function target(button, base) {
    if (!button || button.disabled) return;
    const card = button.closest(cardSelector), wrap = button.parentElement, a = wrap?.previousElementSibling;
    if (!card || wrap.tagName !== "DIV" || a?.tagName !== "A" || !card.contains(a) || wrap.querySelectorAll("button").length !== 1)
      return;
    const d = identify(a.getAttribute("href"), base);
    if (d && d.mediaType !== "collection")
      return {
        ...d,
        title: card.querySelector('[data-testid="title-card-title"]')?.textContent || key(d),
        button
      };
  }
  var legacy = () => !!document.getElementById("seerr-no-confirm-request-style");
  function requests(c) {
    const busy = /* @__PURE__ */ new Map(), pass = /* @__PURE__ */ new WeakSet();
    function native(d) {
      if (!d.button || legacy())
        return c.toast("Use Seerr\u2019s native request options");
      const b = [
        d.button,
        ...document.querySelectorAll(cardSelector + " button")
      ].find((b2) => b2.isConnected && key(target(b2, c.base) || {}) === key(d));
      if (!b) return c.toast("Card changed \xB7 use native options");
      pass.add(b);
      try {
        b.click();
      } finally {
        pass.delete(b);
      }
    }
    c.submit = async (d, k = false, selection = null, reviewed = false) => {
      const id = key(d), lock = id + ":" + k, kind = d.mediaType;
      if (c.signal.aborted || legacy() || c.p.native || !permitted(c.user, kind, k, c.cfg))
        return c.toast("Use native options \xB7 request handler unavailable");
      if (busy.has(lock) || c.outcomes.has(lock))
        return c.toast(
          c.outcomes.get(lock) || quality(k) + " \xB7 " + (d.title || d.name || id) + " \xB7 Checking\u2026",
          lock
        );
      const last = c.local("uncertain", []);
      if (last.includes(lock))
        return c.toast("Uncertain \xB7 refresh title and check My Requests");
      const ctrl = new AbortController();
      if (!d.button && !reviewed)
        c.panelSignal?.addEventListener("abort", () => ctrl.abort(), {
          once: true
        });
      busy.set(lock, ctrl);
      const cancelled = () => ctrl.signal.aborted || c.signal.aborted || busy.get(lock) !== ctrl;
      let sent = false;
      try {
        const p = { mediaId: d.id, mediaType: kind, is4k: k };
        if (kind === "tv") {
          const current = await c.details(d, ctrl.signal);
          if (cancelled()) return;
          const rows = grid(current, k), eligible = rows.filter((s) => s.eligible), missing = rows.filter((s) => s.state === "Missing").map((s) => s.n);
          if (selection) {
            if (!selection.length || selection.some((n) => !missing.includes(n)) || selection.join() !== d.reviewedNumbers) {
              c.toast("Season availability changed \xB7 review again");
              return c.preview(d, k);
            }
            p.seasons = selection;
          } else {
            if (!eligible.length || eligible.length > c.p.limit || rows.some((s) => s.ambiguous) || !missing.length)
              return native(d);
            p.seasons = missing;
          }
        }
        if (cancelled()) return;
        const label2 = quality(k) + " \xB7 " + (d.title || d.name || id) + (p.seasons ? " \xB7 Seasons " + p.seasons.join(", ") : "");
        if (!reviewed && (c.p.review || k || !d.button)) {
          const host = c.panel("Review request");
          host.append(
            para(label2),
            box(
              btn(
                "Submit " + quality(k),
                () => {
                  c.close();
                  c.submit(
                    { ...d, reviewedNumbers: p.seasons?.join() },
                    k,
                    p.seasons,
                    true
                  );
                },
                true
              ),
              btn("Cancel", c.close)
            )
          );
          return;
        }
        if (!await c.verify() || cancelled() || legacy()) return;
        if (k && !permitted(c.user, kind, k, await c.api.get("settings/public")))
          return c.toast("4K unavailable \xB7 nothing sent");
        if (cancelled() || legacy()) return;
        if (d.button && !reviewed && (!d.button.isConnected || key(target(d.button, c.base) || {}) !== id)) {
          c.toast("Card changed \xB7 nothing sent");
          return;
        }
        if (c.local("uncertain", []).length >= 128)
          return c.toast("Resolve uncertain requests before continuing");
        if (!c.put("uncertain", [.../* @__PURE__ */ new Set([...c.local("uncertain", []), lock])]))
          return;
        sent = true;
        busy.set(lock, null);
        c.toast(label2 + " \xB7 Requesting\u2026", lock);
        c.outcomes.set(lock, "Requesting\u2026");
        c.sync();
        let answer;
        try {
          answer = result(...await c.api.post(p), p);
        } catch {
          answer = "Uncertain \xB7 check My Requests before trying again";
        }
        if (c.signal.aborted) return;
        if (!answer.startsWith("Uncertain")) c.resolve(lock);
        if (c.outcomes.size > 200)
          c.outcomes.delete(c.outcomes.keys().next().value);
        if (answer === "Signed out") {
          c.api.expired();
          return;
        }
        if (/^(Denied|Rate|Signed)/.test(answer)) c.outcomes.delete(lock);
        else c.outcomes.set(lock, answer);
        c.toast(label2 + " \xB7 " + answer, lock);
        c.sync();
      } catch {
        if (!cancelled() && !sent) {
          if (kind === "tv" && d.button && !reviewed) native(d);
          else c.toast("Could not verify request \xB7 nothing sent");
        }
      } finally {
        if (busy.get(lock) === ctrl || sent) busy.delete(lock);
      }
    };
    c.resolve = (lock) => c.put(
      "uncertain",
      c.local("uncertain", []).filter((x) => x !== lock)
    );
    c.on(
      document,
      "click",
      (e) => {
        if (e.button !== 0 || c.p.native || legacy() || !(e.target instanceof Element))
          return;
        const b = e.target.closest("button"), d = target(b, c.base);
        if (!d || pass.has(b) || !(d.mediaType === "movie" ? c.p.movies : c.p.tv) || !permitted(c.user, d.mediaType, false, c.cfg))
          return;
        const lock = key(d) + ":false";
        if (e.shiftKey || e.ctrlKey || e.altKey || e.metaKey) {
          busy.get(lock)?.abort();
          if (busy.get(lock)) busy.delete(lock);
          return;
        }
        e.preventDefault();
        e.stopImmediatePropagation();
        c.submit(d);
      },
      true
    );
  }

  // src/browse.js
  var filters = {
    type: ["", "movie", "tv", "collection"],
    min: "",
    max: "",
    genre: "",
    language: "",
    rating: "",
    release: ["", "Released", "Future"],
    availability: [
      "",
      "Available",
      "Processing",
      "Partial",
      "Missing",
      "Pending",
      "Unknown"
    ],
    request: ["", "Requested", "None", "Unknown"],
    quality: ["", "Standard", "4K"],
    sort: ["", "title", "date", "rating", "availability"],
    hideAvailable: false,
    hideRequested: false,
    onlyMissing: false,
    unknown: false,
    dim: false,
    duplicates: false
  };
  var labels = {
    min: "Year from",
    max: "Year to",
    rating: "Minimum TMDB rating",
    onlyMissing: "Missing or partial",
    unknown: "Only unknown availability",
    dim: "Dim excluded",
    duplicates: "Suppress duplicates",
    genre: "Genre name or ID"
  };
  var label = (k) => labels[k] || k[0].toUpperCase() + k.slice(1).replace(/[A-Z]/g, (s) => " " + s.toLowerCase());
  var clean = (n) => {
    for (const k of ["stHide", "stDim", "stCard", "stSection", "stReveal"])
      delete n.dataset[k];
    n.style.removeProperty("--st-order");
  };
  function browse(c) {
    const cache = /* @__PURE__ */ new Map(), posters = /* @__PURE__ */ new Map(), nodes = /* @__PURE__ */ new Map(), touched = /* @__PURE__ */ new Set(), p = c.p;
    const route = location.pathname.slice(c.base.length);
    const view = /^\/discover\/(movies|tv|trending|watchlist)/.exec(route)?.[0] || route.split("/")[1] || "home", store = "filters:" + view;
    let x = p.filters && !identify(location.pathname, c.base) ? c.local(store, {}) : {}, visible = [], frame, bar, counts, chips, sections = [];
    const detail = identify(location.pathname, c.base);
    if (detail) {
      c.currentTitle = detail;
      c.dock.prepend(btn("Title details", () => c.preview(detail), true));
    }
    c.remember = (d) => {
      if (!valid(d.id) || d.posterPath != null && typeof d.posterPath !== "string" || !["movie", "tv", "collection"].includes(d.mediaType))
        return;
      const id = key(d);
      if (!d.at) d.at = (/* @__PURE__ */ new Date()).toLocaleTimeString();
      if (cache.size >= 600 && !cache.has(id)) {
        const first = cache.keys().next().value;
        cache.delete(first);
        for (const [s, v] of posters) if (v === first) posters.delete(s);
      }
      cache.set(id, d);
      if (posters.size >= 900) posters.clear();
      if (d.posterPath) {
        const s = d.posterPath.split("/").pop();
        posters.set(s, posters.has(s) && posters.get(s) !== id ? null : id);
      }
    };
    c.cache = cache;
    const original = XMLHttpRequest.prototype.open;
    function open(method, url, ...args) {
      const r = original.call(this, method, url, ...args);
      try {
        const u = new URL(url, location.href), prefix = c.base + "/api/v1/";
        if (u.origin === location.origin && u.pathname.startsWith(prefix)) {
          const path = u.pathname.slice(prefix.length);
          if (/^auth\/(logout|local|plex|jellyfin)/.test(path)) {
            this.addEventListener(
              "loadend",
              () => {
                if (!c.signal.aborted) c.restart();
              },
              { once: true, signal: c.signal }
            );
          } else if (method.toUpperCase() === "GET" && /^(discover\/|search$|watchlist|user\/\d+\/watchlist)/.test(path))
            this.addEventListener(
              "load",
              () => {
                if (c.signal.aborted || this.status !== 200) return;
                try {
                  const data = this.responseType === "json" ? this.response : JSON.parse(this.responseText);
                  for (const d of (data.results || []).slice(0, 200))
                    c.remember({ ...d, verified: true });
                  c.sync();
                } catch {
                  c.error("List metadata");
                }
              },
              { once: true, signal: c.signal }
            );
        }
      } catch {
        c.error("List adapter");
      }
      return r;
    }
    XMLHttpRequest.prototype.open = open;
    async function reloadLists(e) {
      const button = e.currentTarget;
      button.disabled = true;
      try {
        if (!await c.verify()) return;
        const prefix = c.base + "/api/v1/", paths2 = /* @__PURE__ */ new Set();
        for (const entry of performance.getEntriesByType("resource").reverse()) {
          if (!["fetch", "xmlhttprequest"].includes(entry.initiatorType))
            continue;
          const url = new URL(entry.name);
          if (url.origin !== location.origin || !url.pathname.startsWith(prefix))
            continue;
          const path = url.pathname.slice(prefix.length);
          if (!/^(?:search|discover\/(?:trending|watchlist|(?:movies|tv)(?:\/(?:upcoming|(?:genre|studio|network)\/\d+|language\/[a-z-]+))?))$/.test(
            path
          ))
            continue;
          if (path === "search" && (route !== "/search" || url.searchParams.get("query") !== new URL(location.href).searchParams.get("query")))
            continue;
          if ([...url.searchParams.keys()].some(
            (k) => !/^(page|language|query|sortBy|genre|region|originalLanguage|primaryReleaseDateGte|firstAirDateGte)$/.test(
              k
            )
          ))
            continue;
          paths2.add(path + url.search);
          if (paths2.size === 8) break;
        }
        if (!paths2.size)
          return c.toast(
            "No supported list requests found \xB7 open Details on a card"
          );
        const lists2 = await Promise.allSettled(
          [...paths2].map((path) => c.api.get(path))
        );
        if (!await c.verify()) return;
        let loaded = 0;
        for (const r of lists2)
          if (Array.isArray(r.value?.results)) {
            for (const d of r.value.results.slice(0, 200))
              c.remember({
                ...d,
                verified: true,
                at: (/* @__PURE__ */ new Date()).toLocaleTimeString()
              });
            loaded++;
          }
        c.sync();
        c.toast(loaded + " of " + paths2.size + " recent lists refreshed");
      } catch {
        c.toast("List metadata unavailable");
      } finally {
        button.disabled = false;
      }
    }
    function read(card) {
      const a = card.querySelector("a[href]"), img = card.querySelector("img"), src = img?.getAttribute("src") || "";
      const d = identify(a?.getAttribute("href"), c.base);
      let poster;
      try {
        poster = decodeURIComponent(src).split(/[?#]/)[0].split("/").pop();
        if (src.includes("url="))
          poster = new URL(src, location.href).searchParams.get("url")?.split("/").pop();
      } catch {
        poster = null;
      }
      const old = nodes.get(card), saved = d ? cache.get(key(d)) : cache.get(posters.get(poster));
      const title = card.querySelector('[data-testid="title-card-title"]');
      if (d)
        return {
          ...d,
          ...saved,
          title: title?.textContent || saved?.title || saved?.name || key(d),
          year: title?.previousElementSibling?.textContent
        };
      if (a) return null;
      if (saved) return { ...saved, indirect: true };
      if (src && old?.src === src && old.d && old.linkSeen)
        return { ...old.d, ...cache.get(key(old.d)), indirect: true };
      return null;
    }
    function scan() {
      c.mountMenu();
      frame = 0;
      sections = findSections();
      arrange();
      const hidden = new Set(c.local("hidden", []).map(key)), seen = /* @__PURE__ */ new Set(), items = [];
      for (const [card, o] of nodes)
        if (!card.isConnected) {
          clean(o.owner);
          clean(card);
          o.tools?.remove();
          nodes.delete(card);
        }
      for (const card of document.querySelectorAll(cardSelector)) {
        let d, f;
        try {
          d = read(card);
          if (d) f = facts(d);
        } catch {
          d = null;
          c.error("Card metadata");
        }
        f ??= { availability: "Unknown", request: "Unknown" };
        const id = d && key(d);
        const outcome = c.outcomes.get(id + ":false");
        if (outcome) f.request = outcome;
        const excluded = !matches(f, x) || x.duplicates && id && seen.has(id);
        const hide = hidden.has(id) || !!(excluded && !x.dim);
        if (id) seen.add(id);
        const owner = card.parentElement?.children.length === 1 && card.parentElement.matches("li,div") && !card.parentElement.matches("main,#root,#__next") ? card.parentElement : card;
        const prior = nodes.get(card);
        if (prior && prior.owner !== owner) clean(prior.owner);
        owner.toggleAttribute("data-st-hide", hide);
        owner.toggleAttribute("data-st-dim", !!(excluded && x.dim));
        card.dataset.stCard = "";
        const badges = Object.keys(f).filter((k) => p[k] && f[k] != null && f[k] !== "Unknown").map(
          (k) => k === "rating" ? "TMDB " + f[k] : k === "availability" && f[k] !== "Unknown" ? "Standard " + f[k] : f[k]
        );
        if (p.freshness && d?.at) badges.push("Seerr " + d.at);
        const text = [...new Set([...badges, outcome].filter(Boolean))].join(
          " \xB7 "
        ), sig = JSON.stringify([id, text, d?.title, d?.indirect]);
        let tools = prior?.tools;
        if (prior?.sig !== sig || !tools?.isConnected) {
          tools?.remove();
          tools = null;
          if (d && p.cards) {
            tools = box(
              btn("Details", () => c.preview(d)),
              el("span", {}, text)
            );
            tools.firstChild.title = "Details \xB7 " + (d.title || d.name || id);
            tools.className = "st-ui st-card";
            tools.dataset.stOwned = "";
            card.append(tools);
          }
        }
        nodes.set(card, {
          sig,
          tools,
          d,
          owner,
          linkSeen: !!d && (!d.indirect || prior?.linkSeen && key(prior.d) === id),
          src: card.querySelector("img")?.getAttribute("src")
        });
        items.push({
          d,
          owner,
          f,
          title: d?.title || d?.name || "",
          included: !excluded && !hide
        });
      }
      if (x.sort)
        items.sort(
          (a, b) => String(a[x.sort] || a.f[x.sort] || "~").localeCompare(
            String(b[x.sort] || b.f[x.sort] || "~"),
            void 0,
            { numeric: true }
          )
        );
      for (const n of document.querySelectorAll("[data-st-sort]"))
        delete n.dataset.stSort;
      items.forEach(({ owner }, i) => {
        if (x.sort && owner.parentElement.closest('[data-testid="media-slider"]'))
          owner.parentElement.dataset.stSort = "";
        if (x.sort) owner.style.setProperty("--st-order", String(i));
        else owner.style.removeProperty("--st-order");
      });
      visible = items.filter(
        (i) => i.included && i.d && !i.owner.closest('[data-st-section="hidden"]')
      );
      if (counts)
        counts.textContent = items.filter((v) => v.included).length + " / " + items.length + " loaded \xB7 " + items.filter((v) => v.f.availability === "Unknown").length + " with unknown availability";
      if (bar && !bar.isConnected && items.length) {
        const root3 = document.querySelector("main") || document.querySelector("#__next") || document.body;
        root3.prepend(bar);
        c.mountMenu();
      }
    }
    c.sync = () => {
      if (!frame && !c.signal.aborted)
        frame = requestAnimationFrame(() => {
          try {
            scan();
          } catch {
            frame = 0;
            c.error("Cards");
          }
        });
    };
    function apply() {
      if (Object.keys(x).length || Object.keys(c.local(store, {})).length)
        c.put(store, x);
      chips.replaceChildren(
        ...Object.keys(x).filter((k) => x[k]).map(
          (k) => btn(label(k) + " " + (x[k] === true ? "" : x[k]) + " \xD7", () => {
            delete x[k];
            draw();
          })
        )
      );
      c.sync();
    }
    const body = el("div", { class: "st-filter-fields" });
    function draw() {
      body.replaceChildren();
      for (const [k, v] of Object.entries(filters))
        body.append(
          field(
            label(k),
            x[k] ?? (Array.isArray(v) ? "" : v),
            (a) => {
              x[k] = a;
              apply();
            },
            Array.isArray(v) ? v : null
          )
        );
      const presets = c.local("presets", []), name = el("input", {
        placeholder: "Preset name",
        maxLength: 32,
        "aria-label": "Preset name"
      });
      body.append(
        box(
          btn("Clear filters", () => {
            x = {};
            draw();
          }),
          btn("Refresh recent lists", reloadLists),
          btn("Random preview", () => {
            if (visible.length)
              c.preview(visible[Math.floor(Math.random() * visible.length)].d);
            else c.toast("No identified matches");
          })
        ),
        box(
          name,
          btn("Save preset", () => {
            if (!name.value.trim()) return c.toast("Enter a name");
            c.put(
              "presets",
              [
                [name.value.trim(), x],
                ...presets.filter(([n]) => n !== name.value.trim())
              ].slice(0, 12)
            );
            draw();
          })
        )
      );
      for (const [n, v] of presets)
        body.lastChild.append(
          btn("Apply " + n, () => {
            x = structuredClone(v);
            draw();
          })
        );
      apply();
    }
    if (p.filters && !detail) {
      counts = el("span");
      chips = box();
      bar = el(
        "details",
        { class: "st-ui st-bar", "data-st-owned": "" },
        el("summary", {}, "Filters ", counts),
        para(
          "Only loaded titles are included. Refresh recent lists to fill in missing details. Sorting applies within each row."
        ),
        chips,
        body
      );
      if (p.sticky) bar.classList.add("st-sticky");
      draw();
    }
    c.filters = () => {
      if (bar?.isConnected) {
        c.close();
        bar.open = !bar.open;
        bar.scrollIntoView({ block: "nearest" });
        bar.firstChild.focus();
      } else c.toast("No filterable cards here");
    };
    function findSections() {
      return [...document.querySelectorAll("main section,.slider-header")].map((n) => n.closest("section") || n.parentElement).filter(
        (n, i, a) => a.indexOf(n) === i && n.querySelector(cardSelector) && !n.matches("main,body")
      );
    }
    c.sections = () => {
      const h = c.panel("Sections"), prefs = c.local("sections:" + view, {});
      sections = findSections();
      if (!sections.length)
        h.append(para("No independently adjustable sections found."));
      sections.forEach((s, i) => {
        const title = s.querySelector("h2,h3,.slider-title,.slider-header")?.textContent || "Section " + (i + 1);
        const set = (v) => {
          prefs[i] = v;
          c.put("sections:" + view, prefs);
          arrange();
          c.sync();
        };
        h.append(
          box(
            field(
              "Hide " + title,
              prefs[i] === "hidden",
              (v) => set(v ? "hidden" : i)
            ),
            field(
              "Position",
              typeof prefs[i] === "number" ? prefs[i] : i,
              (v) => set(v)
            )
          )
        );
      });
      h.append(
        btn("Restore sections", () => {
          c.put("sections:" + view, {});
          arrange();
          c.close();
        })
      );
    };
    function arrange() {
      const prefs = c.local("sections:" + view, {});
      for (const s of touched) {
        clean(s);
        if (s.parentElement) delete s.parentElement.dataset.stStack;
      }
      touched.clear();
      if (!Object.keys(prefs).length) return;
      for (const [i, s] of sections.entries()) {
        touched.add(s);
        s.dataset.stSection = prefs[i] === "hidden" ? "hidden" : "show";
        s.style.setProperty(
          "--st-order",
          String(Number.isInteger(prefs[i]) ? prefs[i] : i)
        );
        if (["block", "flow-root"].includes(
          getComputedStyle(s.parentElement).display
        ))
          s.parentElement.dataset.stStack = "";
      }
    }
    if (p.spoilers) {
      const reveal = btn("Reveal spoilers", () => {
        document.body.toggleAttribute("data-st-mask");
        reveal.textContent = document.body.hasAttribute("data-st-mask") ? "Reveal spoilers" : "Mask spoilers";
      });
      c.dock.prepend(reveal);
      document.body.dataset.stMask = "";
    }
    const observer = new MutationObserver((ms) => {
      if (ms.some(
        (m) => !m.target.closest?.("[data-st-owned],.st-ui") && !(m.type === "childList" && [...m.addedNodes, ...m.removedNodes].every(
          (n) => n.nodeType === 1 && n.hasAttribute("data-st-owned")
        ))
      ))
        c.sync();
    });
    observer.observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["href", "src"]
    });
    c.signal.addEventListener("abort", () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      if (XMLHttpRequest.prototype.open === open)
        XMLHttpRequest.prototype.open = original;
      for (const [card, { owner, tools }] of nodes) {
        clean(card);
        clean(owner);
        tools?.remove();
      }
      for (const s of touched) clean(s);
      for (const n of document.querySelectorAll("[data-st-sort]"))
        delete n.dataset.stSort;
      for (const n of document.querySelectorAll("[data-st-stack]"))
        delete n.dataset.stStack;
      delete document.body.dataset.stMask;
      bar?.remove();
    });
    c.sync();
  }
  function lists(c) {
    c.listButton = (d, n) => {
      const has = c.local(n, []).some((v) => key(v) === key(d));
      return btn(
        n === "hidden" ? has ? "Unhide" : "Hide locally" : has ? "Remove from shortlist" : "Shortlist",
        (e) => {
          const next = c.listButton, list = c.local(n, []);
          if (c.put(
            n,
            has ? list.filter((v) => key(v) !== key(d)) : [
              {
                id: d.id,
                mediaType: d.mediaType,
                title: d.title || d.name || key(d)
              },
              ...list
            ].slice(0, 200)
          )) {
            e.currentTarget.replaceWith(next(d, n));
            c.sync();
          }
        }
      );
    };
    c.library = () => {
      const h = c.panel("Local lists");
      for (const n of ["shortlist", "hidden"]) {
        const items = c.local(n, []);
        h.append(el("h3", {}, n === "hidden" ? "Hidden" : "Shortlist"));
        if (!items.length) h.append(para("No titles yet"));
        for (const d of items)
          h.append(
            box(
              btn(d.title, () => c.preview(d)),
              c.listButton(d, n)
            )
          );
      }
    };
    c.search = () => {
      const h = c.panel("Quick search"), q = el("input", {
        type: "search",
        "aria-label": "Search Seerr",
        placeholder: "Search Seerr"
      });
      const recent = c.local("history", []);
      const run = () => {
        const term = q.value.trim().slice(0, 160);
        if (!term) return;
        if (c.p.history)
          c.put(
            "history",
            [term, ...recent.filter((s) => s !== term)].slice(0, 10)
          );
        location.assign(c.base + "/search?query=" + encodeURIComponent(term));
      };
      q.addEventListener("keydown", (e) => {
        if (e.key === "Enter" && !e.isComposing) run();
      });
      h.append(
        box(q, btn("Search", run, true)),
        box(
          link("Discover", c.base + "/"),
          link("Requests", c.base + "/requests"),
          btn("Local lists", c.library)
        )
      );
      if (c.p.history)
        for (const term of recent)
          h.append(
            btn(term, () => {
              q.value = term;
              q.focus();
            })
          );
      h.append(
        btn("Clear history", () => {
          c.put("history", []);
          c.search();
        })
      );
      q.focus();
    };
  }

  // src/details.js
  function detailViews(c) {
    c.details = async (d, signal) => {
      if (!valid(d?.id) || !["tv", "movie", "collection"].includes(d.mediaType))
        throw Error("identity");
      const data = await c.api.get(d.mediaType + "/" + d.id, signal);
      if (data.id !== d.id || data.mediaInfo?.tmdbId != null && data.mediaInfo.tmdbId !== d.id || data.mediaInfo?.mediaType && data.mediaInfo.mediaType !== d.mediaType)
        throw Error("identity");
      return {
        ...data,
        mediaType: d.mediaType,
        verified: true,
        at: (/* @__PURE__ */ new Date()).toLocaleTimeString()
      };
    };
    c.preview = async (d, k = false) => {
      const host = c.panel("Title details", d);
      const signal = c.panelSignal;
      host.append(para("Checking Seerr\u2026"));
      try {
        if (!await c.verify() || signal.aborted) return;
        const data = await c.details(d, signal);
        if (!host.isConnected || !await c.verify() || !host.isConnected) return;
        c.remember(data);
        c.sync();
        const m = data.mediaInfo, title = data.title || data.name || key(d), f = facts(data), path = c.base + "/" + d.mediaType + "/" + d.id;
        host.replaceChildren(
          el("h2", {}, title),
          box(
            link("Open title", path),
            btn("Refresh", () => c.preview(d, k))
          ),
          para("Seerr \xB7 " + data.at)
        );
        if (d.mediaType === "collection") return collection(c, host, data);
        const link4 = permitted(c.user, d.mediaType, true, c.cfg);
        host.append(
          para(
            [
              f.type === "tv" ? "TV" : f.type === "movie" ? "Movie" : f.type,
              f.date,
              f.language,
              f.runtime,
              f.genre,
              f.rating != null ? "TMDB " + f.rating + "/10" : null
            ].filter(Boolean).join(" \xB7 ")
          )
        );
        const formats = el("div", { class: "st-formats" });
        host.append(formats);
        for (const high of [false, true]) {
          const status = m?.[high ? "status4k" : "status"], url = safeUrl(m?.[high ? "mediaUrl4k" : "mediaUrl"]);
          const requests2 = m?.requests?.filter((r) => r.is4k === high) || [];
          if (high && !link4 && !url && !requests2.length && (!status || status === 1) && !m?.downloadStatus4k?.length)
            continue;
          const jobs = m?.[high ? "downloadStatus4k" : "downloadStatus"];
          const block = el(
            "fieldset",
            {},
            el("legend", {}, quality(high)),
            para("Library \xB7 " + (media[status] || "Unknown")),
            para(
              "Request \xB7 " + (requests2.map((r) => states[r.status]).join(", ") || "Unknown")
            ),
            para(
              "Playback \xB7 " + (status === 5 ? "Library available, playability untested" : "Unknown")
            )
          );
          if (url) block.append(link("Open library item", url, true));
          if (c.admin) {
            block.append(
              para(
                "External service item \xB7 " + (m?.[high ? "externalServiceId4k" : "externalServiceId"] ?? "Unknown")
              )
            );
            block.append(
              para(
                "Seerr transfer status \xB7 " + (jobs?.map(
                  (j) => [
                    j.status,
                    Number.isFinite(j.sizeLeft) && j.size > 0 ? Math.round((1 - j.sizeLeft / j.size) * 100) + "%" : ""
                  ].join(" ")
                ).join(", ") || "Unknown")
              )
            );
            for (const r of requests2)
              block.append(
                para(
                  "Request #" + r.id + " \xB7 " + states[r.status] + " \xB7 " + (r.createdAt || "Unknown") + " \u2192 " + (r.updatedAt || "Unknown")
                )
              );
          }
          formats.append(block);
        }
        const actions = box(
          c.listButton(data, "shortlist"),
          c.listButton(data, "hidden")
        );
        if (c.p.copies)
          for (const [label2, v] of [
            ["title", [title, f.year].filter(Boolean).join(" ")],
            ["link", location.origin + path],
            ["ID", String(d.id)]
          ])
            actions.append(btn("Copy " + label2, clipboard(v, c.toast, host)));
        if (link4)
          host.append(
            btn(k ? "Use Standard" : "Choose 4K", () => c.preview(data, !k))
          );
        const lock = key(d) + ":" + k, blocked = c.local("uncertain", []).includes(lock);
        if (blocked && c.outcomes.get(lock) !== "Requesting\u2026") {
          host.append(
            para(
              "An earlier submission is uncertain. Compare this refreshed evidence with My Requests. No automatic retry."
            ),
            btn("I checked My Requests", () => {
              if (confirm(
                "Have you verified the outcome in Seerr? Unlock this title without submitting?"
              )) {
                c.resolve(lock);
                c.outcomes.delete(lock);
                c.preview(data, k);
              }
            })
          );
        }
        const allowed = !blocked && !legacy() && !c.p.native && permitted(c.user, d.mediaType, k, c.cfg);
        if (!allowed)
          host.append(para("Use native request options when available."));
        if (d.mediaType === "movie") {
          if (allowed && !m?.requests?.some(
            (r) => r.is4k === k && [1, 2].includes(r.status)
          ) && (!m || [1, 7].includes(m[k ? "status4k" : "status"])))
            host.append(
              btn(
                "Review " + quality(k) + " movie",
                () => c.submit(data, k),
                true
              )
            );
        } else seasons(c, host, data, k, allowed);
        host.append(el("h3", {}, "Local lists and sharing"), actions);
        if (c.admin) diagnostics(c, host, data);
      } catch {
        if (host.isConnected) {
          host.replaceChildren(
            para("Unable to verify title details. Use native controls."),
            btn("Try again", () => c.preview(d, k))
          );
          c.error("Title details");
        }
      }
    };
  }
  function seasons(c, host, data, k, allowed) {
    const rows = grid(data, k), selected = /* @__PURE__ */ new Set(), list = el("div"), summary = para("");
    const review = btn(
      "Review " + quality(k) + " seasons",
      () => {
        const numbers = [...selected].sort((a, b) => a - b);
        c.submit({ ...data, reviewedNumbers: numbers.join() }, k, numbers);
      },
      true
    );
    function draw() {
      list.replaceChildren();
      for (const { n, state, count } of rows) {
        const row = field(
          "S" + n + " \xB7 " + state + " \xB7 " + count + " announced",
          selected.has(n),
          (v) => {
            if (v) selected.add(n);
            else selected.delete(n);
            update();
          }
        );
        row.firstChild.disabled = !allowed || state !== "Missing";
        const line = box(row);
        line.classList.add("st-season");
        if (n > 0)
          line.append(
            btn("Aired count S" + n, async (e) => {
              const b = e.currentTarget;
              b.disabled = true;
              try {
                const r = await c.api.get("tv/" + data.id + "/season/" + n);
                if (r.seasonNumber !== n || !Array.isArray(r.episodes))
                  throw Error();
                const dates = r.episodes.map((v) => v.airDate);
                b.textContent = dates.every(
                  (v) => v && Number.isFinite(Date.parse(v))
                ) ? dates.filter(
                  (v) => v <= (/* @__PURE__ */ new Date()).toISOString().slice(0, 10)
                ).length + " aired" : "Aired unknown";
              } catch {
                b.textContent = "Aired unknown";
              }
            })
          );
        list.append(line);
      }
      update();
    }
    function update() {
      review.disabled = !selected.size;
      summary.textContent = quality(k) + " \xB7 Selected " + ([...selected].sort((a, b) => a - b).join(", ") || "none");
    }
    host.append(
      el("h3", {}, quality(k) + " seasons"),
      para(
        "Select the missing seasons you want. Use Seerr to review partial seasons."
      )
    );
    if (!rows.length) host.append(para("No season evidence"));
    if (allowed)
      host.append(
        box(
          btn("Select missing aired", () => {
            for (const s of rows) if (s.state === "Missing") selected.add(s.n);
            draw();
          }),
          btn("Clear selection", () => {
            selected.clear();
            draw();
          })
        )
      );
    host.append(list, summary);
    if (allowed) host.append(review);
    draw();
  }
  function collection(c, host, data) {
    if (!data.parts?.length)
      return host.append(para("No collection members reported"));
    const list = el("div");
    function draw(only) {
      list.replaceChildren();
      for (const part of data.parts) {
        if (!valid(part.id)) continue;
        const m = part.mediaInfo, state = m?.status === 5 ? "Owned" : m?.hasActiveRequest || [2, 3].includes(m?.status) ? "Requested" : !m || [1, 7].includes(m.status) ? "Missing" : media[m.status] || "Unknown";
        if (only && state !== "Missing") continue;
        const d = { ...part, mediaType: "movie" };
        list.append(
          box(
            link(part.title || key(d), c.base + "/movie/" + d.id),
            state,
            btn("Inspect", () => c.preview(d)),
            c.listButton(d, "shortlist")
          )
        );
      }
      if (!list.children.length) list.append(para("No matching titles"));
    }
    host.append(
      box(
        btn("Review missing", () => draw(true)),
        btn("Show all", () => draw(false))
      ),
      list
    );
    draw(false);
  }
  function diagnostics(c, h, d) {
    const m = d.mediaInfo, links = c.local("links", {});
    h.append(
      el("h3", {}, "Operator evidence"),
      para(
        "TMDB " + d.id + " \xB7 Seerr media " + (m?.id || "Unknown") + " \xB7 Service ID " + (m?.externalServiceId ?? "Unknown")
      ),
      para(
        "File import \xB7 Check in service. A transfer or reported file count cannot confirm playback."
      ),
      box(
        link(
          "TMDB",
          "https://www.themoviedb.org/" + d.mediaType + "/" + d.id,
          true
        ),
        link("Manage", c.base + "/" + d.mediaType + "/" + d.id + "?manage=1"),
        link("Issues", c.base + "/issues")
      )
    );
    for (const name of [
      "Jellyfin",
      "Plex",
      "Emby",
      d.mediaType === "movie" ? "Radarr" : "Sonarr"
    ]) {
      const base = safeUrl(links[name]);
      if (!base || /[?#]/.test(base)) continue;
      const slug2 = m?.externalServiceSlug, exact = ["Radarr", "Sonarr"].includes(name) && typeof slug2 === "string" && /^[a-z0-9_-]+$/i.test(slug2);
      const href = exact ? base.replace(/\/$/, "") + (name === "Radarr" ? "/movie/" : "/series/") + slug2 : base;
      const open = (url) => async () => {
        if (await c.verify() && c.admin)
          window.open(url, "_blank", "noopener,noreferrer");
      };
      h.append(
        btn(
          name + (exact ? " \xB7 Standard title" : " \xB7 open and search"),
          open(href)
        )
      );
      const high = m?.externalServiceSlug4k;
      if (["Radarr", "Sonarr"].includes(name) && typeof high === "string" && /^[a-z0-9_-]+$/i.test(high))
        h.append(
          btn(
            name + " \xB7 4K title",
            open(
              base.replace(/\/$/, "") + (name === "Radarr" ? "/movie/" : "/series/") + high
            )
          )
        );
    }
  }
  function integrations(c) {
    const h = c.panel("Service links"), values = c.local("links", {});
    h.append(
      para(
        "Operator only. Enter trusted service base URLs without credentials, query or fragment. Blank removes a link."
      )
    );
    for (const n of ["Jellyfin", "Plex", "Emby", "Radarr", "Sonarr"])
      h.append(field(n, values[n] || "", (v) => values[n] = v));
    h.append(
      btn("Save links", async () => {
        for (const s of Object.values(values))
          if (s && (!safeUrl(s) || /[?#]/.test(s)))
            return c.toast("Use a valid HTTP(S) base URL");
        if (await c.verify() && c.admin && c.put("links", values)) c.home();
      })
    );
  }

  // src/activity.js
  function activity(c, all = false) {
    if (!c.p.center || all && !c.admin) return;
    const host = c.panel(all ? "Operator queue" : "My Requests"), signal = c.panelSignal, status = para("Checking account\u2026"), list = el("div", { class: "st-request-list" }), quota = para(""), tools = el("div", { class: "st-queue-fields" }), summary = para("");
    const filters2 = {};
    let ready = false, rows = [], skip = 0, loading = false, prior = /* @__PURE__ */ new Map(), timer, total = 0;
    const age = (r) => Math.floor((Date.now() - Date.parse(r.createdAt)) / 864e5);
    const aging = (r) => age(r) >= c.p.age && [1, 2].includes(r.status) && r.availability !== "Available";
    function draw() {
      if (!ready) return;
      const chosen = rows.filter(
        (r) => (!filters2.Status || states[r.status] === filters2.Status) && (!filters2.Quality || quality(r.is4k) === filters2.Quality) && (!filters2.Type || r.type === filters2.Type) && (!filters2.Attention || aging(r) || r.status === 4) && (!filters2.Search || (r.title + " #" + r.id).toLowerCase().includes(filters2.Search.toLowerCase())) && (!filters2.Requester || r.owner.toLowerCase().includes(filters2.Requester.toLowerCase()))
      );
      chosen.sort(
        (a, b) => filters2.Sort === "Title" ? a.title.localeCompare(b.title) : filters2.Sort === "Oldest" ? Date.parse(a.createdAt) - Date.parse(b.createdAt) : Date.parse(b.updatedAt) - Date.parse(a.updatedAt)
      );
      summary.textContent = "This page \xB7 " + rows.filter((r) => r.status === 1).length + " pending \xB7 " + rows.filter((r) => r.status === 4).length + " failed \xB7 " + rows.filter(aging).length + " aging \xB7 " + rows.filter((r) => r.availability === "Partial").length + " partial";
      list.replaceChildren();
      if (!chosen.length)
        list.append(
          para(
            rows.length ? "No matches on this page" : "No requests on this page"
          )
        );
      for (const r of chosen) {
        list.append(
          el(
            "article",
            {},
            el(
              "div",
              {},
              el("h3", {}, "#" + r.id + " \xB7 " + r.title),
              para(
                [
                  states[r.status] || "Unknown",
                  quality(r.is4k),
                  r.type === "tv" ? "TV" : "Movie",
                  r.availability,
                  ...all ? ["Requested by " + r.owner] : []
                ].join(" \xB7 ")
              ),
              para(
                (Number.isFinite(age(r)) ? age(r) + " days" : "Age unknown") + (aging(r) ? " \xB7 Check progress" : "") + " \xB7 Updated " + (Number.isFinite(Date.parse(r.updatedAt)) ? new Date(r.updatedAt).toLocaleString() : "Unknown")
              )
            ),
            box(
              link("Open title", c.base + "/" + r.type + "/" + r.media.tmdbId),
              btn("View availability", () => c.preview(r.d))
            )
          )
        );
      }
    }
    async function refresh() {
      if (loading || !host.isConnected || document.hidden) return;
      clearTimeout(timer);
      loading = true;
      previous.disabled = true;
      next.disabled = true;
      ready = false;
      status.textContent = "Refreshing\u2026";
      list.replaceChildren();
      summary.textContent = "";
      quota.textContent = "";
      rows = [];
      try {
        if (!await c.verify() || !host.isConnected) return;
        const data = await c.api.get(
          "request?take=10&skip=" + skip + (all ? "" : "&requestedBy=" + c.user.id),
          signal
        );
        if (!Array.isArray(data.results) || data.results.length > 10 || data.pageInfo?.results < data.results.length || !data.results.length && data.pageInfo?.results > skip || !Number.isInteger(data.pageInfo?.results) || data.results.some(
          (r) => !valid(r.id) || !valid(r.media?.tmdbId) || !["movie", "tv"].includes(r.type) || typeof r.is4k !== "boolean" || !all && r.requestedBy?.id !== c.user.id
        ))
          throw Error();
        total = data.pageInfo.results;
        previous.hidden = next.hidden = total <= 10 && !skip;
        const result2 = await Promise.all(
          data.results.map(async (r) => {
            const d = { id: r.media.tmdbId, mediaType: r.type }, info = c.cache.get(key(d)) || await c.details(d, signal).catch(() => null);
            if (info && c.remember) c.remember(info);
            return {
              ...r,
              d,
              owner: String(
                r.requestedBy?.displayName || r.requestedBy?.username || "Unknown"
              ),
              title: info?.name || info?.title || key(d),
              availability: media[r.media[r.is4k ? "status4k" : "status"]] || "Unknown"
            };
          })
        );
        if (!host.isConnected || !await c.verify() || !host.isConnected) return;
        ready = true;
        rows = result2;
        const changes = rows.filter(
          (r) => prior.has(r.id) && prior.get(r.id) !== r.status
        );
        if (changes.length)
          c.toast(
            changes.map((r) => "#" + r.id + " \xB7 " + states[r.status]).join(", ")
          );
        prior = new Map(rows.map((r) => [r.id, r.status]));
        status.textContent = "Updated " + (/* @__PURE__ */ new Date()).toLocaleTimeString() + " \xB7 " + rows.length + " of " + total + " \xB7 Page " + (1 + skip / 10);
        draw();
      } catch {
        if (host.isConnected) {
          status.textContent = "Queue unavailable \xB7 refresh to retry";
          c.error("Requests");
        }
      } finally {
        loading = false;
        previous.disabled = skip === 0;
        next.disabled = !ready || skip + 10 >= total;
        schedule();
      }
    }
    function schedule() {
      clearTimeout(timer);
      if (c.p.poll && !document.hidden && host.isConnected)
        timer = setTimeout(refresh, 6e4);
    }
    c.on(document, "visibilitychange", schedule, false, c.panelSignal);
    c.panelSignal.addEventListener("abort", () => clearTimeout(timer));
    for (const [name, values] of Object.entries({
      Search: null,
      Status: ["", ...states.slice(1)],
      Type: ["", "movie", "tv"],
      Quality: ["", "Standard", "4K"],
      Sort: ["Updated", "Oldest", "Title"],
      Attention: false,
      ...all ? { Requester: null } : {}
    }))
      tools.append(
        field(
          name === "Attention" ? "Needs attention" : name,
          values === false ? false : name === "Sort" ? "Updated" : "",
          (v) => {
            filters2[name] = v;
            draw();
          },
          values || void 0
        )
      );
    const previous = btn("Previous", () => {
      if (!loading && skip) {
        skip -= 10;
        refresh();
      }
    });
    const next = btn("Next", () => {
      if (!loading && skip + 10 < total) {
        skip += 10;
        refresh();
      }
    });
    host.append(
      box(
        btn("Refresh", refresh, true),
        previous,
        next,
        link("Open in Seerr", c.base + "/requests"),
        all && link("Issues", c.base + "/issues")
      ),
      status,
      summary,
      el(
        "details",
        { class: "st-fold" },
        el("summary", {}, "Search and filter this page"),
        tools
      ),
      btn("Check my quota", async () => {
        try {
          if (!await c.verify()) return;
          const q = await c.api.get("user/" + c.user.id + "/quota", signal);
          if (!await c.verify() || !host.isConnected) return;
          quota.textContent = ["movie", "tv"].map(
            (k) => k + " remaining \xB7 " + (q[k].remaining ?? (q[k].limit ? "Unknown" : "No limit"))
          ).join(" \xB7 ");
        } catch {
          quota.textContent = "Quota unknown";
        }
      }),
      quota,
      list
    );
    refresh();
  }

  // src/main.js
  var page = fingerprint();
  var marker = "data-seerr-toolkit";
  var root2 = document.documentElement;
  if (page && !root2.hasAttribute(marker)) start();
  function start() {
    root2.setAttribute(marker, "");
    const push = history.pushState.bind(history), replace = history.replaceState.bind(history), life = new AbortController(), errors = [], prefix = "seerr-toolkit.v1:" + page.base + ":";
    let session, route, returningTo, version, paused = false, pending, account;
    function listen(node, event, fn, capture = false, signal = life.signal) {
      node.addEventListener(event, fn, { signal, capture });
    }
    function destroy() {
      clearTimeout(pending);
      session?.abort();
      life.abort();
      root2.removeAttribute(marker);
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
        btn(message + " \xB7 recheck Seerr", restart)
      );
      const css = el("style", {}, style_default);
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
      const { signal } = session, api = client(page.base, signal, authFail);
      if (page.base && location.pathname !== page.base && !location.pathname.startsWith(page.base + "/"))
        return;
      try {
        let dialogVisibility = function(hidden) {
          for (const n of document.querySelectorAll(
            ".st-panel,.st-notices,.st-inlay"
          ))
            n.style.visibility = hidden ? "hidden" : "";
        };
        if (!version) {
          const status = await api.get("status");
          if (typeof status.version !== "string" || !/^3\.5\.\d+$/.test(status.version)) {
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
            const entry = state?.__N && typeof state.as === "string" ? {
              ...state,
              as: state.as.split("#")[0] + new URL(url, location.href).hash
            } : state;
            (add ? push : replace)(entry, "", url);
            route = location.href;
          },
          remember: () => {
          },
          outcomes: /* @__PURE__ */ new Map(),
          cache: /* @__PURE__ */ new Map(),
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
          sync: () => {
          }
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
        let first = false, corrupt = false, denied = false, safe = false;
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
                scope + name
              )
            );
            if (value == null || typeof value !== typeof fallback || Array.isArray(value) !== Array.isArray(fallback))
              return fallback;
            if (["hidden", "shortlist"].includes(name))
              return value.filter(
                (d) => valid(d?.id) && ["movie", "tv", "collection"].includes(d.mediaType) && typeof d.title === "string"
              ).slice(0, 200);
            if (name === "history")
              return value.filter((t) => typeof t === "string").slice(0, 10);
            if (name === "presets")
              return value.filter(
                (r) => Array.isArray(r) && typeof r[0] === "string" && r[1] && typeof r[1] === "object"
              ).slice(0, 12);
            return value;
          } catch {
            return fallback;
          }
        };
        c.put = (name, value) => {
          try {
            (name === "uncertain" ? sessionStorage : localStorage).setItem(
              scope + name,
              JSON.stringify(value)
            );
            return true;
          } catch {
            c.toast("Storage unavailable \xB7 native controls restored");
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
          if (!confirm(
            "Clear local lists, search history, links and filters for this account?"
          ))
            return;
          try {
            c.leavePage?.();
            for (const k of Object.keys(localStorage))
              if (k.startsWith(scope) && !["settings", "safe"].includes(k.slice(scope.length)))
                localStorage.removeItem(k);
            restart();
          } catch {
            c.toast("Storage inaccessible");
          }
        };
        const diagnostics2 = () => {
          const h = c.panel("Compatibility");
          const summary = [
            "Seerr Toolkit 0.1.0",
            "Seerr " + version,
            "Active \xB7 " + (inactive ? "Native only" : Object.keys(c.p).filter((k) => c.p[k] === true).join(", ")),
            "Recovery \xB7 " + (denied ? "Storage denied" : corrupt ? "Invalid preferences" : safe ? "Safe mode" : paused ? "Paused" : "Normal"),
            "Card interception \xB7 " + (legacy() ? "Other handler detected" : inactive || c.p.native || !c.p.movies && !c.p.tv ? "Off" : "Opted in"),
            "Limited \xB7 " + (c.admin ? "File import unavailable" : "Operator tools hidden"),
            "Recent errors \xB7 " + (errors.join(", ") || "None")
          ].join("\n");
          h.append(
            el("pre", { style: "white-space:pre-wrap" }, summary),
            btn("Copy support summary", clipboard(summary, c.toast, h)),
            btn("Clear local data", clear)
          );
        };
        c.actions = () => ({
          Tools: [
            [
              "Quick search",
              "Search Seerr by title or return to a recent search.",
              c.search
            ],
            [
              "Local lists",
              "See your shortlist and restore hidden titles.",
              c.library
            ],
            ...c.p.filters && document.querySelector(".st-bar") ? [
              [
                "Filters",
                "Filter and sort the titles loaded on this page.",
                c.filters
              ]
            ] : [],
            [
              "Sections",
              "Hide or reorder groups of posters on this page.",
              c.sections
            ],
            ...c.p.center ? [
              [
                "My Requests",
                "Track approvals, check your quota and find older requests.",
                () => activity(c)
              ]
            ] : [],
            ...c.admin && c.p.center ? [
              [
                "Operator queue",
                "Check pending, failed and aging requests for all users.",
                () => activity(c, true)
              ]
            ] : [],
            ...c.admin ? [
              [
                "Service links",
                "Set trusted destinations for your media and download services.",
                async () => {
                  if (await c.verify()) integrations(c);
                }
              ]
            ] : []
          ],
          Help: [
            [
              "Compatibility",
              "Preview a privacy-safe report for troubleshooting.",
              diagnostics2
            ],
            [
              "Pause",
              "Use Seerr without enhancements until you resume or reload.",
              () => {
                c.leavePage?.();
                paused = true;
                restart();
              }
            ],
            [
              "Safe mode",
              "Keep enhancements off across reloads until you choose Resume.",
              () => {
                c.leavePage?.();
                if (c.put("safe", true)) restart();
              }
            ],
            [
              "Clear local data",
              "Remove lists, filters, history and service links for this account.",
              clear
            ]
          ]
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
                denied ? "Storage unavailable. Native controls remain active." : "Invalid preferences. Reset to recover."
              ),
              btn("Retry", restart),
              btn("Reset preferences", () => {
                if (confirm("Replace unreadable preferences?")) c.save(fresh());
              }),
              btn("Compatibility", diagnostics2)
            );
            return;
          }
          if (paused || safe) {
            h.append(
              para(
                safe ? "Safe mode \xB7 enhancements stopped" : "Paused until resumed or reloaded"
              ),
              btn("Resume", normal, true),
              btn("Compatibility", diagnostics2)
            );
            return;
          }
          if (first) {
            h.append(
              el("h2", {}, "Choose how to request"),
              para(
                "One click submits Standard movies and up to five aired TV seasons immediately. Shift+Click opens Seerr options. It cannot cancel a submitted request."
              ),
              para(
                "Disable Seerr No-Confirm Request before enabling one-click. Only one request handler should run."
              ),
              box(
                btn("Keep native requests", () => c.save(fresh()), true),
                btn("Enable one-click", () => {
                  const data = fresh();
                  data.prefs.movies = true;
                  data.prefs.tv = true;
                  c.save(data);
                }),
                btn("Cancel", c.close)
              )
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
          ["Requests", requests]
        ])
          try {
            fn(c);
          } catch {
            c.error(name);
          }
        c.mountMenu();
        restorePage(c);
        if (c.p.top) {
          const top = btn("\u2191 Top", () => scrollTo(0, 0));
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
            if (e.defaultPrevented || e.isComposing || e.repeat || e.ctrlKey || e.shiftKey || e.metaKey || e.altKey || e.target.closest?.(
              "input,textarea,select,[contenteditable],[role=textbox]"
            ) || document.querySelector(
              "dialog[open],[role=dialog][aria-modal=true]"
            ))
              return;
            const action2 = {
              [c.p.searchKey]: c.search,
              [c.p.toolKey]: c.home,
              [c.p.filterKey]: c.filters,
              [c.p.topKey]: () => scrollTo(0, 0)
            }[e.key];
            if (e.key.length === 1 && typeof action2 === "function") {
              e.preventDefault();
              action2();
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
      } catch {
        if (!signal.aborted) {
          if (!version) destroy();
          else authFail("Session unavailable");
        }
      }
    }
    listen(window, "storage", (e) => {
      if (!e.key || e.key.startsWith(prefix) && /:(settings|safe)$/.test(e.key))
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
      const restored = location.href === returningTo;
      returningTo = null;
      if (restored) route = location.href;
      else restart();
    });
    listen(window, "hashchange", () => {
      if (location.href !== route) restart();
    });
    for (const name of ["pushState", "replaceState"]) {
      let wrap = function(...args) {
        const v = prior.apply(this, args);
        if (location.href !== route) restart();
        return v;
      };
      const prior = history[name];
      history[name] = wrap;
      life.signal.addEventListener("abort", () => {
        if (history[name] === wrap) history[name] = prior;
      });
    }
    boot();
  }
  function shell(c, inactive) {
    const p = c.p, extras = inactive ? "" : "[data-st-card]{" + (p.width ? "width:" + Math.max(100, p.width) + "px!important;max-width:100%;" : "") + (p.gap ? "padding:" + p.gap + "px;" : "") + (p.layout === "Normal" ? "" : "font-size:" + (p.layout === "Compact" ? 12 : 17) + "px;width:" + (p.width || (p.layout === "Compact" ? 135 : 210)) + "px!important;max-width:100%;") + "}" + (p.motion ? "[data-st-card] *, .st-ui *{transition:none!important;animation:none!important}" : "");
    const style = el(
      "style",
      {},
      style_default + ".st-ui{--st-size:" + { Small: 11, Normal: 12, Large: 14 }[p.density] + "px}" + extras
    );
    const dock = c.dock = box(), dialog = el("dialog", {
      class: "st-ui st-panel",
      "aria-label": "Seerr Toolkit"
    }), notices = el("div", {
      class: "st-ui st-notices",
      "aria-live": "polite",
      role: "status"
    });
    dock.className = "st-ui st-context st-row";
    const nodes = [dock, dialog, notices, style];
    nodes.forEach((n) => n.dataset.stOwned = "");
    document.body.append(dialog, notices, style);
    (document.querySelector("main") || document.body).prepend(dock);
    theme(c, style);
    let panel, returnTo;
    const timers = /* @__PURE__ */ new Map();
    function remove(n) {
      clearTimeout(timers.get(n));
      timers.delete(n);
      n.remove();
    }
    c.toast = (text, slot) => {
      if (slot) {
        for (const n2 of timers.keys())
          if (n2.dataset.slot === slot && n2.dataset.msg !== text) remove(n2);
      }
      if (c.signal.aborted) return;
      const match = [...timers.keys()].find((n2) => n2.dataset.msg === text), n = match || para(text);
      if (match) {
        clearTimeout(timers.get(n));
        n.dataset.count = String(1 + Number(n.dataset.count || 1));
        n.textContent = text + " \xD7" + n.dataset.count;
      } else {
        if (timers.size >= 4) remove(timers.keys().next().value);
        n.dataset.msg = text;
        if (slot) n.dataset.slot = slot;
        notices.append(n);
      }
      timers.set(
        n,
        setTimeout(() => remove(n), 6500)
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
        const page2 = openPage(c, title, d);
        if (page2) return page2;
      }
      const content = el("div"), close = btn("", c.close);
      close.append(icon("close", 22));
      close.setAttribute("aria-label", "Close");
      close.className = "st-close";
      dialog.classList.toggle(
        "st-wide",
        title === "Toolkit Settings" && !inactive
      );
      dialog.setAttribute("aria-label", title);
      dialog.replaceChildren(
        el(
          "header",
          {},
          el("strong", {}, icon("settings", 22), title),
          box(
            title !== "Toolkit Settings" && title !== "Review request" && btn("Settings", () => c.home()),
            close
          )
        ),
        content,
        notices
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
})();
