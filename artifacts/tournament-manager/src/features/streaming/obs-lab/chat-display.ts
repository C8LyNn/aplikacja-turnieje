/**
 * Toning a chat look down when it is drawn: "Efekty" (full / gentle / still) and "Tło czatu" (theme / plain / none)
 * work on top of any theme or own setup. The saved settings stay as the streamer picked them; the preview, the OBS page
 * and the exported StreamElements widget all draw `chatDisplayConfig(config)` and add `getChatDisplayCss`, so the three
 * look the same. With full + theme nothing changes: the same object comes back and the CSS is empty.
 */
import { type CameraChatConfig, CHAT_TEXT_SHADOWS, rgbaCss } from "./camera-chat-settings";
import { FIRST_MESSAGE_COLOR } from "./chat-decor";
import { POINTS_MESSAGE_COLOR } from "./chat-events";
import { CHAT_ROLE_COLORS } from "./chat-message-format";
import type { ChatSceneId } from "./chat-scenes";
import { CHAT_MIN_CONTRAST, chatTextBackdrop, contrastRatio } from "./chat-setup-check";

/** Entries that only slide or fade in; the livelier ones become a fade when effects are toned down. */
const GENTLE_ENTRIES: ReadonlySet<string> = new Set(["rise", "fade", "slide", "wipe"]);
/** Longest entry when effects are toned down. */
export const CHAT_GENTLE_MAX_ENTRY_MS = 450;
/** Without a background, text lighter than this (contrast with black) keeps a soft-edged shadow; mid-tones get an outline. */
export const CHAT_SHADOWED_TEXT_CONTRAST = 9;
/** Without a background, a dark edge under nick styles that paint their own letters (glow, gradient, rainbow, shimmer). */
const NICK_EDGE = "filter: drop-shadow(0 1px 1px rgba(0,0,0,.95)) drop-shadow(0 0 2px rgba(0,0,0,.85)) !important;";
/** Scenes that do not read well as a still picture are left out when they would stand still. */
export const SCENES_HIDDEN_WHEN_PAUSED: ReadonlySet<ChatSceneId> = new Set<ChatSceneId>();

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
    // Nothing solid behind the text any more: light text gets a strong shadow (an outline when it is only medium light,
    // such as orange or grey), dark text a card in the panel colour (the theme's text was already readable on it).
    if (chatTextBackdrop(shown) === null) {
      const light = contrastRatio(shown.textColor, "#000000");
      if (light >= CHAT_MIN_CONTRAST) {
        if (shown.textShadow !== "outline") shown.textShadow = light >= CHAT_SHADOWED_TEXT_CONTRAST ? "strong" : "outline";
        shown.textOpacity = Math.max(shown.textOpacity, 90);
      } else {
        shown.messageBackground = true;
        if (shown.bubbleShape === "outline" || shown.bubbleShape === "underline") shown.bubbleShape = "rounded";
        shown.bubbleColor = shown.panelColor;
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
    if (chatTextBackdrop(shown) === null) {
      // The dark shadow must win over a skin's own glow on the text (chalkboard, amber terminal, horror). The pinned
      // note, the goal, the hype meter and event rows are text on the game too.
      if (shown.textShadow !== "none") {
        rules.push(`.chat-text, .chat-pinned, .chat-goal-top, .chat-hype, .chat-event-body { text-shadow: ${CHAT_TEXT_SHADOWS[shown.textShadow]} !important; }`);
      }
      // Plain nicks take the text shadow; styled ones paint their own letters, so they get a dark edge over the game.
      if (shown.nameStyle !== "plain") rules.push(`.chat-name { ${NICK_EDGE} }`);
    } else {
      // The text stands on a card. A row's own colour (role, first message, channel points, a highlighted word) is a
      // light tint that replaces the card, so without a panel it would sit right on the game: it is laid over the card
      // instead, in the same order of precedence as the renderers use. Event rows and the header boxes get the card too.
      const solid = shown.bubbleShape === "comic" || shown.bubbleShape === "sticky";
      const card = rgbaCss(shown.bubbleColor, solid ? 100 : shown.bubbleOpacity);
      const over = (tint: string) => `background: linear-gradient(${tint}, ${tint}), ${card} !important; --chat-bubble: ${card} !important;`;
      rules.push(
        ...Object.entries(CHAT_ROLE_COLORS).map(([role, color]) => `${row}[data-role="${role}"] { ${over(rgbaCss(color, 14))} }`),
        `${row}[data-first="1"] { ${over(rgbaCss(FIRST_MESSAGE_COLOR, 14))} }`,
        `${row}[data-points="1"] { ${over(rgbaCss(POINTS_MESSAGE_COLOR, 14))} }`,
        `${row}[data-highlight="1"] { ${over(rgbaCss(shown.highlightColor, 18))} }`,
        `${row}.chat-event { background-color: ${card} !important; }`,
        `.chat-pinned, .chat-goal, .chat-hype { background: ${card} !important; border-radius: 8px; }`,
      );
    }
  }
  return rules.join("\n");
}
