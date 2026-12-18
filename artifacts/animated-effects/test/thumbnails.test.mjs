import assert from "node:assert/strict";
import { test } from "node:test";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createLoader } from "./helpers/loadTs.mjs";

const load = createLoader();
const registry = load("effects/registry.ts");
const thumbs = resolve(dirname(fileURLToPath(import.meta.url)), "../public/thumbs");

test("every effect in the library has a thumbnail (make them with scripts/make-thumbnails.mjs)", () => {
  const ids = registry.getAllEffectDefinitions().map((definition) => definition.id);
  const missing = ids.filter((id) => !existsSync(resolve(thumbs, `${id}.webp`)));
  assert.equal(missing.join(", "), "");
  const stale = readdirSync(thumbs).filter((file) => !ids.includes(file.replace(/\.webp$/, "")));
  assert.equal(stale.join(", "), "", "thumbnails of effects that no longer exist");
});

test("thumbnails are small real WebP images", () => {
  let total = 0;
  for (const file of readdirSync(thumbs)) {
    const bytes = readFileSync(resolve(thumbs, file));
    assert.equal(bytes.subarray(0, 4).toString("latin1") + bytes.subarray(8, 12).toString("latin1"), "RIFFWEBP", file);
    assert.ok(bytes.length < 20_000, `${file} is ${bytes.length} B`);
    total += bytes.length;
  }
  assert.ok(total < 600_000, `all thumbnails together ${total} B`);
});
