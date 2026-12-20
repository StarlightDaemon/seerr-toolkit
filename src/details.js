import { btn, box, el, field, para, link, clipboard } from "./ui.js";
import {
  key,
  valid,
  quality,
  permitted,
  grid,
  media,
  states,
  facts,
  safeUrl,
} from "./model.js";
import { legacy } from "./requests.js";
export function detailViews(c) {
  c.details = async (d, signal) => {
    if (!valid(d?.id) || !["tv", "movie", "collection"].includes(d.mediaType))
      throw Error("identity");
    const data = await c.api.get(d.mediaType + "/" + d.id, signal);
    if (
      data.id !== d.id ||
      (data.mediaInfo?.tmdbId != null && data.mediaInfo.tmdbId !== d.id) ||
      (data.mediaInfo?.mediaType && data.mediaInfo.mediaType !== d.mediaType)
    )
      throw Error("identity");
    return {
      ...data,
      mediaType: d.mediaType,
      verified: true,
      at: new Date().toLocaleTimeString(),
    };
  };
  c.preview = async (d, k = false) => {
    const host = c.panel("Title details", d);
    const signal = c.panelSignal;
    host.append(para("Checking Seerr…"));
    try {
      if (!(await c.verify()) || signal.aborted) return;
      const data = await c.details(d, signal);
      if (!host.isConnected || !(await c.verify()) || !host.isConnected) return;
      c.remember(data);
      c.sync();
      const m = data.mediaInfo,
        title = data.title || data.name || key(d),
        f = facts(data),
        path = c.base + "/" + d.mediaType + "/" + d.id;
      host.replaceChildren(
        el("h2", {}, title),
        box(
          link("Open title", path),
          btn("Refresh", () => c.preview(d, k)),
        ),
        para("Seerr · " + data.at),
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
            f.rating != null ? "TMDB " + f.rating + "/10" : null,
          ]
            .filter(Boolean)
            .join(" · "),
        ),
      );
      const formats = el("div", { class: "st-formats" });
      host.append(formats);
      for (const high of [false, true]) {
        const status = m?.[high ? "status4k" : "status"],
          url = safeUrl(m?.[high ? "mediaUrl4k" : "mediaUrl"]);
        const requests = m?.requests?.filter((r) => r.is4k === high) || [];
        if (
          high &&
          !link4 &&
          !url &&
          !requests.length &&
          (!status || status === 1) &&
          !m?.downloadStatus4k?.length
        )
          continue;
        const jobs = m?.[high ? "downloadStatus4k" : "downloadStatus"];
        const block = el(
          "fieldset",
          {},
          el("legend", {}, quality(high)),
          para("Library · " + (media[status] || "Unknown")),
          para(
            "Request · " +
              (requests.map((r) => states[r.status]).join(", ") || "Unknown"),
          ),
          para(
            "Playback · " +
              (status === 5
                ? "Library available, playability untested"
                : "Unknown"),
          ),
        );
        if (url) block.append(link("Open library item", url, true));
        if (c.admin) {
          block.append(
            para(
              "External service item · " +
                (m?.[high ? "externalServiceId4k" : "externalServiceId"] ??
                  "Unknown"),
            ),
          );
          block.append(
            para(
              "Seerr transfer status · " +
                (jobs
                  ?.map((j) =>
                    [
                      j.status,
                      Number.isFinite(j.sizeLeft) && j.size > 0
                        ? Math.round((1 - j.sizeLeft / j.size) * 100) + "%"
                        : "",
                    ].join(" "),
                  )
                  .join(", ") || "Unknown"),
            ),
          );
          for (const r of requests)
            block.append(
              para(
                "Request #" +
                  r.id +
                  " · " +
                  states[r.status] +
                  " · " +
                  (r.createdAt || "Unknown") +
                  " → " +
                  (r.updatedAt || "Unknown"),
              ),
            );
        }
        formats.append(block);
      }
      const actions = box(
        c.listButton(data, "shortlist"),
        c.listButton(data, "hidden"),
      );
      if (c.p.copies)
        for (const [label, v] of [
          ["title", [title, f.year].filter(Boolean).join(" ")],
          ["link", location.origin + path],
          ["ID", String(d.id)],
        ])
          actions.append(btn("Copy " + label, clipboard(v, c.toast, host)));

      if (link4)
        host.append(
          btn(k ? "Use Standard" : "Choose 4K", () => c.preview(data, !k)),
        );
      const lock = key(d) + ":" + k,
        blocked = c.local("uncertain", []).includes(lock);
      if (blocked && c.outcomes.get(lock) !== "Requesting…") {
        host.append(
          para(
            "An earlier submission is uncertain. Compare this refreshed evidence with My Requests. No automatic retry.",
          ),
          btn("I checked My Requests", () => {
            if (
              confirm(
                "Have you verified the outcome in Seerr? Unlock this title without submitting?",
              )
            ) {
              c.resolve(lock);
              c.outcomes.delete(lock);
              c.preview(data, k);
            }
          }),
        );
      }
      const allowed =
        !blocked &&
        !legacy() &&
        !c.p.native &&
        permitted(c.user, d.mediaType, k, c.cfg);
      if (!allowed)
        host.append(para("Use native request options when available."));
      if (d.mediaType === "movie") {
        if (
          allowed &&
          !m?.requests?.some(
            (r) => r.is4k === k && [1, 2].includes(r.status),
          ) &&
          (!m || [1, 7].includes(m[k ? "status4k" : "status"]))
        )
          host.append(
            btn(
              "Review " + quality(k) + " movie",
              () => c.submit(data, k),
              true,
            ),
          );
      } else seasons(c, host, data, k, allowed);
      host.append(el("h3", {}, "Local lists and sharing"), actions);
      if (c.admin) diagnostics(c, host, data);
    } catch {
      if (host.isConnected) {
        host.replaceChildren(
          para("Unable to verify title details. Use native controls."),
          btn("Try again", () => c.preview(d, k)),
        );
        c.error("Title details");
      }
    }
  };
}
function seasons(c, host, data, k, allowed) {
  const rows = grid(data, k),
    selected = new Set(),
    list = el("div"),
    summary = para("");
  const review = btn(
    "Review " + quality(k) + " seasons",
    () => {
      const numbers = [...selected].sort((a, b) => a - b);
      c.submit({ ...data, reviewedNumbers: numbers.join() }, k, numbers);
    },
    true,
  );
  function draw() {
    list.replaceChildren();
    for (const { n, state, count } of rows) {
      const row = field(
        "S" + n + " · " + state + " · " + count + " announced",
        selected.has(n),
        (v) => {
          if (v) selected.add(n);
          else selected.delete(n);
          update();
        },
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
                (v) => v && Number.isFinite(Date.parse(v)),
              )
                ? dates.filter(
                    (v) => v <= new Date().toISOString().slice(0, 10),
                  ).length + " aired"
                : "Aired unknown";
            } catch {
              b.textContent = "Aired unknown";
            }
          }),
        );
      list.append(line);
    }
    update();
  }
  function update() {
    review.disabled = !selected.size;
    summary.textContent =
      quality(k) +
      " · Selected " +
      ([...selected].sort((a, b) => a - b).join(", ") || "none");
  }
  host.append(
    el("h3", {}, quality(k) + " seasons"),
    para(
      "Select the missing seasons you want. Use Seerr to review partial seasons.",
    ),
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
        }),
      ),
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
      const m = part.mediaInfo,
        state =
          m?.status === 5
            ? "Owned"
            : m?.hasActiveRequest || [2, 3].includes(m?.status)
              ? "Requested"
              : !m || [1, 7].includes(m.status)
                ? "Missing"
                : media[m.status] || "Unknown";
      if (only && state !== "Missing") continue;
      const d = { ...part, mediaType: "movie" };
      list.append(
        box(
          link(part.title || key(d), c.base + "/movie/" + d.id),
          state,
          btn("Inspect", () => c.preview(d)),
          c.listButton(d, "shortlist"),
        ),
      );
    }
    if (!list.children.length) list.append(para("No matching titles"));
  }
  host.append(
    box(
      btn("Review missing", () => draw(true)),
      btn("Show all", () => draw(false)),
    ),
    list,
  );
  draw(false);
}
function diagnostics(c, h, d) {
  const m = d.mediaInfo,
    links = c.local("links", {});
  h.append(
    el("h3", {}, "Operator evidence"),
    para(
      "TMDB " +
        d.id +
        " · Seerr media " +
        (m?.id || "Unknown") +
        " · Service ID " +
        (m?.externalServiceId ?? "Unknown"),
    ),
    para(
      "File import · Check in service. A transfer or reported file count cannot confirm playback.",
    ),
    box(
      link(
        "TMDB",
        "https://www.themoviedb.org/" + d.mediaType + "/" + d.id,
        true,
      ),
      link("Manage", c.base + "/" + d.mediaType + "/" + d.id + "?manage=1"),
      link("Issues", c.base + "/issues"),
    ),
  );
  for (const name of [
    "Jellyfin",
    "Plex",
    "Emby",
    d.mediaType === "movie" ? "Radarr" : "Sonarr",
  ]) {
    const base = safeUrl(links[name]);
    if (!base || /[?#]/.test(base)) continue;
    const slug = m?.externalServiceSlug,
      exact =
        ["Radarr", "Sonarr"].includes(name) &&
        typeof slug === "string" &&
        /^[a-z0-9_-]+$/i.test(slug);
    const href = exact
      ? base.replace(/\/$/, "") +
        (name === "Radarr" ? "/movie/" : "/series/") +
        slug
      : base;
    const open = (url) => async () => {
      if ((await c.verify()) && c.admin)
        window.open(url, "_blank", "noopener,noreferrer");
    };
    h.append(
      btn(
        name + (exact ? " · Standard title" : " · open and search"),
        open(href),
      ),
    );
    const high = m?.externalServiceSlug4k;
    if (
      ["Radarr", "Sonarr"].includes(name) &&
      typeof high === "string" &&
      /^[a-z0-9_-]+$/i.test(high)
    )
      h.append(
        btn(
          name + " · 4K title",
          open(
            base.replace(/\/$/, "") +
              (name === "Radarr" ? "/movie/" : "/series/") +
              high,
          ),
        ),
      );
  }
}
export function integrations(c) {
  const h = c.panel("Service links"),
    values = c.local("links", {});
  h.append(
    para(
      "Operator only. Enter trusted service base URLs without credentials, query or fragment. Blank removes a link.",
    ),
  );
  for (const n of ["Jellyfin", "Plex", "Emby", "Radarr", "Sonarr"])
    h.append(field(n, values[n] || "", (v) => (values[n] = v)));
  h.append(
    btn("Save links", async () => {
      for (const s of Object.values(values))
        if (s && (!safeUrl(s) || /[?#]/.test(s)))
          return c.toast("Use a valid HTTP(S) base URL");
      if ((await c.verify()) && c.admin && c.put("links", values)) c.home();
    }),
  );
}
