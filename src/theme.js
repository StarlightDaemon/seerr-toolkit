import { el } from "./ui.js";

// Sample rendered colors only. Never copy theme rules, image URLs or page text.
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
export function theme(c, style) {
  const sheet = style.sheet;
  if (!sheet) return;
  const vars =
    sheet.cssRules[
      sheet.insertRule(
        ".st-ui,.st-menu,.sidebar nav:has(.st-menu) {}",
        sheet.cssRules.length,
      )
    ].style;
  const probe = el(
    "span",
    { hidden: true, "data-st-owned": "" },
    el("span", { class: "text-indigo-400" }),
    el("span", { class: "bg-indigo-600" }),
    el("span", {
      style:
        "background-color:var(--color-primary,var(--primary-color,transparent))",
    }),
  );
  const root = document.documentElement;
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
    surface = high
      ? "rgb(0, 0, 0)"
      : surface ||
        ((luminance(native.color) ?? 1) > 0.45
          ? "rgb(23, 23, 23)"
          : "rgb(255, 255, 255)");
    const base = luminance(surface),
      dark = base < 0.179;
    const readable = (v, ratio) =>
      luminance(v) !== null && contrast(base, luminance(v)) >= ratio;
    const ink = high
      ? "white"
      : readable(native.color, 4.5)
        ? native.color
        : dark
          ? "white"
          : "black";
    if (probe.parentElement !== main) main.append(probe);
    const [text, fill, primary] = Array.from(probe.children, (n) =>
      getComputedStyle(n),
    );
    const custom = {
      Indigo: ["rgb(165, 180, 252)", "rgb(67, 56, 202)"],
      Teal: ["rgb(94, 234, 212)", "rgb(15, 118, 110)"],
      Amber: ["rgb(252, 211, 77)", "rgb(146, 64, 14)"],
    }[c.p.accent];
    const link = document.querySelector(
      ".sidebar nav a[href]:not([aria-current=page]):not([class*=bg-gradient])",
    );
    const candidates = custom || [
      primary.backgroundColor,
      text.color,
      fill.backgroundColor,
    ];
    const accent = high ? ink : candidates.find((v) => readable(v, 4.5)) || ink;
    const solid = high
      ? ink
      : (
          custom || [primary.backgroundColor, fill.backgroundColor, text.color]
        ).find((v) => readable(v, 3)) || accent;
    for (const [key, value] of Object.entries({
      surface,
      ink,
      accent,
      solid,
      "on-solid":
        (luminance(solid) ?? (dark ? 1 : 0)) > 0.179 ? "black" : "white",
      scheme: dark ? "dark" : "light",
      font: native.fontFamily,
      menu: link ? getComputedStyle(link).color : "inherit",
      control: "color-mix(in srgb,var(--st-ink) 8%,var(--st-surface))",
      muted: high
        ? ink
        : "color-mix(in srgb,var(--st-ink) 76%,var(--st-surface))",
      edge: high
        ? ink
        : "color-mix(in srgb,var(--st-ink) 22%,var(--st-surface))",
    }))
      vars.setProperty("--st-" + key, value);
  }
  let frame;
  function queue() {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(refresh);
  }
  const observer = new MutationObserver(queue);
  for (const n of [
    root,
    document.body,
    document.getElementById("__next"),
    document.querySelector("main"),
  ].filter(Boolean))
    observer.observe(n, {
      attributes: true,
      attributeFilter: ["class", "style", "data-theme", "data-color-mode"],
    });
  observer.observe(document.head, {
    childList: true,
    subtree: true,
    characterData: true,
  });
  c.on(scheme, "change", queue);
  c.on(
    document,
    "load",
    (e) => {
      if (e.target.tagName === "LINK") queue();
    },
    true,
  );
  c.signal.addEventListener("abort", () => {
    cancelAnimationFrame(frame);
    observer.disconnect();
    probe.remove();
  });
  c.refreshTheme = refresh;
  refresh();
}
