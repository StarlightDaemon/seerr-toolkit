import { grid, key, permitted, quality, result, identify } from "./model.js";
import { box, btn, para } from "./ui.js";
export const cardSelector = '[data-testid="title-card"]';
export function target(button, base) {
  if (!button || button.disabled) return;
  const card = button.closest(cardSelector),
    wrap = button.parentElement,
    a = wrap?.previousElementSibling;
  if (
    !card ||
    wrap.tagName !== "DIV" ||
    a?.tagName !== "A" ||
    !card.contains(a) ||
    wrap.querySelectorAll("button").length !== 1
  )
    return;
  const d = identify(a.getAttribute("href"), base);
  if (d && d.mediaType !== "collection")
    return {
      ...d,
      title:
        card.querySelector('[data-testid="title-card-title"]')?.textContent ||
        key(d),
      button,
    };
}
export const legacy = () =>
  !!document.getElementById("seerr-no-confirm-request-style");
export function requests(c) {
  const busy = new Map(),
    pass = new WeakSet();

  function native(d) {
    if (!d.button || legacy())
      return c.toast("Use Seerr’s native request options");
    const b = [
      d.button,
      ...document.querySelectorAll(cardSelector + " button"),
    ].find((b) => b.isConnected && key(target(b, c.base) || {}) === key(d));
    if (!b) return c.toast("Card changed · use native options");
    pass.add(b);
    try {
      b.click();
    } finally {
      pass.delete(b);
    }
  }
  c.submit = async (d, k = false, selection = null, reviewed = false) => {
    const id = key(d),
      lock = id + ":" + k,
      kind = d.mediaType;
    if (
      c.signal.aborted ||
      legacy() ||
      c.p.native ||
      !permitted(c.user, kind, k, c.cfg)
    )
      return c.toast("Use native options · request handler unavailable");
    if (busy.has(lock) || c.outcomes.has(lock))
      return c.toast(
        c.outcomes.get(lock) ||
          quality(k) + " · " + (d.title || d.name || id) + " · Checking…",
        lock,
      );
    const last = c.local("uncertain", []);
    if (last.includes(lock))
      return c.toast("Uncertain · refresh title and check My Requests");
    const ctrl = new AbortController();
    if (!d.button && !reviewed)
      c.panelSignal?.addEventListener("abort", () => ctrl.abort(), {
        once: true,
      });
    busy.set(lock, ctrl);
    const cancelled = () =>
      ctrl.signal.aborted || c.signal.aborted || busy.get(lock) !== ctrl;
    let sent = false;
    try {
      const p = { mediaId: d.id, mediaType: kind, is4k: k };
      if (kind === "tv") {
        const current = await c.details(d, ctrl.signal);
        if (cancelled()) return;
        const rows = grid(current, k),
          eligible = rows.filter((s) => s.eligible),
          missing = rows.filter((s) => s.state === "Missing").map((s) => s.n);
        if (selection) {
          if (
            !selection.length ||
            selection.some((n) => !missing.includes(n)) ||
            selection.join() !== d.reviewedNumbers
          ) {
            c.toast("Season availability changed · review again");
            return c.preview(d, k);
          }
          p.seasons = selection;
        } else {
          if (
            !eligible.length ||
            eligible.length > c.p.limit ||
            rows.some((s) => s.ambiguous) ||
            !missing.length
          )
            return native(d);
          p.seasons = missing;
        }
      }
      if (cancelled()) return;
      const label =
        quality(k) +
        " · " +
        (d.title || d.name || id) +
        (p.seasons ? " · Seasons " + p.seasons.join(", ") : "");
      if (!reviewed && (c.p.review || k || !d.button)) {
        const host = c.panel("Review request");
        host.append(
          para(label),
          box(
            btn(
              "Submit " + quality(k),
              () => {
                c.close();
                c.submit(
                  { ...d, reviewedNumbers: p.seasons?.join() },
                  k,
                  p.seasons,
                  true,
                );
              },
              true,
            ),
            btn("Cancel", c.close),
          ),
        );
        return;
      }
      if (!(await c.verify()) || cancelled() || legacy()) return;
      if (k && !permitted(c.user, kind, k, await c.api.get("settings/public")))
        return c.toast("4K unavailable · nothing sent");
      if (cancelled() || legacy()) return;
      if (
        d.button &&
        !reviewed &&
        (!d.button.isConnected || key(target(d.button, c.base) || {}) !== id)
      ) {
        c.toast("Card changed · nothing sent");
        return;
      }
      if (c.local("uncertain", []).length >= 128)
        return c.toast("Resolve uncertain requests before continuing");
      if (
        !c.put("uncertain", [...new Set([...c.local("uncertain", []), lock])])
      )
        return;
      sent = true;
      busy.set(lock, null);
      c.toast(label + " · Requesting…", lock);
      c.outcomes.set(lock, "Requesting…");
      c.sync();
      let answer;
      try {
        answer = result(...(await c.api.post(p)), p);
      } catch {
        answer = "Uncertain · check My Requests before trying again";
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
      c.toast(label + " · " + answer, lock);
      c.sync();
    } catch {
      if (!cancelled() && !sent) {
        if (kind === "tv" && d.button && !reviewed) native(d);
        else c.toast("Could not verify request · nothing sent");
      }
    } finally {
      if (busy.get(lock) === ctrl || sent) busy.delete(lock);
    }
  };
  c.resolve = (lock) =>
    c.put(
      "uncertain",
      c.local("uncertain", []).filter((x) => x !== lock),
    );
  c.on(
    document,
    "click",
    (e) => {
      if (
        e.button !== 0 ||
        c.p.native ||
        legacy() ||
        !(e.target instanceof Element)
      )
        return;
      const b = e.target.closest("button"),
        d = target(b, c.base);
      if (
        !d ||
        pass.has(b) ||
        !(d.mediaType === "movie" ? c.p.movies : c.p.tv) ||
        !permitted(c.user, d.mediaType, false, c.cfg)
      )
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
    true,
  );
}
