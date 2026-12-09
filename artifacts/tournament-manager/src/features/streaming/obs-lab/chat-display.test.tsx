// "Efekty" (full / gentle / still) and "Tło czatu" (theme / plain / none): old and preset addresses stay as they were,
// every look stays readable at every setting, the preview, the OBS page and the StreamElements widget tone a look down
// the same way, and the settings stay when the streamer picks another look.
import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import React from "react";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { JSDOM } from "jsdom";
import { t } from "@/i18n";
import CameraChatOverlay from "./CameraChatOverlay";
import { CameraChatWidget, type MockChatMessage } from "./CameraChatWidget";
import { ObsLab } from "./ObsLab";
import { generateStreamElementsWidget } from "./stream-elements-widget";
import { chatEventLabels } from "./chat-event-labels";
import {
  type CameraChatBackdrop,
  type CameraChatConfig,
  type CameraChatEffects,
  CHAT_BACKDROPS,
  CHAT_EFFECTS_LEVELS,
  CHAT_TEXT_SHADOWS,
  DEFAULT_CAMERA_CHAT_CONFIG,
  cameraChatConfigFromSearch,
  cameraChatConfigToSearch,
  chatExitMs,
  rgbaCss,
} from "./camera-chat-settings";
import { FIRST_MESSAGE_COLOR } from "./chat-decor";
import { POINTS_MESSAGE_COLOR } from "./chat-events";
import { CHAT_ROLE_COLORS } from "./chat-message-format";
import { CHAT_PRESET_IDS, chatPresetConfig } from "./chat-presets";
import { CHAT_GENTLE_MAX_ENTRY_MS, CHAT_SHADOWED_TEXT_CONTRAST, SCENES_HIDDEN_WHEN_PAUSED, chatDisplayConfig, chatNickOnGame, getChatDisplayCss } from "./chat-display";
import { CHAT_MIN_CONTRAST, chatTextBackdrop, checkChatSetup, contrastRatio, fixAllChatIssues } from "./chat-setup-check";
import { CHAT_SCENARIO_IDS, applyChatPresetKeepingPlacement, chatScenarioConfig, randomChatLook } from "./chat-quick-setup";

afterEach(() => { cleanup(); localStorage.clear(); window.history.replaceState({}, "", "/"); });

const SAMPLE: MockChatMessage[] = [
  { id: "d1", name: "Ala", text: "hej wszystkim" },
  { id: "d2", name: "Olek", text: "dobry mecz" },
  { id: "d3", name: "Ela", text: "gg" },
];

const styleText = (root: ParentNode) => Array.from(root.querySelectorAll("style")).map((style) => style.textContent ?? "").join("\n");

/** The display CSS written with placeholder selectors, then with a renderer's own. */
const gateFor = (config: CameraChatConfig) => getChatDisplayCss(config, "PANEL", "LIST", "ROW");
const withSelectors = (css: string, panel: string, list: string, row: string) =>
  css.replaceAll("PANEL", panel).replaceAll("LIST", list).replaceAll("ROW", row);

test("old and preset addresses carry no effects or background setting; chosen ones survive the address", () => {
  for (const search of ["", "effects=loud&backdrop=video", "effects=&backdrop="]) {
    const parsed = cameraChatConfigFromSearch(search);
    assert.deepEqual([parsed.effects, parsed.backdrop], ["full", "theme"], search || "empty address");
  }
  for (const id of CHAT_PRESET_IDS) {
    assert.doesNotMatch(cameraChatConfigToSearch(chatPresetConfig(id)), /(^|&)(effects|backdrop)=/, `${id} keeps its old address`);
  }
  for (const effects of CHAT_EFFECTS_LEVELS) {
    for (const backdrop of CHAT_BACKDROPS) {
      const config = { ...chatPresetConfig("ocean"), effects, backdrop };
      assert.deepEqual(cameraChatConfigFromSearch(cameraChatConfigToSearch(config)), config, `${effects} ${backdrop}`);
    }
  }
  const search = cameraChatConfigToSearch({ ...DEFAULT_CAMERA_CHAT_CONFIG, effects: "still", backdrop: "none" });
  assert.match(search, /(^|&)effects=still(&|$)/);
  assert.match(search, /(^|&)backdrop=none(&|$)/);
});

test("full + theme draws a look as it is; any other setting tones it down once and it stays readable", () => {
  const warnings: string[] = [];
  for (const id of CHAT_PRESET_IDS) {
    const look = chatPresetConfig(id);
    assert.equal(chatDisplayConfig(look), look, `${id} is drawn as it is`);
    // Only fitted nicks that stand on the game get their dark edge ("Dopasuj kolory nicków do tła", not a toning down).
    const css = getChatDisplayCss(look, ".p", ".l", ".r");
    if (chatNickOnGame(look)) assert.match(css, /^\.chat-name \{ filter: drop-shadow\([^}]*\}$/,`${id}: only the fitted nick edge`);
    else assert.equal(css, "", `${id} gets no extra CSS`);
    for (const effects of CHAT_EFFECTS_LEVELS) {
      for (const backdrop of CHAT_BACKDROPS) {
        const shown = chatDisplayConfig({ ...look, effects, backdrop, ignoredUsers: "bot" });
        assert.deepEqual(chatDisplayConfig(shown), shown, `${id} ${effects} ${backdrop}: applying it twice changes nothing`);
        assert.deepEqual([shown.effects, shown.backdrop, shown.skin], [effects, backdrop, look.skin]);
        for (const issue of checkChatSetup(shown, "Live")) if (issue.level === "warn") warnings.push(`${id} ${effects} ${backdrop}: ${issue.id}`);
      }
    }
  }
  assert.deepEqual(warnings, [], "every look at every setting passes the settings check");
  assert.equal(getChatDisplayCss(DEFAULT_CAMERA_CHAT_CONFIG, ".p", ".l", ".r"), "");
});

test("gentle keeps the look but nothing loops: no particles or effects, a calm entry, the scene stands still", () => {
  for (const id of CHAT_PRESET_IDS) {
    const look = chatPresetConfig(id);
    const shown = chatDisplayConfig({ ...look, effects: "gentle" });
    const scene = SCENES_HIDDEN_WHEN_PAUSED.has(look.scene) ? "none" : look.scene;
    assert.deepEqual(
      [shown.skin, shown.ornament, shown.frameStyle, shown.scene, shown.panelPattern, shown.panelColor, shown.panelOpacity, shown.textColor],
      [look.skin, look.ornament, look.frameStyle, scene, look.panelPattern, look.panelColor, look.panelOpacity, look.textColor],
      `${id} keeps its look`,
    );
    assert.deepEqual([shown.ambient, shown.panelAnimation, shown.newMessageEffect, shown.emoteBurst, shown.eventConfetti], ["none", "none", "none", false, false], id);
    assert.ok(["none", "words"].includes(shown.textReveal), `${id} reveals words at most`);
    assert.ok(["rise", "fade", "slide", "wipe"].includes(shown.animationStyle), `${id} enters calmly`);
    assert.ok(shown.animationDurationMs <= CHAT_GENTLE_MAX_ENTRY_MS, `${id} enters quickly`);
    assert.equal(shown.animateMessages, look.animateMessages, `${id}: a new message still moves in`);
    assert.ok(!["slide", "shrink"].includes(shown.exitStyle), `${id} leaves calmly`);
  }
  const css = getChatDisplayCss({ ...chatPresetConfig("ocean"), effects: "gentle" }, ".p", ".l", ".r");
  assert.match(css, /\.chat-scene, \.chat-scene \* \{ animation-play-state: paused !important; \}/);
  assert.match(css, /^\.p, \.p::before, \.p::after, \.l, [^{]*\{ animation: none !important; \}/m);
  assert.doesNotMatch(css, /\.r, \.r::after/, "rows keep their entry");
  // `*` does not reach pseudo-elements, so a scene part drawn in ::before / ::after needs its own pause rule.
  for (const effects of ["gentle", "still"] as const) {
    for (const id of ["ocean", "christmas", "gingerbread", "winter"] as const) {
      const calm = getChatDisplayCss({ ...chatPresetConfig(id), effects }, ".p", ".l", ".r");
      assert.ok(calm.includes(".chat-scene, .chat-scene * { animation-play-state: paused !important; }"), `${id} ${effects}: the scene stands still`);
      assert.ok(calm.includes(".chat-scene *::before, .chat-scene *::after { animation-play-state: paused !important; }"), `${id} ${effects}: its pseudo-elements stand still too`);
    }
  }
  assert.doesNotMatch(getChatDisplayCss(chatPresetConfig("gingerbread"), ".p", ".l", ".r"), /animation-play-state/, "full effects pause nothing");
});

test("still: messages appear and leave at once, and nothing in the preview moves in", () => {
  const config: CameraChatConfig = { ...chatPresetConfig("cyberpunk"), effects: "still" };
  const shown = chatDisplayConfig(config);
  assert.deepEqual([shown.animateMessages, shown.textReveal, shown.exitStyle, chatExitMs(shown)], [false, "none", "none", 0]);
  const view = render(<CameraChatWidget config={config} messages={SAMPLE} />);
  const rows = Array.from(view.container.querySelectorAll<HTMLElement>(".obs-chat-message"));
  assert.equal(rows.length, SAMPLE.length);
  for (const row of rows) assert.equal(row.style.animation, "", "a row has no entry animation");
  assert.match(styleText(view.container), /\.obs-chat-message, \.obs-chat-message::after, \.chat-burst \{ animation: none !important; \}/);
});

test("plain background: the theme's panel without its picture or pattern", () => {
  for (const id of ["ocean", "cyberpunk", "pirate", "teletext"] as const) {
    const look = chatPresetConfig(id);
    const shown = chatDisplayConfig({ ...look, backdrop: "plain" });
    assert.deepEqual([shown.scene, shown.panelPattern], ["none", "none"], id);
    assert.deepEqual(
      [shown.panelColor, shown.panelOpacity, shown.frameStyle, shown.ambient, shown.skin],
      [look.panelColor, look.panelOpacity, look.frameStyle, look.ambient, look.skin],
      `${id} keeps its panel`,
    );
    assert.equal(getChatDisplayCss({ ...look, backdrop: "plain" }, ".p", ".l", ".r"), "");
  }
});

test("no background: only the messages over the game, each still readable on its own", () => {
  let carded = 0;
  let shadowed = 0;
  for (const id of CHAT_PRESET_IDS) {
    const look = chatPresetConfig(id);
    const shown = chatDisplayConfig({ ...look, backdrop: "none" });
    assert.deepEqual(
      [shown.panelOpacity, shown.scene, shown.panelPattern, shown.frameStyle, shown.ambient, shown.panelAnimation, shown.showBorders],
      [0, "none", "none", "none", "none", "none", false],
      `${id} has no panel`,
    );
    const darkText = contrastRatio(look.textColor, "#000000") < CHAT_MIN_CONTRAST;
    if (shown.bubbleColor !== look.bubbleColor || shown.messageBackground !== look.messageBackground) {
      carded += 1;
      assert.ok(darkText, `${id}: only dark text gets a card`);
      // The panel colour (the theme's text read on it), else the bubble colour, else white: the first the text reads on.
      const card = [look.panelColor, look.bubbleColor].find((color) => contrastRatio(look.textColor, color) >= CHAT_MIN_CONTRAST) ?? "#ffffff";
      assert.deepEqual([shown.messageBackground, shown.bubbleColor, shown.bubbleOpacity], [true, card, 90], `${id}: a card the text reads on`);
    } else if (chatTextBackdrop(shown) === null) {
      shadowed += 1;
      assert.ok(!darkText, `${id}: see-through text is light`);
      assert.ok(["strong", "outline"].includes(shown.textShadow), `${id}: see-through text has a strong shadow`);
      if (contrastRatio(shown.textColor, "#000000") < CHAT_SHADOWED_TEXT_CONTRAST) assert.equal(shown.textShadow, "outline", `${id}: medium-light text is outlined`);
      const nickEdge = /\.chat-name \{ filter: drop-shadow\(/.test(getChatDisplayCss({ ...look, backdrop: "none" }, ".p", ".l", ".r"));
      assert.ok(nickEdge, `${id}: every nick gets a dark edge (a skin's own glow would replace the text shadow)`);
    }
  }
  assert.ok(carded >= 5 && shadowed >= 20, `cards ${carded}, shadows ${shadowed}`);
  assert.equal(chatDisplayConfig({ ...chatPresetConfig("editor"), backdrop: "none" }).textShadow, "outline", "orange code text over the game");
  const css = getChatDisplayCss({ ...chatPresetConfig("ocean"), backdrop: "none" }, ".p", ".l", ".r");
  assert.match(css, /^\.p \{ background: transparent !important; box-shadow: none !important;/m);
  assert.match(css, /\.chat-emblem, \.chat-divider \{ display: none !important; \}/);
  assert.match(css, /\.chat-name \{ filter: drop-shadow\([^}]*!important; \}/, "the glowing ocean nicks get a dark edge");
});

const RENDERER_LOOKS = ["ocean", "cyberpunk", "light", "terminal", "unicorn", "subtitles"] as const;
const RENDERER_SETTINGS: ReadonlyArray<[CameraChatEffects, CameraChatBackdrop]> = [["gentle", "theme"], ["still", "plain"], ["full", "none"]];

test("the preview, the OBS page and the StreamElements widget tone a look down the same way", () => {
  for (const id of RENDERER_LOOKS) {
    for (const [effects, backdrop] of RENDERER_SETTINGS) {
      const config: CameraChatConfig = { ...chatPresetConfig(id), effects, backdrop };
      const label = `${id} ${effects} ${backdrop}`;
      const gate = gateFor(config);
      const shown = chatDisplayConfig(config);

      const preview = render(<CameraChatWidget config={config} messages={SAMPLE} />);
      const previewParts = [!!preview.container.querySelector(".chat-scene"), preview.container.querySelectorAll(".chat-amb").length > 0];
      assert.ok(styleText(preview.container).includes(withSelectors(gate, ".obs-chat-panel", ".obs-chat-list", ".obs-chat-message")), `${label}: preview CSS`);
      cleanup();

      window.history.replaceState({}, "", `/stream/overlay/camera-chat?source=streamelements&${cameraChatConfigToSearch(config)}`);
      const page = render(<CameraChatOverlay />);
      const pageParts = [!!page.container.querySelector(".chat-scene"), page.container.querySelectorAll(".chat-amb").length > 0];
      assert.ok(styleText(page.container).includes(withSelectors(gate, ".obs-chat-panel", ".obs-chat-list", ".obs-chat-message")), `${label}: OBS page CSS`);
      cleanup();
      window.history.replaceState({}, "", "/");

      const snippets = generateStreamElementsWidget(config, t("obsLab.nowy"), chatEventLabels());
      const native = new JSDOM(`<!doctype html><html><body>${snippets.html}</body></html>`);
      const nativeParts = [!!native.window.document.querySelector(".chat-scene"), native.window.document.querySelectorAll(".chat-amb").length > 0];
      native.window.close();
      assert.ok(snippets.css.includes(withSelectors(gate, ".se-panel", ".se-messages", ".se-message")), `${label}: StreamElements CSS`);

      assert.deepEqual(previewParts, [shown.scene !== "none", shown.ambient !== "none"], `${label}: preview scene and particles`);
      assert.deepEqual(pageParts, previewParts, `${label}: OBS page scene and particles`);
      assert.deepEqual(nativeParts, previewParts, `${label}: StreamElements scene and particles`);
      for (const [key, value] of [["animateMessages", shown.animateMessages], ["exitMs", chatExitMs(shown)], ["textReveal", shown.textReveal], ["effect", shown.newMessageEffect]] as const) {
        assert.ok(snippets.js.includes(`"${key}":${JSON.stringify(value)}`), `${label}: widget ${key} is ${String(value)}`);
      }
    }
  }
});

test("the settings stay when the look, a random look or a ready-made setup is picked", () => {
  const own: CameraChatConfig = { ...DEFAULT_CAMERA_CHAT_CONFIG, layout: "chat", effects: "still", backdrop: "none" };
  for (const id of CHAT_PRESET_IDS) {
    const styled = applyChatPresetKeepingPlacement(own, id);
    assert.deepEqual([styled.effects, styled.backdrop, styled.skin], ["still", "none", chatPresetConfig(id).skin], id);
  }
  let seed = 7;
  const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 40; i++) {
    const look = randomChatLook(own, random);
    assert.deepEqual([look.effects, look.backdrop], ["still", "none"], "a random look");
  }
  for (const scenario of CHAT_SCENARIO_IDS) {
    const config = chatScenarioConfig(scenario, own, "Live");
    assert.deepEqual([config.effects, config.backdrop], ["still", "none"], scenario);
  }
});

test("the buttons in quick setup and in all options set them; notes explain what they hide and bring it back", () => {
  const view = render(<ObsLab />);
  fireEvent.click(view.getByText("Camera + Chat Overlay"));
  const raw = () => localStorage.getItem("tm_obs_camera_chat_config") ?? "";
  const stored = () => cameraChatConfigFromSearch(raw());
  const pressed = (testId: string) => view.getByTestId(testId).getAttribute("aria-pressed");

  assert.deepEqual([pressed("quick-effects-full"), pressed("quick-backdrop-theme")], ["true", "true"]);
  act(() => { fireEvent.click(view.getByTestId("quick-effects-gentle")); });
  act(() => { fireEvent.click(view.getByTestId("quick-preset-ocean")); });
  assert.deepEqual([pressed("quick-effects-gentle"), pressed("quick-effects-full")], ["true", "false"], "the setting stays pressed after a style");
  assert.deepEqual([stored().effects, stored().scene], ["gentle", "ocean"], "the stored look stays as picked");
  assert.match(raw(), /(^|&)effects=gentle(&|$)/);
  assert.match(styleText(view.container), /animation-play-state: paused !important/, "the preview's scene stands still");

  act(() => { fireEvent.click(view.getByText(view.getByTestId("chat-setup-mode").querySelectorAll("button")[1]!.textContent!)); });
  assert.equal(pressed("chat-effects-gentle"), "true", "all options show the same setting");
  act(() => { fireEvent.click(view.getByTestId("chat-backdrop-none")); });
  act(() => { fireEvent.click(view.getByTestId("preset-category-subtle")); });
  assert.ok(view.getByTestId("chat-subtle-hint"));
  act(() => { fireEvent.click(view.getByTestId("chat-preset-receipt")); });
  assert.deepEqual([stored().skin, stored().effects, stored().backdrop], ["receipt", "gentle", "none"], "a look from the grid keeps both settings");

  assert.ok(view.getByTestId("chat-display-backdrop-look-note"));
  for (const part of ["frame", "extras", "animations"]) assert.ok(view.getByTestId(`chat-display-effects-${part}-note`), part);
  act(() => { fireEvent.click(view.getByTestId("chat-display-effects-frame-restore")); });
  assert.equal(stored().effects, "full");
  assert.equal(view.queryByTestId("chat-display-effects-extras-note"), null, "the notes go with full effects");
  act(() => { fireEvent.click(view.getByTestId("chat-display-backdrop-look-restore")); });
  assert.equal(stored().backdrop, "theme");
  assert.equal(view.queryByTestId("chat-display-backdrop-look-note"), null);

  act(() => { fireEvent.click(view.getByTestId("chat-effects-still")); });
  act(() => { fireEvent.click(view.getByText(t("obsLab.reset"))); });
  assert.deepEqual([stored().effects, stored().backdrop], ["full", "theme"], "reset clears them");
});

test("no background with dark text: coloured rows, event rows and the header boxes keep the card under them", () => {
  const own: CameraChatConfig = {
    ...DEFAULT_CAMERA_CHAT_CONFIG,
    panelColor: "#ffffff",
    panelOpacity: 90,
    textColor: "#111827",
    roleHighlight: true,
    firstTimeHighlight: true,
    pointsHighlight: true,
    highlightWords: "gg",
    headerStyle: "bar",
    headerText: "Live",
    pinnedText: "witam",
    hypeMeter: true,
    backdrop: "none",
  };
  const shown = chatDisplayConfig(own);
  const card = rgbaCss(shown.bubbleColor, shown.bubbleOpacity);
  assert.deepEqual(chatTextBackdrop(shown), [own.panelColor], "dark text stands on a card in the panel colour");
  const css = gateFor(own);
  const over = (tint: string) => `background: linear-gradient(${tint}, ${tint}), ${card} !important;`;
  const rules = [
    ...Object.entries(CHAT_ROLE_COLORS).map(([role, color]) => `ROW:nth-child(n)[data-role="${role}"] { ${over(rgbaCss(color, 14))}`),
    `ROW:nth-child(n)[data-first="1"] { ${over(rgbaCss(FIRST_MESSAGE_COLOR, 14))}`,
    `ROW:nth-child(n)[data-points="1"] { ${over(rgbaCss(POINTS_MESSAGE_COLOR, 14))}`,
    `ROW:nth-child(n)[data-highlight="1"] { ${over(rgbaCss(own.highlightColor, 18))}`,
  ];
  const at = rules.map((rule) => css.indexOf(rule));
  assert.ok(at.every((index) => index >= 0), "a rule for each row colour");
  assert.deepEqual([...at].sort((a, b) => a - b), at, "in the renderers' order: role, first message, channel points, highlighted word");
  assert.ok(css.includes(`ROW.chat-event { background-color: ${card} !important; }`), "event rows");
  assert.ok(css.includes(`.chat-pinned, .chat-goal, .chat-hype { background: ${card} !important;`), "pinned note, goal and hype meter");

  const messages: MockChatMessage[] = [
    { id: "c1", name: "Mod", text: "hej", roles: ["moderator"] },
    { id: "c2", name: "Nowy", text: "czesc", firstMessage: true },
    { id: "c3", name: "Fan", text: "za punkty", pointsMessage: true },
    { id: "c4", name: "Ela", text: "gg" },
  ];
  const preview = render(<CameraChatWidget config={own} messages={messages} />);
  for (const attribute of ['data-role="moderator"', 'data-first="1"', 'data-points="1"', 'data-highlight="1"']) {
    assert.ok(preview.container.querySelector(`.obs-chat-message[${attribute}]`), `the preview marks a row ${attribute}`);
  }
  assert.ok(styleText(preview.container).includes(withSelectors(css, ".obs-chat-panel", ".obs-chat-list", ".obs-chat-message")), "preview CSS");
  cleanup();
  const snippets = generateStreamElementsWidget(own, t("obsLab.nowy"), chatEventLabels());
  assert.ok(snippets.css.includes(withSelectors(css, ".se-panel", ".se-messages", ".se-message")), "StreamElements CSS");

  // Light text has no card: the header boxes and event rows take the same dark shadow as the messages.
  const light = gateFor({ ...chatPresetConfig("ocean"), backdrop: "none" });
  const shadow = CHAT_TEXT_SHADOWS[chatDisplayConfig({ ...chatPresetConfig("ocean"), backdrop: "none" }).textShadow];
  assert.ok(light.includes(`.chat-text, .chat-pinned, .chat-goal-top, .chat-hype, .chat-event-body { text-shadow: ${shadow} !important; }`));
  assert.doesNotMatch(light, /data-role|\.chat-pinned, \.chat-goal, \.chat-hype \{ background/, "no cards for light text");
});

test("the check's contrast fix aims at what is drawn: with no background it clears in one click", () => {
  // With no background dark text gets a card it reads on: the panel colour when it reads, else the bubble, else white.
  for (const [panelColor, card] of [["#4b5563", "#ffffff"], ["#1f2937", "#ffffff"], ["#f9fafb", "#f9fafb"]] as const) {
    const own: CameraChatConfig = { ...DEFAULT_CAMERA_CHAT_CONFIG, panelOpacity: 80, panelColor, textColor: "#333333", backdrop: "none" };
    assert.equal(chatDisplayConfig(own).bubbleColor, card, panelColor);
    assert.deepEqual(checkChatSetup(own, "", chatDisplayConfig).filter((issue) => issue.id === "contrast"), [], `${panelColor}: nothing to fix`);
  }
  // A card that stays (a comic bubble) is judged as drawn and fixed in one click.
  for (const bubbleColor of ["#4b5563", "#1f2937"]) {
    const own: CameraChatConfig = { ...DEFAULT_CAMERA_CHAT_CONFIG, bubbleShape: "comic", bubbleColor, textColor: "#333333", backdrop: "none" };
    const issues = checkChatSetup(own, "", chatDisplayConfig);
    assert.ok(issues.some((issue) => issue.id === "contrast"), `${bubbleColor}: dark text on the drawn card`);
    const fixed = fixAllChatIssues(own, issues);
    assert.equal(fixed.backdrop, "none", "the fix keeps the setting");
    assert.deepEqual(checkChatSetup(fixed, "", chatDisplayConfig).map((issue) => issue.id).filter((id) => id === "contrast"), [], `${bubbleColor}: fixed with ${fixed.textColor}`);
  }
  // On a drawn card the fix still picks the better of white and near-black.
  for (const [bubbleColor, textColor] of [["#f8fafc", "#111827"], ["#1e293b", "#ffffff"]] as const) {
    const look: CameraChatConfig = { ...DEFAULT_CAMERA_CHAT_CONFIG, messageBackground: true, bubbleShape: "rounded", bubbleColor, bubbleOpacity: 100, textColor: "#777777" };
    const contrast = checkChatSetup(look, "", chatDisplayConfig).find((issue) => issue.id === "contrast");
    assert.equal(contrast?.fix(look).textColor, textColor, bubbleColor);
  }
});

test("with no background a note says the frame and particles are hidden; the option search finds both settings", () => {
  const view = render(<ObsLab />);
  fireEvent.click(view.getByText("Camera + Chat Overlay"));
  const stored = () => cameraChatConfigFromSearch(localStorage.getItem("tm_obs_camera_chat_config") ?? "");

  act(() => { fireEvent.click(view.getByTestId("quick-backdrop-none")); });
  assert.equal(view.queryByTestId("quick-backdrop-note"), null, "nothing is hidden yet");
  act(() => { fireEvent.click(view.getByTestId("quick-extra-snow")); });
  assert.deepEqual([stored().ambient, view.getByTestId("quick-extra-snow").getAttribute("aria-pressed")], ["snow", "true"]);
  assert.equal(view.container.querySelectorAll(".chat-amb").length, 0, "no snow is drawn");
  assert.ok(view.getByTestId("quick-backdrop-note").textContent!.includes(t("obsLab.bez_tla_ukryte")), "the note says why");
  act(() => { fireEvent.click(view.getByTestId("quick-backdrop-restore")); });
  assert.deepEqual([stored().backdrop, stored().ambient], ["theme", "snow"]);
  assert.ok(view.container.querySelectorAll(".chat-amb").length > 0, "the snow comes back");
  assert.equal(view.queryByTestId("quick-backdrop-note"), null);

  act(() => { fireEvent.click(view.getByText(view.getByTestId("chat-setup-mode").querySelectorAll("button")[1]!.textContent!)); });
  for (const part of ["frame", "extras"]) assert.equal(view.queryByTestId(`chat-display-backdrop-${part}-note`), null, part);
  act(() => { fireEvent.click(view.getByTestId("chat-backdrop-none")); });
  for (const part of ["frame", "extras"]) assert.ok(view.getByTestId(`chat-display-backdrop-${part}-note`), part);

  const search = view.getByTestId("chat-option-search");
  for (const query of [t("obsLab.efekty"), t("obsLab.tlo_czatu"), t("obsLab.efekty_bez_ruchu"), t("obsLab.tlo_gladkie").toLowerCase()]) {
    act(() => { fireEvent.change(search, { target: { value: query } }); });
    assert.ok(view.getByTestId("chat-display"), `"${query}" shows the settings`);
    assert.equal(view.queryByText(t("obsLab.brak_takiej_opcji")), null, `"${query}" is found`);
  }
  act(() => { fireEvent.click(view.getByTestId("chat-effects-still")); });
  assert.equal(stored().effects, "still", "they work from the search");
  act(() => { fireEvent.change(search, { target: { value: "qqqzzz" } }); });
  assert.equal(view.queryByTestId("chat-display"), null);
  assert.ok(view.getByText(t("obsLab.brak_takiej_opcji")));
});
