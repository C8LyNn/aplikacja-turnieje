import assert from "node:assert/strict";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { createLoader } from "./helpers/loadTs.mjs";

const load = createLoader();
const registry = load("effects/registry.ts");
const { generateStreamElementsExport } = load("export/streamElements.ts");

function fakeElement() {
  const vars = {};
  return {
    vars, style: { setProperty(name, value) { vars[name] = value; } }, dataset: {}, children: [], className: "",
    appendChild(child) { this.children.push(child); return child; }, replaceChildren() { this.children = []; }, setAttribute() {},
  };
}

test("Laser Grid spreads its vertical lines across the screen (they all stood in the middle)", () => {
  const definition = registry.getEffectDefinition("laser-grid");
  const effect = { instanceId: "g1", effectId: "laser-grid", seed: 3, enabled: true, settings: { ...definition.defaultSettings } };
  const state = { resolution: { width: 1920, height: 1080 }, effects: [effect], palette: {}, background: {} };
  const { javascript } = generateStreamElementsExport(state);
  const created = [];
  const createElement = () => { const element = fakeElement(); created.push(element); return element; };
  const context = { document: { createElement, getElementById: () => null, head: fakeElement() }, window: { addEventListener() {} }, console, Math, JSON, Date, Map, Set, Number, String, setTimeout, clearTimeout };
  runInNewContext(javascript + "\naeRenderers[\"laser-grid\"](" + JSON.stringify(effect) + ", document.createElement('div'));", context);
  const vertical = created.filter((element) => element.vars["--angle"] === "90deg");
  assert.ok(vertical.length >= 4, "the grid has vertical lines");
  // A vertical line is a full-width line turned about its middle, so its centre on screen is --x + 50 %.
  const centres = vertical.map((element) => parseFloat(element.vars["--x"]) + 50);
  assert.ok(Math.min(...centres) < 20 && Math.max(...centres) > 80, centres.join(", "));
  assert.ok(new Set(centres.map((centre) => Math.round(centre))).size >= 4, "lines are not stacked on one spot");
});
