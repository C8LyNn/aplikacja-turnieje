import JSZip from "jszip";
import { serializeScene } from "../scenes/scenes";
import { getEditorState } from "./state";
import {
  DEFAULT_WALLPAPER_OPTIONS,
  WALLPAPER_FPS_CHOICES,
  generateWallpaperPage,
  livelyInfoJson,
  livelyPropertiesJson,
  normalizeWallpaperOptions,
  wallpaperEngineProjectJson,
  wallpaperGuide,
  type WallpaperOptions,
} from "../export/wallpaper";

/** "Desktop wallpaper" dialog: live preview of the real wallpaper page, a few settings, downloads and a short guide. */

const STORAGE_KEY = "animated-effects:wallpaper-options";

const PALETTES: ReadonlyArray<{ label: string; color1: string; color2: string }> = [
  { label: "Noc", color1: "#070a12", color2: "#16213a" },
  { label: "Czerń", color1: "#000000", color2: "#0d0d10" },
  { label: "Fiolet", color1: "#0c0618", color2: "#2a1250" },
  { label: "Morze", color1: "#020c14", color2: "#0b3a4f" },
  { label: "Las", color1: "#050d08", color2: "#123524" },
  { label: "Zachód", color1: "#120612", color2: "#5a1f2e" },
];

function loadOptions(): WallpaperOptions {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return normalizeWallpaperOptions(raw ? JSON.parse(raw) : DEFAULT_WALLPAPER_OPTIONS);
  } catch {
    return normalizeWallpaperOptions(DEFAULT_WALLPAPER_OPTIONS);
  }
}

function saveOptions(options: WallpaperOptions): void {
  try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(options)); } catch { /* private window: keep in memory */ }
}

function fileName(title: string): string {
  const base = title.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/ł/g, "l").replace(/Ł/g, "L")
    .replace(/[^a-z0-9]+/gi, "-").replace(/^-+|-+$/g, "").toLowerCase();
  return base || "tapeta";
}

function download(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export async function buildWallpaperZip(options: WallpaperOptions): Promise<Blob> {
  const state = structuredClone(getEditorState());
  const page = generateWallpaperPage(state, options);
  const zip = new JSZip();
  zip.file("index.html", page.html);
  zip.file("LivelyInfo.json", livelyInfoJson(options));
  zip.file("LivelyProperties.json", livelyPropertiesJson(options));
  zip.file("project.json", wallpaperEngineProjectJson(options));
  zip.file("scene.aescene.json", serializeScene(state, options.title));
  zip.file("CZYTAJ - jak ustawic tapete.txt", "﻿" + wallpaperGuide(options));
  return zip.generateAsync({ type: "blob", compression: "DEFLATE" });
}

function dialogMarkup(): string {
  const fpsButtons = WALLPAPER_FPS_CHOICES.map((fps) =>
    `<button type="button" class="ae-wp-chip" data-wp-fps="${fps}" aria-pressed="false">${fps === 0 ? "Bez limitu" : fps}</button>`).join("");
  const paletteButtons = PALETTES.map((palette, index) =>
    `<button type="button" class="ae-wp-swatch" data-wp-palette="${index}" title="${palette.label}" style="background:linear-gradient(160deg, ${palette.color2}, ${palette.color1})"><span>${palette.label}</span></button>`).join("");
  return `
    <div class="export-header">
      <div>
        <strong id="ae-wallpaper-title">Tapeta pulpitu</strong>
        <span>Ta scena jako animowana tapeta Windows — działa bez internetu</span>
      </div>
      <button type="button" data-wp-close aria-label="Zamknij">×</button>
    </div>
    <div class="ae-wp-layout">
      <section class="ae-wp-preview-card" aria-label="Podgląd tapety">
        <div class="ae-wp-preview"><iframe title="Podgląd tapety" data-wp-frame sandbox="allow-scripts"></iframe></div>
        <p class="ae-wp-info" data-wp-info role="status" aria-live="polite"></p>
      </section>
      <section class="ae-wp-settings" aria-label="Ustawienia tapety">
        <label class="ae-wp-field">Nazwa tapety
          <input type="text" maxlength="60" data-wp-name autocomplete="off">
        </label>
        <div class="ae-wp-field">
          <span>Tło</span>
          <div class="ae-wp-swatches">${paletteButtons}</div>
          <div class="ae-wp-row">
            <select data-wp-background aria-label="Rodzaj tła">
              <option value="gradient">Gradient</option>
              <option value="radial">Poświata na środku</option>
              <option value="solid">Jednolity kolor</option>
            </select>
            <input type="color" data-wp-color1 aria-label="Kolor ciemny">
            <input type="color" data-wp-color2 aria-label="Kolor jasny">
          </div>
        </div>
        <div class="ae-wp-field">
          <span>Klatki na sekundę</span>
          <div class="ae-wp-chips" role="group" aria-label="Klatki na sekundę">${fpsButtons}</div>
          <small data-wp-fps-hint></small>
        </div>
        <label class="ae-wp-check">
          <input type="checkbox" data-wp-fit>
          <span>Dopasuj gęstość do ekranu<small>Na dużym ekranie (np. 4K) będzie tyle samo efektów na centymetr co w podglądzie.</small></span>
        </label>
        <div class="ae-wp-actions">
          <button type="button" class="ae-button ae-button-primary" data-wp-zip>Pobierz tapetę (ZIP)</button>
          <button type="button" class="ae-button ae-button-secondary" data-wp-html>Pobierz sam plik HTML</button>
          <button type="button" class="ae-button ae-button-secondary" data-wp-open title="W nowej karcie wciśnij F, aby włączyć pełny ekran">Otwórz w nowej karcie</button>
        </div>
      </section>
    </div>
    <section class="ae-wp-guide" aria-label="Jak ustawić tapetę">
      <strong>Jak ustawić jako tapetę (Lively Wallpaper — darmowy)</strong>
      <ol>
        <li>Zainstaluj <b>Lively Wallpaper</b> z Microsoft Store.</li>
        <li>Kliknij <b>Pobierz tapetę (ZIP)</b> i przeciągnij plik ZIP do okna Lively (bez rozpakowywania).</li>
        <li>Kliknij tapetę w bibliotece Lively. Gotowe — Lively sam ją wstrzyma, gdy grasz na pełnym ekranie.</li>
      </ol>
      <details>
        <summary>Wallpaper Engine i inne sposoby</summary>
        <p><b>Wallpaper Engine:</b> rozpakuj ZIP, otwórz Edytor tapet → Utwórz tapetę → wskaż <code>index.html</code>. Limit klatek ustawisz w ustawieniach Wallpaper Engine albo we właściwościach tapety.</p>
        <p><b>Bez programów:</b> otwórz <code>index.html</code> w przeglądarce i wciśnij <b>F</b> (pełny ekran). Limit klatek możesz zmienić w adresie, np. <code>index.html?fps=30</code>.</p>
        <p>Pełna instrukcja jest w ZIP-ie, w pliku „CZYTAJ”.</p>
      </details>
    </section>
  `;
}

export function setupWallpaperPanel(openButton: HTMLElement | null): HTMLDialogElement {
  const dialog = document.createElement("dialog");
  dialog.id = "ae-wallpaper";
  dialog.className = "export-dialog ae-wallpaper-dialog";
  dialog.setAttribute("aria-labelledby", "ae-wallpaper-title");
  dialog.innerHTML = dialogMarkup();
  document.body.appendChild(dialog);

  const q = <T extends Element>(selector: string): T => {
    const element = dialog.querySelector<T>(selector);
    if (!element) throw new Error(`Brak elementu tapety: ${selector}`);
    return element;
  };
  const frame = q<HTMLIFrameElement>("[data-wp-frame]");
  const info = q<HTMLElement>("[data-wp-info]");
  const name = q<HTMLInputElement>("[data-wp-name]");
  const background = q<HTMLSelectElement>("[data-wp-background]");
  const color1 = q<HTMLInputElement>("[data-wp-color1]");
  const color2 = q<HTMLInputElement>("[data-wp-color2]");
  const fit = q<HTMLInputElement>("[data-wp-fit]");
  const fpsHint = q<HTMLElement>("[data-wp-fps-hint]");

  let options = loadOptions();
  let refreshTimer: number | null = null;

  function showOptions(): void {
    name.value = options.title;
    background.value = options.background;
    color1.value = options.color1;
    color2.value = options.color2;
    color2.disabled = options.background === "solid";
    fit.checked = options.fitDensity;
    dialog.querySelectorAll<HTMLButtonElement>("[data-wp-fps]").forEach((button) => {
      button.setAttribute("aria-pressed", String(Number(button.dataset.wpFps) === options.fps));
    });
    fpsHint.textContent = options.fps === 0
      ? "Tyle, ile odświeża monitor (np. 144 lub 240 razy na sekundę) — najwięcej pracy dla komputera."
      : options.fps <= 15
        ? "Najlżejsza. Szybkie efekty mogą lekko skakać."
        : options.fps <= 30
          ? "Polecane: płynny ruch przy małym obciążeniu."
          : "Bardzo płynnie, ale około dwa razy więcej pracy niż przy 30.";
  }

  function refresh(): void {
    refreshTimer = null;
    const page = generateWallpaperPage(structuredClone(getEditorState()), options);
    frame.srcdoc = page.html;
    const parts = [`Warstw: ${page.layers}`, `ok. ${page.estimatedDomNodes} elementów`, options.fps ? `${options.fps} kl./s` : "bez limitu klatek"];
    if (page.skippedAlerts) parts.push(`pominięte alerty: ${page.skippedAlerts} (tapeta nie dostaje zdarzeń ze streama)`);
    info.textContent = page.layers === 0
      ? "Scena jest pusta — dodaj efekt z biblioteki, zanim zrobisz tapetę."
      : parts.join(" · ");
    dialog.querySelectorAll<HTMLButtonElement>("[data-wp-zip], [data-wp-html], [data-wp-open]").forEach((button) => {
      button.disabled = page.layers === 0;
    });
  }

  function change(next: Partial<WallpaperOptions>): void {
    options = normalizeWallpaperOptions({ ...options, ...next });
    saveOptions(options);
    showOptions();
    if (refreshTimer !== null) window.clearTimeout(refreshTimer);
    refreshTimer = window.setTimeout(refresh, 180);
  }

  name.addEventListener("change", () => change({ title: name.value }));
  background.addEventListener("change", () => change({ background: background.value as WallpaperOptions["background"] }));
  color1.addEventListener("input", () => change({ color1: color1.value }));
  color2.addEventListener("input", () => change({ color2: color2.value }));
  fit.addEventListener("change", () => change({ fitDensity: fit.checked }));
  dialog.querySelectorAll<HTMLButtonElement>("[data-wp-fps]").forEach((button) => {
    button.addEventListener("click", () => change({ fps: Number(button.dataset.wpFps) }));
  });
  dialog.querySelectorAll<HTMLButtonElement>("[data-wp-palette]").forEach((button) => {
    button.addEventListener("click", () => {
      const palette = PALETTES[Number(button.dataset.wpPalette)];
      if (palette) change({ color1: palette.color1, color2: palette.color2 });
    });
  });

  q<HTMLButtonElement>("[data-wp-close]").addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", () => { frame.srcdoc = ""; });

  const zipButton = q<HTMLButtonElement>("[data-wp-zip]");
  zipButton.addEventListener("click", async () => {
    const label = zipButton.textContent;
    zipButton.disabled = true;
    zipButton.textContent = "Tworzenie ZIP…";
    try {
      download(await buildWallpaperZip(options), `tapeta-${fileName(options.title)}.zip`);
      zipButton.textContent = "Pobrano — przeciągnij ZIP do Lively";
    } catch (error) {
      console.error("Animated Effects: wallpaper ZIP failed", error);
      zipButton.textContent = "Nie udało się — spróbuj ponownie";
    } finally {
      zipButton.disabled = false;
      window.setTimeout(() => { zipButton.textContent = label; }, 2500);
    }
  });

  q<HTMLButtonElement>("[data-wp-html]").addEventListener("click", () => {
    const page = generateWallpaperPage(structuredClone(getEditorState()), options);
    download(new Blob([page.html], { type: "text/html;charset=utf-8" }), `tapeta-${fileName(options.title)}.html`);
  });

  q<HTMLButtonElement>("[data-wp-open]").addEventListener("click", () => {
    const page = generateWallpaperPage(structuredClone(getEditorState()), options);
    const url = URL.createObjectURL(new Blob([page.html], { type: "text/html;charset=utf-8" }));
    window.open(url, "_blank", "noopener");
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
  });

  openButton?.addEventListener("click", () => {
    options = loadOptions();
    showOptions();
    refresh();
    dialog.showModal();
  });

  showOptions();
  return dialog;
}
