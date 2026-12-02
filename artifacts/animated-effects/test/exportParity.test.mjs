import assert from "node:assert/strict";
import { test } from "node:test";
import { createLoader } from "./helpers/loadTs.mjs";

const load = createLoader();
const registry = load("effects/registry.ts");
const { generateStreamElementsExport } = load("export/streamElements.ts");

function sceneWith(effects) {
  return {
    resolution: { width: 1920, height: 1080 }, backgroundOnly: true,
    palette: { accent1: "#7c5cff", accent2: "#00d9ff", accent3: "#ff4fb0", background1: "#080b12", background2: "#101827" },
    background: { mode: "gradient", angle: 145, lightX: 50, lightY: 40, hue: 0, saturation: 1, brightness: 1, contrast: 1, noise: 0, vignette: 0.2 },
    focusZone: "none", safeZone: "off", effects, selectedEffectInstanceId: null, activePresetId: null,
  };
}

function layer(effectId, extra = {}) {
  const definition = registry.getEffectDefinition(effectId);
  return { instanceId: "layer-" + effectId, effectId, seed: 7, enabled: true, settings: { ...definition.defaultSettings }, ...extra };
}

test("a timed layer without an event keeps its timeline in the exported widget (same as the preview)", () => {
  const timed = layer("snow", { timeline: { mode: "loop", delayMs: 500, durationMs: 4000, fadeInMs: 300, fadeOutMs: 300 } });
  const output = generateStreamElementsExport(sceneWith([timed]));
  assert.match(output.css, /@keyframes/);
  assert.match(output.javascript, /timingAnimation/);
  assert.match(output.javascript, /"loop"|ae-timeline|animation/);
});

test("a layer with motion keyframes keeps its motion in the exported widget", () => {
  const moving = layer("snow", {
    timeline: {
      mode: "loop", delayMs: 0, durationMs: 3000, fadeInMs: 0, fadeOutMs: 0,
      keyframes: [
        { timeMs: 0, x: 0, y: 0, scale: 100, rotation: 0, opacity: 100 },
        { timeMs: 3000, x: 20, y: 0, scale: 100, rotation: 0, opacity: 100 },
      ],
    },
  });
  const output = generateStreamElementsExport(sceneWith([moving]));
  assert.match(output.javascript, /motionAnimation/);
});

test("a plain continuous scene keeps the small legacy widget", () => {
  const output = generateStreamElementsExport(sceneWith([layer("snow")]));
  assert.doesNotMatch(output.javascript, /timingAnimation/);
  assert.match(output.javascript, /startAnimatedEffects/);
});
