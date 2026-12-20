import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { readFileSync, existsSync, mkdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { html, card, seasons, settings } from "./fixture.js";
import { fresh } from "../src/settings.js";
const source = readFileSync("seerr-toolkit.user.js", "utf8"),
  old =
    process.env.REFERENCE_REPO ||
    "../../../Seerr-No-Confirm-Request/development/seerr-no-confirm-request-source";
const dir = process.env.EVIDENCE || "../../evidence";
mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH,
  args: ["--disable-background-networking", "--no-sandbox"],
});
const errors = [],
  unexpected = [];
let p, m;
const button = (name) =>
  p
    .getByRole("button", { name, exact: true })
    .and(
      p.locator(
        name === "Toolkit Settings"
          ? "button"
          : "button:not(.st-submenu button)",
      ),
    );
const menuItem = (name) =>
  p.locator(".st-submenu").getByRole("button", { name, exact: true });
const click = (name) => button(name).first().click();
const wait = (s) => p.getByText(s, { exact: false }).first().waitFor();
const native = (i) => p.locator(".native").nth(i);
const pause = (n = 100) => p.waitForTimeout(n);
const count = () => p.locator(".st-card").count();
const shot = (name) => p.screenshot({ path: dir + "/" + name + ".png" });
const expectWrite = (mediaId, mediaType = "movie", is4k = false, nums) =>
  m.expected.push({
    mediaId,
    mediaType,
    is4k,
    ...(nums ? { seasons: nums } : {}),
  });
async function setup(opt = {}) {
  if (p) {
    assert.deepEqual(m.expected, []);
    await p.context().close();
  }
  const ctx = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    serviceWorkers: "block",
  });
  p = await ctx.newPage();
  p.setDefaultTimeout(3500);
  p.on("console", (msg) => {
    if (
      /PrivateName|example-token|secret.invalid|SyntheticCookie/.test(
        msg.text(),
      )
    )
      errors.push("sensitive console output");
  });
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  const base = opt.base || "",
    origin = "https://fixture.invalid",
    state = (m = {
      user: { id: 1, permissions: 32 },
      version: "3.5.2",
      calls: [],
      expected: [],
      writes: [],
      status: 201,
      reply: { id: 20, status: 1 },
      tv: { id: 2, name: "Northern Lights", seasons: seasons(5) },
      requests: [],
      ...opt,
    });
  await ctx.route("**/*", async (route) => {
    const req = route.request(),
      url = new URL(req.url()),
      path = url.pathname.slice((base + "/api/v1/").length);
    const send = (json, status = 200) =>
      route.fulfill({ status, json }).catch(() => {});
    if (url.origin !== origin) {
      unexpected.push("external");
      return route.abort();
    }
    if (req.isNavigationRequest() && req.method() === "GET")
      return route.fulfill({
        contentType: "text/html",
        body: opt.fake ? "<main>Other</main>" : html(base, opt.count),
      });
    if (!url.pathname.startsWith(base + "/api/v1/")) {
      unexpected.push(url.pathname);
      return route.abort();
    }
    state.calls.push(req.method() + " " + path + url.search);
    if (req.method() !== "GET") {
      const payload = req.postDataJSON();
      if (
        req.method() !== "POST" ||
        path !== "request" ||
        !state.expected.length
      )
        unexpected.push("unexpected write");
      else
        try {
          assert.deepEqual(payload, state.expected.shift());
        } catch (e) {
          unexpected.push(e.message);
        }
      state.writes.push(payload);
      if (state.csrf && req.headers()["x-xsrf-token"] !== "example-token")
        unexpected.push("csrf");
      if (state.fail) return route.abort();
      if (state.redirect)
        return route.fulfill({ status: 302, headers: { location: "/wrong" } });
      if (state.hang) return;
      return send(state.reply, state.status);
    }
    if (path === "status") return send({ version: state.version });
    if (path === "auth/me") return send(state.user, state.auth || 200);
    if (path === "settings/public") return send(settings);
    if (path === "tv/2") {
      const data = structuredClone(state.tv);
      if (state.delay) await new Promise((r) => setTimeout(r, state.delay));
      return send(data, state.tvStatus || 200);
    }
    if (path === "tv/2/season/1")
      return send({ seasonNumber: 1, episodes: seasons(6) });
    if (path === "collection/7")
      return send({
        id: 7,
        name: "Set",
        parts: [
          { id: 1, title: "Owned movie", mediaInfo: { status: 5 } },
          { id: 8, title: "Missing movie" },
        ],
      });
    if (/^movie\/\d+$/.test(path))
      return send({
        id: Number(path.split("/")[1]),
        title: "Movie " + path.split("/")[1],
        releaseDate: "2024-01-01",
        originalLanguage: "en",
        voteAverage: 8,
        ...state.movie,
      });
    if (path === "discover/movies") return send({ results: state.loaded });
    if (path === "user/1/quota")
      return send({ movie: { remaining: 2 }, tv: { limit: 0 } });
    if (path === "request") {
      if (
        !url.searchParams.has("requestedBy") &&
        !(state.user.permissions & 18)
      )
        unexpected.push("privileged read");
      const data = {
        pageInfo: { results: state.requests.length },
        results: state.requests,
      };
      if (state.slow) await new Promise((r) => setTimeout(r, 300));
      return send(data, state.queueStatus || 200);
    }
    unexpected.push(path);
    return route.abort();
  });
  await p.goto(origin + base + (opt.path || "/"));
  await p.evaluate(
    ({ prefs, first, base, denied, broken }) => {
      window.stats = { observers: 0, timers: 0 };
      const Native = window.MutationObserver;
      window.MutationObserver = class extends Native {
        observe(...args) {
          if (
            args[0] === document.body &&
            args[1].attributeFilter?.includes("href")
          ) {
            this.counted = true;
            window.stats.observers++;
          }
          return super.observe(...args);
        }
        disconnect() {
          if (this.counted) window.stats.observers--;
          return super.disconnect();
        }
      };
      const set = window.setTimeout,
        clear = window.clearTimeout,
        ids = new Set();
      window.setTimeout = (fn, ms, ...a) => {
        const id = set(() => {
          ids.delete(id);
          fn(...a);
        }, ms);
        if (ms === 60000) ids.add(id);
        return id;
      };
      window.clearTimeout = (id) => {
        ids.delete(id);
        clear(id);
      };
      window.polling = () => ids.size;
      if (denied)
        Object.defineProperty(window, "localStorage", {
          get() {
            throw new DOMException("denied", "SecurityError");
          },
        });
      else if (!first)
        localStorage.setItem(
          "seerr-toolkit.v1:" + base + ":1:settings",
          broken ? "bad" : JSON.stringify(prefs),
        );
    },
    {
      ...opt,
      prefs: {
        ...fresh(),
        prefs: { ...fresh().prefs, movies: true, tv: true, ...opt.prefs },
      },
      base,
    },
  );
  const inject = (content) => p.addScriptTag({ content });
  const legacy =
    opt.order &&
    execFileSync(
      "git",
      ["-C", old, "show", "v0.3.4:seerr-no-confirm-request.user.js"],
      { encoding: "utf8" },
    );
  if (opt.order === 1) await inject(legacy);
  await inject(source);
  if (opt.order === 2) await inject(legacy);
  if (opt.fake || opt.version || opt.auth) {
    await pause(180);
    return;
  }
  await p.locator(".st-menu").first().waitFor();
  await pause();
}
async function open() {
  await click("Toolkit Settings");
}
async function prefs() {
  await open();
  await p.locator(".st-settings").waitFor();
}
async function checkWrites(n) {
  await pause(150);
  assert.equal(m.writes.length, n);
  assert.deepEqual(unexpected, []);
}
async function toolPage(title) {
  await p
    .locator(".st-inlay")
    .getByRole("heading", { name: title, level: 1, exact: true })
    .waitFor();
  await p.locator("main .st-inlay .st-tool").waitFor();
  assert.equal(await p.locator(".st-inlay h1").innerText(), title);
  assert.equal(await p.locator("dialog[open]").count(), 0);
  assert.equal(await p.locator("main section").isVisible(), false);
}
try {
  await setup();
  const seerrSwitch = (id) =>
    p.locator('[data-list="nativeOrder"] [data-slot="' + id + '"] input');
  const visibleLinks = () =>
    p.locator(".sidebar nav > a:visible").allTextContents();
  const saveMenu = async () => {
    await click("Save settings");
    await menuItem("Toolkit Settings").waitFor();
  };
  await setup({ base: "/seerr" });
  await prefs();
  await click("Sidebar");
  assert.equal(await seerrSwitch("users").count(), 0);
  assert.equal(await seerrSwitch("toolkit").count(), 0);
  assert.equal(await p.getByLabel("Custom Seerr order").isChecked(), false);
  await seerrSwitch("movies").uncheck();
  await seerrSwitch("settings").uncheck();
  await shot("visibility");
  await click("Cancel");
  assert.deepEqual(await visibleLinks(), [
    "Discover",
    "Movies",
    "Series",
    "Requests",
    "Settings",
  ]);
  await prefs();
  await click("Sidebar");
  for (const id of ["movies", "requests", "settings"])
    await seerrSwitch(id).uncheck();
  await saveMenu();
  assert.deepEqual(await visibleLinks(), ["Discover", "Series"]);
  assert.equal(await p.locator("nav[data-st-ordered]").count(), 0);
  await menuItem("My Requests").click();
  await toolPage("My Requests");
  await shot("hidden");
  await p.reload();
  await p.addScriptTag({ content: source });
  await toolPage("My Requests");
  assert.deepEqual(await visibleLinks(), ["Discover", "Series"]);
  await prefs();
  await click("Sidebar");
  assert.equal(await seerrSwitch("settings").isChecked(), false);
  await p.getByLabel("Custom Seerr order").check();
  await seerrSwitch("discover").uncheck();
  await seerrSwitch("series").uncheck();
  await saveMenu();
  assert.deepEqual(await visibleLinks(), []);
  await p.evaluate(() => {
    const nav = document.querySelector(".sidebar nav");
    const link = document.createElement("a");
    link.href = "/seerr/requests";
    link.textContent = "Demandes";
    nav.querySelector('a[href="/seerr/requests"]').replaceWith(link);
  });
  await p
    .locator("a[data-st-nav-hidden]")
    .filter({ hasText: "Demandes" })
    .waitFor({ state: "attached" });
  assert.deepEqual(await visibleLinks(), []);
  await prefs();
  await click("Sidebar");
  await seerrSwitch("requests").check();
  await saveMenu();
  assert.deepEqual(await visibleLinks(), ["Demandes"]);
  await prefs();
  await click("Sidebar");
  await click("Reset Sidebar");
  await saveMenu();
  assert.equal((await visibleLinks()).length, 5);
  await checkWrites(0);
  console.log(
    "Native visibility, cancel, proxy, reload, remount, all-hidden recovery and reset passed",
  );
  await setup();
  const slot = (id) => p.locator('[data-slot="' + id + '"] .st-grip');
  const firstSlot = (key) =>
    p
      .locator('[data-list="' + key + '"] > div')
      .first()
      .getAttribute("data-slot");
  const nativeFirst = () =>
    p
      .locator(".sidebar nav")
      .evaluate(
        (nav) =>
          [...nav.children].sort(
            (a, b) =>
              a.getBoundingClientRect().top - b.getBoundingClientRect().top,
          )[0].textContent,
      );
  const firstTool = () => p.locator(".st-submenu button").first().textContent();
  await setup({ base: "/seerr" });
  await prefs();
  await click("Sidebar");
  assert(await slot("requests").isDisabled());
  await p.getByLabel("Custom Seerr order").check();
  await slot("menuSearch").hover();
  await p.mouse.down();
  const destination = await slot("menuRequests").boundingBox();
  await p.mouse.move(destination.x + 15, destination.y + 15, { steps: 8 });
  await p.locator(".st-before").waitFor();
  assert.equal(await p.locator(".st-drag-label").innerText(), "Quick search");
  await shot("drag");
  await p.mouse.up();
  assert.equal(await p.locator(".st-drag-label").count(), 0);
  await slot("requests").dragTo(slot("discover"));
  assert.equal(await firstSlot("toolOrder"), "menuSearch");
  assert.equal(await firstSlot("nativeOrder"), "requests");
  assert.equal(await nativeFirst(), "Discover");
  assert.equal(await firstTool(), "My Requests");
  await shot("order-editor");
  await p.setViewportSize({ width: 360, height: 760 });
  await p.locator(".st-inlay").evaluate((n) => n.scrollIntoView());
  await shot("order-mobile");
  assert(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  await p.setViewportSize({ width: 1280, height: 800 });
  await click("Cancel");
  await prefs();
  await click("Sidebar");
  assert.equal(await firstSlot("toolOrder"), "menuRequests");
  assert.equal(await firstSlot("nativeOrder"), "discover");
  await p.getByLabel("Custom Seerr order").check();
  await slot("menuSearch").dragTo(slot("menuRequests"));
  await slot("requests").dragTo(slot("discover"));
  await button("Move Seerr Toolkit up").click();
  await slot("toolkit").press("ArrowUp");
  await click("Save settings");
  await p.locator("nav[data-st-ordered]").waitFor();
  assert.equal(await nativeFirst(), "Requests");
  assert.equal(await firstTool(), "Quick search");
  await shot("ordered");
  await p.reload();
  await p.addScriptTag({ content: source });
  await p.locator("nav[data-st-ordered]").waitFor();
  assert.equal(await firstTool(), "Quick search");
  assert.equal(await nativeFirst(), "Requests");
  await p.evaluate(() => {
    const nav = document.querySelector(".sidebar nav");
    const copy = nav.cloneNode(false);
    copy.removeAttribute("data-st-ordered");
    for (const a of nav.querySelectorAll("a")) {
      const link = a.cloneNode(true);
      link.removeAttribute("style");
      copy.append(link);
    }
    nav.replaceWith(copy);
  });
  await p.locator("nav[data-st-ordered]").waitFor();
  assert.equal(await nativeFirst(), "Requests");
  await prefs();
  await click("Sidebar");
  await p.getByLabel("Custom toolkit order").uncheck();
  await p.getByLabel("Custom Seerr order").uncheck();
  await click("Save settings");
  await pause(180);
  assert.equal(await nativeFirst(), "Discover");
  assert.equal(await firstTool(), "My Requests");
  assert.equal(await p.locator("nav[data-st-ordered]").count(), 0);
  await prefs();
  await click("Sidebar");
  await p.getByLabel("Custom toolkit order").check();
  assert.equal(await firstSlot("toolOrder"), "menuSearch");
  await p.getByLabel("Custom Seerr order").check();
  assert.equal(await firstSlot("nativeOrder"), "requests");
  await click("Reset Sidebar");
  await click("Save settings");
  await pause(180);
  assert.equal(await nativeFirst(), "Discover");
  assert.equal(await firstTool(), "My Requests");
  await checkWrites(0);
  console.log(
    "Dragging both menus, keyboard ordering, cancel, save, proxy, reload, remount, switches and reset passed",
  );
  await setup({ prefs: { popup: true } });
  await prefs();
  await click("Sidebar");
  await p.getByLabel("Custom Seerr order").check();
  await slot("requests").scrollIntoViewIfNeeded();
  await shot("order-popup");
  await click("Cancel");
  await setup();
  const paths = new Set();
  async function checkIcons() {
    const icons = await p.locator(".st-submenu button").evaluateAll((items) =>
      items.map((b) => {
        const svg = b.querySelector("svg[aria-hidden=true]");
        return svg?.querySelector("path")?.getAttribute("d");
      }),
    );
    for (const d of icons) {
      assert(d?.startsWith("M"));
      paths.add(d);
    }
    assert.equal(new Set(icons).size, icons.length);
  }
  await checkIcons();
  await prefs();
  await click("Sidebar");
  const sidebarOptions = () => p.locator(".st-sidebar-options");
  const option = (name) =>
    sidebarOptions().getByRole("checkbox", { name, exact: true });
  assert.equal(await option("Operator queue").count(), 0);
  assert.equal(await option("Service links").count(), 0);
  await shot("sidebar-settings");
  await option("Quick search").uncheck();
  await click("Cancel");
  assert.equal(await menuItem("Quick search").count(), 1);
  await prefs();
  await click("Sidebar");
  await option("Show sidebar icons").uncheck();
  await option("My Requests").uncheck();
  await option("Quick search").uncheck();
  await click("Save settings");
  await pause(200);
  await p.reload();
  await p.addScriptTag({ content: source });
  await menuItem("Toolkit Settings").waitFor();
  assert.equal(await p.locator(".st-submenu svg").count(), 0);
  assert.equal(await menuItem("My Requests").count(), 0);
  assert.equal(await menuItem("Quick search").count(), 0);
  await prefs();
  await click("Tools");
  await click("My Requests");
  await toolPage("My Requests");
  await click("Settings");
  await click("Sidebar");
  await click("Reset Sidebar");
  await click("Save settings");
  await menuItem("My Requests").waitFor();
  await checkIcons();
  await setup({ user: { id: 1, permissions: 2 }, path: "/tv/2" });
  await checkIcons();
  assert.equal(paths.size, 10);
  await prefs();
  await click("Sidebar");
  await option("Operator queue").uncheck();
  await option("Title details").uncheck();
  await click("Save settings");
  await pause(200);
  assert.equal(await menuItem("Operator queue").count(), 0);
  assert.equal(await menuItem("Title details").count(), 0);
  assert.equal(await menuItem("Service links").count(), 1);
  await checkWrites(0);
  console.log(
    "All ten sidebar icons, visibility, cancellation, persistence, tool access and reset passed",
  );
  await setup();
  const toggle = () => p.locator(".sidebar .st-menu");
  assert.equal(await toggle().getAttribute("aria-expanded"), "true");
  assert.equal(await menuItem("Operator queue").count(), 0);
  assert.equal(await menuItem("Service links").count(), 0);
  assert.equal(await menuItem("Title details").count(), 0);
  assert.equal(await menuItem("Filters").count(), 1);
  await menuItem("My Requests").click();
  await wait("No requests on this page");
  await toolPage("My Requests");
  assert.equal(
    await menuItem("My Requests").getAttribute("aria-current"),
    "page",
  );
  await shot("menu");
  await menuItem("Local lists").click();
  await toolPage("Local lists");
  await menuItem("Quick search").click();
  await toolPage("Quick search");
  await menuItem("Compatibility").click();
  await toolPage("Compatibility");
  await menuItem("Sections").click();
  await toolPage("Sections");
  await menuItem("Filters").click();
  await p.locator(".st-bar[open]").waitFor();
  await menuItem("My Requests").focus();
  await p.keyboard.press("Escape");
  assert.equal(await toggle().getAttribute("aria-expanded"), "false");
  assert(await toggle().evaluate((n) => document.activeElement === n));
  assert.equal(await menuItem("My Requests").count(), 0);
  await shot("collapsed");
  await p.reload();
  await p.addScriptTag({ content: source });
  await toggle().waitFor();
  assert.equal(await toggle().getAttribute("aria-expanded"), "false");
  await toggle().press("Enter");
  await prefs();
  await p.getByLabel("One-click movies").uncheck();
  const prompt = p.waitForEvent("dialog").then((d) => d.dismiss());
  await menuItem("My Requests").click();
  await prompt;
  assert.equal(await p.getByLabel("One-click movies").isChecked(), false);
  await checkWrites(0);
  await setup({
    prefs: { center: false, filters: false },
    user: { id: 1, permissions: 2 },
  });
  assert.equal(await menuItem("My Requests").count(), 0);
  assert.equal(await menuItem("Operator queue").count(), 0);
  assert.equal(await menuItem("Filters").count(), 0);
  await menuItem("Service links").click();
  await toolPage("Service links");
  await setup({ path: "/tv/2", user: { id: 1, permissions: 2 } });
  await menuItem("Operator queue").click();
  await toolPage("Operator queue");
  await menuItem("Title details").click();
  await toolPage("Title details");
  await setup({ prefs: { popup: true } });
  await menuItem("My Requests").click();
  await p.locator("dialog[open]").waitFor();
  await wait("No requests on this page");
  await checkWrites(0);
  console.log(
    "Sidebar direct tools, collapse persistence, keyboard, draft, roles, context and popup passed",
  );
  await setup({
    base: "/seerr",
    path: "/?sort=year",
    prefs: { poll: true },
    requests: [
      {
        id: 9,
        type: "tv",
        media: { tmdbId: 2, status: 4 },
        requestedBy: { id: 1 },
        status: 1,
        is4k: false,
        createdAt: "2020-01-01",
        updatedAt: "2026-12-18",
      },
    ],
  });
  const start = p.url();
  await prefs();
  await click("Tools");
  await click("My Requests");
  await toolPage("My Requests");
  await wait("1 aging");
  assert.equal(p.url(), start + "#seerr-toolkit/my-requests");
  await shot("requests");
  await p.setViewportSize({ width: 360, height: 760 });
  await shot("requests-mobile");
  assert(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  await p.setViewportSize({ width: 1280, height: 800 });
  await click("View availability");
  await toolPage("Title details");
  await wait("Northern Lights");
  assert.equal(await p.evaluate(() => window.polling()), 0);
  assert.equal(p.url(), start + "#seerr-toolkit/title/tv/2");
  await p.goBack();
  await wait("1 aging");
  await toolPage("My Requests");
  await p.goBack();
  await button("My Requests").waitFor();
  assert.equal(p.url(), start + "#seerr-toolkit/tools");
  await p.goForward();
  await wait("1 aging");
  await p.reload();
  await p.addScriptTag({ content: source });
  await wait("1 aging");
  await toolPage("My Requests");
  await click("← Back to Seerr");
  assert.equal(p.url(), start);
  await checkWrites(0);
  await setup({ path: "/#seerr-toolkit/operator-queue" });
  await p.locator(".st-settings").waitFor();
  assert(!m.calls.some((s) => s.includes("request?")));
  await setup({ prefs: { popup: true } });
  await prefs();
  await click("Tools");
  await click("My Requests");
  await wait("No requests on this page");
  assert.equal(await p.locator("dialog[open]").count(), 1);
  assert.equal(await p.locator(".st-inlay").count(), 0);
  await click("Close");
  await setup();
  await click("Details");
  await click("Review Standard movie");
  await click("Cancel");
  await toolPage("Title details");
  await checkWrites(0);
  console.log(
    "Tool history, role checks, popup mode, polling teardown and review cancellation passed",
  );
  await setup();
  await prefs();
  const themeColor = (selector, prop = "color") =>
    p
      .locator(selector)
      .first()
      .evaluate((n, k) => getComputedStyle(n)[k], prop);
  await p.addStyleTag({
    content: `
    html[data-theme=paper] body {color:#17272a;background:#f8f6ee;--color-primary:#006858;font-family:Georgia,serif}
    html[data-theme=paper] .sidebar {background:#e6eee9}
    html[data-theme=paper] .sidebar nav a {color:#17272a}
    html[data-theme=paper] .sidebar nav a:first-child {background:#006858;color:white}
    html[data-theme=paper] .sidebar nav a:before {border-color:currentColor}
  `,
  });
  await p.evaluate(() => (document.documentElement.dataset.theme = "paper"));
  await p.waitForFunction(
    () =>
      getComputedStyle(document.querySelector(".st-inlay")).colorScheme ===
      "light",
  );
  assert.equal(
    await themeColor(".st-inlay", "backgroundColor"),
    "rgb(248, 246, 238)",
  );
  assert.equal(await themeColor(".st-inlay h1"), "rgb(23, 39, 42)");
  assert.equal(await themeColor(".st-inlay nav button"), "rgb(0, 104, 88)");
  assert.equal(
    await themeColor(".st-submenu [aria-current=page]", "backgroundColor"),
    "rgb(0, 104, 88)",
  );
  assert.match(await themeColor(".st-setting", "fontFamily"), /Georgia/);
  assert.equal(
    await themeColor(".sidebar nav a", "backgroundColor"),
    "rgba(0, 0, 0, 0)",
  );
  await shot("light");
  await click("Appearance");
  await p.getByLabel("Open settings and tools in pop-ups").check();
  await click("Save settings");
  await pause(180);
  await prefs();
  assert.equal(
    await themeColor("dialog", "backgroundColor"),
    "rgb(248, 246, 238)",
  );
  await p.evaluate(() => delete document.documentElement.dataset.theme);
  await p.waitForFunction(
    () =>
      getComputedStyle(document.querySelector("dialog")).colorScheme === "dark",
  );
  await p.addStyleTag({
    content:
      ".text-indigo-400{color:inherit}.bg-indigo-600{background:transparent}",
  });
  await p.waitForFunction(
    () =>
      getComputedStyle(document.querySelector(".st-main")).backgroundColor ===
      "rgb(255, 255, 255)",
  );
  console.log(
    "Light, dark, custom accent, neutral fallback and live theme change passed",
  );
  await setup({ path: "/?sort=year" });
  const previous = p.url();
  await prefs();
  assert.equal(p.url(), previous + "#seerr-toolkit");
  assert.equal(await p.locator("main .st-inlay .st-settings").count(), 1);
  assert.equal(await p.locator("dialog[open]").count(), 0);
  assert.equal(await p.locator("main section").isVisible(), false);
  assert.equal(
    await button("Toolkit Settings").getAttribute("aria-current"),
    "page",
  );
  await p.goBack();
  await p.locator("main section").waitFor();
  assert.equal(p.url(), previous);
  await p.goForward();
  await p.locator(".st-inlay").waitFor();
  await p.reload();
  await p.addScriptTag({ content: source });
  await p.locator(".st-inlay").waitFor();
  await p.evaluate(() => history.pushState({}, "", "/requests"));
  await p.locator("main section").waitFor();
  assert.equal(await p.locator(".st-inlay").count(), 0);
  await prefs();
  await click("Appearance");
  await p.getByLabel("Open settings and tools in pop-ups").check();
  await click("Save settings");
  await pause(180);
  assert.equal(new URL(p.url()).hash, "");
  await prefs();
  await p.locator("dialog[open] .st-settings").waitFor();
  await shot("popup");
  await click("Appearance");
  await p.getByLabel("Open settings and tools in pop-ups").uncheck();
  await click("Save settings");
  await pause(180);
  await prefs();
  await p.locator(".st-inlay").waitFor();
  await checkWrites(0);
  console.log("Page navigation, reload and popup preference passed");
  await p.evaluate(() => {
    document.querySelector(".sidebar").hidden = true;
    const bar = document.createElement("div");
    bar.className = "padding-bottom-safe";
    bar.innerHTML = '<div class="flex"><a href="/requests">Requests</a></div>';
    document.body.append(bar);
  });
  await click("Cancel");
  await p.locator(".st-phone").click();
  await p.locator(".st-inlay").waitFor();
  await click("← Back to Seerr");
  await p.waitForURL("**/requests");
  await p.goBack();

  assert.notEqual(new URL(p.url()).pathname, "/requests");
  await setup({ fake: true });
  assert.deepEqual(m.calls, []);
  await setup({ version: "4.0.0" });
  assert.deepEqual(m.calls, ["GET status"]);
  await setup({ prefs: { native: true } });
  assert.equal(
    await p
      .locator("[data-testid=sidebar-menu-settings]+.st-menu-group")
      .count(),
    1,
  );
  assert.equal(await p.locator(".st-dock").count(), 0);
  await shot("sidebar");
  await p.evaluate(() => {
    const nav = document.querySelector(".sidebar nav");
    nav.querySelector("[data-testid]").remove();
    nav.replaceWith(nav.cloneNode(false));
    document.querySelector(".sidebar nav").append(nav.firstChild);
  });
  await button("Toolkit Settings").waitFor();
  await open();
  await p.getByLabel("Find a setting").fill("poster");
  await wait("Search results");
  assert(await p.getByLabel("Poster width", { exact: false }).count());
  await click("← Back to Seerr");
  await p.evaluate(() => {
    const mobile = document.createElement("div");
    mobile.className = "sidebar mobile";
    mobile.innerHTML =
      '<div class="sidebar-close-button"><button onclick="this.closest(\'.mobile\').remove()">Close menu</button></div><nav><a href="/requests">Requests</a></nav>';
    document.body.append(mobile);
  });
  await p
    .locator(".mobile .st-submenu")
    .getByRole("button", { name: "Toolkit Settings" })
    .click();
  await p.locator(".st-settings").waitFor();
  assert.equal(await p.locator(".mobile").count(), 0);
  await click("← Back to Seerr");
  await prefs();
  assert(await p.getByLabel("One-click movies").isDisabled());
  await click("Cancel");
  await native(0).click();
  await checkWrites(0);
  assert.equal(await p.evaluate(() => window.native), 1);
  await setup({ first: true });
  await wait("Choose how");
  await click("Cancel");
  await native(0).click();
  await checkWrites(0);
  await open();
  await click("Enable one-click");
  await pause(130);
  await prefs();
  await click("Profiles");
  await p.getByPlaceholder("Profile name").fill("Family");
  await click("Store draft");
  await click("Export draft");
  const data = JSON.parse(await p.locator("textarea").inputValue());
  assert.equal(data.profiles.length, 1);
  await p.locator("textarea").fill('{"version":99}');
  await click("Review import");
  await wait("Invalid settings");
  p.on("dialog", (d) => d.accept());
  await p.locator("textarea").fill(JSON.stringify(data));
  await click("Review import");
  await click("Preview Family");
  await click("Save settings");
  await pause(150);
  await prefs();
  await p.getByLabel("One-click TV").uncheck();
  assert(
    await p.getByLabel("Aired season limit", { exact: false }).isDisabled(),
  );
  await click("Appearance");
  await click("Requests");
  assert(!(await p.getByLabel("One-click TV").isChecked()));
  await click("Reset Requests");
  await click("Cancel");
  await setup({ broken: true });
  await open();
  await wait("Invalid preferences");
  p.on("dialog", (d) => d.accept());
  await click("Reset preferences");
  await pause();
  await open();
  await p.locator(".st-settings").waitFor();
  await setup({ denied: true });
  await native(0).click();
  await checkWrites(0);
  await open();
  await wait("Storage unavailable");
  console.log(
    "F01 first run, profiles, import, recovery and denied storage passed",
  );
  await setup({ base: "/proxy", csrf: true });
  await p.evaluate(() => (document.cookie = "XSRF-TOKEN=example-token;path=/"));
  await p.locator(".watch").first().click();
  await native(0).click({ modifiers: ["Shift"] });
  assert.equal(await p.evaluate(() => window.native + window.watch), 2);
  expectWrite(1);
  await p.evaluate(() => {
    for (let i = 0; i < 8; i++)
      document.querySelectorAll(".native")[(i % 2) * 2].click();
  });
  await wait("Pending approval");
  assert.doesNotMatch(
    await p.locator(".st-notices").innerText(),
    /Requesting|Checking/,
  );
  await checkWrites(1);
  for (const [status, reply, label] of [
    [201, { id: 2, status: 2 }, "approved"],
    [403, { message: "denied" }, "Denied"],
    [429, {}, "Rate limited"],
    [409, {}, "Already requested"],
    [201, {}, "Uncertain"],
    [401, {}, "Signed out"],
    [
      403,
      { error: "You do not have permission to access this endpoint" },
      "Signed out",
    ],
  ]) {
    await setup({ status, reply });
    expectWrite(1);
    await native(0).focus();
    await p.keyboard.press("Enter");
    await wait(label);
    await checkWrites(1);
  }
  for (const mode of ["fail", "redirect", "hang"]) {
    await setup({ [mode]: true });
    expectWrite(1);
    await native(0).click();
    await p
      .getByText("Uncertain", { exact: false })
      .first()
      .waitFor({ timeout: 14500 });
    await native(0).click();
    await checkWrites(1);
  }
  if (existsSync(old)) {
    for (const order of [1, 2]) {
      await setup({ order });
      expectWrite(1);
      await native(0).click();
      await checkWrites(1);
    }
  } else console.log("SKIP old script unavailable");
  await setup({ prefs: { review: true } });
  await native(0).click();
  await wait("Review request");
  await click("Cancel");
  await checkWrites(0);
  await setup({ user: { id: 1, permissions: 2 } });
  await click("Details");
  await click("Choose 4K");
  await click("Review 4K movie");
  expectWrite(1, "movie", true);
  await click("Submit 4K");
  await checkWrites(1);
  await setup();
  await click("Details");
  await wait("Review Standard movie");
  assert.equal(await button("Choose 4K").count(), 0);
  console.log(
    "F02 routing, CSRF, duplicate locks, 4K, failures and response classes passed",
  );
  for (const n of [0, 1, 5, 6, 7]) {
    await setup({ tv: { id: 2, seasons: seasons(n) }, status: 202 });
    if (n === 1 || n === 5)
      expectWrite(
        2,
        "tv",
        false,
        seasons(n).map((v) => v.seasonNumber),
      );
    await native(1).click();
    await checkWrites(n === 1 || n === 5 ? 1 : 0);
    assert.equal(
      await p.evaluate(() => window.native),
      m.writes.length ? 0 : 1,
    );
  }
  await setup({ tvStatus: 401 });
  await native(1).click();
  await wait("Signed out");
  await checkWrites(0);
  assert.equal(await p.evaluate(() => window.native), 0);
  await setup({ tvStatus: 500 });
  await native(1).click();
  await checkWrites(0);
  assert.equal(await p.evaluate(() => window.native), 1);
  await setup({ tv: { id: 7, seasons: seasons(1) } });
  await native(1).click();
  await checkWrites(0);
  assert.equal(await p.evaluate(() => window.native), 1);
  for (const action of ["Shift", "Pause"]) {
    await setup({ delay: 450 });
    await native(1).click();
    if (action === "Shift") await native(1).click({ modifiers: ["Shift"] });
    else {
      await open();
      await click("Help & recovery");
      await click("Pause");
    }
    await pause(500);
    await checkWrites(0);
  }
  await setup();
  await button("Details").nth(1).click();
  await wait("Select missing aired");
  await p.getByLabel("S1 · Missing").check();
  await p.getByLabel("S3 · Missing").check();
  await click("Review Standard seasons");
  await wait("Seasons 1, 3");
  expectWrite(2, "tv", false, [1, 3]);
  await click("Submit Standard");
  await checkWrites(1);
  await setup();
  await button("Details").nth(1).click();
  await click("Select missing aired");
  await click("Review Standard seasons");
  m.tv.seasons = seasons(2);
  await click("Submit Standard");
  await wait("availability changed");
  await checkWrites(0);
  await setup({
    tv: {
      id: 2,
      seasons: [
        ...seasons(3),
        { seasonNumber: 0, airDate: "2020-01-01", episodeCount: 4 },
        { seasonNumber: 4, airDate: "2999-01-01", episodeCount: 10 },
      ],
      mediaInfo: {
        status: 4,
        status4k: 1,
        requests: [],
        seasons: [
          { seasonNumber: 2, status: 4 },
          { seasonNumber: 1, status: 5 },
        ],
      },
    },
  });
  expectWrite(2, "tv", false, [3]);
  await native(1).click();
  await checkWrites(1);
  await setup({ path: "/collection/7" });
  await click("Title details");
  await click("Review missing");
  await wait("Missing movie");
  assert.equal(await p.getByText("Owned movie").count(), 0);
  await click("Inspect");
  await wait("Movie 8");
  assert.equal(
    await menuItem("Title details").getAttribute("aria-current"),
    null,
  );
  await menuItem("Title details").click();
  await wait("Owned movie");
  assert.equal(
    await menuItem("Title details").getAttribute("aria-current"),
    "page",
  );
  await checkWrites(0);
  console.log(
    "F03 season boundaries, changed subset, native fallback and collection passed",
  );
  await setup({ user: { id: 1, permissions: 2 }, path: "/tv/2" });
  await p.evaluate(
    (markup) =>
      document
        .querySelector("section>div")
        .insertAdjacentHTML("beforeend", markup),
    card("tv", 2),
  );
  m.tv.mediaInfo = {
    id: 6,
    status: 3,
    status4k: 1,
    requests: [],
    seasons: [],
    reportedFiles: 6,
    downloadStatus: [{ status: "Completed", size: 6, sizeLeft: 0 }],
  };
  await click("Title details");
  await wait("Library · Processing");
  await wait("Playback · Unknown");
  await click("Aired count S1");
  await wait("6 aired");
  await p.evaluate(() => scrollTo(0, 0));
  await shot("series");
  m.tv.mediaInfo.status = 5;
  await click("Refresh");
  await wait("Library · Available");
  await click("← Back to Seerr");
  await pause();
  assert.match(await p.locator(".st-card").nth(1).innerText(), /Available/);
  assert.match(await p.locator(".st-card").last().innerText(), /Available/);
  await p.evaluate(() =>
    Object.defineProperty(navigator, "clipboard", { value: undefined }),
  );
  await click("Title details");
  await click("Copy ID");
  await wait("Clipboard unavailable");
  assert.equal(await p.getByLabel("Copy manually").inputValue(), "2");
  await setup();
  m.loaded = [
    {
      mediaType: "movie",
      id: 1,
      title: "Movie 1",
      originalLanguage: "en",
      mediaInfo: { status: 5 },
      releaseDate: "2024-01-01",
    },
  ];
  await p.evaluate(() => {
    const x = new XMLHttpRequest();
    x.open("GET", "/api/v1/discover/movies");
    x.send();
  });
  await pause();
  await p.locator(".st-bar summary").click();
  await click("Refresh recent lists");
  await wait("1 of 1 recent lists refreshed");
  await p.getByLabel("Hide available").check();
  await p.getByLabel("Type", { exact: true }).selectOption("movie");
  await wait("1 / 4 loaded");
  await p.getByPlaceholder("Preset name").fill("New");
  await click("Save preset");
  await click("Clear filters");
  await wait("4 / 4 loaded");
  await click("Apply New");
  await wait("1 / 4 loaded");
  await click("Random preview");
  await wait("Movie 4");
  await click("Hide locally");
  await click("← Back to Seerr");
  await wait("0 / 4 loaded");
  await open();
  await click("Tools");
  await click("Local lists");
  await toolPage("Local lists");
  await click("Unhide");
  await click("← Back to Seerr");
  await click("Clear filters");
  await p.evaluate(
    (markup) =>
      document
        .querySelector("section>div")
        .insertAdjacentHTML("beforeend", markup),
    card("movie", 12),
  );
  await wait("5 / 5 loaded");
  await p.evaluate(() => (document.querySelector("section a").href = "/tv/14"));
  await pause();
  assert.doesNotMatch(
    await p.locator(".st-card").first().innerText(),
    /Available/,
  );
  await p.getByLabel("Sort", { exact: true }).selectOption("title");
  await pause();
  assert.equal(
    await p
      .locator("[data-testid=title-card]")
      .nth(4)
      .evaluate((n) => getComputedStyle(n).order),
    "4",
  );
  await click("Clear filters");
  await pause();
  assert.equal(
    await p
      .locator("[data-testid=title-card]")
      .nth(4)
      .evaluate((n) => getComputedStyle(n).order),
    "0",
  );
  await p.getByLabel("Suppress duplicates").check();
  await p.evaluate(() => history.pushState({}, "", "/search"));
  await pause(200);
  await p.evaluate(() => history.back());
  await pause(220);
  assert(await p.getByLabel("Suppress duplicates").isChecked());
  assert.equal(
    await p.evaluate(
      () =>
        Object.keys(localStorage).filter((k) => k.endsWith(":history")).length,
    ),
    0,
  );
  await checkWrites(0);
  console.log(
    "F04–05 title refresh, filters, recycling and local lists passed",
  );
  const row = {
    id: 9,
    type: "tv",
    media: { tmdbId: 2, status: 4 },
    requestedBy: { id: 1, displayName: "PrivateName" },
    status: 1,
    is4k: false,
    createdAt: "2020-01-01",
    updatedAt: "2020-01-02",
  };
  await setup({ requests: [row], prefs: { poll: true } });
  await open();
  await click("Tools");
  assert.equal(await button("Operator queue").count(), 0);
  await click("My Requests");
  await wait("1 aging");
  await click("Check my quota");
  await wait("movie remaining · 2");
  await pause();
  assert.equal(await p.evaluate(() => window.polling()), 1);
  await p.evaluate(() => {
    Object.defineProperty(document, "hidden", {
      value: true,
      configurable: true,
    });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  assert.equal(await p.evaluate(() => window.polling()), 0);
  await p.evaluate(() => {
    delete document.hidden;
    document.dispatchEvent(new Event("visibilitychange"));
  });
  m.requests = [{ ...row, status: 4 }];
  await click("Refresh");
  await wait("1 failed");
  await wait("#9 · Failed");
  m.requests = [];
  await click("Refresh");
  await wait("No requests on this page");
  m.queueStatus = 500;
  await click("Refresh");
  await wait("Queue unavailable");
  await checkWrites(0);
  await setup({ requests: [row] });
  await open();
  await click("Tools");
  m.auth = 401;
  await click("My Requests");
  await wait("Signed out");
  await checkWrites(0);
  await setup({ slow: true, requests: [row] });
  await open();
  await click("Tools");
  await click("My Requests");
  await pause();
  m.user = { id: 2, permissions: 32 };
  await pause(500);
  await wait("Choose how");
  assert(!(await p.getByText("PrivateName", { exact: false }).count()));
  await setup({ user: { id: 1, permissions: 2 }, requests: [row] });
  await open();
  await click("Tools");
  await click("Operator queue");
  await toolPage("Operator queue");
  await wait("PrivateName");
  await shot("queue");
  await p.getByText("Search and filter this page", { exact: true }).click();
  await p.getByLabel("Needs attention").check();
  await wait("PrivateName");
  await click("Settings");
  await click("Tools");
  await click("Service links");
  await toolPage("Service links");
  await p.getByLabel("Plex").fill("javascript:alert(1)");
  await click("Save links");
  await wait("valid HTTP");
  await p.getByLabel("Plex").fill("https://secret.invalid/PrivateName");
  await click("Save links");
  await click("Help & recovery");
  await click("Compatibility");
  await toolPage("Compatibility");
  assert.doesNotMatch(
    await p.locator("pre").innerText(),
    /secret|PrivateName|fixture|Northern/,
  );
  await click("Settings");
  await click("Profiles");
  await click("Export draft");
  assert.doesNotMatch(
    await p.locator("textarea").inputValue(),
    /secret|PrivateName|fixture|Northern/,
  );
  await click("Cancel");
  await open();
  await click("Tools");
  m.user.permissions = 32;
  await click("Operator queue");
  await pause(250);
  await open();
  await click("Tools");
  assert.equal(await button("Operator queue").count(), 0);
  console.log("F06/08 account, quota, polling, role and privacy passed");
  await setup({ prefs: { keys: true, spoilers: true, motion: true } });
  assert.equal(
    await p
      .locator("[data-testid=title-card-title]+div")
      .first()
      .evaluate((n) => getComputedStyle(n).filter),
    "blur(19px)",
  );
  await button("Toolkit Settings").focus();
  await p.keyboard.press("Enter");
  await p.locator(".st-settings").waitFor();
  await shot("desktop");
  await p.keyboard.press("Escape");
  assert(
    await button("Toolkit Settings").evaluate(
      (n) => n === document.activeElement,
    ),
  );
  await p.keyboard.press("t");
  await click("Tools");
  await shot("tools");
  await click("Sections");
  await toolPage("Sections");
  await p.getByLabel("Hide Trending").check();
  assert.equal(await p.locator("section").isVisible(), false);
  await click("Restore sections");
  assert(await p.locator("section").isVisible());
  await click("Reveal spoilers");
  assert.equal(
    await p
      .locator("[data-testid=title-card-title]+div")
      .first()
      .evaluate((n) => getComputedStyle(n).filter),
    "none",
  );
  await p.setViewportSize({ width: 360, height: 760 });
  await prefs();
  await shot("mobile");
  await p.evaluate(() => {
    document.documentElement.style.zoom = "2";
    document.querySelector(".st-setting strong").textContent =
      "EinSehrLangerÜbersetzterText".repeat(8);
  });
  assert(
    await p
      .locator(".st-inlay")
      .evaluate((n) => n.scrollWidth <= n.clientWidth + 1),
  );
  await shot("zoom");
  await p.evaluate(() => (document.documentElement.style.zoom = "1"));
  await click("Cancel");
  await open();
  await p.getByLabel("Settings category").selectOption("Help");
  await click("Safe mode");
  await pause();
  await native(0).click();
  await checkWrites(0);
  assert.equal(await count(), 0);
  await setup({ tv: { id: 2, seasons: [null] } });
  await button("Details").nth(1).click();
  await wait("Unable to verify");
  await click("Settings");
  await p.locator(".st-settings").waitFor();
  await click("Browsing");
  await p.getByLabel("Card tools and badges").uncheck();
  await click("Save settings");
  await pause(180);
  assert.equal(await count(), 0);
  await open();
  await click("Help & recovery");
  await click("Compatibility");
  await wait("Title details");
  await click("Settings");
  await click("Help & recovery");
  await click("Safe mode");
  await pause(150);
  await native(0).click();
  await checkWrites(0);
  await setup({ prefs: { history: true } });
  await open();
  await click("Tools");
  await click("Quick search");
  await toolPage("Quick search");
  await p.getByLabel("Search Seerr").fill("Synthetic query");
  await p.keyboard.press("Enter");
  await p.waitForURL("**/search?query=Synthetic%20query");
  assert.equal(
    await p.evaluate(
      () => JSON.parse(localStorage.getItem("seerr-toolkit.v1::1:history"))[0],
    ),
    "Synthetic query",
  );
  await setup({ count: 200 });
  await p.addScriptTag({ content: source });
  assert.equal(await count(), 200);
  for (let i = 0; i < 20; i++) {
    await p.evaluate((i) => history.pushState({}, "", "/discover/" + i), i);
    await p.waitForFunction(
      () => document.querySelectorAll(".st-card").length === 200,
    );
  }
  const metrics = () =>
    p.evaluate(() => ({
      cards: document.querySelectorAll(".st-card").length,
      menuEntries: document.querySelectorAll(".sidebar nav .st-menu").length,
      observers: window.stats.observers,
      polls: window.polling(),
    }));
  const before = await metrics();
  assert.deepEqual(before, {
    cards: 200,
    menuEntries: 1,
    observers: 1,
    polls: 0,
  });
  assert.equal(m.calls.length, 22);
  await p.evaluate(() =>
    window.dispatchEvent(new PageTransitionEvent("pagehide")),
  );
  const after = await metrics();
  assert.deepEqual(after, { cards: 0, menuEntries: 0, observers: 0, polls: 0 });
  console.log("F07/09 and 20 routes", m.calls.length, "reads", before, after);
  assert.deepEqual(errors, []);
  assert.deepEqual(unexpected, []);
} finally {
  await browser.close();
}
