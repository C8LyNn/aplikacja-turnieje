// The look as it is drawn: skins that paint their own card, panel or text (chatSkinSurface) are judged by what they
// paint, "Bez tła" leaves every text readable whatever a skin or bubble shape draws, nick colours can fit what is behind
// them in all three renderers, and the configurator explains every setting the effects or background override.
import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import React from "react";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { t } from "@/i18n";
import { ObsLab } from "./ObsLab";
import { generateStreamElementsWidget } from "./stream-elements-widget";
import {
  type CameraChatConfig,
  CHAT_NAME_PALETTES,
  CHAT_NICK_MIN_CONTRAST,
  DEFAULT_CAMERA_CHAT_CONFIG,
  blendHexColors,
  cameraChatConfigFromSearch,
  chatCardOverGame,
  cameraChatConfigToSearch,
  fitChatNickColor,
  readableNameColor,
  resolveChatNameColor,
} from "./camera-chat-settings";
import { CHAT_COLOR_THEME_IDS, CHAT_PRESET_IDS, applyChatColorTheme, chatPresetConfig } from "./chat-presets";
import { chatDisplayConfig, getChatDisplayCss } from "./chat-display";
import { CHAT_SKIN_IDS, chatSkinSurface, getChatSkinCss } from "./chat-skins";
import { CHAT_EVENT_COLORS, CHAT_EVENT_KINDS, getChatEventCss } from "./chat-events";
import {
  CHAT_MIN_CONTRAST,
  CHAT_NICK_SOLID_OPACITY,
  chatDrawnTextColors,
  chatNickBackdrop,
  chatTextBackdrop,
  chatTintKeepsBubble,
  chatTintedNickBackdrop,
  checkChatSetup,
  contrastRatio,
  fixAllChatIssues,
} from "./chat-setup-check";
import { randomChatLook } from "./chat-quick-setup";
import { CHAT_ROLE_COLORS, buildChatRows } from "./chat-message-format";
import { FIRST_MESSAGE_COLOR } from "./chat-decor";

afterEach(() => { cleanup(); localStorage.clear(); window.history.replaceState({}, "", "/"); });

const worst = (texts: readonly string[], behind: readonly string[]) =>
  Math.min(...texts.flatMap((text) => behind.map((color) => contrastRatio(text, color))));
/** A layer below 100% as nick fitting sees it: over a black and over a white game (or over `under`). */
const seen = (colors: readonly string[], opacity: number, under: readonly string[] = ["#000000", "#ffffff"]) =>
  opacity >= 100 ? [...colors] : [...new Set(colors.flatMap((color) => under.map((back) => blendHexColors(color, opacity / 100, back))))];
const hexToRgbList = (hex: string) => [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16)).join(", ");
const TWITCH = ["#ff0000", "#0000ff", "#008000", "#b22222", "#ff7f50", "#9acd32", "#ff4500", "#2e8b57", "#daa520", "#d2691e", "#5f9ea0", "#1e90ff", "#ff69b4", "#8a2be2", "#00ff7f"];

test("every skin that paints its own card, panel or text says so, and says what it paints", () => {
  for (const skin of CHAT_SKIN_IDS) {
    if (skin === "none") continue;
    const look: CameraChatConfig = { ...DEFAULT_CAMERA_CHAT_CONFIG, skin, bubbleColor: "#abcdef", bubbleOpacity: 80, panelColor: "#123456" };
    const css = getChatSkinCss(look, ".p", ".r");
    const surface = chatSkinSurface(look);
    const cardPaint = css.split("\n").filter((line) => /^\.r:not\(\.chat-event\)(:[a-z-]+(\([^)]*\))?)*\s*\{[^}]*background(-color)?\s*:[^;]*!important/.test(line));
    assert.equal(cardPaint.length > 0, surface.card !== undefined, `${skin}: card ${cardPaint[0] ?? "-"}`);
    if (surface.card === "bubble") assert.ok(cardPaint.some((line) => line.includes("#abcdefcc")), `${skin}: paints the bubble colour`);
    if (typeof surface.card === "object") {
      // As #rrggbb or rgba(r,g,b,...); summer's #e0e0e0 is its 88% white over a dark game, not a colour in the CSS.
      const written = (hex: string) => [hex, `rgba(${[1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16)).join(",")},`];
      for (const color of surface.card.filter((color) => color !== "#e0e0e0")) {
        assert.ok(cardPaint.some((line) => written(color).some((form) => line.includes(form))), `${skin}: ${color}`);
        // A card painted thinner than that lets the game through: such a skin is listed as a wash ("clear").
        for (const line of cardPaint) {
          const form = written(color)[1]!;
          if (line.includes(form)) assert.ok(parseFloat(line.slice(line.indexOf(form) + form.length)) >= 0.85, `${skin}: ${color} is see-through`);
        }
      }
    }
    // A wash lists every colour of its gradient with its opacity (transparent stops as 0).
    if (surface.card === "clear") {
      const backgrounds = cardPaint.map((line) => /background(-color)?\s*:([^;]*)/.exec(line)?.[2] ?? "").join(" ");
      const stops = [...backgrounds.matchAll(/rgba\((\d+),\s*(\d+),\s*(\d+),\s*([\d.]+)\)|\btransparent\b/g)].map((match) => match[1]
        ? `#${[match[1], match[2], match[3]].map((channel) => Number(channel).toString(16).padStart(2, "0")).join("")}@${Number(match[4])}`
        : "@0");
      const listed = (surface.wash ?? []).map(([color, alpha]) => (alpha ? `${color}@${alpha}` : "@0"));
      assert.deepEqual(listed, stops, `${skin}: wash`);
    } else {
      assert.equal(surface.wash, undefined, `${skin}: only a see-through card has a wash`);
    }
    // Skins that lay the header boxes on their card say so (the display then leaves the minimal title alone).
    assert.equal(/\.chat-header-minimal \{ background:/.test(css), !!surface.boxesOnCard, `${skin}: boxes on the card`);
    // A panel painted over the settings (light, transparent ones); teletext and airmail paint the settings' colours.
    const panelPaint = css.split("\n").filter((line) => /^\.p\s*\{[^}]*background(-color)?\s*:/.test(line));
    const ownPanel = panelPaint.filter((line) => !line.includes("#123456") && !line.includes("rgba(18, 52, 86,"));
    assert.equal(ownPanel.length > 0, surface.panel !== undefined, `${skin}: panel ${ownPanel[0] ?? "-"}`);
    const textPaint = css.split("\n").filter((line) => /\.chat-text\s*\{[^}]*(^|[\s;{])color\s*:[^;]*!important/.test(line));
    assert.equal(textPaint.length > 0, surface.text !== undefined, `${skin}: text ${textPaint[0] ?? "-"}`);
    for (const color of surface.text ?? []) assert.ok(textPaint.some((line) => line.includes(color)), `${skin}: text ${color}`);
  }
});

test("light skins after a colour theme: the check reads the text on the skin's own card and its fixes keep it readable", () => {
  for (const id of ["light", "coffee", "cottoncandy", "peach", "summer", "candycane"] as const) {
    for (const theme of CHAT_COLOR_THEME_IDS) {
      for (const backdrop of ["theme", "plain", "none"] as const) {
        const themed: CameraChatConfig = { ...applyChatColorTheme(chatPresetConfig(id), theme), backdrop };
        const shown = chatDisplayConfig(themed);
        const behind = chatTextBackdrop(shown);
        assert.ok(behind, `${id} + ${theme} + ${backdrop}: the skin's card is behind the text`);
        assert.ok(worst(chatDrawnTextColors(shown), behind!) >= CHAT_MIN_CONTRAST, `${id} + ${theme} + ${backdrop}`);
        assert.ok(!checkChatSetup(themed, "", chatDisplayConfig).some((issue) => issue.id === "contrast"), `${id} + ${theme}: no false warning`);
        // The skin's card colour also stands under the rows a role or a highlight tints with no background.
        if (backdrop === "none" && typeof chatSkinSurface(shown).card === "object") {
          assert.ok(getChatDisplayCss(themed, ".p", ".l", ".r").includes(`, ${chatSkinSurface(shown).card![0]} !important`), `${id}: tints over the skin card`);
        }
        // A pill tag is the nick's own label (candycane): dark letters on a light version of the nick colour, on any card.
        if (shown.nameTag === "pill") {
          assert.equal(chatNickBackdrop(shown), null, `${id}: nothing to fit under a pill`);
          for (const color of TWITCH) {
            const label = readableNameColor(resolveChatNameColor({ name: "x", color }, shown, null));
            assert.ok(contrastRatio("#0b1020", label) >= CHAT_NICK_MIN_CONTRAST, `${id} + ${theme}: ${color} on a ${label} pill`);
          }
          continue;
        }
        // Nicks fit the card; the theme's light nick colour would vanish on it.
        const nicks = (chatNickBackdrop(shown) ?? []);
        assert.ok(nicks.length > 0, `${id}: nicks fit the card`);
        for (const color of TWITCH) {
          const drawn = resolveChatNameColor({ name: "x", color }, shown, chatNickBackdrop(shown));
          assert.ok(worst([drawn], nicks) >= CHAT_NICK_MIN_CONTRAST, `${id} + ${theme}: ${color} -> ${drawn}`);
        }
      }
    }
  }
});

test("a skin that paints the text its own colours: the check measures those and its fix repaints what is behind them", () => {
  for (const theme of CHAT_COLOR_THEME_IDS) {
    for (const id of ["matrix", "ocean"] as const) {
      const themed: CameraChatConfig = { ...applyChatColorTheme(chatPresetConfig(id), theme), ...(id === "ocean" ? { panelColor: "#e0f2fe", panelColor2: "#e0f2fe" } : {}) };
      const issues = checkChatSetup(themed, "", chatDisplayConfig);
      const forced = chatSkinSurface(themed).text!;
      const before = worst(forced, chatTextBackdrop(chatDisplayConfig(themed)) ?? ["#000000"]);
      assert.equal(issues.some((issue) => issue.id === "contrast"), before < CHAT_MIN_CONTRAST, `${id} + ${theme}: flagged by the drawn colours (${before.toFixed(2)})`);
      const fixed = fixAllChatIssues(themed, issues);
      assert.equal(fixed.textColor, themed.textColor, `${id}: the forced text colour is left alone`);
      assert.ok(worst(forced, chatTextBackdrop(chatDisplayConfig(fixed))!) >= CHAT_MIN_CONTRAST, `${id} + ${theme}: readable after the fix`);
      assert.ok(!checkChatSetup(fixed, "", chatDisplayConfig).some((issue) => issue.id === "contrast"));
    }
  }
});

test("see-through cards (a skin's wash, frosted glass) count as no card: with no background light text gets a shadow, dark text a real card", () => {
  const bubbles = chatPresetConfig("bubbles");
  assert.equal(bubbles.textShadow, "soft", "the bubbles look carries its own shadow");
  assert.equal(chatTextBackdrop(bubbles), null);
  for (const backdrop of ["theme", "plain"] as const) {
    assert.ok(!checkChatSetup({ ...bubbles, backdrop }, "", chatDisplayConfig).some((issue) => issue.id === "transparent" || issue.id === "contrast"), backdrop);
  }
  assert.equal(chatDisplayConfig({ ...bubbles, backdrop: "none" }).textShadow, "strong", "white text over the game");
  // Dark text with no background: the wash would leave it on the game, so the card is drawn after the skin.
  const dark: CameraChatConfig = { ...bubbles, textColor: "#111827", backdrop: "none" };
  const css = getChatDisplayCss(dark, ".p", ".l", ".r");
  const card = chatDisplayConfig(dark);
  assert.ok(contrastRatio("#111827", card.bubbleColor) >= CHAT_MIN_CONTRAST, card.bubbleColor);
  assert.match(css, /^\.r:nth-child\(n\):not\(\.chat-event\) \{ background: rgba\(/m);
  // The nicks and the check see that card: the nicks fit it (with the game showing through it) and there is no
  // "no background" warning.
  assert.deepEqual(chatNickBackdrop(card), seen([card.bubbleColor], card.bubbleOpacity));
  assert.ok(!checkChatSetup(dark, "", chatDisplayConfig).some((issue) => issue.id === "transparent" || issue.id === "contrast"));
  // Classic washes only its odd rows, with a selector of its own: the card rule matches its weight and comes later.
  const classic: CameraChatConfig = { ...chatPresetConfig("classic"), textColor: "#111827", backdrop: "none" };
  assert.match(getChatSkinCss(chatDisplayConfig(classic), ".p", ".r"), /^\.r:not\(\.chat-event\):nth-child\(odd\) \{ background: rgba\(255,255,255,\.04\) !important; \}$/m);
  assert.match(getChatDisplayCss(classic, ".p", ".l", ".r"), /^\.r:nth-child\(n\):not\(\.chat-event\) \{ background: /m);
  const classicShown = chatDisplayConfig(classic);
  assert.deepEqual(chatNickBackdrop(classicShown), seen([classicShown.bubbleColor], classicShown.bubbleOpacity));
  // Frosted glass: a light look gets a shadow, a dark-text look a rounded card in a colour it reads on.
  const glassLight: CameraChatConfig = { ...chatPresetConfig("matrix"), bubbleShape: "glass", backdrop: "none" };
  assert.equal(chatTextBackdrop(chatDisplayConfig(glassLight)), null);
  assert.equal(chatDisplayConfig(glassLight).textShadow, "strong");
  const glassDark: CameraChatConfig = { ...chatPresetConfig("mint"), bubbleShape: "glass", backdrop: "none" };
  const shown = chatDisplayConfig(glassDark);
  assert.equal(shown.bubbleShape, "rounded");
  assert.ok(worst([shown.textColor], chatTextBackdrop(shown)!) >= CHAT_MIN_CONTRAST);
});

test("with no background every preset at every colour theme keeps its text readable as drawn", () => {
  for (const id of CHAT_PRESET_IDS) {
    for (const theme of [null, ...CHAT_COLOR_THEME_IDS]) {
      const look = theme ? applyChatColorTheme(chatPresetConfig(id), theme) : chatPresetConfig(id);
      const fixed = fixAllChatIssues({ ...look, backdrop: "none" }, checkChatSetup({ ...look, backdrop: "none" }, "", chatDisplayConfig));
      const shown = chatDisplayConfig(fixed);
      const behind = chatTextBackdrop(shown);
      const texts = chatDrawnTextColors(shown);
      if (behind) assert.ok(worst(texts, behind) >= CHAT_MIN_CONTRAST, `${id} + ${theme}: ${texts} on ${behind}`);
      else {
        assert.ok(worst(texts, ["#000000"]) >= CHAT_MIN_CONTRAST, `${id} + ${theme}: light text on the game`);
        assert.ok(["strong", "outline"].includes(shown.textShadow), `${id} + ${theme}: with a shadow`);
      }
    }
  }
  // Calm looks that paint the bubble whatever its switches say: a see-through bubble still gets a card the text reads on.
  for (const id of ["lowerthird", "texting", "ticket", "sketch"] as const) {
    for (const change of [{ bubbleOpacity: 30 }, { messageBackground: false, bubbleOpacity: 30 }]) {
      const shown = chatDisplayConfig({ ...chatPresetConfig(id), ...change, backdrop: "none" });
      assert.ok(worst([shown.textColor], chatTextBackdrop(shown)!) >= CHAT_MIN_CONTRAST, `${id}: ${shown.textColor} on ${shown.bubbleColor}`);
    }
  }
});

test("with no background: nicks keep a dark edge whatever a skin does, and the minimal title gets a shadow or a card", () => {
  for (const id of ["neon", "halloween", "amberterm"] as const) {
    assert.match(getChatDisplayCss({ ...chatPresetConfig(id), backdrop: "none" }, ".p", ".l", ".r"), /\.chat-name \{ filter: drop-shadow/, id);
  }
  const header = { ...DEFAULT_CAMERA_CHAT_CONFIG, headerStyle: "minimal" as const, headerText: "Live", backdrop: "none" as const };
  assert.match(getChatDisplayCss({ ...header, headerColor: "#fde68a" }, ".p", ".l", ".r"), /\.chat-header-minimal \{ text-shadow: /);
  assert.match(getChatDisplayCss({ ...header, headerColor: "#4c1d95" }, ".p", ".l", ".r"), /\.chat-header-minimal \{ background: rgba\(/);
  assert.doesNotMatch(getChatDisplayCss({ ...header, backdrop: "theme" }, ".p", ".l", ".r"), /chat-header-minimal/, "only without a background");
});

test("calm skins: event rows and header boxes on the card, nick styles survive, editor numbers stay in the gutter, replies in the text colour", () => {
  for (const id of ["lowerthird", "texting", "ticket", "sketch"] as const) {
    const look = { ...chatPresetConfig(id), streamEvents: true, pinnedText: "Turniej 20:00", hypeMeter: true };
    const css = getChatSkinCss(look, ".p", ".r");
    assert.match(css, /^\.r\.chat-event \{ background-color: #[0-9a-f]{8} !important; \}$/m, id);
    assert.match(css, /^\.chat-pinned, \.chat-goal, \.chat-hype \{ background: #[0-9a-f]{8} !important;/m, id);
    assert.ok(!checkChatSetup(look, "", chatDisplayConfig).some((issue) => issue.level === "warn" && issue.id !== "bots"), id);
  }
  for (const id of ["ticket", "sketch"] as const) {
    for (const nameStyle of ["gradient", "rainbow", "shimmer"] as const) {
      const name = getChatSkinCss({ ...chatPresetConfig(id), nameStyle }, ".p", ".r").split("\n").find((line) => line.startsWith(".chat-name {") && line.includes("transparent"))!;
      assert.match(name, /background-color: transparent !important/, `${id} + ${nameStyle}`);
      assert.doesNotMatch(name, /[\s{]background: transparent/, `${id} + ${nameStyle}: the letters' gradient stays`);
    }
  }
  for (const bubbleShape of ["tail", "skew", "sticky", "rounded"] as const) {
    const css = getChatSkinCss({ ...chatPresetConfig("editor"), messageBackground: true, bubbleShape }, ".p", ".r");
    assert.match(css, /::before \{ content: counter\(chat-line\);[^}]*position: static !important;[^}]*transform: none !important;/, bubbleShape);
    assert.equal(/background: var\(--chat-bubble, transparent\) !important/.test(css), bubbleShape === "skew", `${bubbleShape}: the skewed card stays on the row`);
  }
  const reply = getChatEventCss({ ...DEFAULT_CAMERA_CHAT_CONFIG, showReplies: true, textColor: "#111827", textOpacity: 100 }, ".r");
  assert.match(reply, /\.chat-reply \{[^}]*color: #111827;/);
  assert.match(generateStreamElementsWidget({ ...DEFAULT_CAMERA_CHAT_CONFIG, showReplies: true, textColor: "#111827" }).css, /\.chat-reply \{[^}]*color: #111827;/, "the widget too");
});

test("nick colours fit what is drawn behind them, only when asked, and old addresses keep theirs", () => {
  // The steps: towards black on a light card, towards white on a dark one, a colour that reads stays.
  assert.equal(fitChatNickColor("#1d4ed8", ["#ffffff"]), "#1d4ed8");
  const green = fitChatNickColor("#00ff7f", ["#ffffff"]);
  assert.ok(contrastRatio(green, "#ffffff") >= CHAT_NICK_MIN_CONTRAST && contrastRatio(green, "#ffffff") < 4, green);
  const blue = fitChatNickColor("#0000ff", ["#020617"]);
  assert.ok(contrastRatio(blue, "#020617") >= CHAT_NICK_MIN_CONTRAST, blue);
  const grey = fitChatNickColor("#ffffff", ["#ffffff"]);
  assert.ok(contrastRatio(grey, "#ffffff") >= CHAT_NICK_MIN_CONTRAST && grey !== "#000000", `white on white becomes ${grey}`);
  // A viewer colour on a light card is darkened, not lifted first; on a dark one the readable lift comes first.
  assert.notEqual(resolveChatNameColor({ name: "a", color: "#0000ff" }, DEFAULT_CAMERA_CHAT_CONFIG, ["#ffffff"]), readableNameColor("#0000ff"));
  assert.equal(resolveChatNameColor({ name: "a", color: "#0000ff" }, DEFAULT_CAMERA_CHAT_CONFIG, ["#020617"]), readableNameColor("#0000ff"));
  for (const color of CHAT_NAME_PALETTES.pastel) {
    assert.ok(contrastRatio(resolveChatNameColor({ name: color, color: "" }, { ...DEFAULT_CAMERA_CHAT_CONFIG, nameColorMode: "palette", namePalette: "pastel" }, ["#ffffff"]), "#ffffff") >= CHAT_NICK_MIN_CONTRAST);
  }
  // Where the nick stands: the card, not a pill or a skin's own label; nothing without the setting.
  const light = chatPresetConfig("light");
  assert.deepEqual(chatNickBackdrop(light), ["#ffffff"]);
  assert.equal(chatNickBackdrop({ ...light, nameFit: false }), null);
  assert.equal(chatNickBackdrop({ ...light, nameTag: "pill" }), null);
  assert.equal(chatNickBackdrop(chatPresetConfig("lowerthird")), null);
  // The address: on in new setups, written only when on, off when missing.
  assert.equal(DEFAULT_CAMERA_CHAT_CONFIG.nameFit, true);
  assert.match(cameraChatConfigToSearch(DEFAULT_CAMERA_CHAT_CONFIG), /(^|&)namefit=1(&|$)/);
  assert.doesNotMatch(cameraChatConfigToSearch({ ...DEFAULT_CAMERA_CHAT_CONFIG, nameFit: false }), /namefit/);
  assert.equal(cameraChatConfigFromSearch(cameraChatConfigToSearch({ ...DEFAULT_CAMERA_CHAT_CONFIG, nameFit: false })).nameFit, false);
  assert.equal(cameraChatConfigFromSearch("layout=chat").nameFit, false);
  // The widget gets what is behind the nick worked out from the look.
  assert.match(generateStreamElementsWidget(light).js, /"nickBehind":\["#ffffff"\]/);
  assert.match(generateStreamElementsWidget({ ...light, nameFit: false }).js, /"nickBehind":null/);
});

test("fitted nicks with nothing solid behind the light text get a dark edge on the game; old addresses and own nick plates do not", () => {
  const edge = /\.chat-name \{ filter: drop-shadow/;
  // Bubbles: the skin washes the card out, so the nicks stand on the game.
  const bubbles = chatPresetConfig("bubbles");
  assert.equal(chatTextBackdrop(bubbles), null);
  assert.match(getChatDisplayCss(bubbles, ".p", ".l", ".r"), edge);
  assert.match(generateStreamElementsWidget(bubbles).css, edge);
  assert.doesNotMatch(getChatDisplayCss({ ...bubbles, nameFit: false }, ".p", ".l", ".r"), edge);
  assert.doesNotMatch(getChatDisplayCss(cameraChatConfigFromSearch(cameraChatConfigToSearch({ ...bubbles, nameFit: false })), ".p", ".l", ".r"), edge);
  // A pill tag or a skin's own nick plate carries its own surface; a card behind the text needs no edge.
  assert.doesNotMatch(getChatDisplayCss({ ...bubbles, nameTag: "pill" }, ".p", ".l", ".r"), edge);
  assert.doesNotMatch(getChatDisplayCss(chatPresetConfig("light"), ".p", ".l", ".r"), edge);
  // Every preset: the edge exactly when nothing solid stands behind light text.
  for (const id of CHAT_PRESET_IDS) {
    const config = chatPresetConfig(id);
    const onGame = config.nameTag !== "pill" && !chatSkinSurface(config).ownNick && chatTextBackdrop(config) === null
      && Math.min(...chatDrawnTextColors(config).map((color) => contrastRatio(color, "#000000"))) >= CHAT_MIN_CONTRAST;
    assert.equal(edge.test(getChatDisplayCss(config, ".p", ".l", ".r")), onGame, id);
  }
});

test("what shows through: see-through cards, a box tag's plate, a 55% wash and the calm boxes are judged as drawn", () => {
  // Killfeed after a light theme and the check's fix: a 60% card, so the nicks fit it over a black and a white game.
  const themed = applyChatColorTheme(chatPresetConfig("killfeed"), "violet");
  const killfeed = chatDisplayConfig(fixAllChatIssues(themed, checkChatSetup(themed, "", chatDisplayConfig)));
  assert.ok(killfeed.bubbleOpacity < CHAT_NICK_SOLID_OPACITY, "a see-through card");
  const behind = chatNickBackdrop(killfeed)!;
  assert.equal(behind.length, 2, "the card over a black and over a white game");
  for (const color of TWITCH) {
    const drawn = resolveChatNameColor({ name: "x", color }, killfeed, behind);
    // As far as the steps reach: the nick contrast on both games, else never worse than the colour it started from.
    const start = Math.max(worst([color], behind), worst([readableNameColor(color)], behind));
    assert.ok(worst([drawn], behind) >= Math.min(CHAT_NICK_MIN_CONTRAST, start) - 1e-9, `${color} -> ${drawn}`);
  }
  // A box tag lays its 28% black plate over the card under plain and glowing nicks; the ticket and paper clear it, and
  // gradient, rainbow and shimmer nicks paint over it.
  assert.deepEqual(chatNickBackdrop({ ...chatPresetConfig("light"), nameTag: "box" }), ["#b8b8b8"]);
  assert.deepEqual(chatNickBackdrop({ ...chatPresetConfig("light"), nameTag: "box", nameStyle: "glow" }), ["#b8b8b8"]);
  for (const nameStyle of ["gradient", "rainbow", "shimmer"] as const) {
    assert.deepEqual(chatNickBackdrop({ ...chatPresetConfig("light"), nameTag: "box", nameStyle }), ["#ffffff"], nameStyle);
  }
  assert.deepEqual(chatNickBackdrop({ ...chatPresetConfig("ticket"), nameTag: "box" }), chatNickBackdrop(chatPresetConfig("ticket")));
  assert.deepEqual(chatNickBackdrop({ ...chatPresetConfig("paper"), nameTag: "box" }), chatNickBackdrop(chatPresetConfig("paper")));
  // Space's 55% navy wash over a light panel: the nicks fit the washed panel, not the panel alone. (The text check still
  // judges the panel itself, as before this stage.)
  const spaceLight: CameraChatConfig = { ...chatPresetConfig("light"), skin: "space" };
  const washed = chatNickBackdrop(spaceLight)!;
  const panels = seen(chatTextBackdrop(spaceLight)!, spaceLight.panelOpacity);
  assert.deepEqual(washed, [...new Set(panels.map((panel) => blendHexColors("#0f172a", 0.55, panel)))], `washed panel ${washed}`);
  for (const color of TWITCH) {
    const drawn = resolveChatNameColor({ name: "x", color }, spaceLight, chatNickBackdrop(spaceLight));
    assert.ok(worst([drawn], washed) >= CHAT_NICK_MIN_CONTRAST, `${color} -> ${drawn}`);
  }
  // Space washes its rows at 55%: with no background the text keeps its shadow and the nicks their edge.
  const space: CameraChatConfig = { ...chatPresetConfig("space"), backdrop: "none" };
  assert.equal(chatTextBackdrop(chatDisplayConfig(space)), null);
  assert.equal(chatDisplayConfig(space).textShadow, "strong");
  assert.match(getChatDisplayCss(space, ".p", ".l", ".r"), /\.chat-name \{ filter: drop-shadow/);
  // Calm skins: the minimal title and the event names keep their colours, fitted to the card.
  const texting: CameraChatConfig = { ...applyChatColorTheme(chatPresetConfig("texting"), "violet"), headerStyle: "minimal", headerText: "LIVE", streamEvents: true };
  const title = /\.chat-header-minimal \{[^}]*color: (#[0-9a-f]{6}) !important/.exec(getChatSkinCss(texting, ".p", ".r"))![1]!;
  const textingCards = chatCardOverGame(texting.bubbleColor, texting.bubbleOpacity);
  assert.ok(worst([title], textingCards) >= CHAT_NICK_MIN_CONTRAST, `title ${title} on ${textingCards}`);
  // A see-through texting card (70%): the title still reads over a dark and a light game.
  const thinTexting = { ...texting, bubbleOpacity: 70 };
  const thinTitle = /\.chat-header-minimal \{[^}]*color: (#[0-9a-f]{6}) !important/.exec(getChatSkinCss(thinTexting, ".p", ".r"))![1]!;
  assert.ok(worst([thinTitle], chatCardOverGame(texting.bubbleColor, 70)) >= CHAT_NICK_MIN_CONTRAST, `thin title ${thinTitle}`);
  // With no background the display leaves that title alone (no dark shadow over the card).
  const textingNone: CameraChatConfig = { ...texting, backdrop: "none" };
  assert.doesNotMatch(getChatDisplayCss(textingNone, ".p", ".l", ".r"), /\.chat-header-minimal \{/);
  // Event names read on the card as drawn and on the banner's 34% tint of their colour over it: on the calm skins' card
  // and on the 90% card "Bez tła" gives dark text (seen over a dark and a light game).
  const kawaii = chatDisplayConfig({ ...chatPresetConfig("kawaii"), backdrop: "none" });
  for (const [look, css, card, opacity] of [
    [chatPresetConfig("lowerthird"), getChatSkinCss(chatPresetConfig("lowerthird"), ".p", ".r"), chatPresetConfig("lowerthird").bubbleColor, chatPresetConfig("lowerthird").bubbleOpacity],
    [kawaii, getChatDisplayCss(kawaii, ".p", ".l", ".r"), kawaii.bubbleColor, kawaii.bubbleOpacity],
  ] as const) {
    assert.ok(opacity < 100 || look.skin === "lowerthird", `${look.skin}: a see-through card`);
    for (const kind of CHAT_EVENT_KINDS) {
      const name = new RegExp(`\\.r\\.chat-event-${kind} \\.chat-event-name \\{ color: (#[0-9a-f]{6}) !important`).exec(css)![1]!;
      const cards = chatCardOverGame(card, opacity);
      const behind = cards.flatMap((under) => [under, blendHexColors(CHAT_EVENT_COLORS[kind], 0.34, under)]);
      assert.ok(worst([name], behind) >= CHAT_NICK_MIN_CONTRAST, `${look.skin} ${kind}: ${name} on ${behind}`);
    }
  }
  // A skin that paints a one-colour nick in the text colour keeps doing so where fitting does not reach (a thin card).
  const thin: CameraChatConfig = { ...chatPresetConfig("subtitles"), nameColorMode: "single", nameColor: "#000000", bubbleColor: "#000000", bubbleOpacity: 40 };
  assert.match(getChatSkinCss(thin, ".p", ".r"), /\.chat-name \{ color: [^;]+ !important/);
  assert.doesNotMatch(getChatSkinCss({ ...thin, bubbleOpacity: 80 }, ".p", ".r"), /\.chat-name \{ color: [^;]+ !important/, "fitted from 50%");
  // Chrome paints every nick in its own metal: nothing to fit or to warn about.
  const chrome: CameraChatConfig = { ...chatPresetConfig("chrome"), nameFit: false, nameColorMode: "single", nameColor: "#27272a" };
  assert.equal(chatNickBackdrop({ ...chrome, nameFit: true }), null);
  assert.ok(!checkChatSetup(chrome, "", chatDisplayConfig).some((issue) => issue.id === "nickContrast"));
});

test("fitting never reads worse than the colour itself, the widget fits the same, and highlighted rows fit their tint", () => {
  // Over a dark and a light game at once: the other way finds a mid colour that reads on both.
  const both = fitChatNickColor("#0000ff", ["#000000", "#ffffff"]);
  assert.ok(worst([both], ["#000000", "#ffffff"]) >= CHAT_NICK_MIN_CONTRAST, both);
  // Where nothing reaches the contrast, the result still reads at least as well as the colour it started from.
  let seed = 11;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const hex = () => `#${Math.floor(random() * 0x1000000).toString(16).padStart(6, "0")}`;
  const pairs: [string, string[]][] = [];
  for (let draw = 0; draw < 400; draw += 1) {
    const color = hex();
    const behind = draw % 2 ? [hex(), hex(), hex()] : [hex(), hex()];
    pairs.push([color, behind]);
    const fitted = fitChatNickColor(color, behind);
    assert.ok(worst([fitted], behind) >= Math.min(CHAT_NICK_MIN_CONTRAST, worst([color], behind)), `${color} on ${behind} -> ${fitted}`);
  }
  // The StreamElements widget runs the same steps in its own script: the same colour for every pair.
  const js = generateStreamElementsWidget(DEFAULT_CAMERA_CHAT_CONFIG).js;
  const helpers = js.slice(js.indexOf("function luminance("), js.indexOf("function nameColor("));
  assert.match(helpers, /function fitNick\(/);
  const fitNick = new Function(`${helpers}\nreturn fitNick;`)() as (hex: string, behind: readonly string[]) => string;
  for (const [color, behind] of pairs) assert.equal(fitNick(color, behind), fitChatNickColor(color, behind), `${color} on ${behind}`);
  // A highlighted row swaps the bubble for a faint tint: on matrix after the violet theme the nick there stands on the
  // dark panel (seen over the game) under a 14% role or first-message tint, not on the light violet bubble.
  const matrix = chatDisplayConfig({ ...applyChatColorTheme(chatPresetConfig("matrix"), "violet"), nameFit: true, roleHighlight: true, firstTimeHighlight: true, pointsHighlight: false, highlightWords: "", nameColorMode: "user" });
  const tinted = chatTintedNickBackdrop(matrix)!;
  const tints = [...Object.values(CHAT_ROLE_COLORS), FIRST_MESSAGE_COLOR];
  const panel = chatNickBackdrop({ ...matrix, messageBackground: false })!;
  assert.deepEqual(tinted, [...new Set(panel.flatMap((under) => tints.map((tint) => blendHexColors(tint, 0.14, under))))]);
  assert.notDeepEqual(tinted, chatNickBackdrop(matrix));
  const now = 1_000_000;
  const rows = buildChatRows([
    { id: "a", name: "plain", text: "hi", color: "#ff0000", receivedAt: now },
    { id: "b", name: "mod", text: "hi", color: "#ff0000", roles: ["moderator"], receivedAt: now },
    { id: "c", name: "new", text: "hi", color: "#ff0000", firstMessage: true, receivedAt: now },
  ], matrix, now);
  assert.deepEqual(rows.map((row) => row.nameColor), [
    resolveChatNameColor({ name: "plain", color: "#ff0000" }, matrix, chatNickBackdrop(matrix)),
    resolveChatNameColor({ name: "mod", color: "#ff0000" }, matrix, tinted),
    resolveChatNameColor({ name: "new", color: "#ff0000" }, matrix, tinted),
  ]);
  assert.ok(worst([rows[1]!.nameColor], tinted) >= CHAT_NICK_MIN_CONTRAST, rows[1]!.nameColor);
  assert.notEqual(rows[0]!.nameColor, rows[1]!.nameColor, "a plain row fits the bubble");
  // The widget gets both and picks by the row.
  const widget = generateStreamElementsWidget(matrix).js;
  assert.ok(widget.includes(`"nickBehindTinted":${JSON.stringify(tinted)}`), "tinted backdrop in the widget");
  assert.match(widget, /const color = nameColor\(message, marked \|\| points \|\| first \|\| !!role\);/);
  // Comic bubbles, sticky notes and a skin's own card are drawn over the tint: the same as any row; off means nothing.
  for (const look of [chatPresetConfig("comic"), chatPresetConfig("paper"), chatPresetConfig("light")]) {
    const fitted = { ...look, nameFit: true, roleHighlight: true };
    assert.ok(chatNickBackdrop(fitted), `${look.skin}: a card to fit`);
    assert.deepEqual(chatTintedNickBackdrop(fitted), chatNickBackdrop(fitted), look.skin);
  }
  assert.equal(chatTintedNickBackdrop({ ...matrix, nameFit: false }), null);
  // "Bez tła" lays the tint over the card it draws, never over corkboard's notes: the nick on a broadcaster row fits the
  // tinted card (over a dark and a light game) under its box plate, and reads there.
  const cork = chatDisplayConfig({ ...applyChatColorTheme(chatPresetConfig("corkboard"), "graphite"), backdrop: "none", nameTag: "box", nameFit: true, roleHighlight: true, firstTimeHighlight: false, pointsHighlight: false, highlightWords: "", nameColorMode: "user" });
  const corkCss = getChatDisplayCss(cork, ".p", ".l", ".r");
  assert.match(corkCss, /^\.r:nth-child\(n\)\[data-role="broadcaster"\] \{ background: linear-gradient/m);
  const corkTinted = chatTintedNickBackdrop(cork)!;
  // Corkboard pins sticky notes: the card is solid.
  const corkCards = chatCardOverGame(cork.bubbleColor, cork.bubbleShape === "sticky" || cork.bubbleShape === "comic" ? 100 : cork.bubbleOpacity);
  const drawnTinted = corkCards.flatMap((under) => Object.values(CHAT_ROLE_COLORS).map((tint) => blendHexColors("#000000", 0.28, blendHexColors(tint, 0.14, under))));
  assert.deepEqual([...corkTinted].sort(), [...new Set(drawnTinted)].sort());
  for (const color of TWITCH) {
    const drawn = resolveChatNameColor({ name: "x", color }, cork, corkTinted);
    assert.ok(worst([drawn], drawnTinted) >= Math.min(CHAT_NICK_MIN_CONTRAST, worst([color], drawnTinted), worst([readableNameColor(color)], drawnTinted)), `${color} -> ${drawn}`);
  }
  // Light text with nothing behind it stays on the game, tinted or not.
  assert.equal(chatTintedNickBackdrop({ ...chatPresetConfig("bubbles"), backdrop: "none", nameFit: true, roleHighlight: true }), null);
});

test("a highlighted row keeps its bubble under the tint only where its text would not read without it", () => {
  const roles = (look: CameraChatConfig): CameraChatConfig =>
    chatDisplayConfig({ ...look, roleHighlight: true, firstTimeHighlight: false, pointsHighlight: false, highlightWords: "", nameFit: true });
  const roleRule = /^\.r:nth-child\(n\)\[data-role="moderator"\] \{ background: linear-gradient\(rgba\(34, 197, 94, 0\.14\), rgba\(34, 197, 94, 0\.14\)\), (rgba\([^)]+\)) !important; --chat-bubble: \1 !important; \}$/m;
  // Mint after the violet theme: dark text on a light violet bubble over a dark panel. Without the bubble a moderator's
  // row put that text on the panel (about 1:1); now the tint lies over the bubble, in the preview and in the widget.
  const mint = roles(applyChatColorTheme(chatPresetConfig("mint"), "violet"));
  assert.equal(chatTintKeepsBubble(mint), true);
  const css = getChatDisplayCss(mint, ".p", ".l", ".r");
  assert.equal(roleRule.exec(css)?.[1], `rgba(${hexToRgbList(mint.bubbleColor)}, ${mint.bubbleOpacity / 100})`);
  assert.match(generateStreamElementsWidget(mint).css, /\.se-message:nth-child\(n\)\[data-role="moderator"\] \{ background: linear-gradient/);
  const texts = chatDrawnTextColors(mint);
  const panel = chatNickBackdrop({ ...mint, messageBackground: false, nameTag: "plain" })!;
  const bubble = chatNickBackdrop({ ...mint, nameTag: "plain" })!;
  const tint = (under: readonly string[]) => under.map((color) => blendHexColors(CHAT_ROLE_COLORS.moderator, 0.14, color));
  assert.ok(worst(texts, tint(panel)) < 1.5 && worst(texts, tint(bubble)) > 2, `${worst(texts, tint(panel))} -> ${worst(texts, tint(bubble))}`);
  // Its nicks fit the tint over the bubble.
  assert.ok(chatTintedNickBackdrop(mint)!.includes(blendHexColors(CHAT_ROLE_COLORS.moderator, 0.14, bubble[0]!)));
  // Highlighted rows that read are left as they are: light text on the panel, a look with no tints, "Bez tła" (it lays
  // the tint over its own card), and every preset as it ships, at every colour theme and background.
  for (const look of [roles(DEFAULT_CAMERA_CHAT_CONFIG), roles(applyChatColorTheme(chatPresetConfig("matrix"), "violet")), { ...mint, roleHighlight: false }, { ...mint, backdrop: "none" as const }]) {
    assert.equal(chatTintKeepsBubble(look), false, look.skin);
    if (look.backdrop !== "none") assert.doesNotMatch(getChatDisplayCss(look, ".p", ".l", ".r"), /\[data-role=/, look.skin);
  }
  for (const id of CHAT_PRESET_IDS) {
    for (const theme of [null, ...CHAT_COLOR_THEME_IDS]) {
      for (const backdrop of ["theme", "plain"] as const) {
        const shipped = chatDisplayConfig({ ...(theme ? applyChatColorTheme(chatPresetConfig(id), theme) : chatPresetConfig(id)), backdrop });
        assert.equal(chatTintKeepsBubble(shipped), false, `${id}/${theme}/${backdrop}`);
      }
    }
  }
  // A faint panel is drawn too, and a black and a white game are judged apart: white text on a lime bubble reads on
  // the panel at 0, 49 or 50% (on a white game too), so those rows stay. Light text on a 49% panel over a white game
  // does not read, and matrix's black bubble lifts it without hurting a black game.
  const lime = (panelOpacity: number) => roles({ ...applyChatColorTheme(DEFAULT_CAMERA_CHAT_CONFIG, "lime"), panelOpacity, bubbleOpacity: 80 });
  for (const panelOpacity of [0, 49, 50]) assert.equal(chatTintKeepsBubble(lime(panelOpacity)), false, `lime at ${panelOpacity}%`);
  assert.equal(chatTintKeepsBubble(roles({ ...chatPresetConfig("matrix"), panelOpacity: 49 })), true);
  // Dark text on a 45% white panel reads there (3.7 on a black game), so its highlighted rows stay as they are.
  const faint = roles({ ...DEFAULT_CAMERA_CHAT_CONFIG, textColor: "#111827", bubbleColor: "#ffffff", bubbleOpacity: 80, panelColor: "#ffffff", panelOpacity: 45, panelGradient: false });
  assert.equal(chatTintKeepsBubble(faint), false);
  // A skewed bubble is drawn in ::before from --chat-bubble, so the tint goes there and the row stays clear: no box
  // behind the slanted card. Where a skin hides that layer (halloween, music) there is no bubble to keep.
  const skew = roles({ ...mint, bubbleShape: "skew" });
  assert.equal(chatTintKeepsBubble(skew), true);
  const skewRule = /\[data-role="moderator"\] \{ --chat-bubble: linear-gradient\(rgba\(34, 197, 94, 0\.14\), rgba\(34, 197, 94, 0\.14\)\), rgba\([^)]+\) !important; \}$/m;
  assert.match(getChatDisplayCss(skew, ".p", ".l", ".r"), skewRule);
  assert.match(generateStreamElementsWidget(skew).css, skewRule);
  assert.match(getChatDisplayCss({ ...skew, backdrop: "none" }, ".p", ".l", ".r"), skewRule);
  for (const id of ["halloween", "music"] as const) {
    const dark = roles({ ...chatPresetConfig(id), bubbleShape: "skew", textColor: "#111827", bubbleColor: "#ffffff", bubbleOpacity: 90 });
    assert.equal(chatTintKeepsBubble(dark), false, id);
    assert.ok(!chatTextBackdrop(dark)?.includes("#ffffff"), `${id}: no skewed bubble is drawn`);
    assert.doesNotMatch(getChatDisplayCss(dark, ".p", ".l", ".r"), /\[data-role=/, id);
  }
});

test("the check warns about nicks that vanish on their card when they are not fitted, and its fix fits them", () => {
  for (const [id, change] of [
    ["light", { nameColorMode: "user" }],
    ["texting", { nameColorMode: "palette", namePalette: "pastel" }],
    ["paper", {}],
  ] as const) {
    const look: CameraChatConfig = { ...applyChatColorTheme(chatPresetConfig(id), "violet"), ...change, nameFit: false };
    const issues = checkChatSetup(look, "", chatDisplayConfig);
    assert.ok(issues.some((issue) => issue.id === "nickContrast"), id);
    const fixed = fixAllChatIssues(look, issues);
    assert.equal(fixed.nameFit, true);
    assert.ok(!checkChatSetup(fixed, "", chatDisplayConfig).some((issue) => issue.id === "nickContrast"));
  }
  assert.ok(!checkChatSetup({ ...DEFAULT_CAMERA_CHAT_CONFIG, nameFit: false }, "", chatDisplayConfig).some((issue) => issue.id === "nickContrast"), "light colours on a dark panel are fine");
  // No warning where the fix would change nothing: a skin that paints a vanishing nick in the text colour, rainbow nicks.
  for (const id of ["subtitles", "killfeed", "texting", "ticket", "sketch"] as const) {
    const look: CameraChatConfig = { ...chatPresetConfig(id), nameFit: false, nameColorMode: "single", nameColor: chatPresetConfig(id).bubbleColor };
    assert.match(getChatSkinCss(look, ".p", ".r"), /\.chat-name \{ color: [^;]+ !important; -webkit-text-fill-color/, `${id} repaints the nick`);
    assert.ok(!checkChatSetup(look, "", chatDisplayConfig).some((issue) => issue.id === "nickContrast"), id);
  }
  const rainbow: CameraChatConfig = { ...chatPresetConfig("light"), nameFit: false, nameStyle: "rainbow", nameColorMode: "single", nameColor: "#ffffff" };
  assert.ok(!checkChatSetup(rainbow, "", chatDisplayConfig).some((issue) => issue.id === "nickContrast"), "rainbow nicks keep their colours");
  // A random look never brings unreadable text or nicks.
  let seed = 7;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let draw = 0; draw < 300; draw += 1) {
    const look = randomChatLook({ ...DEFAULT_CAMERA_CHAT_CONFIG, nameFit: false }, random);
    assert.ok(!checkChatSetup(look, "", chatDisplayConfig).some((issue) => issue.id === "contrast" || issue.id === "nickContrast"), look.skin);
  }
});

test("all options explain overridden settings in their own section; quick notes only when something really moves", () => {
  const view = render(<ObsLab />);
  fireEvent.click(view.getByText("Camera + Chat Overlay"));
  // Quick setup: a calm look with a solid frame has nothing that moves, so no note.
  act(() => { fireEvent.click(view.getByTestId("quick-effects-gentle")); });
  act(() => { fireEvent.click(view.getByTestId("quick-preset-highcontrast")); });
  assert.equal(view.queryByTestId("quick-display-note"), null, "a solid frame does not move");
  act(() => { fireEvent.click(view.getByTestId("quick-preset-neon")); });
  assert.ok(view.getByTestId("quick-display-note"), "an animated frame is stilled");

  act(() => { fireEvent.click(view.getByText(view.getByTestId("chat-setup-mode").querySelectorAll("button")[1]!.textContent!)); });
  const toggle = (label: string) => view.getByText(label).closest("label")!.querySelector("input")!;
  // Confetti on with toned-down effects: the note sits next to the switch.
  if (!toggle(t("obsLab.konfetti_przy_zdarzeniach")).checked) act(() => { fireEvent.click(toggle(t("obsLab.konfetti_przy_zdarzeniach"))); });
  assert.ok(view.getByTestId("chat-display-effects-goal-note"));
  act(() => { fireEvent.click(view.getByTestId("chat-effects-full")); });
  assert.equal(view.queryByTestId("chat-display-effects-goal-note"), null);
  // No background with light text: the shadow setting is overridden, and the text section says so.
  assert.equal(view.queryByTestId("chat-display-backdrop-text-note"), null);
  act(() => { fireEvent.click(view.getByTestId("chat-backdrop-none")); });
  assert.ok(view.getByTestId("chat-display-backdrop-text-note"));
  // The nick switch is there and stored.
  const fit = toggle(t("obsLab.dopasuj_nicki_do_tla"));
  assert.equal(fit.checked, true);
  act(() => { fireEvent.click(fit); });
  assert.equal(cameraChatConfigFromSearch(localStorage.getItem("tm_obs_camera_chat_config") ?? "").nameFit, false);
});
