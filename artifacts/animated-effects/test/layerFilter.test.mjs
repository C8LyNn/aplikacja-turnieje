import assert from "node:assert/strict";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { createLoader } from "./helpers/loadTs.mjs";

const load = createLoader();
const registry = load("effects/registry.ts");
const { layerFilter } = load("editor/preview.ts");
const { generateStreamElementsExport } = load("export/streamElements.ts");

function fakeElement() {
  return { style: {}, dataset: {}, children: [], className: "", appendChild(child) { this.children.push(child); return child; }, replaceChildren() { this.children = []; }, setAttribute() {} };
}

/** The filter the exported widget's runtime puts on a layer, for the given settings and runtime (legacy / advanced). */
function exportedFilter(settings, advanced) {
  const definition = registry.getEffectDefinition("snow");
  const effect = { instanceId: "f1", effectId: "snow", seed: 1, enabled: true, settings: { ...definition.defaultSettings, ...settings } };
  if (advanced) effect.timeline = { mode: "loop", delayMs: 0, durationMs: 4000, fadeInMs: 100, fadeOutMs: 100 };
  const state = { resolution: { width: 1920, height: 1080 }, effects: [effect], palette: {}, background: {} };
  const { javascript } = generateStreamElementsExport(state);
  const context = { document: { createElement: fakeElement, getElementById: () => null, head: fakeElement() }, window: { addEventListener() {} }, console, Math, JSON, Date, Map, Set, Number, String, setTimeout, clearTimeout };
  runInNewContext(javascript + "\nthis.__layer = aeCreateLayer(" + JSON.stringify(effect) + ", document.createElement('div'));", context);
  // aeCreateLayer appends to the root and (legacy) returns the layer; read it from either.
  return context.__layer?.style?.filter;
}

const CASES = [
  {},
  { blur: 4 },
  { brightness: 140 },
  { hue: 90 },
  { blur: 2, brightness: 80, hue: -30 },
  { colorize: true, color: "#ff3366" },
  { colorize: true, color: "#ffffff", blur: 1 },
];

test("default layer settings put no filter on the layer", () => {
  const definition = registry.getEffectDefinition("snow");
  assert.equal(layerFilter({ ...definition.defaultSettings, blur: 0, brightness: 100, hue: 0, colorize: false }), "none");
});

for (const advanced of [false, true]) {
  test(`preview and exported widget (${advanced ? "advanced" : "legacy"} runtime) give a layer the same filter`, () => {
    const definition = registry.getEffectDefinition("snow");
    for (const settings of CASES) {
      const full = { ...definition.defaultSettings, blur: 0, brightness: 100, hue: 0, colorize: false, ...settings };
      const exported = exportedFilter(full, advanced);
      assert.equal(typeof exported, "string", "the runtime created a layer");
      assert.equal(exported.replace(/\s+/g, " ").trim(), layerFilter(full), JSON.stringify(settings));
    }
  });
}
