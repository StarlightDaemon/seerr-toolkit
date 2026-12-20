import { btn, el, field, box, link, para } from "./ui.js";
import { states, media, quality, key, valid } from "./model.js";
export function activity(c, all = false) {
  if (!c.p.center || (all && !c.admin)) return;
  const host = c.panel(all ? "Operator queue" : "My Requests"),
    signal = c.panelSignal,
    status = para("Checking account…"),
    list = el("div", { class: "st-request-list" }),
    quota = para(""),
    tools = el("div", { class: "st-queue-fields" }),
    summary = para("");
  const filters = {};
  let ready = false,
    rows = [],
    skip = 0,
    loading = false,
    prior = new Map(),
    timer,
    total = 0;
  const age = (r) =>
    Math.floor((Date.now() - Date.parse(r.createdAt)) / 86400000);
  const aging = (r) =>
    age(r) >= c.p.age &&
    [1, 2].includes(r.status) &&
    r.availability !== "Available";
  function draw() {
    if (!ready) return;
    const chosen = rows.filter(
      (r) =>
        (!filters.Status || states[r.status] === filters.Status) &&
        (!filters.Quality || quality(r.is4k) === filters.Quality) &&
        (!filters.Type || r.type === filters.Type) &&
        (!filters.Attention || aging(r) || r.status === 4) &&
        (!filters.Search ||
          (r.title + " #" + r.id)
            .toLowerCase()
            .includes(filters.Search.toLowerCase())) &&
        (!filters.Requester ||
          r.owner.toLowerCase().includes(filters.Requester.toLowerCase())),
    );
    chosen.sort((a, b) =>
      filters.Sort === "Title"
        ? a.title.localeCompare(b.title)
        : filters.Sort === "Oldest"
          ? Date.parse(a.createdAt) - Date.parse(b.createdAt)
          : Date.parse(b.updatedAt) - Date.parse(a.updatedAt),
    );
    summary.textContent =
      "This page · " +
      rows.filter((r) => r.status === 1).length +
      " pending · " +
      rows.filter((r) => r.status === 4).length +
      " failed · " +
      rows.filter(aging).length +
      " aging · " +
      rows.filter((r) => r.availability === "Partial").length +
      " partial";
    list.replaceChildren();
    if (!chosen.length)
      list.append(
        para(
          rows.length ? "No matches on this page" : "No requests on this page",
        ),
      );
    for (const r of chosen) {
      list.append(
        el(
          "article",
          {},
          el(
            "div",
            {},
            el("h3", {}, "#" + r.id + " · " + r.title),
            para(
              [
                states[r.status] || "Unknown",
                quality(r.is4k),
                r.type === "tv" ? "TV" : "Movie",
                r.availability,
                ...(all ? ["Requested by " + r.owner] : []),
              ].join(" · "),
            ),
            para(
              (Number.isFinite(age(r)) ? age(r) + " days" : "Age unknown") +
                (aging(r) ? " · Check progress" : "") +
                " · Updated " +
                (Number.isFinite(Date.parse(r.updatedAt))
                  ? new Date(r.updatedAt).toLocaleString()
                  : "Unknown"),
            ),
          ),
          box(
            link("Open title", c.base + "/" + r.type + "/" + r.media.tmdbId),
            btn("View availability", () => c.preview(r.d)),
          ),
        ),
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
    status.textContent = "Refreshing…";
    list.replaceChildren();
    summary.textContent = "";
    quota.textContent = "";
    rows = [];
    try {
      if (!(await c.verify()) || !host.isConnected) return;
      const data = await c.api.get(
        "request?take=10&skip=" +
          skip +
          (all ? "" : "&requestedBy=" + c.user.id),
        signal,
      );
      if (
        !Array.isArray(data.results) ||
        data.results.length > 10 ||
        data.pageInfo?.results < data.results.length ||
        (!data.results.length && data.pageInfo?.results > skip) ||
        !Number.isInteger(data.pageInfo?.results) ||
        data.results.some(
          (r) =>
            !valid(r.id) ||
            !valid(r.media?.tmdbId) ||
            !["movie", "tv"].includes(r.type) ||
            typeof r.is4k !== "boolean" ||
            (!all && r.requestedBy?.id !== c.user.id),
        )
      )
        throw Error();
      total = data.pageInfo.results;
      previous.hidden = next.hidden = total <= 10 && !skip;
      const result = await Promise.all(
        data.results.map(async (r) => {
          const d = { id: r.media.tmdbId, mediaType: r.type },
            info =
              c.cache.get(key(d)) ||
              (await c.details(d, signal).catch(() => null));
          if (info && c.remember) c.remember(info);
          return {
            ...r,
            d,
            owner: String(
              r.requestedBy?.displayName ||
                r.requestedBy?.username ||
                "Unknown",
            ),
            title: info?.name || info?.title || key(d),
            availability:
              media[r.media[r.is4k ? "status4k" : "status"]] || "Unknown",
          };
        }),
      );
      if (!host.isConnected || !(await c.verify()) || !host.isConnected) return;
      ready = true;
      rows = result;
      const changes = rows.filter(
        (r) => prior.has(r.id) && prior.get(r.id) !== r.status,
      );
      if (changes.length)
        c.toast(
          changes.map((r) => "#" + r.id + " · " + states[r.status]).join(", "),
        );
      prior = new Map(rows.map((r) => [r.id, r.status]));
      status.textContent =
        "Updated " +
        new Date().toLocaleTimeString() +
        " · " +
        rows.length +
        " of " +
        total +
        " · Page " +
        (1 + skip / 10);
      draw();
    } catch {
      if (host.isConnected) {
        status.textContent = "Queue unavailable · refresh to retry";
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
      timer = setTimeout(refresh, 60000);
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
    ...(all ? { Requester: null } : {}),
  }))
    tools.append(
      field(
        name === "Attention" ? "Needs attention" : name,
        values === false ? false : name === "Sort" ? "Updated" : "",
        (v) => {
          filters[name] = v;
          draw();
        },
        values || undefined,
      ),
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
      all && link("Issues", c.base + "/issues"),
    ),
    status,
    summary,
    el(
      "details",
      { class: "st-fold" },
      el("summary", {}, "Search and filter this page"),
      tools,
    ),
    btn("Check my quota", async () => {
      try {
        if (!(await c.verify())) return;
        const q = await c.api.get("user/" + c.user.id + "/quota", signal);
        if (!(await c.verify()) || !host.isConnected) return;
        quota.textContent = ["movie", "tv"]
          .map(
            (k) =>
              k +
              " remaining · " +
              (q[k].remaining ?? (q[k].limit ? "Unknown" : "No limit")),
          )
          .join(" · ");
      } catch {
        quota.textContent = "Quota unknown";
      }
    }),
    quota,
    list,
  );
  refresh();
}
