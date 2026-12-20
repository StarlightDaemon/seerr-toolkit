import { build } from "esbuild";
import { readFileSync, writeFileSync } from "node:fs";
const read = (p) => readFileSync(p, "utf8").trim();
const { version } = JSON.parse(read("package.json"));
const header = read("src/header.txt").replaceAll("VERSION", version);
await build({
  entryPoints: ["src/main.js"],
  outfile: "seerr-toolkit.user.js",
  bundle: true,
  format: "iife",
  target: "firefox115",
  define: { "import.meta.version": JSON.stringify(version) },
  banner: { js: header + "\n/*\n" + read("LICENSE") + "\n*/" },
});
writeFileSync("seerr-toolkit.meta.js", header + "\n");
