/**
 * Library thumbnails: renders every effect alone (its exported widget page, default settings) in headless Edge/Chrome
 * and saves a 160x90 WebP to public/thumbs/<effect-id>.webp. Run it after adding or visually changing an effect:
 *
 *   1. start the editor dev server:   cd artifacts/animated-effects; $env:PORT=18641; $env:BASE_PATH="/"; npx vite --port 18641
 *   2. node artifacts/animated-effects/scripts/make-thumbnails.mjs http://127.0.0.1:18641 [effect-id ...]
 *
 * Headless only: never opens a window. The frame with the most visible content of a few moments is kept,
 * so effects that start empty (bursts, comets) are not caught blank.
 */
import { createRequire } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
// playwright-core is a workspace dependency of the API server; reuse it instead of adding one here.
const require = createRequire(path.resolve(scriptDir, "../../api-server/package.json"));
const { chromium } = require("playwright-core");

const BASE = process.argv[2] ?? "http://127.0.0.1:18641";
const ONLY = process.argv.slice(3);
const OUT = path.resolve(scriptDir, "../public/thumbs");
const RENDER = { width: 960, height: 540 }; // effects keep their pixel sizes, so a smaller stage reads better when shrunk
const THUMB = { width: 160, height: 90 };
const MOMENTS_MS = [1200, 2200, 3200, 4200];
const BACKGROUND = "#0b0f17";
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ channel: process.env.AE_BROWSER ?? "msedge", headless: true });
const generator = await browser.newPage();
await generator.goto(`${BASE}/`, { waitUntil: "load" });
const effects = await generator.evaluate(async (only) => {
  const registry = await import("/src/effects/registry.ts");
  const exporter = await import("/src/export/streamElements.ts");
  return registry.getAllEffectDefinitions().filter((definition) => !only.length || only.includes(definition.id)).map((definition) => {
    const state = {
      resolution: { width: 1920, height: 1080 }, backgroundOnly: false,
      palette: { accent1: "#a88cff", accent2: "#5eead4", accent3: "#f472b6", background1: "#0b0f17", background2: "#111827" },
      background: { mode: "solid", angle: 135, lightX: 50, lightY: 40, hue: 0, saturation: 100, brightness: 100, contrast: 100, noise: 0, vignette: 0 },
      focusZone: "none", safeZone: "off", selectedEffectInstanceId: "t1", activePresetId: null,
      effects: [{ instanceId: "t1", effectId: definition.id, seed: 20261203, enabled: true, settings: { ...definition.defaultSettings } }],
    };
    return { id: definition.id, ...exporter.generateStreamElementsExport(state) };
  });
}, ONLY);
await generator.close();

const shrink = await browser.newPage();
await shrink.setContent("<canvas></canvas>");

let total = 0;
for (const effect of effects) {
  const context = await browser.newContext({ viewport: RENDER, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const javascript = effect.javascript.replace(/<\/script/gi, "<\\/script");
  await page.setContent(`<!doctype html><html><head><meta charset="utf-8"><style>${effect.css}\nhtml,body{margin:0;background:${BACKGROUND}!important;overflow:hidden}</style></head><body>${effect.html}<script>${javascript}</script><script>window.dispatchEvent(new Event("onWidgetLoad"));</script></body></html>`, { waitUntil: "load" });
  const shots = [];
  let waited = 0;
  for (const moment of MOMENTS_MS) {
    await page.waitForTimeout(moment - waited);
    waited = moment;
    shots.push((await page.screenshot({ type: "png" })).toString("base64"));
  }
  await context.close();
  const { webp, ink, gain } = await shrink.evaluate(async ({ shots, thumb, background }) => {
    const load = (data) => new Promise((resolve) => { const image = new Image(); image.onload = () => resolve(image); image.src = "data:image/png;base64," + data; });
    const images = await Promise.all(shots.map(load));
    const canvas = document.querySelector("canvas");
    const context = canvas.getContext("2d", { willReadFrequently: true });
    // Halve step by step (better than one big jump), then the last step to the thumbnail size.
    const downscale = (image) => {
      let source = image, width = image.naturalWidth, height = image.naturalHeight;
      while (width / 2 >= thumb.width) {
        const step = document.createElement("canvas");
        step.width = Math.round(width / 2); step.height = Math.round(height / 2);
        const stepContext = step.getContext("2d"); stepContext.imageSmoothingQuality = "high";
        stepContext.drawImage(source, 0, 0, step.width, step.height);
        source = step; width = step.width; height = step.height;
      }
      canvas.width = thumb.width; canvas.height = thumb.height;
      context.fillStyle = background; context.fillRect(0, 0, thumb.width, thumb.height);
      context.imageSmoothingQuality = "high";
      context.drawImage(source, 0, 0, thumb.width, thumb.height);
      const frame = context.getImageData(0, 0, thumb.width, thumb.height);
      let sum = 0;
      for (let index = 0; index < frame.data.length; index += 4) sum += Math.abs(frame.data[index] - bg[0]) + Math.abs(frame.data[index + 1] - bg[1]) + Math.abs(frame.data[index + 2] - bg[2]);
      return { sum, frame };
    };
    const bg = [parseInt(background.slice(1, 3), 16), parseInt(background.slice(3, 5), 16), parseInt(background.slice(5, 7), 16)];
    let best = null;
    for (const image of images) { const result = downscale(image); if (!best || result.sum > best.sum) best = result; }
    // Exposure: subtle effects (fog, clouds, starfield) almost vanish when shrunk. Stretch what differs from the
    // background so its brightest 1 % reaches about 210, at most 3.5x; the background colour itself stays the same.
    const data = best.frame.data;
    const differences = [];
    for (let index = 0; index < data.length; index += 4) differences.push(Math.max(Math.abs(data[index] - bg[0]), Math.abs(data[index + 1] - bg[1]), Math.abs(data[index + 2] - bg[2])));
    differences.sort((a, b) => a - b);
    const bright = Math.max(1, differences[Math.floor(differences.length * 0.99)]);
    const gain = Math.min(3.5, Math.max(1.15, 210 / bright));
    for (let index = 0; index < data.length; index += 4) {
      for (let channel = 0; channel < 3; channel += 1) data[index + channel] = Math.max(0, Math.min(255, bg[channel] + (data[index + channel] - bg[channel]) * gain));
    }
    context.putImageData(best.frame, 0, 0);
    best.webp = canvas.toDataURL("image/webp", 0.9);
    best.gain = gain;
    return { webp: best.webp.split(",")[1], ink: Math.round(best.sum / (thumb.width * thumb.height)), gain: best.gain.toFixed(2) };
  }, { shots, thumb: THUMB, background: BACKGROUND });
  const bytes = Buffer.from(webp, "base64");
  writeFileSync(path.join(OUT, `${effect.id}.webp`), bytes);
  total += bytes.length;
  console.log(`${effect.id.padEnd(28)} ${String(bytes.length).padStart(6)} B  ink ${ink}  gain ${gain}`);
}
await browser.close();
console.log(`${effects.length} thumbnails, ${(total / 1024).toFixed(0)} KiB in ${OUT}`);
