import { btn, box, el, field, link, para } from "./ui.js";
import { facts, identify, key, matches, valid } from "./model.js";
import { cardSelector } from "./requests.js";
const filters = {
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
    "Unknown",
  ],
  request: ["", "Requested", "None", "Unknown"],
  quality: ["", "Standard", "4K"],
  sort: ["", "title", "date", "rating", "availability"],
  hideAvailable: false,
  hideRequested: false,
  onlyMissing: false,
  unknown: false,
  dim: false,
  duplicates: false,
};
const labels = {
  min: "Year from",
  max: "Year to",
  rating: "Minimum TMDB rating",
  onlyMissing: "Missing or partial",
  unknown: "Only unknown availability",
  dim: "Dim excluded",
  duplicates: "Suppress duplicates",
  genre: "Genre name or ID",
};
const label = (k) =>
  labels[k] ||
  k[0].toUpperCase() +
    k.slice(1).replace(/[A-Z]/g, (s) => " " + s.toLowerCase());
const clean = (n) => {
  for (const k of ["stHide", "stDim", "stCard", "stSection", "stReveal"])
    delete n.dataset[k];
  n.style.removeProperty("--st-order");
};
export function browse(c) {
  const cache = new Map(),
    posters = new Map(),
    nodes = new Map(),
    touched = new Set(),
    p = c.p;
  const route = location.pathname.slice(c.base.length);
  const view =
      /^\/discover\/(movies|tv|trending|watchlist)/.exec(route)?.[0] ||
      route.split("/")[1] ||
      "home",
    store = "filters:" + view;
  let x =
      p.filters && !identify(location.pathname, c.base)
        ? c.local(store, {})
        : {},
    visible = [],
    frame,
    bar,
    counts,
    chips,
    sections = [];
  const detail = identify(location.pathname, c.base);
  if (detail) {
    c.currentTitle = detail;
    c.dock.prepend(btn("Title details", () => c.preview(detail), true));
  }
  c.remember = (d) => {
    if (
      !valid(d.id) ||
      (d.posterPath != null && typeof d.posterPath !== "string") ||
      !["movie", "tv", "collection"].includes(d.mediaType)
    )
      return;
    const id = key(d);
    if (!d.at) d.at = new Date().toLocaleTimeString();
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
  // Seerr renders card links only on hover. Observe its own loaded list responses,
  // only repeat discovery reads on explicit refresh. Never submit from an image match.
  const original = XMLHttpRequest.prototype.open;
  function open(method, url, ...args) {
    const r = original.call(this, method, url, ...args);
    try {
      const u = new URL(url, location.href),
        prefix = c.base + "/api/v1/";
      if (u.origin === location.origin && u.pathname.startsWith(prefix)) {
        const path = u.pathname.slice(prefix.length);
        if (/^auth\/(logout|local|plex|jellyfin)/.test(path)) {
          this.addEventListener(
            "loadend",
            () => {
              if (!c.signal.aborted) c.restart();
            },
            { once: true, signal: c.signal },
          );
        } else if (
          method.toUpperCase() === "GET" &&
          /^(discover\/|search$|watchlist|user\/\d+\/watchlist)/.test(path)
        )
          this.addEventListener(
            "load",
            () => {
              if (c.signal.aborted || this.status !== 200) return;
              try {
                const data =
                  this.responseType === "json"
                    ? this.response
                    : JSON.parse(this.responseText);
                for (const d of (data.results || []).slice(0, 200))
                  c.remember({ ...d, verified: true });
                c.sync();
              } catch {
                c.error("List metadata");
              }
            },
            { once: true, signal: c.signal },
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
      if (!(await c.verify())) return;
      const prefix = c.base + "/api/v1/",
        paths = new Set();
      for (const entry of performance.getEntriesByType("resource").reverse()) {
        if (!["fetch", "xmlhttprequest"].includes(entry.initiatorType))
          continue;
        const url = new URL(entry.name);
        if (url.origin !== location.origin || !url.pathname.startsWith(prefix))
          continue;
        const path = url.pathname.slice(prefix.length);
        if (
          !/^(?:search|discover\/(?:trending|watchlist|(?:movies|tv)(?:\/(?:upcoming|(?:genre|studio|network)\/\d+|language\/[a-z-]+))?))$/.test(
            path,
          )
        )
          continue;
        if (
          path === "search" &&
          (route !== "/search" ||
            url.searchParams.get("query") !==
              new URL(location.href).searchParams.get("query"))
        )
          continue;
        if (
          [...url.searchParams.keys()].some(
            (k) =>
              !/^(page|language|query|sortBy|genre|region|originalLanguage|primaryReleaseDateGte|firstAirDateGte)$/.test(
                k,
              ),
          )
        )
          continue;
        paths.add(path + url.search);
        if (paths.size === 8) break;
      }
      if (!paths.size)
        return c.toast(
          "No supported list requests found · open Details on a card",
        );
      const lists = await Promise.allSettled(
        [...paths].map((path) => c.api.get(path)),
      );
      if (!(await c.verify())) return;
      let loaded = 0;
      for (const r of lists)
        if (Array.isArray(r.value?.results)) {
          for (const d of r.value.results.slice(0, 200))
            c.remember({
              ...d,
              verified: true,
              at: new Date().toLocaleTimeString(),
            });
          loaded++;
        }
      c.sync();
      c.toast(loaded + " of " + paths.size + " recent lists refreshed");
    } catch {
      c.toast("List metadata unavailable");
    } finally {
      button.disabled = false;
    }
  }
  function read(card) {
    const a = card.querySelector("a[href]"),
      img = card.querySelector("img"),
      src = img?.getAttribute("src") || "";
    const d = identify(a?.getAttribute("href"), c.base);
    let poster;
    try {
      poster = decodeURIComponent(src).split(/[?#]/)[0].split("/").pop();
      if (src.includes("url="))
        poster = new URL(src, location.href).searchParams
          .get("url")
          ?.split("/")
          .pop();
    } catch {
      poster = null;
    }
    const old = nodes.get(card),
      saved = d ? cache.get(key(d)) : cache.get(posters.get(poster));
    const title = card.querySelector('[data-testid="title-card-title"]');
    if (d)
      return {
        ...d,
        ...saved,
        title: title?.textContent || saved?.title || saved?.name || key(d),
        year: title?.previousElementSibling?.textContent,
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
    const hidden = new Set(c.local("hidden", []).map(key)),
      seen = new Set(),
      items = [];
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
      const excluded = !matches(f, x) || (x.duplicates && id && seen.has(id));
      const hide = hidden.has(id) || !!(excluded && !x.dim);
      if (id) seen.add(id);
      const owner =
        card.parentElement?.children.length === 1 &&
        card.parentElement.matches("li,div") &&
        !card.parentElement.matches("main,#root,#__next")
          ? card.parentElement
          : card;
      const prior = nodes.get(card);
      if (prior && prior.owner !== owner) clean(prior.owner);
      owner.toggleAttribute("data-st-hide", hide);
      owner.toggleAttribute("data-st-dim", !!(excluded && x.dim));
      card.dataset.stCard = "";
      const badges = Object.keys(f)
        .filter((k) => p[k] && f[k] != null && f[k] !== "Unknown")
        .map((k) =>
          k === "rating"
            ? "TMDB " + f[k]
            : k === "availability" && f[k] !== "Unknown"
              ? "Standard " + f[k]
              : f[k],
        );
      if (p.freshness && d?.at) badges.push("Seerr " + d.at);
      const text = [...new Set([...badges, outcome].filter(Boolean))].join(
          " · ",
        ),
        sig = JSON.stringify([id, text, d?.title, d?.indirect]);
      let tools = prior?.tools;
      if (prior?.sig !== sig || !tools?.isConnected) {
        tools?.remove();
        tools = null;
        if (d && p.cards) {
          tools = box(
            btn("Details", () => c.preview(d)),
            el("span", {}, text),
          );
          tools.firstChild.title = "Details · " + (d.title || d.name || id);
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
        linkSeen:
          !!d && (!d.indirect || (prior?.linkSeen && key(prior.d) === id)),
        src: card.querySelector("img")?.getAttribute("src"),
      });
      items.push({
        d,
        owner,
        f,
        title: d?.title || d?.name || "",
        included: !excluded && !hide,
      });
    }
    if (x.sort)
      items.sort((a, b) =>
        String(a[x.sort] || a.f[x.sort] || "~").localeCompare(
          String(b[x.sort] || b.f[x.sort] || "~"),
          undefined,
          { numeric: true },
        ),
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
      (i) =>
        i.included && i.d && !i.owner.closest('[data-st-section="hidden"]'),
    );
    if (counts)
      counts.textContent =
        items.filter((v) => v.included).length +
        " / " +
        items.length +
        " loaded · " +
        items.filter((v) => v.f.availability === "Unknown").length +
        " with unknown availability";
    if (bar && !bar.isConnected && items.length) {
      const root =
        document.querySelector("main") ||
        document.querySelector("#__next") ||
        document.body;
      root.prepend(bar);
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
      ...Object.keys(x)
        .filter((k) => x[k])
        .map((k) =>
          btn(label(k) + " " + (x[k] === true ? "" : x[k]) + " ×", () => {
            delete x[k];
            draw();
          }),
        ),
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
          Array.isArray(v) ? v : null,
        ),
      );
    const presets = c.local("presets", []),
      name = el("input", {
        placeholder: "Preset name",
        maxLength: 32,
        "aria-label": "Preset name",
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
        }),
      ),
      box(
        name,
        btn("Save preset", () => {
          if (!name.value.trim()) return c.toast("Enter a name");
          c.put(
            "presets",
            [
              [name.value.trim(), x],
              ...presets.filter(([n]) => n !== name.value.trim()),
            ].slice(0, 12),
          );
          draw();
        }),
      ),
    );
    for (const [n, v] of presets)
      body.lastChild.append(
        btn("Apply " + n, () => {
          x = structuredClone(v);
          draw();
        }),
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
        "Only loaded titles are included. Refresh recent lists to fill in missing details. Sorting applies within each row.",
      ),
      chips,
      body,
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
    return [...document.querySelectorAll("main section,.slider-header")]
      .map((n) => n.closest("section") || n.parentElement)
      .filter(
        (n, i, a) =>
          a.indexOf(n) === i &&
          n.querySelector(cardSelector) &&
          !n.matches("main,body"),
      );
  }
  c.sections = () => {
    const h = c.panel("Sections"),
      prefs = c.local("sections:" + view, {});
    sections = findSections();
    if (!sections.length)
      h.append(para("No independently adjustable sections found."));
    sections.forEach((s, i) => {
      const title =
        s.querySelector("h2,h3,.slider-title,.slider-header")?.textContent ||
        "Section " + (i + 1);
      const set = (v) => {
        prefs[i] = v;
        c.put("sections:" + view, prefs);
        arrange();
        c.sync();
      };
      h.append(
        box(
          field("Hide " + title, prefs[i] === "hidden", (v) =>
            set(v ? "hidden" : i),
          ),
          field("Position", typeof prefs[i] === "number" ? prefs[i] : i, (v) =>
            set(v),
          ),
        ),
      );
    });
    h.append(
      btn("Restore sections", () => {
        c.put("sections:" + view, {});
        arrange();
        c.close();
      }),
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
        String(Number.isInteger(prefs[i]) ? prefs[i] : i),
      );
      if (
        ["block", "flow-root"].includes(
          getComputedStyle(s.parentElement).display,
        )
      )
        s.parentElement.dataset.stStack = "";
    }
  }
  if (p.spoilers) {
    const reveal = btn("Reveal spoilers", () => {
      document.body.toggleAttribute("data-st-mask");
      reveal.textContent = document.body.hasAttribute("data-st-mask")
        ? "Reveal spoilers"
        : "Mask spoilers";
    });
    c.dock.prepend(reveal);
    document.body.dataset.stMask = "";
  }
  const observer = new MutationObserver((ms) => {
    if (
      ms.some(
        (m) =>
          !m.target.closest?.("[data-st-owned],.st-ui") &&
          !(
            m.type === "childList" &&
            [...m.addedNodes, ...m.removedNodes].every(
              (n) => n.nodeType === 1 && n.hasAttribute("data-st-owned"),
            )
          ),
      )
    )
      c.sync();
  });
  observer.observe(document.body, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ["href", "src"],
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
export function lists(c) {
  c.listButton = (d, n) => {
    const has = c.local(n, []).some((v) => key(v) === key(d));
    return btn(
      n === "hidden"
        ? has
          ? "Unhide"
          : "Hide locally"
        : has
          ? "Remove from shortlist"
          : "Shortlist",
      (e) => {
        const next = c.listButton,
          list = c.local(n, []);
        if (
          c.put(
            n,
            has
              ? list.filter((v) => key(v) !== key(d))
              : [
                  {
                    id: d.id,
                    mediaType: d.mediaType,
                    title: d.title || d.name || key(d),
                  },
                  ...list,
                ].slice(0, 200),
          )
        ) {
          e.currentTarget.replaceWith(next(d, n));
          c.sync();
        }
      },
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
            c.listButton(d, n),
          ),
        );
    }
  };
  c.search = () => {
    const h = c.panel("Quick search"),
      q = el("input", {
        type: "search",
        "aria-label": "Search Seerr",
        placeholder: "Search Seerr",
      });
    const recent = c.local("history", []);
    const run = () => {
      const term = q.value.trim().slice(0, 160);
      if (!term) return;
      if (c.p.history)
        c.put(
          "history",
          [term, ...recent.filter((s) => s !== term)].slice(0, 10),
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
        btn("Local lists", c.library),
      ),
    );
    if (c.p.history)
      for (const term of recent)
        h.append(
          btn(term, () => {
            q.value = term;
            q.focus();
          }),
        );
    h.append(
      btn("Clear history", () => {
        c.put("history", []);
        c.search();
      }),
    );
    q.focus();
  };
}
