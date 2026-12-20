export function el(tag, attrs = {}, ...kids) {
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
export const box = (...kids) => el("div", { class: "st-row" }, ...kids);
export const para = (t) => el("p", {}, t);
export const btn = (label, fn, primary = false) =>
  el(
    "button",
    { type: "button", class: primary ? "st-main" : "", onclick: fn },
    label,
  );
export const link = (name, href, external = false) =>
  el(
    "a",
    {
      href,
      ...(external
        ? {
            target: "_blank",
            rel: "noopener noreferrer",
            referrerPolicy: "no-referrer",
          }
        : {}),
    },
    name,
  );
export function field(name, value, change, choices) {
  const check = typeof value === "boolean";
  const input = choices
    ? el(
        "select",
        {},
        ...choices.map((v) => el("option", { value: v }, v || "Any")),
      )
    : el("input", {
        type: check
          ? "checkbox"
          : typeof value === "number"
            ? "number"
            : "text",
      });
  input.setAttribute("aria-label", name);
  if (check) input.checked = value;
  else input.value = value ?? "";
  input.addEventListener("change", () =>
    change(
      check
        ? input.checked
        : typeof value === "number"
          ? Number(input.value)
          : input.value,
    ),
  );
  return check
    ? el("label", {}, input, " ", name)
    : el("label", { class: "st-field" }, name, input);
}
export function clipboard(value, toast, host) {
  return async () => {
    try {
      await navigator.clipboard.writeText(value);
      toast("Copied");
    } catch {
      const t = el("textarea", {
        readOnly: true,
        value,
        "aria-label": "Copy manually",
      });
      host.append(para("Clipboard unavailable. Copy manually."), t);
      t.select();
    }
  };
}
