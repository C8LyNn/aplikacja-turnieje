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

test("Clouds are on screen from the first second and leave the screen before they loop", () => {
  const definition = registry.getEffectDefinition("clouds");
  const effect = { instanceId: "c1", effectId: "clouds", seed: 3, enabled: true, settings: { ...definition.defaultSettings } };
  const state = { resolution: { width: 1920, height: 1080 }, effects: [effect], palette: {}, background: {} };
  const { javascript } = generateStreamElementsExport(state);
  const created = [];
  const createElement = () => { const element = fakeElement(); created.push(element); return element; };
  const context = { document: { createElement, getElementById: () => null, head: fakeElement() }, window: { addEventListener() {} }, console, Math, JSON, Date, Map, Set, Number, String, setTimeout, clearTimeout };
  runInNewContext(javascript + "\naeRenderers[\"clouds\"](" + JSON.stringify(effect) + ", document.createElement('div'));", context);
  const clouds = created.filter((element) => element.className === "ae-cloud");
  assert.ok(clouds.length >= 3, "clouds were made");
  // Drift is translateX -35vw -> 35vw (half way) -> 105vw; with left 0 a cloud is in view for most of its path.
  const visible = clouds.filter((cloud) => {
    assert.equal(cloud.style.left, "0%");
    const duration = parseFloat(cloud.style.animationDuration);
    const progress = -parseFloat(cloud.style.animationDelay) / duration;
    assert.ok(progress >= 0 && progress <= 1, String(progress));
    const x = progress < 0.5 ? -35 + progress * 140 : 35 + (progress - 0.5) * 140;
    return x > -20 && x < 95;
  });
  assert.ok(visible.length >= 2, `${visible.length} of ${clouds.length} clouds in view at the start`);
});
