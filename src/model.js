export const media = [
  "Unknown",
  "Unknown",
  "Pending",
  "Processing",
  "Partial",
  "Available",
  "Blocklisted",
  "Deleted",
];
export const states = [
  "Unknown",
  "Pending approval",
  "Approved",
  "Declined",
  "Failed",
  "Completed",
];
export const valid = (n) => Number.isSafeInteger(n) && n > 0;
export const quality = (k) => (k ? "4K" : "Standard");
export const can = (u, mask) => !!(u.permissions & (2 | mask));
export const permitted = (u, kind, k, cfg) =>
  k
    ? cfg[kind === "movie" ? "movie4kEnabled" : "series4kEnabled"] === true &&
      can(u, 1024 | (kind === "movie" ? 2048 : 4096))
    : can(u, 32 | (kind === "movie" ? 262144 : 524288));
export const loggedOut = (s, b) =>
  s === 401 ||
  (s === 403 &&
    b?.error === "You do not have permission to access this endpoint" &&
    typeof b.message !== "string");
export function result(s, b, p) {
  if (loggedOut(s, b)) return "Signed out";
  if (s === 403) return "Denied · check permissions, quota or blocklist";
  if (s === 429) return "Rate limited · wait before trying again";
  if (s === 409 || (s === 202 && p.mediaType === "tv"))
    return "Already requested or available";
  if (
    s === 201 &&
    valid(b?.id) &&
    [1, 2].includes(b.status) &&
    (!("is4k" in b) || b.is4k === p.is4k) &&
    (!b.media || b.media.tmdbId === p.mediaId) &&
    (!b.type || b.type === p.mediaType)
  )
    return b.status === 1 ? "Pending approval" : "Requested · approved";
  return "Uncertain · check My Requests before trying again";
}
export function grid(
  d,
  k = false,
  now = new Date().toISOString().slice(0, 10),
) {
  if (!Array.isArray(d.seasons)) throw Error("seasons");
  const seen = new Set(),
    info = d.mediaInfo,
    field = k ? "status4k" : "status";
  return d.seasons
    .map((s) => {
      const n = s?.seasonNumber,
        count = s?.episodeCount;
      if (
        !Number.isSafeInteger(n) ||
        n < 0 ||
        seen.has(n) ||
        !Number.isSafeInteger(count) ||
        count < 0
      )
        throw Error("seasons");
      seen.add(n);
      const date = s.airDate,
        known =
          /^\d{4}-\d\d-\d\d$/.test(date) &&
          Number.isFinite(Date.parse(date)) &&
          new Date(date).toISOString().startsWith(date);
      const status = info?.seasons?.find((v) => v.seasonNumber === n)?.[field];
      const covered = info?.requests?.some(
        (r) =>
          r.is4k === k &&
          ![3, 5].includes(r.status) &&
          r.seasons?.some((v) => v.seasonNumber === n),
      );
      const inconsistent =
        info &&
        ((info[field] === 5 && status !== 5) ||
          ([2, 3].includes(info[field]) &&
            !info.requests?.length &&
            !info.seasons?.length) ||
          info.requests?.some(
            (r) =>
              r.is4k === k &&
              ![3, 5].includes(r.status) &&
              !Array.isArray(r.seasons),
          ));
      const state = !n
        ? "Special"
        : !known || !count
          ? "Unknown"
          : date > now
            ? "Future"
            : info?.[field] === 6
              ? "Blocklisted"
              : status === 5
                ? "Available"
                : status === 4
                  ? "Partial"
                  : covered || [2, 3].includes(status)
                    ? "Requested"
                    : status === 6
                      ? "Blocklisted"
                      : status != null && ![1, 7].includes(status)
                        ? "Unknown"
                        : inconsistent ||
                            (info &&
                              (!Array.isArray(info.seasons) ||
                                !Array.isArray(info.requests)))
                          ? "Unknown"
                          : "Missing";
      return {
        n,
        count,
        state,
        eligible: n > 0 && known && date <= now && count > 0,
        ambiguous: n > 0 && count > 0 && (!known || state === "Unknown"),
      };
    })
    .sort((a, b) => a.n - b.n);
}
export function safeUrl(s) {
  try {
    if (
      typeof s !== "string" ||
      !/^https?:\/\/[^/]/i.test(s) ||
      /[\s\\]/.test(s)
    )
      return;
    const u = new URL(s);
    if (
      !u.username &&
      !u.password &&
      !/[?&#](api[_-]?key|token|password|auth|access_token)=/i.test(s)
    )
      return u.href;
  } catch {
    return;
  }
}
export function facts(d) {
  const m = d.mediaInfo,
    date = d.releaseDate || d.firstAirDate,
    score = d.voteAverage;
  return {
    type: d.mediaType,
    year: date?.slice(0, 4) || d.year,
    date,
    language: d.originalLanguage,
    runtime: d.runtime ? d.runtime + " min" : undefined,
    rating: typeof score === "number" ? score : undefined,
    genre: [
      ...(d.genres || []).flatMap((g) => [g.name, g.id]),
      ...(d.genreIds || []),
    ].join(", "),
    availability:
      media[m?.status] || (!m && d.verified ? "Missing" : "Unknown"),
    quality: m?.status4k ? "4K " + media[m.status4k] : undefined,
    request:
      states[m?.requests?.find((r) => !r.is4k)?.status] ||
      (m?.hasActiveRequest || [2, 3].includes(m?.status)
        ? "Requested"
        : d.verified && !m
          ? "None"
          : "Unknown"),
  };
}
export function matches(f, x) {
  const unknown = !f.availability || f.availability === "Unknown";
  const requested = !["None", "Unknown", "Declined"].includes(f.request);
  return (
    (!x.type || x.type === f.type) &&
    (!x.min || +f.year >= +x.min) &&
    (!x.max || +f.year <= +x.max) &&
    (!x.rating || f.rating >= +x.rating) &&
    (!x.language || f.language === x.language) &&
    (!x.genre ||
      f.genre
        ?.toLowerCase()
        .split(", ")
        .some((v) =>
          /^\d+$/.test(x.genre)
            ? v === x.genre
            : v.includes(x.genre.toLowerCase()),
        )) &&
    (!x.release ||
      (f.date &&
        (x.release === "Released"
          ? f.date <= new Date().toISOString().slice(0, 10)
          : f.date > new Date().toISOString().slice(0, 10)))) &&
    (!x.availability || x.availability === f.availability) &&
    (!x.quality ||
      (x.quality === "4K"
        ? f.quality === "4K Available"
        : f.availability === "Available")) &&
    (!x.request ||
      (x.request === "Requested"
        ? requested
        : x.request === "Unknown"
          ? f.request === "Unknown"
          : f.request === "None")) &&
    (!x.hideAvailable || f.availability !== "Available") &&
    (!x.hideRequested || !requested) &&
    (!x.onlyMissing ||
      ["Missing", "Partial", "Deleted"].includes(f.availability)) &&
    (!x.unknown || unknown)
  );
}
export function identify(path, base) {
  if (!path?.startsWith(base + "/")) return;
  const m = /^\/(movie|tv|collection)\/(\d+)\/?$/.exec(path.slice(base.length));
  if (m && valid(+m[2])) return { mediaType: m[1], id: +m[2] };
}
export const key = (d) => d.mediaType + ":" + d.id;
