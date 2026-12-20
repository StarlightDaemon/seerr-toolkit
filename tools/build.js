import { build } from "esbuild";
import { readFileSync } from "node:fs";
const read = (p) => readFileSync(p, "utf8").trim();
const { version } = JSON.parse(read("package.json"));
await build({
  entryPoints: ["src/main.js"],
  outfile: "seerr-toolkit.user.js",
  bundle: true,
  format: "iife",
  target: "firefox115",
  define: { "import.meta.version": JSON.stringify(version) },
  banner: {
    js:
      read("src/header.txt").replaceAll("VERSION", version) +
      "\n/*\n" +
      read("LICENSE") +
      "\n*/",
  },
});
