import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
const file = "seerr-toolkit.user.js",
  first = readFileSync(file, "utf8");
const { version } = JSON.parse(readFileSync("package.json"));
assert.equal(first.match(/@version\s+(\S+)/)[1], version);
assert.equal(first.match(/@name\s+(.+)$/m)[1], `Seerr Toolkit v${version}`);
assert.equal(first.match(/@include/g).length, 3);
assert.match(first, /@grant +none/);
assert.doesNotMatch(
  first,
  /@(?:require|updateURL|downloadURL)|localhost:\d|127\.0\.0\.1|__TEST|innerHTML|eval\(|\/home\//,
);
execFileSync(process.execPath, ["tools/build.js"]);
assert.equal(first, readFileSync(file, "utf8"));
console.log(
  "Rebuild matches",
  createHash("sha256").update(first).digest("hex"),
);
