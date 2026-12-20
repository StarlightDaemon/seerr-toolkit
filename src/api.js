import { loggedOut, valid } from "./model.js";
export function fingerprint() {
  try {
    const next = JSON.parse(
      document.querySelector('script#__NEXT_DATA__[type="application/json"]')
        .textContent,
    );
    const cfg = next.props.currentSettings;
    if (
      !["movie4kEnabled", "series4kEnabled", "partialRequestsEnabled"].every(
        (k) => typeof cfg[k] === "boolean",
      )
    )
      return;
    const asset = document
      .querySelector('script[src*="/_next/"]')
      ?.getAttribute("src");
    const base = (next.assetPrefix || asset?.split("/_next/")[0] || "").replace(
      /\/$/,
      "",
    );
    if (
      base &&
      (!/^([/][\w-]+)+$/.test(base) ||
        (!location.pathname.startsWith(base + "/") &&
          location.pathname !== base))
    )
      return;
    return { base, cfg };
  } catch {
    return;
  }
}
export function client(base, signal, expired) {
  const reads = new Map(),
    queue = [],
    cool = new Map();
  let active = 0;
  const pump = () => {
    while (active < 4 && queue.length) {
      active++;
      queue
        .shift()()
        .finally(() => {
          active--;
          pump();
        });
    }
  };
  async function send(path, body, cancel) {
    const timer = new AbortController(),
      timeout = setTimeout(() => timer.abort(), 12000);
    try {
      const headers = { Accept: "application/json" };
      if (body) {
        const cookies = document.cookie
          .split(/;\s*/)
          .filter((s) => s.startsWith("XSRF-TOKEN="));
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
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.any([
          signal,
          timer.signal,
          ...(cancel ? [cancel] : []),
        ]),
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
        cool.set(path, Date.now() + (r.status === 429 ? 30000 : 2000));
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
        () => reads.delete(path),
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
      if (
        !valid(u.id) ||
        !Number.isSafeInteger(u.permissions) ||
        u.permissions < 0
      )
        throw Error("account");
      return { id: u.id, permissions: u.permissions };
    },
  };
}
