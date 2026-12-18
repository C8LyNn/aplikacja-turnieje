import assert from "node:assert/strict";
import { test } from "node:test";
import { createLoader } from "./helpers/loadTs.mjs";

const load = createLoader();
const registry = load("effects/registry.ts");
const wallpaper = load("export/wallpaper.ts");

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
  return { instanceId: "w-" + effectId, effectId, seed: 3, enabled: true, settings: { ...definition.defaultSettings }, ...extra };
}

test("options are clamped: colours, frame limit, title", () => {
  const options = wallpaper.normalizeWallpaperOptions({ title: "  <b>Śnieg</b>\n", color1: "red", color2: "#ABCDEF", fps: 999, background: "video" });
  assert.equal(options.title, "<b>Śnieg</b>");
  assert.equal(options.color1, wallpaper.DEFAULT_WALLPAPER_OPTIONS.color1);
  assert.equal(options.color2, "#abcdef");
  assert.equal(options.fps, 120);
  assert.equal(options.background, "gradient");
  assert.equal(wallpaper.normalizeWallpaperOptions({ fps: 0 }).fps, 0);
  assert.equal(wallpaper.normalizeWallpaperOptions({ fps: 2 }).fps, 5);
  assert.equal(wallpaper.normalizeWallpaperOptions({ fps: "x" }).fps, 30);
});

test("the page is self-contained: one file, a background, effect code, no network address", () => {
  const page = wallpaper.generateWallpaperPage(sceneWith([layer("snow"), layer("aurora")]), { title: "Zima <script>", background: "radial" });
  assert.match(page.html, /^<!doctype html>/);
  assert.match(page.html, /<title>Zima &lt;script&gt;<\/title>/);
  assert.match(page.html, /radial-gradient/);
  assert.match(page.html, /aeRenderSnow/);
  assert.match(page.html, /onWidgetLoad/);
  assert.doesNotMatch(page.html, /https?:\/\/(?!www\.w3\.org)/, "no external address");
  assert.equal(page.layers, 2);
  // one opening and one closing tag per script block: no effect code can close a script early
  const opens = page.html.match(/<script>/g).length;
  const closes = page.html.match(/<\/script>/g).length;
  assert.equal(opens, 3);
  assert.equal(closes, 3);
});

test("alert layers are left out (a wallpaper never receives stream events) and counted", () => {
  const alert = layer("confetti", { trigger: { source: "event", event: "follower-latest", cooldownMs: 1000, minAmount: 0 } });
  const page = wallpaper.generateWallpaperPage(sceneWith([layer("snow"), alert, layer("rainfall", { enabled: false })]));
  assert.equal(page.layers, 1);
  assert.equal(page.skippedAlerts, 1);
  assert.doesNotMatch(page.html, /aeRenderConfetti/);
});

test("a layer set to play once loops on the wallpaper", () => {
  const once = layer("snow", { timeline: { mode: "once", delayMs: 0, durationMs: 3000, fadeInMs: 200, fadeOutMs: 200 } });
  const page = wallpaper.generateWallpaperPage(sceneWith([once]));
  const timing = page.html.match(/"timingAnimation":\s*"([^"]*)"/);
  assert.ok(timing, "the timed layer keeps its timeline");
  assert.match(timing[1], /infinite/);
});

test("density matching lists only effects that have a density control", () => {
  const page = wallpaper.generateWallpaperPage(sceneWith([layer("snow"), layer("pong")]));
  const config = JSON.parse(page.html.match(/window\.__aeWallpaper = (\{.*?\});/)[1]);
  const expected = ["snow", "pong"].filter((id) => registry.getEffectDefinition(id).capabilities.density);
  assert.deepEqual(config.densityIds, expected);
  assert.equal(config.fps, 30);
  assert.equal(config.designArea, 1920 * 1080);
});

test("Lively and Wallpaper Engine metadata point at index.html as a web wallpaper", () => {
  const options = wallpaper.normalizeWallpaperOptions({ title: "Deszcz", fps: 24 });
  const lively = JSON.parse(wallpaper.livelyInfoJson(options));
  assert.equal(lively.Type, 1);
  assert.equal(lively.FileName, "index.html");
  assert.equal(lively.Title, "Deszcz");
  assert.equal(lively.IsAbsolutePath, false);
  const properties = JSON.parse(wallpaper.livelyPropertiesJson(options));
  assert.equal(properties.aefps.type, "slider");
  assert.equal(properties.aefps.value, 24);
  const project = JSON.parse(wallpaper.wallpaperEngineProjectJson(options));
  assert.equal(project.type, "web");
  assert.equal(project.file, "index.html");
  assert.equal(project.general.properties.aefps.value, 24);
  assert.match(wallpaper.wallpaperGuide(options), /Lively Wallpaper/);
});
