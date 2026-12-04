/**
 * The settings check of the chat configurator: common problems (unreadable text, a header that cannot show, events
 * with nothing picked...) each with a one-click fix. Pure functions, shared by the configurator and the tests.
 */
import {
  type CameraChatConfig,
  CHAT_NAME_PALETTES,
  CHAT_NICK_MIN_CONTRAST,
  COMMON_CHAT_BOTS,
  chatCardOverGame,
  chatFontPx,
  blendHexColors,
  contrastRatio,
  hexToRgb,
  resolveChatNameColor,
} from "./camera-chat-settings";
import { CHAT_BOX_TAG_PLATE, FIRST_MESSAGE_COLOR, chatBoxTagPlateDrawn, chatBubbleFilled } from "./chat-decor";
import { CHAT_EVENT_KINDS, POINTS_MESSAGE_COLOR } from "./chat-events";
import { CHAT_ROLE_COLORS, parseChatWordList } from "./chat-message-format";
import { type ChatWashStop, chatSkinHidesShapeLayer, chatSkinRepaintsNick, chatSkinSurface } from "./chat-skins";

export { contrastRatio } from "./camera-chat-settings";

export type ChatSetupIssueId =
  | "contrast"
  | "transparent"
  | "tinyText"
  | "emptyHeader"
  | "noEventKinds"
  | "confettiNoEvents"
  | "shortLifetime"
  | "coverCamera"
  | "soundSilent"
  | "goalDone"
  | "bigEmotes"
  | "bots"
  | "nickContrast";

export type ChatSetupIssue = {
  id: ChatSetupIssueId;
  /** "warn": probably looks or works wrong; "tip": worth a look. */
  level: "warn" | "tip";
  /** Numbers for the message (contrast ratio, seconds...). */
  values?: Record<string, string | number>;
  fix: (config: CameraChatConfig) => CameraChatConfig;
};

/** Below this contrast between text and background the chat is hard to read on stream (WCAG AA). */
export const CHAT_MIN_CONTRAST = 4.5;

/**
 * How a card or panel of some opacity reads, given what lies under it (null: the game). The text check counts anything
 * from 50% as solid (asSolid); nick fitting sees the game through any layer below CHAT_NICK_SOLID_OPACITY (seeThrough).
 */
type Layer = (colors: readonly string[], opacity: number, under: readonly string[] | null) => string[];
const asSolid: Layer = (colors) => [...colors];

/** Only a fully opaque card or panel hides the game for nick fitting: even 10% of a dark game shows through a light card. */
export const CHAT_NICK_SOLID_OPACITY = 100;
/** The game under a see-through layer, from its darkest to its brightest. */
const GAME = ["#000000", "#ffffff"] as const;

const blendHex = blendHexColors;

/** A gradient wash as one colour and opacity: its stops averaged (by how much each one covers). */
function meanWash(stops: readonly ChatWashStop[]): ChatWashStop | null {
  const cover = stops.reduce((sum, [, alpha]) => sum + alpha, 0);
  if (!cover) return null;
  const rgb = [0, 1, 2].map((i) => Math.round(stops.reduce((sum, [color, alpha]) => sum + hexToRgb(color)[i]! * alpha, 0) / cover));
  return [`#${rgb.map((channel) => channel.toString(16).padStart(2, "0")).join("")}`, cover / stops.length];
}

const seeThrough: Layer = (colors, opacity, under) => opacity >= CHAT_NICK_SOLID_OPACITY
  ? [...colors]
  : [...new Set(colors.flatMap((color) => (under ?? GAME).map((back) => blendHex(color, opacity / 100, back))))];

/** The bubble the settings describe as a card behind the text, or null (none, too see-through, or frosted glass). */
function settingsCard(config: CameraChatConfig, under: readonly string[] | null = null, layer: Layer = asSolid): string[] | null {
  // Comic bubbles and sticky notes are always a solid card in the bubble colour; frosted glass is a white haze.
  if (config.bubbleShape === "comic" || config.bubbleShape === "sticky") return [config.bubbleColor];
  if (config.bubbleShape === "glass") return null;
  // A skewed bubble is drawn only in the shape layer, which some skins hide (halloween, music): then there is none.
  if (config.bubbleShape === "skew" && chatSkinHidesShapeLayer(config)) return null;
  return chatBubbleFilled(config) && config.bubbleOpacity >= 50 ? layer([config.bubbleColor], config.bubbleOpacity, under) : null;
}

function drawnPanel(config: CameraChatConfig, layer: Layer = asSolid): string[] | null {
  const surface = chatSkinSurface(config);
  if (config.backdrop === "none" || surface.panel === "clear") return null;
  if (surface.panel) return [...surface.panel];
  if (config.panelOpacity < 50) return null;
  return layer(config.panelGradient ? [config.panelColor, config.panelColor2] : [config.panelColor], config.panelOpacity, null);
}

/** `washes`: count a see-through skin wash over the panel (the nicks do; the text check judges the panel itself). */
function drawnBehindText(config: CameraChatConfig, layer: Layer, washes: boolean): string[] | null {
  const surface = chatSkinSurface(config);
  const panel = drawnPanel(config, layer);
  const card = settingsCard(config, panel, layer);
  if (surface.card === "bubble") return config.bubbleOpacity >= 50 ? layer([config.bubbleColor], config.bubbleOpacity, panel) : panel;
  if (surface.card === "clear") {
    // The wash tints the panel under the rows (over the game it is see-through: nothing solid). A gradient wash counts
    // as its average over the row, where the text runs.
    const wash = washes && surface.wash ? meanWash(surface.wash) : null;
    const rows = panel && wash ? [...new Set(panel.map((color) => blendHex(wash[0], wash[1], color)))] : panel;
    // Classic washes the odd rows only: the even ones keep the bubble.
    if (!surface.cardAndBubble || !card) return rows;
    return rows ? [...card, ...rows] : null;
  }
  if (surface.card) {
    if (!surface.cardAndBubble) return [...surface.card];
    // Corkboard: every third note is the bubble; with no bubble those rows stand on the panel.
    const rest = card ?? panel;
    return rest ? [...surface.card, ...rest] : null;
  }
  return card ?? panel;
}

/**
 * The colours behind the message text as drawn, or null when the game shows through. A theme skin may paint its own
 * card or panel over what the settings say (chatSkinSurface), so the check, its fix and "Bez tła" judge what is seen.
 * This is the look before "Bez tła" lays a card under dark text on a washed skin (chatForcedCard).
 */
export function chatTextBackdrop(config: CameraChatConfig): string[] | null {
  return drawnBehindText(config, asSolid, false);
}

/** The colours the message text is drawn in: the setting, unless the skin paints the text its own colours. */
export function chatDrawnTextColors(config: CameraChatConfig): string[] {
  return [...(chatSkinSurface(config).text ?? [config.textColor])];
}

/** Light enough to read on black (the game under "Bez tła"): such text gets a shadow there, darker text a card. */
export function chatTextIsLight(config: CameraChatConfig): boolean {
  return Math.min(...chatDrawnTextColors(config).map((color) => contrastRatio(color, "#000000"))) >= CHAT_MIN_CONTRAST;
}

/**
 * The card "Bez tła" lays under dark text on a skin that only washes its rows (chatDisplayConfig picks its colour and
 * getChatDisplayCss draws it), for the drawn look; null otherwise.
 */
export function chatForcedCard(shown: CameraChatConfig): string[] | null {
  return shown.backdrop === "none" && chatSkinSurface(shown).card === "clear" && !chatTextIsLight(shown) ? [shown.bubbleColor] : null;
}

/**
 * What is drawn right behind the nick: the card or the panel, with the game showing through a see-through one (from
 * black to white) and a box tag's dark plate on top; null on the game or on a label of its own (pill tag, a skin's label).
 */
export function chatNickSurface(config: CameraChatConfig): string[] | null {
  return nickSurface(config, seeThrough);
}

function nickSurface(config: CameraChatConfig, layer: Layer): string[] | null {
  const surface = chatSkinSurface(config);
  if (config.nameTag === "pill" || surface.ownNick) return null;
  const forced = chatForcedCard(config);
  const solid = config.bubbleShape === "comic" || config.bubbleShape === "sticky";
  return plated(config, drawnBehindText(config, layer, true) ?? (forced && layer(forced, solid ? 100 : config.bubbleOpacity, null)));
}

/** A box tag lays its dark plate under plain and glowing nicks, unless the skin clears it. */
function plated(config: CameraChatConfig, behind: string[] | null): string[] | null {
  if (!behind || !chatBoxTagPlateDrawn(config) || chatSkinSurface(config).bareNick) return behind;
  return [...new Set(behind.map((color) => blendHex("#000000", CHAT_BOX_TAG_PLATE, color)))];
}

/**
 * The card "Bez tła" draws where the text needs one (chat-display.ts): under the rows' tints, the event rows and the
 * header boxes. A skin's own card is opaque; else the bubble colour at its opacity (comic bubbles and sticky notes are
 * solid).
 */
export function chatBareCard(config: CameraChatConfig): { color: string; opacity: number; skin: boolean } {
  const surface = chatSkinSurface(config);
  if (typeof surface.card === "object" && !surface.cardAndBubble) {
    return { color: surface.card[0]!, opacity: 100, skin: true };
  }
  const solid = config.bubbleShape === "comic" || config.bubbleShape === "sticky";
  return { color: config.bubbleColor, opacity: solid ? 100 : config.bubbleOpacity, skin: false };
}

/** The highlighted rows' tints that are on, as every renderer draws them: 14% role, first, points; 18% highlight. */
function rowTints(config: CameraChatConfig): ChatWashStop[] {
  return [
    ...(config.roleHighlight ? Object.values(CHAT_ROLE_COLORS).map((color): ChatWashStop => [color, 0.14]) : []),
    ...(config.firstTimeHighlight ? [[FIRST_MESSAGE_COLOR, 0.14] as const] : []),
    ...(config.pointsHighlight ? [[POINTS_MESSAGE_COLOR, 0.14] as const] : []),
    ...(parseChatWordList(config.highlightWords).length ? [[config.highlightColor, 0.18] as const] : []),
  ];
}

/** `base` under any of the row tints that are on. */
function underTints(config: CameraChatConfig, base: readonly string[]): string[] {
  const tints = rowTints(config);
  if (!tints.length) return [...base];
  return [...new Set(base.flatMap((under) => tints.map(([tint, alpha]) => blendHex(tint, alpha, under))))];
}

/** Below this the text of a highlighted row does not read at all (WCAG for large text). */
const CHAT_TINT_UNREADABLE = 3;

/** The panel over one game colour as the renderers draw it: at its own opacity, however faint. */
function panelOverGame(config: CameraChatConfig, game: string): string[] {
  const surface = chatSkinSurface(config);
  if (config.backdrop === "none" || surface.panel === "clear") return [game];
  if (surface.panel) return [...surface.panel];
  const colors = config.panelGradient ? [config.panelColor, config.panelColor2] : [config.panelColor];
  return seeThrough(colors, config.panelOpacity, [game]);
}

/** The bubble over the panel over one game colour. */
function bubbleOverGame(config: CameraChatConfig, game: string): string[] {
  return seeThrough([config.bubbleColor], config.bubbleOpacity, panelOverGame(config, game));
}

/**
 * A highlighted row's tint replaces the bubble, so the text stands on the panel or the game. Where it would not read
 * there but does on the bubble (dark text on a light bubble over a dark panel), the row keeps its bubble under the tint
 * (getChatDisplayCss). Judged over a black and over a white game apart, with the panel as drawn: the bubble has to lift
 * the worst of them and may not make either worse, unless the text still reads there. Every look whose highlighted
 * rows read on both stays as it was.
 */
export function chatTintKeepsBubble(config: CameraChatConfig): boolean {
  if (config.backdrop === "none" || !rowTints(config).length) return false;
  const shape = config.bubbleShape;
  if (chatSkinSurface(config).card !== undefined || shape === "comic" || shape === "sticky" || shape === "glass") return false;
  if (!settingsCard(config)) return false;
  const texts = chatDrawnTextColors(config);
  const worst = (behind: readonly string[]) =>
    Math.min(...texts.flatMap((text) => underTints(config, behind).map((back) => contrastRatio(text, back))));
  const games = GAME.map((game) => ({ bare: worst(panelOverGame(config, game)), kept: worst(bubbleOverGame(config, game)) }));
  const bare = Math.min(...games.map((on) => on.bare));
  return bare < CHAT_TINT_UNREADABLE && Math.min(...games.map((on) => on.kept)) > bare
    && games.every((on) => on.kept >= Math.min(on.bare, CHAT_TINT_UNREADABLE));
}

/**
 * What the nick fits on a highlighted row (a highlighted word, channel points, a first message, a role) in every
 * renderer. Such a row swaps the bubble for a faint tint over the panel, so the nick stands on the tinted panel (or on
 * the game). Comic bubbles, sticky notes, frosted glass and a skin's own card or wash are drawn over that tint, so
 * there it is the same as on any row; classic keeps its wash on the odd rows but loses the bubble, and corkboard's
 * notes stay. "Bez tła" lays the tint over the card it draws, whatever the skin's own row pattern would be (there it
 * covers corkboard's notes).
 */
export function chatTintedNickBackdrop(config: CameraChatConfig): string[] | null {
  if (!config.nameFit) return null;
  const surface = chatSkinSurface(config);
  if (config.nameTag === "pill" || surface.ownNick) return null;
  if (config.backdrop === "none") {
    // Light text with nothing solid behind it stands on the game (with a dark edge), tinted or not.
    if (chatTextBackdrop(config) === null && chatTextIsLight(config)) return null;
    const card = chatBareCard(config);
    return plated(config, underTints(config, chatCardOverGame(card.color, card.opacity)));
  }
  // Comic bubbles, sticky notes, frosted glass and a skin card or wash are drawn !important, over the row tint.
  const keepsCard = config.bubbleShape === "comic" || config.bubbleShape === "sticky" || config.bubbleShape === "glass"
    || (surface.card !== undefined && !surface.cardAndBubble);
  if (keepsCard) return chatNickBackdrop(config);
  // Dark text that would not read without the bubble keeps it under the tint.
  if (chatTintKeepsBubble(config)) {
    return plated(config, underTints(config, [...new Set(GAME.flatMap((game) => bubbleOverGame(config, game)))]));
  }
  const base = drawnBehindText({ ...config, messageBackground: false }, seeThrough, true);
  if (!base) return null;
  // Classic's odd rows and corkboard's notes keep what they draw (!important); the other rows show the tint.
  return plated(config, [...new Set([...(surface.cardAndBubble ? base : []), ...underTints(config, base)])]);
}

/** What the nick colours fit (resolveChatNameColor) in every renderer: null unless "Dopasuj do tła" is on. */
export function chatNickBackdrop(config: CameraChatConfig): string[] | null {
  return config.nameFit ? chatNickSurface(config) : null;
}

/** Twitch's own default nick colours: what viewers' colours mostly are. */
const SAMPLE_VIEWER_COLORS = [
  "#ff0000", "#0000ff", "#008000", "#b22222", "#ff7f50", "#9acd32", "#ff4500", "#2e8b57",
  "#daa520", "#d2691e", "#5f9ea0", "#1e90ff", "#ff69b4", "#8a2be2", "#00ff7f",
];

/** Nick colours as they are drawn without fitting: one colour, the palette, or sample viewer colours. */
function sampleNickColors(config: CameraChatConfig): string[] {
  if (config.nameColorMode === "single") return [config.nameColor];
  if (config.nameColorMode === "palette") return [...CHAT_NAME_PALETTES[config.namePalette]];
  return SAMPLE_VIEWER_COLORS.map((color) => resolveChatNameColor({ name: "", color }, config));
}

/**
 * Behind text a skin paints in its own colours: the card when the text stands on the bubble, else the panel, in black
 * or white, whichever reads better with those colours.
 */
function repaintBehindText(
  current: CameraChatConfig,
  texts: readonly string[],
  drawn: (config: CameraChatConfig) => CameraChatConfig,
): CameraChatConfig {
  const color = Math.min(...texts.map((text) => contrastRatio(text, "#000000")))
    >= Math.min(...texts.map((text) => contrastRatio(text, "#ffffff"))) ? "#000000" : "#ffffff";
  const shown = drawn(current);
  const surface = chatSkinSurface(shown);
  const onBubble = surface.card === "bubble" ? shown.bubbleOpacity >= 50 : !surface.card && settingsCard(shown) !== null;
  return onBubble ? { ...current, bubbleColor: color } : { ...current, panelColor: color, panelColor2: color };
}

/** White or near-black, whichever reads better on the backdrop. */
function readableTextColor(backdrop: readonly string[]): string {
  const white = Math.min(...backdrop.map((color) => contrastRatio("#ffffff", color)));
  const black = Math.min(...backdrop.map((color) => contrastRatio("#111827", color)));
  return white >= black ? "#ffffff" : "#111827";
}

/**
 * `drawn` turns the saved settings into the look as it is drawn (the configurator passes chatDisplayConfig, so "Efekty"
 * and "Tło czatu" count); the problems are found on the drawn look and the fixes change the saved settings.
 */
export function checkChatSetup(
  saved: CameraChatConfig,
  liveTitle: string,
  drawn: (config: CameraChatConfig) => CameraChatConfig = (config) => config,
): ChatSetupIssue[] {
  const issues: ChatSetupIssue[] = [];
  const config = drawn(saved);
  const behindText = (look: CameraChatConfig) => chatTextBackdrop(look) ?? chatForcedCard(look);
  const backdrop = behindText(config);
  if (backdrop) {
    const texts = chatDrawnTextColors(config);
    const ratio = Math.min(...texts.flatMap((text) => backdrop.map((color) => contrastRatio(text, color))));
    if (ratio < CHAT_MIN_CONTRAST || config.textOpacity < 60) {
      issues.push({
        id: "contrast",
        level: "warn",
        values: { ratio: ratio.toFixed(1) },
        fix: (current) => {
          // A skin that paints the text its own colours keeps them: what is behind the text changes instead.
          const forced = chatSkinSurface(current).text;
          if (forced) return repaintBehindText({ ...current, textOpacity: Math.max(current.textOpacity, 90) }, forced, drawn);
          // The better of white and near-black on what is drawn behind the text now; the other one when the better one
          // changes what is drawn and still fails (with no background, light text loses the card and gets a shadow).
          const best = readableTextColor(behindText(drawn(current)) ?? backdrop);
          const candidates = best === "#ffffff" ? ["#ffffff", "#111827"] : ["#111827", "#ffffff"];
          const withText = (textColor: string) => ({ ...current, textColor, textOpacity: Math.max(current.textOpacity, 90) });
          const readable = candidates.find((textColor) => {
            const behind = behindText(drawn(withText(textColor)));
            return !behind || Math.min(...behind.map((color) => contrastRatio(textColor, color))) >= CHAT_MIN_CONTRAST;
          });
          return withText(readable ?? best);
        },
      });
    }
  } else if (config.textShadow === "none") {
    issues.push({ id: "transparent", level: "warn", fix: (current) => ({ ...current, textShadow: "outline" }) });
  }
  // Nicks on a card or panel they barely stand out from (light viewer colours on a light card, a theme's nick colour on
  // its own bubble): a quarter of them or more below the nick contrast. Not when the skin already paints them in the
  // text colour, nor rainbow nicks (their colours are fixed, fitting would not change them). Like the text, judged on
  // the card itself: the game showing through a see-through one is left to the fitting.
  const nickBehind = nickSurface(config, asSolid);
  if (!config.nameFit && nickBehind && config.nameStyle !== "rainbow" && !chatSkinRepaintsNick(config)) {
    const colors = sampleNickColors(config);
    const weak = colors.filter((color) => Math.min(...nickBehind.map((back) => contrastRatio(color, back))) < CHAT_NICK_MIN_CONTRAST);
    if (weak.length * 4 >= colors.length) {
      issues.push({ id: "nickContrast", level: "warn", fix: (current) => ({ ...current, nameFit: true }) });
    }
  }
  const fontPx = chatFontPx(config);
  if (fontPx < 12) {
    issues.push({ id: "tinyText", level: "warn", values: { px: fontPx }, fix: (current) => ({ ...current, fontSize: "custom", fontSizePx: 16 }) });
  }
  if (config.headerStyle !== "none" && !config.headerText.trim() && !config.headerLive) {
    issues.push({ id: "emptyHeader", level: "warn", fix: (current) => ({ ...current, headerText: liveTitle, headerLive: true }) });
  }
  if (config.streamEvents && !config.eventKinds.length) {
    issues.push({ id: "noEventKinds", level: "warn", fix: (current) => ({ ...current, eventKinds: [...CHAT_EVENT_KINDS] }) });
  }
  if (config.eventConfetti && !config.streamEvents) {
    issues.push({
      id: "confettiNoEvents",
      level: "warn",
      fix: (current) => ({ ...current, streamEvents: true, eventKinds: current.eventKinds.length ? current.eventKinds : [...CHAT_EVENT_KINDS] }),
    });
  }
  if (config.messageLifetime > 0 && config.messageLifetime < 6) {
    issues.push({ id: "shortLifetime", level: "warn", values: { n: config.messageLifetime }, fix: (current) => ({ ...current, messageLifetime: 15 }) });
  }
  if (config.sound !== "none" && config.soundVolume === 0) {
    issues.push({ id: "soundSilent", level: "warn", fix: (current) => ({ ...current, soundVolume: 50 }) });
  }
  if (config.goalKind !== "none" && config.goalStart >= config.goalTarget) {
    issues.push({
      id: "goalDone",
      level: "warn",
      values: { start: config.goalStart, target: config.goalTarget },
      fix: (current) => ({ ...current, goalTarget: Math.min(1_000_000, Math.max(current.goalStart + 1, current.goalStart * 2)) }),
    });
  }
  // Emotes larger than the text line make rows uneven (the old default: 140% and doubled emote-only messages).
  if (config.showEmotes && (config.emoteScale > 120 || config.emoteOnlyLarge)) {
    issues.push({ id: "bigEmotes", level: "tip", fix: (current) => ({ ...current, emoteScale: 100, emoteOnlyLarge: false }) });
  }
  if (config.layout === "overlay" && config.chatWidth >= 50 && config.messageLifetime === 0) {
    issues.push({ id: "coverCamera", level: "tip", fix: (current) => ({ ...current, messageLifetime: 30 }) });
  }
  if (!config.ignoredUsers.trim()) {
    issues.push({ id: "bots", level: "tip", fix: (current) => ({ ...current, ignoredUsers: COMMON_CHAT_BOTS.join(", ") }) });
  }
  return issues;
}

/** Every fix, one after another. */
export function fixAllChatIssues(config: CameraChatConfig, issues: readonly ChatSetupIssue[]): CameraChatConfig {
  return issues.reduce((current, issue) => issue.fix(current), config);
}
