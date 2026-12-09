/**
 * Toning a chat look down when it is drawn: "Efekty" (full / gentle / still) and "Tło czatu" (theme / plain / none)
 * work on top of any theme or own setup. The saved settings stay as the streamer picked them; the preview, the OBS page
 * and the exported StreamElements widget all draw `chatDisplayConfig(config)` and add `getChatDisplayCss`, so the three
 * look the same. With full + theme nothing changes: the same object comes back and the CSS is empty.
 */
import { type CameraChatConfig, CHAT_TEXT_SHADOWS, rgbaCss } from "./camera-chat-settings";
import { FIRST_MESSAGE_COLOR } from "./chat-decor";
import { POINTS_MESSAGE_COLOR, chatEventNamesOnCard } from "./chat-events";
import { CHAT_ROLE_COLORS } from "./chat-message-format";
import type { ChatSceneId } from "./chat-scenes";
import {
  CHAT_MIN_CONTRAST,
  chatBareCard,
  chatDrawnTextColors,
  chatForcedCard,
  chatTextBackdrop,
  chatTextIsLight,
  chatTintKeepsBubble,
  contrastRatio,
} from "./chat-setup-check";
import { chatSkinHidesShapeLayer, chatSkinSurface } from "./chat-skins";

/** Entries that only slide or fade in; the livelier ones become a fade when effects are toned down. */
const GENTLE_ENTRIES: ReadonlySet<string> = new Set(["rise", "fade", "slide", "wipe"]);
/** Longest entry when effects are toned down. */
export const CHAT_GENTLE_MAX_ENTRY_MS = 450;
/** Without a background, text lighter than this (contrast with black) keeps a soft-edged shadow; mid-tones get an outline. */
export const CHAT_SHADOWED_TEXT_CONTRAST = 9;
/** Without a background, a dark edge under nick styles that paint their own letters (glow, gradient, rainbow, shimmer). */
/**
 * The tints of highlighted rows (role, first message, channel points, a highlighted word) laid over a card instead of
 * replacing it, in the renderers' order of precedence (later rules win). Both renderers mark the rows with data-*.
 */
function tintsOverCard(rows: string, card: string, shown: CameraChatConfig): string[] {
  const over = (tint: string) => cardRule(shown, `linear-gradient(${tint}, ${tint}), ${card}`, card);
  return [
    ...Object.entries(CHAT_ROLE_COLORS).map(([role, color]) => `${rows}[data-role="${role}"] { ${over(rgbaCss(color, 14))} }`),
    `${rows}[data-first="1"] { ${over(rgbaCss(FIRST_MESSAGE_COLOR, 14))} }`,
    `${rows}[data-points="1"] { ${over(rgbaCss(POINTS_MESSAGE_COLOR, 14))} }`,
    `${rows}[data-highlight="1"] { ${over(rgbaCss(shown.highlightColor, 18))} }`,
  ];
}

/**
 * The declarations that lay `fill` as a row's card (`tail`: the colour of its tail, if it sets one). A skewed bubble is
 * drawn in the row's ::before from --chat-bubble while the row itself stays clear (chat-decor), so there the fill goes
 * into that variable: a box behind the slanted card would show two shapes. Where a skin hides that layer the row box is
 * the card.
 */
function cardRule(shown: CameraChatConfig, fill: string, tail?: string): string {
  if (shown.bubbleShape === "skew" && !chatSkinHidesShapeLayer(shown)) return `--chat-bubble: ${fill} !important;`;
  return `background: ${fill} !important;${tail ? ` --chat-bubble: ${tail} !important;` : ""}`;
}

const NICK_EDGE = "filter: drop-shadow(0 1px 1px rgba(0,0,0,.95)) drop-shadow(0 0 2px rgba(0,0,0,.85)) !important;";
/** Scenes that do not read well as a still picture are left out when they would stand still. */
export const SCENES_HIDDEN_WHEN_PAUSED: ReadonlySet<ChatSceneId> = new Set<ChatSceneId>();

/** Light enough to read on black: such text gets a shadow on the game, darker text a card. */
const lightText = chatTextIsLight;

/** The card for dark text with no background: the panel colour, else the bubble colour, else white, whichever reads. */
function cardForDarkText(config: CameraChatConfig, texts: readonly string[] = chatDrawnTextColors(config)): string {
  const reads = (color: string) => Math.min(...texts.map((text) => contrastRatio(text, color))) >= CHAT_MIN_CONTRAST;
  return [config.panelColor, config.bubbleColor].find(reads) ?? "#ffffff";
}

/** Fitted nicks with nothing solid behind the light text: they stand on the game and get a dark edge (not on a pill tag
 *  or a skin's own nick plate, which carry their own surface). */
export function chatNickOnGame(shown: CameraChatConfig): boolean {
  return shown.nameFit && shown.nameTag !== "pill" && !chatSkinSurface(shown).ownNick
    && chatTextBackdrop(shown) === null && lightText(shown);
}

/** Frame styles that move (a solid or gradient frame stands still anyway). */
export function chatFrameAnimated(frameStyle: CameraChatConfig["frameStyle"]): boolean {
  return frameStyle !== "none" && frameStyle !== "solid" && frameStyle !== "gradient";
}

/** The look as it is drawn. Pure; applying it twice gives the same result. */
export function chatDisplayConfig(config: CameraChatConfig): CameraChatConfig {
  if (config.effects === "full" && config.backdrop === "theme") return config;
  const shown: CameraChatConfig = { ...config };

  if (shown.backdrop !== "theme") {
    shown.scene = "none";
    shown.panelPattern = "none";
  }
  if (shown.backdrop === "none") {
    shown.panelOpacity = 0;
    shown.frameStyle = "none";
    shown.panelAnimation = "none";
    shown.ambient = "none";
    shown.showBorders = false;
    // Nothing solid behind the text any more (a see-through skin wash or frosted glass counts as nothing): light text
    // gets a strong shadow (an outline when it is only medium light, such as orange or grey), dark text a card in the
    // panel colour (the theme's text was already readable on it), else in a colour it reads on.
    if (chatTextBackdrop(shown) === null) {
      if (lightText(shown)) {
        const light = Math.min(...chatDrawnTextColors(shown).map((color) => contrastRatio(color, "#000000")));
        if (shown.textShadow !== "outline") shown.textShadow = light >= CHAT_SHADOWED_TEXT_CONTRAST ? "strong" : "outline";
        shown.textOpacity = Math.max(shown.textOpacity, 90);
      } else {
        const card = cardForDarkText(shown);
        shown.messageBackground = true;
        if (shown.bubbleShape === "outline" || shown.bubbleShape === "underline" || shown.bubbleShape === "glass") shown.bubbleShape = "rounded";
        shown.bubbleColor = card;
        shown.bubbleOpacity = 90;
      }
    }
  }

  if (shown.effects !== "full") {
    shown.ambient = "none";
    shown.panelAnimation = "none";
    shown.newMessageEffect = "none";
    if (shown.textReveal !== "words") shown.textReveal = "none";
    shown.emoteBurst = false;
    shown.eventConfetti = false;
    if (!GENTLE_ENTRIES.has(shown.animationStyle)) shown.animationStyle = "fade";
    shown.animationDurationMs = Math.min(shown.animationDurationMs, CHAT_GENTLE_MAX_ENTRY_MS);
    if (shown.exitStyle === "slide" || shown.exitStyle === "shrink") shown.exitStyle = "fade";
    if (SCENES_HIDDEN_WHEN_PAUSED.has(shown.scene)) shown.scene = "none";
  }
  if (shown.effects === "still") {
    shown.animateMessages = false;
    shown.exitStyle = "none";
    shown.textReveal = "none";
  }
  return shown;
}

/**
 * What the settings cannot say in fields: frames, nick styles, skin loops and the scene stand still, rows appear at
 * once, and without a background the panel is fully clear. Empty for full + theme. `panel`, `list` and `row` are the
 * renderer's selectors.
 */
export function getChatDisplayCss(config: CameraChatConfig, panel: string, list: string, row: string): string {
  const shown = chatDisplayConfig(config);
  const rules: string[] = [];
  if (shown.effects !== "full") {
    rules.push(
      `${panel}, ${panel}::before, ${panel}::after, ${list}, .chat-mark, .chat-text::after, .chat-name, .chat-live-dot, .chat-combo, .chat-goal-fill, .chat-hype-label { animation: none !important; }`,
      `${row}.chat-event::after { animation: none !important; opacity: 0 !important; }`,
      ".chat-scene, .chat-scene * { animation-play-state: paused !important; }",
      // `*` does not reach pseudo-elements: a scene part drawn in ::before/::after would keep moving.
      ".chat-scene *::before, .chat-scene *::after { animation-play-state: paused !important; }",
    );
  }
  if (shown.effects === "still") {
    rules.push(
      `${row}, ${row}::after, .chat-burst { animation: none !important; }`,
      ".chat-scene, .chat-scene *, .chat-ambient, .chat-goal-fill, .chat-hype-fill, .chat-hype-label { transition: none !important; }",
    );
  }
  if (shown.backdrop === "none") {
    rules.push(
      `${panel} { background: transparent !important; box-shadow: none !important; border-color: transparent !important; -webkit-backdrop-filter: none !important; backdrop-filter: none !important; -webkit-mask: none !important; mask: none !important; }`,
      ".chat-emblem, .chat-divider { display: none !important; }",
    );
    // Light text with nothing solid behind it stands on the game with a shadow; anything else stands on a card (dark
    // text always got one above).
    if (chatTextBackdrop(shown) === null && lightText(shown)) {
      // The dark shadow must win over a skin's own glow on the text (chalkboard, amber terminal, horror). The pinned
      // note, the goal, the hype meter and event rows are text on the game too.
      if (shown.textShadow !== "none") {
        rules.push(`.chat-text, .chat-pinned, .chat-goal-top, .chat-hype, .chat-event-body { text-shadow: ${CHAT_TEXT_SHADOWS[shown.textShadow]} !important; }`);
      }
      // A dark edge under every nick: styled nicks paint their own letters and some skins give plain ones a glow in
      // their own colour (neon, Halloween, amber terminal), which would replace the text shadow.
      rules.push(`.chat-name { ${NICK_EDGE} }`);
    } else {
      // The text stands on a card. A row's own colour (role, first message, channel points, a highlighted word) is a
      // light tint that replaces the card, so without a panel it would sit right on the game: it is laid over the card
      // instead, in the same order of precedence as the renderers use. Event rows and the header boxes get the card too.
      const bare = chatBareCard(shown);
      const card = bare.skin ? bare.color : rgbaCss(bare.color, bare.opacity);
      // :nth-child(n) lifts these rules over a skin's row patterns (classic washes the odd rows), which come earlier.
      const rows = `${row}:nth-child(n)`;
      // A skin that washes the card out (bubbles, sunset...) would leave the dark text on the game: the card wins.
      if (chatForcedCard(shown)) rules.push(`${rows}:not(.chat-event) { ${cardRule(shown, card)} }`);
      rules.push(
        ...tintsOverCard(rows, card, shown),
        `${row}.chat-event { background-color: ${card} !important; }`,
        ...chatEventNamesOnCard(row, bare.color, bare.opacity),
        `.chat-pinned, .chat-goal, .chat-hype { background: ${card} !important; border-radius: 8px; }`,
      );
    }
    // The minimal header title is drawn in its own colour, so it gets a shadow or a card by that colour (the calm skins
    // that lay it on their card already fit its colour there).
    if (shown.headerStyle === "minimal" && !chatSkinSurface(shown).boxesOnCard) {
      const light = contrastRatio(shown.headerColor, "#000000");
      rules.push(light >= CHAT_MIN_CONTRAST
        ? `.chat-header-minimal { text-shadow: ${CHAT_TEXT_SHADOWS[light >= CHAT_SHADOWED_TEXT_CONTRAST ? "strong" : "outline"]} !important; }`
        : `.chat-header-minimal { background: ${rgbaCss(cardForDarkText(shown, [shown.headerColor]), 90)} !important; border-radius: 8px; padding: 3px 8px 4px; }`);
    }
  } else if (chatNickOnGame(shown)) {
    // With a background that leaves light text on the game (see-through skins such as bubbles, a faint panel), "Dopasuj
    // kolory nicków do tła" gives the nicks the same dark edge: no colour reads on every game, an edge does. Old addresses
    // carry no namefit, so they look as before.
    rules.push(`.chat-name { ${NICK_EDGE} }`);
  }
  // Dark text on a light bubble over a dark panel: a highlighted row keeps the bubble under its tint, or the text would
  // not read there. Looks whose highlighted rows read are left as they are.
  if (chatTintKeepsBubble(shown)) {
    rules.push(...tintsOverCard(`${row}:nth-child(n)`, rgbaCss(shown.bubbleColor, shown.bubbleOpacity), shown));
  }
  return rules.join("\n");
}
