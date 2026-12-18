import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const src = fileURLToPath(new URL("../src", import.meta.url));

function files(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? files(path) : /\.(ts|css|html)$/.test(name) ? [path] : [];
  });
}

// Polish text saved as UTF-8 and read back as Windows-1250 turns "ł" into "Ĺ‚", "ć" into "Ä‡" and so on.
const MOJIBAKE = /Ĺ[‚›ş»Ľ]|Ä[…‡™™]|Ăł|Ă“|â€[“”™]/;

test("no editor text is double-encoded (Polish letters show correctly)", () => {
  const broken = files(src).flatMap((file) =>
    readFileSync(file, "utf8").split(/\r?\n/).map((line, index) => ({ file, line: index + 1, text: line }))
      .filter((entry) => MOJIBAKE.test(entry.text)));
  assert.deepEqual(broken.map((entry) => `${entry.file}:${entry.line}`), []);
});
