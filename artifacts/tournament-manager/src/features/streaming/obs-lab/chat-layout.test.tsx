// Layout of the chat lab: chat only is the default first option, bands along the camera edges draw the same in the
// preview and the native StreamElements widget, the preview stays docked (sticky) and scales to fit, Matrix rain.
// The configurator's lists as rendered: every background effect (the Christmas ones too) and every symbol under its
// own name, the lights hint beside the colour it explains, the preview drawing the picked particles as many as set
// and as the OBS page at the shown address draws them, and the holidays chip listing its looks.
import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import React from "react";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { t } from "@/i18n";
import { ObsLab } from "./ObsLab";
import { CameraChatWidget } from "./CameraChatWidget";
import CameraChatOverlay from "./CameraChatOverlay";
import { FitPreview } from "./FitPreview";
import { generateStreamElementsWidget } from "./stream-elements-widget";
import {
  type CameraChatConfig,
  CHAT_AMBIENTS,
  CHAT_LAYOUTS,
  DEFAULT_CAMERA_CHAT_CONFIG,
  cameraChatConfigFromSearch,
  cameraChatConfigToSearch,
  chatAvatarPx,
  chatBadgePx,
  chatEmotePx,
  chatLineHeightPx,
  chatOverlaySize,
  getCameraChatSize,
} from "./camera-chat-settings";
import { getChatEventCss } from "./chat-events";
import { checkChatSetup } from "./chat-setup-check";
import { chatAmbientParticles } from "./chat-decor";
import { CHAT_ORNAMENTS, chatOrnamentGlyph } from "./chat-ornaments";
import { CHAT_PRESET_CATEGORIES, CHAT_PRESET_CATEGORY_IDS, chatPresetCategoryLabel, chatPresetConfig, chatPresetLabel } from "./chat-presets";

afterEach(() => { cleanup(); localStorage.clear(); });

/** The chat configurator with all options shown (the quick setup hides the long lists). */
function renderAllOptions() {
  const view = render(<ObsLab />);
  fireEvent.click(view.getByText("Camera + Chat Overlay"));
  act(() => { fireEvent.click(view.getByTestId("chat-setup-mode").querySelectorAll("button")[1]!); });
  assert.equal(view.queryByTestId("chat-quick-setup"), null, "all options are shown");
  return view;
}

const storedConfig = () => cameraChatConfigFromSearch(localStorage.getItem("tm_obs_camera_chat_config") ?? "");

/** A shown name: not empty, not an i18n key that has no text, not a missing label. */
function assertShownName(label: string, what: string) {
  assert.ok(label.trim().length > 0, `${what} has a name`);
  assert.doesNotMatch(label, /^\w+\.\w+$|obsLab\.|undefined/, `${what}: "${label}" is translated text, not a key`);
}

function pick(select: HTMLElement, value: string) {
  assert.ok(Array.from((select as HTMLSelectElement).options).some((option) => option.value === value), `${value} is offered`);
  act(() => { fireEvent.change(select, { target: { value } }); });
  assert.equal((select as HTMLSelectElement).value, value, `${value} can be picked`);
}

/** The OBS browser-source address the configurator shows (the one the streamer copies). */
function shownObsAddress(view: ReturnType<typeof render>): URL {
  const shown = Array.from(view.container.querySelectorAll<HTMLElement>("div"))
    .filter((element) => element.children.length === 0 && /\/stream\/overlay\/camera-chat\?/.test(element.textContent ?? ""));
  assert.equal(shown.length, 1, "one OBS address is shown");
  return new URL(shown[0]!.textContent!);
}

/** What a particle layer draws: each particle's class, text and style declarations (in any order). */
function drawnParticles(layer: Element) {
  return Array.from(layer.children, (particle) => {
    const style = (particle as HTMLElement).style;
    return { className: particle.className, text: particle.textContent, style: Array.from(style, (name) => `${name}: ${style.getPropertyValue(name)}`).sort() };
  });
}

const HOLIDAY_LOOKS = ["christmas", "christmaseve", "fairylights", "fireplace", "gingerbread", "holly", "candycane", "sweater", "winter", "newyear"];

test("the background effect list offers every kind in order, the three Christmas ones each under its own name", () => {
  const view = renderAllOptions();
  const options = Array.from((view.getByTestId("chat-ambient") as HTMLSelectElement).options);
  assert.deepEqual(options.map((option) => option.value), [...CHAT_AMBIENTS], "the same kinds as the address knows, in order");
  const labels = options.map((option) => option.textContent ?? "");
  options.forEach((option, index) => assertShownName(labels[index]!, `effect ${option.value}`));
  assert.equal(new Set(labels).size, labels.length, `no two effects share a name: ${labels.join(" | ")}`);
  const christmas = { flakes: t("obsLab.sniezynki"), lights: t("obsLab.lampki_choinkowe"), glints: t("obsLab.zlote_blyski") };
  for (const [kind, name] of Object.entries(christmas)) {
    assert.equal(options.find((option) => option.value === kind)?.textContent, name, `${kind} is offered as "${name}"`);
  }
});

test("the hint about white lights shows only while the Christmas lights are picked, beside the colour it explains", () => {
  const view = renderAllOptions();
  const select = view.getByTestId("chat-ambient");
  const hint = () => view.queryByTestId("chat-ambient-lights-hint");
  const colourField = () => view.queryByText(t("obsLab.kolor_drobinek"))?.closest("label")?.querySelector("input[type=color]") ?? null;
  const assertLightsHint = (when: string) => {
    assert.equal(hint()?.textContent, t("obsLab.bialy_kolorowe_lampki"), `${when}: the lights explain the white colour`);
    const field = colourField();
    assert.ok(field, `${when}: the lights keep the particle colour field the hint is about`);
    const panel = hint()!.parentElement!;
    assert.ok(panel.contains(field) && !panel.contains(select), `${when}: the hint sits in the particle settings beside that colour field`);
  };
  assert.equal(storedConfig().ambient, "none");
  assert.equal(hint(), null, "no effect, no hint");
  pick(select, "lights");
  assertLightsHint("lights");
  const others = CHAT_AMBIENTS.filter((kind) => kind !== "lights");
  assert.equal(others.length, CHAT_AMBIENTS.length - 1, "the lights are one of the kinds");
  for (const other of others) {
    pick(select, other);
    assert.equal(hint(), null, `${other}: no lights hint`);
    pick(select, "lights");
    assertLightsHint(`back to the lights after ${other}`);
  }
});

test("picking snowflakes, Christmas lights or gold glints draws them in the live preview, as many as set and as the OBS page does", () => {
  const view = renderAllOptions();
  const select = view.getByTestId("chat-ambient");
  const dock = view.getByTestId("chat-preview-dock");
  // Counts other than the default and each other, so a preview or an address that ignores the slider shows.
  const kinds = {
    flakes: { shape: /^chat-amb chat-amb-flake chat-amb-flake-(far|mid|near)$/, density: 9 },
    lights: { shape: /^chat-amb chat-amb-bulb$/, density: 7 },
    glints: { shape: /^chat-amb chat-amb-glint$/, density: 12 },
  } as const;
  assert.equal(Object.values(kinds).some(({ density }) => density === DEFAULT_CAMERA_CHAT_CONFIG.ambientDensity), false, "not the default count");
  for (const [kind, { shape, density }] of Object.entries(kinds)) {
    pick(select, kind);
    const slider = view.getByText(t("obsLab.ilosc_drobinek")).closest("label")?.querySelector<HTMLInputElement>("input[type=range]");
    assert.ok(slider, `${kind}: the particle count slider is shown`);
    act(() => { fireEvent.change(slider, { target: { value: String(density) } }); });
    const config = storedConfig();
    assert.equal(config.ambient, kind, `${kind} is stored`);
    assert.equal(config.ambientDensity, density, `${kind}: the particle count is stored`);
    const layers = dock.querySelectorAll(".chat-ambient");
    assert.equal(layers.length, 1, `${kind}: one particle layer in the preview`);
    const particles = Array.from(layers[0]!.children);
    assert.equal(particles.length, density, `${kind}: as many particles as set`);
    for (const particle of particles) assert.match(particle.className, shape, `${kind}: the preview draws ${kind} particles`);
    // The OBS page opened at the address the configurator shows: the same particles, places, timing and colour.
    const address = shownObsAddress(view);
    const back = `${window.location.pathname}${window.location.search}`;
    window.history.replaceState({}, "", `${address.pathname}${address.search}`);
    const page = render(<CameraChatOverlay />);
    try {
      const pageLayers = page.container.querySelectorAll(".chat-ambient");
      assert.equal(pageLayers.length, 1, `${kind}: one particle layer on the OBS page`);
      assert.equal(pageLayers[0]!.children.length, density, `${kind}: the OBS page draws as many as set`);
      assert.deepEqual(drawnParticles(layers[0]!), drawnParticles(pageLayers[0]!), `${kind}: the preview draws what the OBS page draws`);
    } finally {
      page.unmount();
      window.history.replaceState({}, "", back);
    }
    if (kind === "flakes") {
      const depths = new Set(particles.map((particle) => /chat-amb-flake-(\w+)$/.exec(particle.className)![1]));
      assert.deepEqual([...depths].sort(), ["far", "mid", "near"], "flakes fall at three depths");
    }
  }
  pick(select, "none");
  assert.equal(dock.querySelector(".chat-ambient"), null, "no effect, no particles");
});

test("the symbol list offers every symbol under its own name, the snowman as a text sign", () => {
  const view = renderAllOptions();
  const select = view.getByTestId("chat-ornament");
  const options = Array.from((select as HTMLSelectElement).options);
  assert.ok(CHAT_ORNAMENTS.includes("snowman"), "the snowman is a symbol");
  assert.deepEqual(options.map((option) => option.value), [...CHAT_ORNAMENTS], "every symbol, in order");
  const labels = options.map((option) => option.textContent ?? "");
  options.forEach((option, index) => assertShownName(labels[index]!, `symbol ${option.value}`));
  assert.equal(new Set(labels).size, labels.length, "no two symbols share a name");
  const names = options.map((option) => option.textContent!.replace(`${chatOrnamentGlyph(option.value as (typeof CHAT_ORNAMENTS)[number])}  `, ""));
  assert.equal(new Set(names).size, labels.length, `nor a name without the sign: ${names.join(" | ")}`);
  const glyph = chatOrnamentGlyph("snowman");
  assert.equal(glyph, "\u26c4\ufe0e", "a text snowman, not a coloured emoji");
  assert.equal(options.find((option) => option.value === "snowman")?.textContent, `${glyph}  ${t("obsLab.orn_balwan")}`);
  pick(select, "snowman");
  assert.equal(storedConfig().ornament, "snowman");
  assert.equal(view.getByTestId("chat-preview-dock").querySelector(".chat-emblem")?.textContent, glyph, "the preview shows it");
});

test("the holidays chip is the second group and lists the ten holiday looks, in quick setup and in all options", () => {
  assert.equal(CHAT_PRESET_CATEGORY_IDS[1], "holidays");
  assert.deepEqual([...CHAT_PRESET_CATEGORIES.holidays], HOLIDAY_LOOKS);
  for (const look of HOLIDAY_LOOKS) assert.equal(CHAT_PRESET_CATEGORIES.seasonal.includes(look as never), false, `${look} is not in Seasonal too`);

  const view = render(<ObsLab />);
  fireEvent.click(view.getByText("Camera + Chat Overlay"));
  for (const [mode, prefix] of [["quick setup", "quick-preset-"], ["all options", "chat-preset-"]] as const) {
    if (mode === "all options") act(() => { fireEvent.click(view.getByTestId("chat-setup-mode").querySelectorAll("button")[1]!); });
    const chips = Array.from(view.container.querySelectorAll<HTMLElement>("[data-testid^='preset-category-']"));
    assert.deepEqual(chips.map((chip) => chip.dataset["testid"]), ["all", ...CHAT_PRESET_CATEGORY_IDS].map((category) => `preset-category-${category}`), `${mode}: one row of chips`);
    assert.equal(chips[2], view.getByTestId("preset-category-holidays"), `${mode}: holidays right after All and Subtle`);
    const chip = view.getByTestId("preset-category-holidays");
    assert.equal(chip.textContent, `${chatPresetCategoryLabel("holidays")} ${HOLIDAY_LOOKS.length}`, `${mode}: the chip names the group and counts its looks`);
    assertShownName(chatPresetCategoryLabel("holidays"), "the holidays group");
    act(() => { fireEvent.click(chip); });
    assert.equal(chip.getAttribute("aria-pressed"), "true", mode);
    const looks = Array.from(view.container.querySelectorAll<HTMLElement>(`[data-testid^='${prefix}']`));
    assert.deepEqual(looks.map((button) => button.dataset["testid"]!.slice(prefix.length)), HOLIDAY_LOOKS, `${mode}: the ten holiday looks`);
    for (const button of looks) {
      const look = button.dataset["testid"]!.slice(prefix.length) as (typeof CHAT_PRESET_CATEGORIES.holidays)[number];
      assert.equal(button.textContent, chatPresetLabel(look), `${mode}: ${look} under its name`);
      assertShownName(button.textContent ?? "", look);
    }
    act(() => { fireEvent.click(view.getByTestId("preset-category-seasonal")); });
    const seasonal = Array.from(view.container.querySelectorAll<HTMLElement>(`[data-testid^='${prefix}']`)).map((button) => button.dataset["testid"]!.slice(prefix.length));
    assert.equal(seasonal.some((look) => HOLIDAY_LOOKS.includes(look)), false, `${mode}: Seasonal keeps its own looks`);
  }
});

test("chat only is the default and the first layout; old addresses keep their layout", () => {
  assert.equal(DEFAULT_CAMERA_CHAT_CONFIG.layout, "chat");
  assert.equal(CHAT_LAYOUTS[0], "chat");
  assert.equal(cameraChatConfigFromSearch("layout=right&messages=5").layout, "right");
  const view = render(<ObsLab />);
  fireEvent.click(view.getByText("Camera + Chat Overlay"));
  const tiles = Array.from(view.container.querySelectorAll("[data-testid^='quick-layout-']")).map((tile) => tile.getAttribute("data-testid"));
  assert.equal(tiles[0], "quick-layout-chat", "the first tile is chat only");
  assert.equal(view.getByTestId("quick-layout-chat").getAttribute("aria-pressed"), "true", "and it is picked for a new setup");
});

test("bands along the camera edges: full-height columns and full-width strips in both renderers", () => {
  const camera = getCameraChatSize({ ...DEFAULT_CAMERA_CHAT_CONFIG, layout: "overlay" }).cameraHeight;
  assert.deepEqual(chatOverlaySize("dock-left", 30, 360, 10), { width: "30%", height: "340px" });
  assert.deepEqual(chatOverlaySize("dock-bottom", 30, 360, 10), { height: "108px" });
  assert.deepEqual(chatOverlaySize("dock-top", 99, 360, 10), { height: "340px" }, "a strip never leaves the camera");
  assert.deepEqual(chatOverlaySize("bottom-right", 30, 360, 10), { width: "30%", maxHeight: "340px" }, "a box keeps its old size");
  for (const position of ["dock-left", "dock-right", "dock-top", "dock-bottom"] as const) {
    const config: CameraChatConfig = { ...DEFAULT_CAMERA_CHAT_CONFIG, layout: "overlay", overlayPosition: position, chatWidth: 30, overlayInset: 10 };
    assert.equal(cameraChatConfigFromSearch(cameraChatConfigToSearch(config)).overlayPosition, position);
    const expected = chatOverlaySize(position, 30, camera, 10);
    const { css } = generateStreamElementsWidget(config);
    const box = css.slice(css.indexOf(".se-chat-box {"), css.indexOf("}", css.indexOf(".se-chat-box {")));
    if (expected.width) assert.match(box, new RegExp(`width: ${expected.width};`), position);
    assert.match(box, new RegExp(`height: ${expected.height};`), position);
    assert.doesNotMatch(box, /max-height/, `${position}: a band has a fixed size`);
    assert.match(css, /\.se-panel \{[^}]*height: 100%;/, `${position}: the panel fills the band`);
    const { container } = render(<CameraChatWidget config={config} messages={[{ id: "1", name: "A", text: "hi" }]} />);
    const element = container.querySelector("div.absolute.overflow-hidden") as HTMLElement;
    assert.equal(element.style.height, expected.height, position);
    if (expected.width) assert.equal(element.style.width, expected.width, position);
    assert.equal((container.querySelector(".obs-chat-panel") as HTMLElement).style.height, "100%");
    cleanup();
  }
});

test("the preview stays docked next to the options and scales the overlay down to fit", () => {
  const view = render(<ObsLab />);
  fireEvent.click(view.getByText("Camera + Chat Overlay"));
  const dock = view.getByTestId("chat-preview-dock");
  assert.match(dock.className, /\bsticky\b/);
  assert.ok(dock.querySelector(".obs-chat-panel"), "the preview is inside the docked panel");
  assert.ok(dock.querySelector("[data-testid='chat-test-strip'] [data-testid='chat-test-plain']"), "test buttons stay with it");
  act(() => { fireEvent.click(view.getByTestId("chat-live-preview")); });
  assert.equal(view.getByTestId("chat-live-preview").getAttribute("aria-pressed"), "true");
  view.unmount();

  const descriptor = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "clientWidth");
  Object.defineProperty(HTMLElement.prototype, "clientWidth", { configurable: true, get: () => 600 });
  try {
    const fit = render(<FitPreview width={800} height={400} maxHeight={200}><div>overlay</div></FitPreview>);
    const root = fit.getByTestId("chat-preview-fit");
    assert.equal(root.dataset["scale"], "0.500", "the smaller of width and height decides");
    assert.equal((root.firstElementChild as HTMLElement).style.width, "400px");
    assert.match(((root.firstElementChild as HTMLElement).firstElementChild as HTMLElement).style.transform, /scale\(0\.5\)/);
    fit.unmount();
    const small = render(<FitPreview width={300} height={100} maxHeight={500}><div>overlay</div></FitPreview>);
    assert.equal(small.getByTestId("chat-preview-fit").dataset["scale"], "1.000", "never scaled up");
  } finally {
    if (descriptor) Object.defineProperty(HTMLElement.prototype, "clientWidth", descriptor);
  }
});

test("Matrix rains code; eight theme groups", () => {
  const matrix = chatPresetConfig("matrix");
  assert.equal(matrix.ambient, "code");
  const drops = chatAmbientParticles(matrix);
  assert.equal(drops.length, matrix.ambientDensity);
  for (const drop of drops) {
    assert.match(drop.className, /chat-amb-code/);
    assert.ok(drop.text.split("\n").length >= 5, "each drop is a column of glyphs");
  }
  assert.deepEqual([...CHAT_PRESET_CATEGORY_IDS], ["subtle", "holidays", "classic", "neon", "fantasy", "cute", "abstract", "nature", "seasonal"]);
});

test("every part of a message follows the chat text: emotes, badges, avatars, event icons", () => {
  const line = chatLineHeightPx(DEFAULT_CAMERA_CHAT_CONFIG);
  assert.equal(chatEmotePx(DEFAULT_CAMERA_CHAT_CONFIG), line, "an emote is one text line high");
  assert.ok(chatBadgePx(DEFAULT_CAMERA_CHAT_CONFIG) <= line);
  assert.ok(chatAvatarPx(DEFAULT_CAMERA_CHAT_CONFIG) <= Math.round(line * 1.2));
  assert.equal(DEFAULT_CAMERA_CHAT_CONFIG.emoteOnlyLarge, false, "emote-only messages are not enlarged by default");
  for (const fontSizePx of [12, 24, 40]) {
    const config = { ...DEFAULT_CAMERA_CHAT_CONFIG, fontSize: "custom" as const, fontSizePx };
    assert.equal(chatEmotePx(config), chatLineHeightPx(config), `${fontSizePx}px text`);
  }
  const emote = { name: "Kappa", url: "https://static-cdn.jtvnw.net/emoticons/v2/25/default/dark/1.0" };
  const { container } = render(<CameraChatWidget config={DEFAULT_CAMERA_CHAT_CONFIG} messages={[{ id: "1", name: "A", text: "Kappa Kappa", emotes: [emote] }]} />);
  for (const image of Array.from(container.querySelectorAll<HTMLElement>(".obs-chat-emote"))) assert.equal(image.style.height, `${line}px`);
  assert.match(getChatEventCss({ ...DEFAULT_CAMERA_CHAT_CONFIG, streamEvents: true }, ".row"), /\.chat-event-icon \{[^}]*width: 1\.45em/);

  const old = cameraChatConfigFromSearch("emotescale=140&emotebig=1&ignore=bot");
  const tip = checkChatSetup(old, "Live").find((issue) => issue.id === "bigEmotes");
  assert.ok(tip, "addresses with the old big emotes get a one-click fix");
  const fixed = tip.fix(old);
  assert.deepEqual([fixed.emoteScale, fixed.emoteOnlyLarge], [100, false]);
  assert.equal(checkChatSetup(fixed, "Live").some((issue) => issue.id === "bigEmotes"), false);
});
