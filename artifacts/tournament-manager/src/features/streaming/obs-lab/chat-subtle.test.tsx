// The "Stonowane" (subtle) group: 20 calm looks with no scene, particles or loops, carried by type, shape and colour.
// Every one is readable on the game, its skin reaches the preview and the StreamElements widget alike, and the group
// is the first chip in the pickers.
import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import React from "react";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { t } from "@/i18n";
import { CameraChatWidget, type MockChatMessage } from "./CameraChatWidget";
import { ObsLab } from "./ObsLab";
import { generateStreamElementsWidget } from "./stream-elements-widget";
import { chatEventLabels } from "./chat-event-labels";
import { type CameraChatConfig, cameraChatConfigFromSearch, chatFontPx, chatLineHeightPx, chatPanelBackground } from "./camera-chat-settings";
import { CHAT_COLOR_THEME_IDS, CHAT_PRESET_CATEGORY_IDS, CHAT_PRESET_IDS, applyChatColorTheme, chatPresetConfig, chatPresetsIn } from "./chat-presets";
import { chatDisplayConfig } from "./chat-display";
import { CHAT_SCENE_IDS } from "./chat-scenes";
import { getChatSkinCss } from "./chat-skins";
import { CHAT_MIN_CONTRAST, chatTextBackdrop, checkChatSetup, contrastRatio, fixAllChatIssues } from "./chat-setup-check";
import { chatPanelTone } from "./chat-look-distance";

afterEach(() => { cleanup(); localStorage.clear(); window.history.replaceState({}, "", "/"); });

const SUBTLE = chatPresetsIn("subtle");
const CALM_ENTRIES = ["fade", "rise", "slide", "wipe"];

const SAMPLE: MockChatMessage[] = [
  { id: "s1", name: "Ala", text: "hej wszystkim" },
  { id: "s2", name: "Olek", text: "dobry mecz" },
  { id: "s3", name: "Ela", text: "gg" },
];

/** The skin's own rules, without the reduced-motion line every skin gets. */
const skinRules = (id: (typeof SUBTLE)[number], panel: string, row: string) =>
  getChatSkinCss(chatPresetConfig(id), panel, row).split("\n").filter((rule) => !rule.startsWith("@media (prefers-reduced-motion"));

test("twenty subtle looks, each calm: no scene, particles, loops or effects", () => {
  assert.equal(SUBTLE.length, 20);
  assert.deepEqual([...CHAT_PRESET_IDS.slice(-20)], [...SUBTLE], "appended at the end, so the old grid keeps its order");
  for (const id of SUBTLE) {
    const config = chatPresetConfig(id);
    assert.ok(!(CHAT_SCENE_IDS as readonly string[]).includes(id), `${id} has no scene of its own`);
    assert.deepEqual([config.scene, config.ambient, config.panelAnimation, config.newMessageEffect, config.textReveal], ["none", "none", "none", "none", "none"], id);
    assert.deepEqual([config.emoteBurst, config.eventConfetti, config.headerLive, config.showBorders], [false, false, false, false], id);
    assert.deepEqual([config.effects, config.backdrop, config.skin], ["full", "theme", id], id);
    assert.ok(["none", "solid", "gradient"].includes(config.frameStyle), `${id}: the frame stands still`);
    assert.ok(["plain", "glow"].includes(config.nameStyle), `${id}: the nick does not move`);
    assert.ok(["fade", "none"].includes(config.exitStyle), `${id} leaves calmly`);
    assert.ok(!config.animateMessages || (CALM_ENTRIES.includes(config.animationStyle) && config.animationDurationMs <= 600), `${id} enters calmly`);
    assert.ok(config.panelPattern === "none" || config.patternOpacity <= 15, `${id}: a faint pattern at most`);
    const rules = skinRules(id, ".obs-chat-panel", ".obs-chat-message");
    assert.ok(rules.length >= 2, `${id} has a skin`);
    assert.doesNotMatch(rules.join("\n"), /animation|@keyframes|transition/, `${id}: the skin does not move`);
  }
});

test("the preview and the StreamElements widget of a subtle look loop nothing", () => {
  for (const id of SUBTLE) {
    const config = chatPresetConfig(id);
    const view = render(<CameraChatWidget config={config} messages={SAMPLE} />);
    const css = Array.from(view.container.querySelectorAll("style")).map((style) => style.textContent ?? "").join("\n");
    const looping = Array.from(view.container.querySelectorAll<HTMLElement>("[style*='infinite']"));
    assert.equal(looping.length, 0, `${id}: nothing in the preview loops`);
    assert.equal(view.container.querySelectorAll(".chat-scene, .chat-amb").length, 0, `${id}: no scene or particles`);
    cleanup();
    const snippets = generateStreamElementsWidget(config, t("obsLab.nowy"), chatEventLabels());
    for (const rule of skinRules(id, ".obs-chat-panel", ".obs-chat-message")) assert.ok(css.includes(rule), `${id}: preview has ${rule}`);
    for (const rule of skinRules(id, ".se-panel", ".se-message")) assert.ok(snippets.css.includes(rule), `${id}: widget has ${rule}`);
  }
});

test("readable on the game: see-through cards paint their own background, panels pair with the right text", () => {
  let seeThrough = 0;
  for (const id of SUBTLE) {
    const config = chatPresetConfig(id);
    if (config.panelOpacity < 50) {
      seeThrough += 1;
      const backdrop = chatTextBackdrop(config);
      if (backdrop?.length === 1 && backdrop[0] === config.bubbleColor) {
        assert.match(skinRules(id, ".p", ".r").join("\n"), /:not\(\.chat-event\) \{[^}]*background: [^;]+!important/, `${id}: highlight tints never leave the text on the bare game`);
      } else {
        assert.ok(["strong", "outline"].includes(config.textShadow), `${id}: see-through text has a shadow`);
      }
      continue;
    }
    const light = chatPanelTone(config.panelColor) === "light";
    assert.ok(contrastRatio(config.textColor, config.panelColor) >= CHAT_MIN_CONTRAST, `${id}: text on the panel`);
    if (light) {
      assert.equal(config.nameColorMode, "single", `${id}: a light panel has one dark nick colour`);
      assert.ok(contrastRatio(config.nameColor, config.panelColor) >= 3, `${id}: the nick on the light panel`);
    } else {
      assert.ok(contrastRatio(config.textColor, "#000000") >= CHAT_MIN_CONTRAST, `${id}: a dark panel has light text`);
    }
  }
  assert.ok(seeThrough >= 8, `${seeThrough} looks show the game through`);
  const fonts = new Set(SUBTLE.map((id) => chatPresetConfig(id).fontFamily));
  const layouts = new Set(SUBTLE.map((id) => chatPresetConfig(id).messageLayout));
  assert.ok(fonts.size >= 19, `${fonts.size} fonts`);
  assert.equal(layouts.size, 3, "inline, stacked and bubble");
});

test("skins that need the browser engine reach both renderers: receipt, editor, subtitles and airmail", () => {
  const markers = { receipt: "mask: conic-gradient", editor: "counter(chat-line)", subtitles: "align-self: center", airmail: "border-box" } as const;
  for (const [id, marker] of Object.entries(markers) as Array<[keyof typeof markers, string]>) {
    const config = chatPresetConfig(id);
    const view = render(<CameraChatWidget config={config} messages={SAMPLE} />);
    const css = Array.from(view.container.querySelectorAll("style")).map((style) => style.textContent ?? "").join("\n");
    cleanup();
    const snippets = generateStreamElementsWidget(config, t("obsLab.nowy"), chatEventLabels());
    const preview = skinRules(id, ".obs-chat-panel", ".obs-chat-message").find((rule) => rule.includes(marker));
    const native = skinRules(id, ".se-panel", ".se-message").find((rule) => rule.includes(marker));
    assert.ok(preview && css.includes(preview), `${id}: preview`);
    assert.ok(native && snippets.css.includes(native), `${id}: StreamElements`);
  }
  assert.match(skinRules("receipt", ".p", ".r").join("\n"), /-webkit-mask: conic-gradient/, "the -webkit- mask stays for older Chromium");
});

test("the subtle group is the first chip and a calm look keeps the placement", () => {
  assert.equal(CHAT_PRESET_CATEGORY_IDS[0], "subtle");
  const view = render(<ObsLab />);
  fireEvent.click(view.getByText("Camera + Chat Overlay"));
  const stored = () => cameraChatConfigFromSearch(localStorage.getItem("tm_obs_camera_chat_config") ?? "");
  const chips = Array.from(view.container.querySelectorAll<HTMLElement>("[data-testid^='preset-category-']")).map((chip) => chip.dataset["testid"]);
  assert.deepEqual(chips.slice(0, 2), ["preset-category-all", "preset-category-subtle"]);
  act(() => { fireEvent.click(view.getByTestId("preset-category-subtle")); });
  assert.equal(view.container.querySelectorAll("[data-testid^='quick-preset-']").length, 20);
  assert.ok(view.getByTestId("quick-subtle-hint"));
  const layout = stored().layout;
  act(() => { fireEvent.click(view.getByTestId("quick-preset-receipt")); });
  assert.deepEqual([stored().skin, stored().scene, stored().ambient, stored().layout], ["receipt", "none", "none", layout]);
  assert.ok(view.container.querySelector(".obs-chat-panel"), "the preview shows the receipt");
});

test("skins paint the look's own colours, so a colour change and the check's fix reach what is drawn", () => {
  const css = (id: (typeof SUBTLE)[number], change: Partial<CameraChatConfig> = {}) => getChatSkinCss({ ...chatPresetConfig(id), ...change }, ".p", ".r");
  for (const id of ["subtitles", "killfeed", "lowerthird", "texting", "ticket", "sketch", "desktop"] as const) {
    const look = chatPresetConfig(id);
    const alpha = Math.round(look.bubbleOpacity * 2.55).toString(16).padStart(2, "0");
    assert.ok(css(id).includes(`background: ${look.bubbleColor}${alpha} !important`), `${id} paints its bubble colour`);
    assert.ok(css(id, { bubbleColor: "#123456", bubbleOpacity: 80 }).includes("background: #123456cc !important"), `${id} follows a new bubble colour`);
  }
  assert.ok(css("airmail", { panelColor: "#223344" }).includes("#223344f7"), "the airmail paper follows the panel colour");

  // After any colour theme, "Napraw wszystko" leaves text that reads on the card or paper the skin paints.
  for (const id of ["subtitles", "killfeed", "airmail"] as const) {
    for (const theme of CHAT_COLOR_THEME_IDS) {
      const themed = applyChatColorTheme(chatPresetConfig(id), theme);
      const fixed = fixAllChatIssues(themed, checkChatSetup(themed, "", chatDisplayConfig));
      const painted = id === "airmail" ? fixed.panelColor : fixed.bubbleColor;
      assert.ok(contrastRatio(fixed.textColor, painted) >= CHAT_MIN_CONTRAST, `${id} + ${theme}: ${fixed.textColor} on ${painted}`);
    }
  }
});

test("skin marks give way to the streamer's nick options and keep the rows the same height everywhere", () => {
  const css = (id: (typeof SUBTLE)[number], change: Partial<CameraChatConfig> = {}) => getChatSkinCss({ ...chatPresetConfig(id), ...change }, ".p", ".r");
  // Without "Dopasuj do tła" a one-colour nick that would vanish on the painted card or paper takes the text colour
  // (with it the renderers fit the colour itself, see chat-drawn.test.tsx).
  for (const id of ["subtitles", "killfeed", "texting", "ticket", "sketch", "airmail"] as const) {
    const look = { ...chatPresetConfig(id), nameFit: false };
    const fallback = `.chat-name { color: ${look.textColor} !important; -webkit-text-fill-color: ${look.textColor} !important; }`;
    assert.ok(!css(id, { nameFit: false }).includes(fallback), `${id}: its own nick colour reads`);
    const behind = id === "airmail" ? look.panelColor : look.bubbleColor;
    assert.ok(css(id, { nameFit: false, nameColor: behind, nameColorMode: "single" }).includes(fallback), `${id}: a nick in the card colour takes the text colour`);
    assert.ok(!css(id, { nameFit: false, nameColor: behind, nameColorMode: "user" }).includes(fallback), `${id}: viewers' own colours stay`);
    assert.ok(!css(id, { nameColor: behind, nameColorMode: "single" }).includes(fallback), `${id}: a fitted nick keeps its hue`);
  }
  // Teletext keeps a gradient panel under its colour strip.
  const teletext: CameraChatConfig = { ...chatPresetConfig("teletext"), panelGradient: true, panelColor2: "#1d4ed8" };
  assert.ok(getChatSkinCss(teletext, ".p", ".r").includes(`no-repeat, ${chatPanelBackground(teletext)} !important`));
  // The bracket and prompt nick tags draw before and after the nick; the skin's own marks give way.
  assert.match(css("quotes"), /\.chat-name::before \{ content: "\\2014/);
  for (const nameTag of ["bracket", "prompt"] as const) assert.doesNotMatch(css("quotes", { nameTag }), /\.chat-name::before/, `quotes + ${nameTag}`);
  assert.doesNotMatch(css("killfeed", { nameTag: "bracket" }), /\.chat-name::after/);
  assert.match(css("killfeed", { nameTag: "prompt" }), /\.chat-name::after/);
  assert.doesNotMatch(css("editor", { nameTag: "bracket" }), /\.chat-name::after/);
  // The editor's line numbers are as tall as a chat line.
  const editor = chatPresetConfig("editor");
  assert.ok(css("editor").includes(`font-size: ${chatFontPx(editor)}px; line-height: ${chatLineHeightPx(editor)}px;`));
  // Lower-case nicks only when capitals were not asked for; the ticket's margin is the same in both renderers.
  for (const id of ["lofi", "zen"] as const) {
    assert.match(css(id), /text-transform: lowercase/, id);
    assert.doesNotMatch(css(id, { nameUppercase: true }), /text-transform: lowercase/, `${id} with capitals`);
  }
  assert.match(css("ticket"), /margin-right: \.4em !important/);
});
