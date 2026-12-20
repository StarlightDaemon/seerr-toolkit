import { test } from "node:test";
import assert from "node:assert/strict";
import {
  grid,
  result,
  identify,
  safeUrl,
  permitted,
  matches,
  facts,
} from "../src/model.js";
import { decode, fresh, groups } from "../src/settings.js";
import { readFileSync } from "node:fs";
test("F01 profiles, damaged and unsupported schemas, size, invalid shortcuts and settings", () => {
  const d = fresh();
  d.profiles.push(["Family", { ...d.prefs }]);
  assert.deepEqual(decode(JSON.stringify(d)), d);
  for (const v of [
    "{",
    " ".repeat(65537),
    ...[
      { ...d, version: 2 },
      { ...d, links: [] },
      { ...d, prefs: { ...d.prefs, limit: 0 } },
      { ...d, prefs: { ...d.prefs, toolKey: "f" } },
      { ...d, profiles: [["http://private", d.prefs]] },
    ].map((v) => JSON.stringify(v)),
  ])
    assert.throws(() => decode(v));
});
test("F02 narrow rules, title paths, independent permissions", () => {
  const rules = [
    ...readFileSync("seerr-toolkit.user.js", "utf8").matchAll(
      /@include +\/(.+)\/$/gm,
    ),
  ].map((m) => new RegExp(m[1]));
  for (const host of [
    "localhost",
    "10.15.1.1",
    "192.168.1.1",
    "172.31.5.7",
    "[::1]",
    "[fd12::1]",
    "seerr.lan",
  ])
    assert(rules.some((r) => r.test("http://" + host + ":5055/")));
  for (const host of [
    "example.org:5055",
    "seerr:80",
    "172.32.0.1:5055",
    "8.8.8.8:5055",
  ])
    assert(!rules.some((r) => r.test("https://" + host + "/")));
  for (const s of [
    "/movie/0",
    "/tv/2?x",
    "/movie/9007199254740993",
    "/movie/-1",
    "/x/movie/1",
  ])
    assert(!identify(s, ""));
  assert.equal(identify("/s/movie/13", "/s").id, 13);
  assert(
    !permitted({ permissions: 32 }, "tv", true, { series4kEnabled: true }),
  );
  assert(!permitted({ permissions: 2 }, "tv", true, {}));
});
test("F02 response classes and ambiguous writes", () => {
  const p = { mediaType: "tv", mediaId: 5, is4k: false },
    error = "You do not have permission to access this endpoint";
  for (const [s, b, expected] of [
    [201, { id: 1, status: 1 }, "Pending"],
    [201, { id: 1, status: 2 }, "Requested"],
    [201, null, "Uncertain"],
    [201, { id: 1, status: 1, is4k: true }, "Uncertain"],
    [202, null, "Already"],
    [409, null, "Already"],
    [401, {}, "Signed"],
    [403, { error }, "Signed"],
    [403, { error, message: "quota" }, "Denied"],
    [403, null, "Denied"],
    [429, null, "Rate"],
    [500, null, "Uncertain"],
    [302, null, "Uncertain"],
  ])
    assert(result(s, b, p).startsWith(expected));
  assert.match(result(202, null, { mediaType: "movie" }), /Uncertain/);
});
test("F03 strict seasons, dates, coverage, partial and 4K", () => {
  const s = { seasonNumber: 1, episodeCount: 6, airDate: "2020-01-01" };
  for (const n of [0, 1, 5, 6, 7])
    assert.equal(
      grid({
        seasons: Array.from({ length: n }, (_, i) => ({
          ...s,
          seasonNumber: i + 1,
        })),
      }).filter((v) => v.eligible).length,
      n,
    );
  for (const bad of [
    null,
    { ...s, seasonNumber: -1 },
    { ...s, episodeCount: "6" },
    s,
  ])
    assert.throws(() => grid({ seasons: [s, bad] }));
  const d = {
    seasons: [
      s,
      { ...s, seasonNumber: 0 },
      { ...s, seasonNumber: 2, airDate: "2999-01-01" },
      { ...s, seasonNumber: 3, airDate: null },
    ],
    mediaInfo: {
      requests: [],
      seasons: [{ seasonNumber: 1, status: 4, status4k: 1 }],
    },
  };
  assert.deepEqual(
    grid(d).map((v) => v.state),
    ["Special", "Partial", "Future", "Unknown"],
  );
  assert.equal(grid(d, true)[1].state, "Missing");
});
test("F04/05 discovery combines fields and unknowns", () => {
  const f = facts({
    mediaType: "tv",
    firstAirDate: "2020-01-01",
    voteAverage: 7,
    originalLanguage: "de",
    genres: [{ name: "Drama" }],
    mediaInfo: { status: 4, status4k: 5 },
  });
  assert(
    matches(f, {
      onlyMissing: true,
      language: "de",
      genre: "dram",
      min: 2020,
      rating: 7,
      quality: "4K",
      release: "Released",
    }),
  );
  assert(!matches(f, { max: 2019 }));
  assert(matches(facts({}), { unknown: true }));
});
test("F08 reject unsafe links", () => {
  for (const s of [
    "file:///a",
    "https://user:pass@host",
    "javascript:alert(1)",
    "/local",
    "http://host?token=x",
    "https://a\\@b",
    "data:text/plain,a",
  ])
    assert(!safeUrl(s));
  assert.equal(
    safeUrl("https://service.invalid/app"),
    "https://service.invalid/app",
  );
});
test("Existing settings and profiles default to page mode", () => {
  const d = fresh();
  d.prefs.movies = true;
  d.profiles.push(["Family", { ...d.prefs }]);
  const old = structuredClone(d);
  old.prefs.accent = "Indigo";
  old.profiles[0][1].accent = "Indigo";
  delete old.prefs.popup;
  delete old.profiles[0][1].popup;
  assert.deepEqual(decode(JSON.stringify(old)), d);
  old.prefs.accent = "Amber";
  assert.equal(decode(JSON.stringify(old)).prefs.accent, "Amber");
  old.prefs.popup = "false";
  assert.throws(() => decode(JSON.stringify(old)));
});

test("Sidebar defaults upgrade older preferences and profiles without accepting malformed switches", () => {
  const current = fresh();
  current.prefs.tv = true;
  current.profiles.push(["Family", { ...current.prefs, accent: "Amber" }]);
  const prior = structuredClone(current);
  for (const k of Object.keys(groups.Sidebar)) {
    delete prior.prefs[k];
    delete prior.profiles[0][1][k];
  }
  assert.deepEqual(decode(JSON.stringify(prior)), current);
  prior.prefs.menuIcons = true;
  assert.throws(() => decode(JSON.stringify(prior)));
  current.prefs.menuIcons = false;
  current.profiles[0][1].menuSearch = false;
  assert.deepEqual(decode(JSON.stringify(current)), current);
  current.prefs.menuLists = "true";
  assert.throws(() => decode(JSON.stringify(current)));
});
test("Sidebar order migration preserves visibility and rejects invalid rankings", () => {
  const d = fresh();
  d.prefs.menuSearch = false;
  d.profiles.push(["Movie night", { ...d.prefs }]);
  const old = structuredClone(d);
  for (const prefs of [old.prefs, old.profiles[0][1]]) {
    for (const k of ["customNative", "customTools", "toolOrder", "nativeOrder"])
      delete prefs[k];
  }
  assert.deepEqual(decode(JSON.stringify(old)), d);
  for (const key of ["toolOrder", "nativeOrder"]) {
    const order = d.prefs[key].split(",");
    for (const value of [
      "",
      null,
      order,
      [...order, order[0]].join(","),
      [order[1], ...order.slice(1)].join(","),
      ["unknown", ...order.slice(1)].join(","),
    ]) {
      const bad = structuredClone(d);
      bad.profiles[0][1][key] = value;
      assert.throws(() => decode(JSON.stringify(bad)));
    }
    d.prefs[key] = order.reverse().join(",");
  }
  assert.deepEqual(decode(JSON.stringify(d)), d);
});
test("Native links start visible in dev.7 settings and profiles and reject incomplete visibility data", () => {
  const d = fresh();
  d.prefs.customNative = true;
  d.profiles.push(["Household", { ...d.prefs, menuLists: false }]);
  const old = structuredClone(d);
  const fields = Object.keys(groups.Sidebar).filter((k) =>
    k.startsWith("nav_"),
  );
  assert.equal(fields.length, 8);
  for (const k of fields) {
    assert.equal(d.prefs[k], true);
    delete old.prefs[k];
    delete old.profiles[0][1][k];
  }
  assert.deepEqual(decode(JSON.stringify(old)), d);
  old.prefs.nav_movies = false;
  assert.throws(() => decode(JSON.stringify(old)));
  d.profiles[0][1].nav_requests = false;
  assert.deepEqual(decode(JSON.stringify(d)), d);
  d.prefs.nav_settings = "false";
  assert.throws(() => decode(JSON.stringify(d)));
});
