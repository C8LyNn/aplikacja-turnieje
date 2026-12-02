import type { EditorState } from "../core/types";
import { getEffectDefinition } from "../effects/registry";
import { generateStreamElementsExport } from "./streamElements";

/**
 * Desktop wallpaper export: one self-contained HTML page (no editor, no network) that plays the scene full screen,
 * plus the small metadata files Lively Wallpaper and Wallpaper Engine read. The page reuses the exported widget code,
 * so the wallpaper looks like the StreamElements widget, and adds:
 *  - a background (the widget is transparent, a wallpaper is not),
 *  - a frame limit: every CSS animation is paused and stepped N times a second (and requestAnimationFrame is batched
 *    to the same steps), so a 144/240 Hz screen does not redraw the wallpaper 240 times a second,
 *  - pause hooks for Wallpaper Engine and Lively, and no work while the page is hidden,
 *  - density matched to the screen area, so a 4K screen at 150 % is not sparser than the 1920 × 1080 preview.
 */

export type WallpaperBackground = "gradient" | "radial" | "solid";

export interface WallpaperOptions {
  title: string;
  background: WallpaperBackground;
  color1: string;
  color2: string;
  /** Frames per second; 0 = no limit (the screen's refresh rate). */
  fps: number;
  /** Scale particle counts with the screen area (1920 × 1080 = as designed). */
  fitDensity: boolean;
}

export const WALLPAPER_FPS_CHOICES = [15, 24, 30, 60, 0] as const;

export const DEFAULT_WALLPAPER_OPTIONS: WallpaperOptions = {
  title: "Moja tapeta",
  background: "gradient",
  color1: "#070a12",
  color2: "#16213a",
  fps: 30,
  fitDensity: true,
};

const COLOR = /^#[0-9a-f]{6}$/i;
const DESIGN_AREA = 1920 * 1080;

export function normalizeWallpaperOptions(input: Partial<WallpaperOptions> = {}): WallpaperOptions {
  const fps = Number(input.fps);
  const title = typeof input.title === "string"
    ? input.title.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, 60)
    : "";
  return {
    title: title || DEFAULT_WALLPAPER_OPTIONS.title,
    background: input.background === "radial" || input.background === "solid" ? input.background : "gradient",
    color1: typeof input.color1 === "string" && COLOR.test(input.color1) ? input.color1.toLowerCase() : DEFAULT_WALLPAPER_OPTIONS.color1,
    color2: typeof input.color2 === "string" && COLOR.test(input.color2) ? input.color2.toLowerCase() : DEFAULT_WALLPAPER_OPTIONS.color2,
    fps: Number.isFinite(fps) && fps > 0 ? Math.round(Math.min(120, Math.max(5, fps))) : fps === 0 ? 0 : DEFAULT_WALLPAPER_OPTIONS.fps,
    fitDensity: input.fitDensity !== false,
  };
}

export function wallpaperBackgroundCss(options: WallpaperOptions): string {
  const { color1, color2 } = options;
  switch (options.background) {
    case "solid": return color1;
    case "radial": return `radial-gradient(ellipse at 50% 38%, ${color2} 0%, ${color1} 72%)`;
    default: return `linear-gradient(160deg, ${color2} 0%, ${color1} 78%)`;
  }
}

/** A wallpaper has no stream events: layers waiting for an alert would never start, so they are left out. */
export function wallpaperScene(state: EditorState): { scene: EditorState; skippedAlerts: number; layers: number } {
  const scene = structuredClone(state);
  const enabled = scene.effects.filter((effect) => effect.enabled);
  const kept = enabled.filter((effect) => effect.trigger?.source !== "event");
  scene.effects = kept;
  return { scene, skippedAlerts: enabled.length - kept.length, layers: kept.length };
}

/** Wallpapers loop for hours: a timeline set to play once would leave an empty screen, so it loops. */
function loopOnceTimelines(scene: EditorState): void {
  for (const effect of scene.effects) {
    if (effect.timeline && effect.timeline.mode === "once") effect.timeline = { ...effect.timeline, mode: "loop" };
  }
}

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch] as string);
}

function inlineJson(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c").replace(/[\u2028\u2029]/g, (ch) => (ch === "\u2028" ? "\\u2028" : "\\u2029"));
}

function inlineScript(source: string): string {
  return source.replace(/<\/script/gi, "<\\/script").replace(/<!--/g, "<\\!--");
}

/**
 * Runs after the effect code and before the effects start. Kept as plain ES5-ish JS: Wallpaper Engine and Lively
 * use Chromium, but older builds of either should not fail on syntax.
 */
export const WALLPAPER_RUNTIME = String.raw`
(function () {
  var cfg = window.__aeWallpaper;
  var params = new URLSearchParams(location.search);
  if (params.has("promote")) cfg.promote = params.get("promote") !== "0";
  var fromUrl = Number(params.get("fps"));
  var fps = params.has("fps") && isFinite(fromUrl) ? fromUrl : cfg.fps;
  var hostPaused = false;
  var rawRaf = window.requestAnimationFrame.bind(window);
  var rawCancel = window.cancelAnimationFrame.bind(window);
  var queued = new Map();
  var nextId = 1;
  var stepTimer = null;
  var lastStep = 0;
  var manual = false;

  if (cfg.fitDensity && typeof effects !== "undefined" && Array.isArray(effects)) {
    var factor = Math.min(2.5, Math.max(0.5, (innerWidth * innerHeight) / cfg.designArea));
    effects.forEach(function (effect) {
      if (cfg.densityIds.indexOf(effect.effectId) === -1 || !effect.settings) return;
      effect.settings.density = Math.min(400, Math.round(effect.settings.density * factor));
    });
  }

  window.requestAnimationFrame = function (callback) {
    if (!manual) return rawRaf(callback);
    var id = nextId++;
    queued.set(id, callback);
    return -id;
  };
  window.cancelAnimationFrame = function (id) {
    if (id < 0) queued.delete(-id); else rawCancel(id);
  };

  function limited() { return hostPaused || fps > 0; }

  // A running transform/opacity animation gets its own GPU layer; a paused one that we step by hand would lose it and
  // be repainted together with its neighbours on every step. Keep such elements on their own layer.
  var promoted = new WeakSet();
  function keepLayer(animation) {
    var target = animation.effect && animation.effect.target;
    if (!cfg.promote || !target || promoted.has(target) || !target.style) return;
    promoted.add(target);
    var keys = animation.effect.getKeyframes ? animation.effect.getKeyframes() : [];
    var props = {};
    keys.forEach(function (frame) { Object.keys(frame).forEach(function (key) { props[key] = true; }); });
    var hints = [];
    if (props.transform || props.translate || props.rotate || props.scale) hints.push("transform");
    if (props.opacity) hints.push("opacity");
    if (hints.length && !target.style.willChange) target.style.willChange = hints.join(", ");
  }

  function pauseAll() {
    document.getAnimations().forEach(function (animation) {
      if (animation.playState === "running") { keepLayer(animation); animation.pause(); }
    });
  }

  // Every scheduled wake-up carries the chain it belongs to; changing the limit starts a new chain, so an old
  // timer or frame callback that is already queued cannot start a second, parallel stepping loop.
  var chain = 0;
  var steps = 0;

  function step(now, token) {
    if (token !== chain || !manual) return;
    // Woke up a display frame too early: wait for the next one instead of stepping ahead of the limit.
    if (lastStep && !hostPaused && now - lastStep < (1000 / fps) * 0.9) {
      rawRaf(function (t) { step(t, token); });
      return;
    }
    var dt = lastStep ? Math.min(250, now - lastStep) : 0;
    lastStep = now;
    steps++;
    if (!hostPaused && !document.hidden) {
      document.getAnimations().forEach(function (animation) {
        if (animation.playState === "running") { keepLayer(animation); animation.pause(); }
        if (animation.playState === "paused") animation.currentTime = (animation.currentTime || 0) + dt;
      });
      var callbacks = Array.from(queued.values());
      queued.clear();
      callbacks.forEach(function (callback) { try { callback(now); } catch (error) { console.error(error); } });
    }
    schedule(token);
  }

  function schedule(token) {
    if (!manual) return;
    var interval = hostPaused ? 500 : 1000 / fps;
    var wait = Math.max(0, interval - (performance.now() - lastStep) - 4);
    // Wake shortly before the step, then take the next display frame so steps stay in time with the screen.
    stepTimer = setTimeout(function () { rawRaf(function (t) { step(t, token); }); }, wait);
  }

  function restart() {
    chain++;
    if (stepTimer !== null) { clearTimeout(stepTimer); stepTimer = null; }
    if (manual) schedule(chain);
  }

  function update() {
    var wanted = limited();
    if (wanted && !manual) {
      manual = true;
      lastStep = performance.now();
      pauseAll();
    } else if (!wanted && manual) {
      manual = false;
      document.getAnimations().forEach(function (animation) {
        if (animation.playState === "paused") animation.play();
      });
      var callbacks = Array.from(queued.values());
      queued.clear();
      callbacks.forEach(function (callback) { rawRaf(callback); });
    }
    restart();
  }

  function normalFps(value) {
    var number = Number(value);
    return isFinite(number) && number > 0 ? Math.min(120, Math.max(5, number)) : 0;
  }

  function setFps(value) {
    fps = normalFps(value);
    update();
  }
  // Wallpaper Engine: frame limit from its settings, pause when it pauses the wallpaper.
  window.wallpaperPropertyListener = {
    applyGeneralProperties: function (properties) { if (properties && properties.fps) setFps(properties.fps); },
    applyUserProperties: function (properties) {
      if (properties && properties.aefps && properties.aefps.value !== undefined) setFps(properties.aefps.value);
    },
    setPaused: function (paused) { hostPaused = Boolean(paused); update(); }
  };
  // Lively Wallpaper: its own settings panel (LivelyProperties.json); Lively pauses fullscreen games by itself.
  window.livelyPropertyListener = function (name, value) { if (name === "aefps") setFps(value); };

  document.addEventListener("keydown", function (event) {
    if (event.key === "f" || event.key === "F") {
      if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(function () {});
    }
  });
  document.addEventListener("dblclick", function () {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen().catch(function () {});
  });

  window.__aeWallpaperControl = { setFps: setFps, setPaused: function (paused) { hostPaused = Boolean(paused); update(); }, get fps() { return fps; }, get manual() { return manual; }, get steps() { return steps; } };
  window.dispatchEvent(new Event("onWidgetLoad"));
  fps = normalFps(fps);
  update();
})();
`.trim();

export interface WallpaperPage {
  html: string;
  layers: number;
  skippedAlerts: number;
  estimatedDomNodes: number;
}

export function generateWallpaperPage(state: EditorState, input: Partial<WallpaperOptions> = {}): WallpaperPage {
  const options = normalizeWallpaperOptions(input);
  const { scene, skippedAlerts, layers } = wallpaperScene(state);
  loopOnceTimelines(scene);
  const exported = generateStreamElementsExport(scene);
  const densityIds = [...new Set(scene.effects.map((effect) => effect.effectId))]
    .filter((id) => getEffectDefinition(id)?.capabilities.density);
  const config = { fps: options.fps, fitDensity: options.fitDensity, densityIds, designArea: DESIGN_AREA, promote: true };
  const html = `<!doctype html>
<html lang="pl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(options.title)}</title>
<style>
${exported.css}
html, body { background: ${wallpaperBackgroundCss(options)} !important; background-attachment: fixed !important; cursor: none; }
</style>
</head>
<body>
${exported.html}
<script>window.__aeWallpaper = ${inlineJson(config)};</script>
<script>
${inlineScript(exported.javascript)}
</script>
<script>
${inlineScript(WALLPAPER_RUNTIME)}
</script>
</body>
</html>
`;
  return { html, layers, skippedAlerts, estimatedDomNodes: exported.estimatedDomNodes };
}

/** LivelyInfo.json: Lively reads it from the root of a dropped .zip. Type 1 = web page (enum WallpaperType.web). */
export function livelyInfoJson(options: WallpaperOptions): string {
  return JSON.stringify({
    AppVersion: "2.0.0.0",
    Title: options.title,
    Thumbnail: null,
    Preview: null,
    Desc: "Animowana tapeta z Animated Effects (SWARM-006).",
    Author: "Animated Effects",
    License: null,
    Contact: null,
    Type: 1,
    FileName: "index.html",
    Arguments: null,
    IsAbsolutePath: false,
  }, null, 2);
}

/** LivelyProperties.json: one slider in Lively's "Customise" panel for the frame limit. */
export function livelyPropertiesJson(options: WallpaperOptions): string {
  return JSON.stringify({
    aefps: { type: "slider", value: options.fps, text: "Klatki na sekundę (0 = bez limitu)", min: 0, max: 60, step: 5 },
  }, null, 2);
}

/** project.json for a Wallpaper Engine web wallpaper (opened in its editor, see the guide). */
export function wallpaperEngineProjectJson(options: WallpaperOptions): string {
  return JSON.stringify({
    file: "index.html",
    title: options.title,
    type: "web",
    description: "Animowana tapeta z Animated Effects (SWARM-006).",
    general: {
      properties: {
        aefps: { order: 0, text: "Klatki na sekundę (0 = bez limitu)", type: "slider", value: options.fps, min: 0, max: 60, step: 5, fraction: false },
      },
    },
  }, null, 2);
}

export function wallpaperGuide(options: WallpaperOptions): string {
  return [
    `Tapeta „${options.title}” — instrukcja`,
    "",
    "Windows sam nie odtwarza animowanych tapet. Potrzebny jest darmowy program Lively Wallpaper",
    "albo płatny Wallpaper Engine (Steam). Plik index.html działa też w zwykłej przeglądarce.",
    "",
    "A. Lively Wallpaper (darmowy, polecany)",
    "1. Zainstaluj Lively Wallpaper ze sklepu Microsoft Store (wyszukaj „Lively Wallpaper”).",
    "2. Otwórz Lively.",
    "3. Przeciągnij CAŁY plik ZIP (nie rozpakowuj go) do okna Lively",
    "   albo kliknij „+” (Dodaj tapetę) i wskaż ten plik ZIP.",
    "4. Tapeta pojawi się w bibliotece. Kliknij ją, aby ustawić na pulpicie.",
    "5. Ustawienia: prawy przycisk na tapecie → „Dostosuj” → suwak „Klatki na sekundę”.",
    "   30 wystarczy do płynnego ruchu i oszczędza komputer. 0 = bez limitu.",
    "6. Lively sam zatrzymuje tapetę, gdy grasz albo masz okno na pełnym ekranie.",
    "",
    "B. Wallpaper Engine (Steam)",
    "1. Rozpakuj ZIP do osobnego folderu.",
    "2. W Wallpaper Engine kliknij „Edytor tapet” (Wallpaper Editor) → „Utwórz tapetę”.",
    "3. Wskaż plik index.html z rozpakowanego folderu.",
    "4. W edytorze wybierz „Plik → Zastosuj tapetę” (lub zapisz i wybierz ją w bibliotece).",
    "5. Limit klatek: ustawienia Wallpaper Engine → Wydajność → FPS (tapeta go słucha),",
    "   albo suwak „Klatki na sekundę” we właściwościach tapety.",
    "",
    "C. Bez dodatkowych programów (podgląd)",
    "1. Rozpakuj ZIP i otwórz index.html w przeglądarce.",
    "2. Wciśnij F (albo kliknij dwa razy), aby włączyć pełny ekran.",
    "   Limit klatek możesz dopisać do adresu, np. index.html?fps=30.",
    "",
    "Wskazówki",
    "- Tapeta działa bez internetu: wszystko jest w jednym pliku index.html.",
    "- Alerty (warstwy uruchamiane zdarzeniem ze streama) nie są częścią tapety.",
    "- Plik scene.aescene.json to kopia sceny: wczytasz ją w Animated Effects (Scena → Wczytaj),",
    "  żeby coś zmienić i wygenerować tapetę jeszcze raz.",
  ].join("\r\n");
}
