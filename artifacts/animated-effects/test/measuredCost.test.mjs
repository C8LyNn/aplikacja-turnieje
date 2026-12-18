import assert from "node:assert/strict";
import { test } from "node:test";
import { createLoader } from "./helpers/loadTs.mjs";

const load = createLoader();
const registry = load("effects/registry.ts");
const { MEASURED_PERFORMANCE_COST } = load("effects/measuredCost.ts");

test("every effect has a measured cost and the badge uses it", () => {
  const definitions = registry.getAllEffectDefinitions();
  const missing = definitions.filter((definition) => !(definition.id in MEASURED_PERFORMANCE_COST)).map((definition) => definition.id);
  assert.equal(missing.join(", "), "", "measure new effects with measure-effects.mjs and add them");
  for (const definition of definitions) {
    assert.equal(definition.performanceCost, MEASURED_PERFORMANCE_COST[definition.id], definition.id);
  }
  const stale = Object.keys(MEASURED_PERFORMANCE_COST).filter((id) => !registry.getEffectDefinition(id));
  assert.equal(stale.join(", "), "");
});

test("the measured heavy effects are not badged as light", () => {
  for (const id of ["hex-grid", "black-hole-accretion", "spiral-galaxy", "electric-web"]) {
    assert.ok(registry.getEffectDefinition(id).performanceCost >= 5, id);
  }
  assert.ok(registry.getEffectDefinition("clouds").performanceCost <= 2);
});
