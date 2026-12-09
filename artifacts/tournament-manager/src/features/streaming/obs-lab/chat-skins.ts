/**
 * Theme skins: a bespoke look for every theme that no other theme shares — the shape of its rows (bevelled, pointed,
 * cup, blob, capsule, leaf), its borders (brass plate, candy cane, gilded double line), its type (drop caps, small caps,
 * spacing) and signature details (a blinking cursor, coloured notes, a zigzag). Pure CSS on the panel, the message rows
 * (event rows keep their own look), `.chat-name`, `.chat-text` and `.chat-mark`, so the preview, the OBS page and the
 * exported StreamElements widget draw the same skin. !important wins over the rows' inline colours.
 */
import { type CameraChatConfig, chatCardOverGame, chatFontPx, chatLineHeightPx, chatPanelBackground, fitChatNickColor } from "./camera-chat-settings";
import { chatEventNamesOnCard } from "./chat-events";

type SkinContext = {
  panel: string;
  /** A message row (not an event row). */
  card: string;
  /** Any row, event rows included. */
  row: string;
  config: CameraChatConfig;
};

type Skin = (context: SkinContext) => string[];

const cut = (size: number) =>
  `polygon(${size}px 0, 100% 0, 100% calc(100% - ${size}px), calc(100% - ${size}px) 100%, 0 100%, 0 ${size}px)`;

/** A border painted by a gradient (candy cane, rainbow) around a solid card. */
const paintedBorder = (card: string, fill: string, paint: string, width: number, radius: number) =>
  `${card} { border: ${width}px solid transparent !important; border-radius: ${radius}px !important; background: linear-gradient(${fill}, ${fill}) padding-box, ${paint} border-box !important; box-shadow: none !important; }`;

const hideShapeLayer = (card: string) => `${card}::before { display: none !important; }`;

/** #rrggbb at an opacity (0-100) as 8-digit hex: the card or paper a skin paints follows the look's own colours. */
const fill = (hex: string, opacity: number) => `${hex}${Math.round(Math.max(0, Math.min(100, opacity)) * 2.55).toString(16).padStart(2, "0")}`;

const channel = (hex: string, at: number) => {
  const share = parseInt(hex.slice(at, at + 2), 16) / 255;
  return share <= 0.03928 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
};
const luminance = (hex: string) => 0.2126 * channel(hex, 1) + 0.7152 * channel(hex, 3) + 0.0722 * channel(hex, 5);
const contrast = (a: string, b: string) => {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (light + 0.05) / (dark + 0.05);
};

/** Skins that paint the card or paper the nick stands on in a settings colour (the bubble, or the panel in airmail). */
const NICK_ON_SKINS: Readonly<Record<string, "bubbleColor" | "panelColor">> = {
  subtitles: "bubbleColor", killfeed: "bubbleColor", texting: "bubbleColor", ticket: "bubbleColor", sketch: "bubbleColor",
  airmail: "panelColor",
};

/**
 * A one-colour nick that would vanish on the card or paper the skin paints (after a colour theme) takes the text colour.
 * With "Dopasuj do tła" the renderers already fit the nick colour to the card, keeping its hue. The settings check
 * reads this too: such a nick is drawn in the text colour, so it does not count as a weak nick.
 */
export function chatSkinRepaintsNick(config: CameraChatConfig): boolean {
  const behind = NICK_ON_SKINS[config.skin];
  if (!behind || config.nameColorMode !== "single" || contrast(config.nameColor, config[behind]) >= 3) return false;
  // "Dopasuj do tła" takes over only where it reaches the card or paper (from 50%, like the nick surface).
  const fitted = config.nameFit && (behind === "bubbleColor"
    ? config.bubbleOpacity >= 50
    : config.backdrop !== "none" && config.panelOpacity >= 50);
  return !fitted;
}
const nickOn = (config: CameraChatConfig) =>
  chatSkinRepaintsNick(config)
    ? [`.chat-name { color: ${config.textColor} !important; -webkit-text-fill-color: ${config.textColor} !important; }`]
    : [];

/** Nick tags that draw their own marks before or after the nick; a skin's glyph there would replace one of them. */
const tagUses = (config: CameraChatConfig, side: "before" | "after") =>
  config.nameTag === "bracket" || (side === "before" && config.nameTag === "prompt");

/**
 * Looks with no panel and dark text: event rows and the header boxes (pinned note, goal, hype meter, a minimal title)
 * stand on the card too, or their dark text would sit right on the game. The title and the event names keep their own
 * colours, fitted to the card as it is drawn (below 100% the game shows through it) so they read on it.
 */
const boxesOnCard = (row: string, config: CameraChatConfig) => {
  const color = fill(config.bubbleColor, config.bubbleOpacity);
  const seen = chatCardOverGame(config.bubbleColor, config.bubbleOpacity);
  return [
    `${row}.chat-event { background-color: ${color} !important; }`,
    ...chatEventNamesOnCard(row, config.bubbleColor, config.bubbleOpacity),
    `.chat-pinned, .chat-goal, .chat-hype { background: ${color} !important; border-radius: 8px; }`,
    `.chat-header-minimal { background: ${color} !important; border-radius: 8px; padding: 3px 8px 4px; color: ${fitChatNickColor(config.headerColor, seen)} !important; }`,
  ];
};

/** Ticket notches: a half circle cut out of each side of the card. */
const ticketNotches =
  "radial-gradient(circle 7px at 0 50%, #0000 96%, #000) 0 0 / 51% 100% no-repeat, radial-gradient(circle 7px at 100% 50%, #0000 96%, #000) 100% 0 / 51% 100% no-repeat";
/** Receipt: the torn zigzag bottom edge of a till slip. */
const receiptZigzag = "conic-gradient(from -45deg at bottom, #0000, #000 1deg 89deg, #0000 90deg) 50% / 14px 100%";

/** The holiday looks draw a whole picture behind the chat; their faint corner emblem would sit on the art. */
const HOLIDAY_SCENE_EMBLEM = ".chat-emblem { display: none !important; }";
/** Hidden only while a scene is drawn: with the plain background (or no scene) the emblem stays, as in other looks. */
const holidaySceneEmblem = (config: CameraChatConfig): string[] => (config.scene !== "none" ? [HOLIDAY_SCENE_EMBLEM] : []);

const SKINS = {
  // --- Classic -----------------------------------------------------------------------------------------------------
  glass: ({ panel }) => [
    `${panel} { -webkit-backdrop-filter: blur(10px) saturate(140%); backdrop-filter: blur(10px) saturate(140%); box-shadow: inset 0 1px 0 rgba(255,255,255,.25), 0 10px 30px rgba(0,0,0,.35); }`,
    `.chat-name { letter-spacing: .02em; }`,
  ],
  minimal: ({ card }) => [
    `.chat-name { text-transform: lowercase; font-weight: 600 !important; opacity: .92; }`,
    `${card} { padding-left: 2px !important; padding-right: 2px !important; }`,
  ],
  compact: ({ panel, card }) => [
    `${panel} { border-radius: 10px !important; box-shadow: 0 8px 24px rgba(0,0,0,.45); }`,
    `${card} { padding-top: 2px !important; padding-bottom: 2px !important; font-size: .95em; }`,
  ],
  classic: ({ card }) => [
    `${card}:nth-child(odd) { background: rgba(255,255,255,.04) !important; }`,
    `.chat-name { font-weight: 800 !important; }`,
  ],
  light: ({ panel, card }) => [
    `${panel} { background: #eef2f7 !important; }`,
    `${card} { background: #ffffff !important; border-radius: 10px !important; box-shadow: 0 1px 3px rgba(15,23,42,.14) !important; }`,
  ],
  clear: ({ panel }) => [
    `${panel} { background: transparent !important; }`,
    `.chat-name { text-shadow: 0 0 2px #000, 0 0 2px #000, 0 0 3px #000 !important; }`,
    `.chat-text { -webkit-text-stroke: .35px rgba(0,0,0,.85); }`,
  ],
  paper: ({ panel }) => [
    `${panel} { border-left: 3px double #ef4444 !important; }`,
    `.chat-name { background: linear-gradient(transparent 60%, rgba(250,204,21,.6) 60%); padding: 0 2px; }`,
  ],
  noir: ({ panel, card }) => [
    `${panel} { box-shadow: inset 0 0 70px rgba(0,0,0,.9); }`,
    `${card} { filter: grayscale(1); }`,
    `.chat-name { font-variant: small-caps; letter-spacing: .08em; }`,
    `.chat-text { font-style: italic; }`,
  ],
  gold: ({ card }) => [
    `${card} { border: 1px solid rgba(251,191,36,.4) !important; border-radius: 2px !important; box-shadow: inset 0 0 0 2px rgba(0,0,0,.55), inset 0 0 0 3px rgba(251,191,36,.22) !important; }`,
    `.chat-name { letter-spacing: .12em; text-transform: uppercase; font-size: .85em; }`,
  ],
  chalkboard: ({ panel }) => [
    `${panel} { box-shadow: inset 0 0 45px rgba(0,0,0,.6); }`,
    `.chat-text { text-shadow: 0 0 1px rgba(255,255,255,.65), 1px 1px 0 rgba(255,255,255,.08); }`,
    `.chat-name { text-decoration: underline wavy !important; text-underline-offset: 4px; }`,
  ],
  blueprint: ({ card }) => [
    `${card} { border: 1px dashed rgba(191,219,254,.55) !important; border-radius: 0 !important; background: rgba(255,255,255,.03) !important; }`,
    `.chat-name { font-family: Consolas, "Courier New", monospace; letter-spacing: .15em; font-size: .78em; }`,
  ],
  newspaper: () => [
    `.chat-text { text-align: justify; hyphens: auto; }`,
    `.chat-text::first-letter { float: left; margin: 2px 2px 0 0; font-size: 2.1em; line-height: .85; font-weight: 700; }`,
  ],
  corkboard: ({ card }) => [
    `${card}:nth-child(3n+2) { background: #bbf7d0 !important; }`,
    `${card}:nth-child(3n) { background: #fbcfe8 !important; }`,
    `.chat-name { font-weight: 700; }`,
  ],
  // --- Neon and games ----------------------------------------------------------------------------------------------
  neon: ({ card, config }) => [
    `${card} { border: 1px solid ${config.frameColor}77 !important; box-shadow: 0 0 10px ${config.frameColor}55, inset 0 0 10px ${config.frameColor}33 !important; }`,
    `.chat-name { text-shadow: 0 0 4px currentColor, 0 0 12px currentColor, 0 0 22px currentColor !important; }`,
  ],
  esport: ({ panel, card, config }) => [
    `${panel} { box-shadow: inset 0 3px 0 ${config.frameColor}; }`,
    `${card} { clip-path: polygon(10px 0, 100% 0, calc(100% - 10px) 100%, 0 100%); padding-left: 14px !important; border-left: 4px solid ${config.frameColor} !important; }`,
  ],
  rainbow: ({ card }) => [
    hideShapeLayer(card),
    paintedBorder(card, "#11111c", "linear-gradient(90deg, #f43f5e, #f59e0b, #84cc16, #06b6d4, #8b5cf6)", 2, 4),
  ],
  terminal: ({ panel, card }) => [
    `${panel} { border-radius: 18px / 42px !important; box-shadow: inset 0 0 50px rgba(34,197,94,.16); }`,
    `.chat-text { font-family: Consolas, "Courier New", monospace !important; }`,
    `${card}:last-child .chat-text::after { content: "\\2588"; margin-left: 3px; color: #22c55e; animation: chat-skin-blink 1s steps(1) infinite; }`,
    `@keyframes chat-skin-blink { 50% { opacity: 0; } }`,
  ],
  cyberpunk: ({ card }) => [
    `${card} { clip-path: ${cut(10)}; background: linear-gradient(90deg, #fcee0a 0 calc(100% - 26px), #00e5ff calc(100% - 26px) calc(100% - 22px), #fcee0a calc(100% - 22px)) !important; border: none !important; box-shadow: inset 4px 0 0 #b3002d !important; }`,
    `.chat-name { text-shadow: 1px 0 rgba(255,42,109,.55), -1px 0 rgba(0,229,255,.55) !important; letter-spacing: .08em; }`,
    `.chat-text { font-weight: 600; }`,
    // Nicks as black labels with yellow type, like the plates of a futuristic HUD.
    `.chat-name { background: #0a0a0a !important; border-color: #0a0a0a !important; color: #fcee0a !important; -webkit-text-fill-color: #fcee0a; }`,
  ],
  synthwave: ({ card }) => [
    `${card} { background: linear-gradient(180deg, rgba(244,114,182,.2), rgba(34,211,238,.06)) !important; border-radius: 0 !important; border-bottom: 2px solid #f472b6 !important; }`,
    `.chat-name { font-style: italic; text-shadow: 0 0 8px #f472b6, 2px 2px 0 #2e1065 !important; }`,
  ],
  retro: ({ panel }) => [
    `${panel} { border-radius: 0 !important; }`,
    `.chat-name, .chat-text { text-shadow: 2px 2px 0 #000 !important; }`,
  ],
  fps: ({ card }) => [
    `${card} { clip-path: polygon(0 0, calc(100% - 12px) 0, 100% 50%, calc(100% - 12px) 100%, 0 100%); background: linear-gradient(90deg, rgba(239,68,68,.28), transparent 75%) !important; border: none !important; padding-right: 18px !important; }`,
    `.chat-name { font-family: Consolas, "Courier New", monospace; letter-spacing: .08em; }`,
  ],
  matrix: ({ card }) => [
    // The code rain stays behind: every message sits on its own dark plate, older ones only a little dimmer.
    `${card} { border-left: 2px solid #22c55e !important; border-radius: 2px !important; box-shadow: 0 0 0 1px rgba(34,197,94,.18) !important; }`,
    `.chat-text { text-shadow: none; }`,
    `${card}:not(:last-child) .chat-text { color: #86efac !important; }`,
    `${card}:last-child .chat-text { color: #dcfce7 !important; text-shadow: 0 0 4px rgba(34,197,94,.45); }`,
  ],
  amberterm: ({ panel }) => [
    `${panel} { border-radius: 22px / 50px !important; animation: chat-skin-flicker 4s infinite; }`,
    `.chat-text, .chat-name { text-shadow: 0 0 5px rgba(251,191,36,.85) !important; }`,
    `@keyframes chat-skin-flicker { 0%, 100% { opacity: 1; } 92% { opacity: .96; } 94% { opacity: .82; } 96% { opacity: .97; } }`,
  ],
  neontokyo: ({ card }) => [
    `${card} { border-left: 3px solid #ff2a6d !important; border-right: 3px solid #05d9e8 !important; }`,
    `.chat-name { letter-spacing: .2em; text-transform: uppercase; font-size: .8em; text-shadow: 0 0 8px #ff2a6d !important; }`,
  ],
  arcade: () => [
    `.chat-name { text-shadow: 2px 2px 0 #ef4444, 4px 4px 0 #1d4ed8 !important; }`,
    `.chat-text { text-transform: uppercase; letter-spacing: .05em; font-size: .9em; }`,
  ],
  racing: ({ card }) => [
    `${card} { border-left: 6px solid #facc15 !important; font-style: italic; }`,
    `.chat-name { font-style: italic; letter-spacing: .05em; }`,
  ],
  // --- Fantasy -----------------------------------------------------------------------------------------------------
  fantasy: ({ card }) => [
    `${card} { border: 1px solid rgba(251,191,36,.38) !important; border-radius: 16px 2px 16px 2px !important; box-shadow: 0 0 12px rgba(167,139,250,.28) !important; }`,
    `.chat-name { font-variant: small-caps; letter-spacing: .06em; }`,
  ],
  steampunk: ({ card }) => [
    `${card} { border: 3px ridge #b87333 !important; border-radius: 4px !important; background: linear-gradient(180deg, rgba(184,115,51,.2), rgba(0,0,0,.28)) !important; }`,
    `.chat-name { text-shadow: 0 1px 0 rgba(255,255,255,.25), 0 -1px 0 rgba(0,0,0,.7) !important; }`,
  ],
  gothic: ({ card }) => [
    `${card} { border-bottom: 1px solid rgba(185,28,28,.45) !important; }`,
    `.chat-text { display: block; }`,
    `.chat-text::first-letter { color: #b91c1c; font-size: 1.7em; font-weight: 700; line-height: 1; }`,
    `.chat-name { font-variant: small-caps; letter-spacing: .1em; }`,
  ],
  dragon: ({ card }) => [
    `${card} { clip-path: polygon(0 0, 100% 0, 96% 50%, 100% 100%, 0 100%); background: linear-gradient(90deg, rgba(239,68,68,.28), rgba(249,115,22,.08)) !important; border-left: 3px solid #f97316 !important; padding-right: 22px !important; }`,
    `.chat-name { text-shadow: 0 0 6px #f97316, 0 0 14px #dc2626 !important; }`,
  ],
  pirate: ({ panel, card }) => [
    `${panel} { box-shadow: inset 0 0 40px rgba(91,58,26,.55); }`,
    `${card} { border-bottom: 1px dashed rgba(59,36,18,.55) !important; }`,
    `.chat-name { font-weight: 700; letter-spacing: .02em; }`,
  ],
  samurai: ({ card }) => [
    `${card} { border-left: 4px solid #dc2626 !important; padding-left: 10px !important; background: linear-gradient(90deg, rgba(220,38,38,.14), transparent 60%) !important; }`,
    `.chat-name { letter-spacing: .25em; text-transform: uppercase; font-size: .78em; }`,
  ],
  horror: ({ panel }) => [
    `${panel} { animation: chat-skin-flicker 5s infinite; }`,
    `.chat-name { text-shadow: 0 2px 0 #7f1d1d, 0 4px 3px rgba(127,29,29,.65) !important; }`,
    `.chat-text { text-shadow: 0 0 2px rgba(127,29,29,.8); }`,
    `@keyframes chat-skin-flicker { 0%, 100% { opacity: 1; } 92% { opacity: .96; } 94% { opacity: .82; } 96% { opacity: .97; } }`,
  ],
  western: ({ card }) => [
    `${card} { background: rgba(233,196,106,.13) !important; border: 2px solid rgba(160,82,45,.85) !important; border-radius: 0 !important; box-shadow: inset 0 0 0 3px rgba(43,27,14,.6) !important; }`,
    `.chat-name { letter-spacing: .18em; }`,
  ],
  // --- Cute and girly ----------------------------------------------------------------------------------------------
  bubbles: ({ card }) => [
    `${card} { border-radius: 999px !important; padding-left: 14px !important; padding-right: 14px !important; background: radial-gradient(circle at 25% 25%, rgba(255,255,255,.28), rgba(125,211,252,.12)) !important; box-shadow: inset 0 0 0 1px rgba(255,255,255,.32) !important; }`,
  ],
  kawaii: ({ card }) => [
    `${card} { border: 2px dashed rgba(244,114,182,.6) !important; }`,
    `.chat-mark { animation: chat-skin-bob 1.6s ease-in-out infinite; }`,
    `@keyframes chat-skin-bob { 50% { transform: translateY(-2px); } }`,
  ],
  candy: ({ card }) => [
    hideShapeLayer(card),
    paintedBorder(card, "#2e1065", "repeating-linear-gradient(45deg, #f0abfc 0 6px, #ffffff 6px 12px)", 3, 14),
  ],
  mint: ({ card }) => [
    `${card} { border-radius: 4px 16px 4px 16px !important; border-left: 3px solid #34d399 !important; box-shadow: 0 2px 8px rgba(4,120,87,.18) !important; }`,
    `.chat-name { letter-spacing: .02em; }`,
  ],
  coffee: ({ card }) => [
    hideShapeLayer(card),
    `${card} { background: linear-gradient(180deg, #fffaf2, #f6e7d3) !important; border-radius: 4px 4px 16px 16px !important; border-top: 3px solid #14532d !important; box-shadow: 0 3px 8px rgba(0,0,0,.35) !important; }`,
    `.chat-name { font-style: italic; }`,
  ],
  princess: ({ card }) => [
    `${card} { border: 1px solid rgba(253,230,138,.6) !important; border-radius: 20px !important; box-shadow: 0 0 0 3px rgba(249,168,212,.16), 0 0 14px rgba(253,230,138,.28) !important; }`,
    `.chat-name { letter-spacing: .04em; }`,
  ],
  cottoncandy: ({ card }) => [
    hideShapeLayer(card),
    `${card} { border-radius: 22px 22px 22px 6px !important; background: linear-gradient(135deg, #fce7f3, #e0f2fe) !important; box-shadow: 0 2px 6px rgba(219,39,119,.15) !important; }`,
  ],
  lilac: ({ card }) => [
    hideShapeLayer(card),
    `${card} { border-radius: 40px 12px 40px 12px / 24px 12px 24px 12px !important; background: rgba(216,180,254,.15) !important; border: 1px solid rgba(216,180,254,.35) !important; }`,
  ],
  unicorn: ({ card }) => [
    hideShapeLayer(card),
    paintedBorder(card, "#1f1238", "linear-gradient(90deg, #fbcfe8, #fef9c3, #bbf7d0, #bfdbfe, #e9d5ff)", 2, 18),
  ],
  bubblegum: ({ card }) => [
    `${card} { rotate: -.6deg; }`,
    `${card}:nth-child(even) { rotate: .6deg; }`,
    `.chat-name { text-shadow: 1px 1px 0 #ffffff !important; }`,
  ],
  pastelgoth: ({ card }) => [
    `${card} { border: 1px solid #f9a8d4 !important; border-radius: 0 !important; box-shadow: 3px 3px 0 #c4b5fd !important; }`,
    `.chat-name { letter-spacing: .12em; text-transform: lowercase; }`,
  ],
  y2k: ({ card }) => [
    `${card} { border-radius: 20px !important; background: linear-gradient(180deg, rgba(255,255,255,.36), rgba(255,255,255,.09) 50%, rgba(255,255,255,.03)) !important; }`,
    `.chat-name { font-style: italic; text-shadow: 0 1px 0 rgba(255,255,255,.8) !important; }`,
  ],
  peach: ({ card }) => [
    `${card} { background: #ffe4cc !important; border-radius: 16px !important; box-shadow: 0 2px 0 #fdba74 !important; }`,
  ],
  // --- Abstract ----------------------------------------------------------------------------------------------------
  aurora: ({ panel, card }) => [
    `${panel} { background-size: 220% 220% !important; animation: chat-skin-aurora 14s ease-in-out infinite; }`,
    `${card} { background: rgba(255,255,255,.05) !important; border-radius: 0 !important; border-top: 1px solid rgba(52,211,153,.45) !important; }`,
    `@keyframes chat-skin-aurora { 0%, 100% { background-position: 0% 50%; } 50% { background-position: 100% 50%; } }`,
  ],
  hologram: ({ card }) => [
    `${card} { background: linear-gradient(120deg, rgba(103,232,249,.17), rgba(240,171,252,.16), rgba(253,230,138,.13)) !important; }`,
    `.chat-name { font-family: Consolas, "Courier New", monospace; letter-spacing: .1em; }`,
  ],
  memphis: ({ card }) => [
    `${card}:nth-child(even) { margin-left: 18px; }`,
    `.chat-name { display: inline-block; transform: rotate(-3deg); }`,
  ],
  lavalamp: ({ card }) => [
    hideShapeLayer(card),
    `${card} { border-radius: 40% 60% 55% 45% / 55% 45% 55% 45% !important; background: rgba(251,146,60,.17) !important; padding-left: 16px !important; padding-right: 16px !important; }`,
  ],
  vaporwave: ({ card }) => [
    `${card} { border: 1px solid #67e8f9 !important; border-radius: 0 !important; box-shadow: 4px 4px 0 #f0abfc !important; }`,
    `.chat-name { letter-spacing: .3em; text-transform: uppercase; font-size: .78em; }`,
  ],
  chrome: ({ card }) => [
    `${card} { background: linear-gradient(180deg, #52525b, #27272a 50%, #18181b) !important; border: 1px solid #a1a1aa !important; border-radius: 6px !important; box-shadow: inset 0 1px 0 rgba(255,255,255,.35) !important; }`,
    `.chat-name { background: linear-gradient(180deg, #ffffff, #a1a1aa) !important; -webkit-background-clip: text !important; background-clip: text !important; -webkit-text-fill-color: transparent !important; border: none !important; }`,
  ],
  neonwaves: ({ card }) => [
    `${card} { border-radius: 0 !important; border: none !important; border-bottom: 2px solid transparent !important; background: linear-gradient(#020617, #020617) padding-box, linear-gradient(90deg, #22d3ee, #e879f9) border-box !important; }`,
  ],
  music: ({ card }) => [
    hideShapeLayer(card),
    `${card} { border-left: 4px solid transparent !important; border-image: linear-gradient(180deg, #22d3ee, #a78bfa, #f472b6) 1 !important; }`,
    `.chat-name { letter-spacing: .04em; }`,
  ],
  comic: ({ card }) => [
    `${card} { rotate: -.5deg; }`,
    `${card}:nth-child(even) { rotate: .5deg; }`,
    `.chat-name { -webkit-text-stroke: .5px #111111; letter-spacing: .03em; }`,
  ],
  // --- Nature ------------------------------------------------------------------------------------------------------
  ocean: ({ card }) => [
    hideShapeLayer(card),
    `${card} { border-radius: 4px 20px 4px 20px !important; background: linear-gradient(180deg, rgba(125,211,252,.18), rgba(14,116,144,.28)) !important; }`,
    `.chat-text { color: #e0f2fe !important; }`,
  ],
  forest: ({ card }) => [
    `${card} { border-left: 3px solid #65a30d !important; background: linear-gradient(90deg, rgba(101,163,13,.16), transparent) !important; }`,
    `.chat-name { font-variant: small-caps; }`,
  ],
  space: ({ card }) => [
    `${card} { background: rgba(15,23,42,.55) !important; border: 1px solid rgba(196,181,253,.28) !important; border-radius: 999px !important; padding-left: 14px !important; padding-right: 14px !important; }`,
    `.chat-name { letter-spacing: .15em; text-transform: uppercase; font-size: .8em; }`,
  ],
  sunset: ({ card }) => [
    `${card} { background: linear-gradient(90deg, rgba(251,146,60,.26), rgba(236,72,153,.12)) !important; border-radius: 12px 12px 12px 0 !important; }`,
  ],
  sakura: ({ card }) => [
    `${card} { border-radius: 0 20px 0 20px !important; border: 1px solid rgba(251,207,232,.38) !important; }`,
  ],
  desert: ({ card }) => [
    `${card} { background: rgba(252,211,77,.1) !important; border-top: 1px solid rgba(252,211,77,.42) !important; border-radius: 0 !important; }`,
    `.chat-name { letter-spacing: .14em; text-transform: uppercase; font-size: .8em; }`,
  ],
  volcano: ({ card }) => [
    hideShapeLayer(card),
    `${card} { background: linear-gradient(0deg, rgba(239,68,68,.32), rgba(0,0,0,.22)) !important; border-bottom: 2px solid #f97316 !important; box-shadow: 0 4px 12px -4px #ef4444 !important; }`,
    `.chat-name { text-shadow: 0 0 6px #f97316 !important; }`,
  ],
  jungle: ({ card }) => [
    hideShapeLayer(card),
    `${card} { border-radius: 20px 4px 20px 4px !important; background: rgba(34,197,94,.15) !important; }`,
    `.chat-name { font-weight: 800 !important; }`,
  ],
  // --- Seasons -----------------------------------------------------------------------------------------------------
  // Dark frosted ice: see-through, so the row blur stays on.
  winter: ({ card, config }) => [
    `${card} { background: linear-gradient(180deg, rgba(20,44,80,.74), rgba(10,24,48,.62)) !important; border: 1px solid rgba(186,230,253,.34) !important; border-radius: 12px !important; box-shadow: inset 0 1px 0 rgba(255,255,255,.28), 0 4px 14px rgba(2,6,23,.35) !important; }`,
    `.chat-name { text-shadow: 0 0 1px rgba(0,0,0,.6), 0 0 8px rgba(125,211,252,.45) !important; }`,
    ...holidaySceneEmblem(config),
  ],
  // A velvet card in a gold-foil border. Opaque, so the row blur over the moving scene is off.
  christmas: ({ card, config }) => [
    `${card} { border: 1.5px solid transparent !important; border-radius: 12px !important; background: linear-gradient(180deg, #2c0d12, #1d070b) padding-box, linear-gradient(115deg, #8a6a1c, #f6dc8a 22%, #b8860b 40%, #fff1b8 55%, #9a7420 75%, #e9c96a) border-box !important; box-shadow: 0 2px 10px rgba(0,0,0,.35), inset 0 1px 0 rgba(255,236,180,.08) !important; -webkit-backdrop-filter: none !important; backdrop-filter: none !important; }`,
    `.chat-name { letter-spacing: .01em; text-shadow: 0 0 10px rgba(246,196,83,.22); }`,
    ...holidaySceneEmblem(config),
  ],
  // Candlelight on the top edge of a night-blue card.
  christmaseve: ({ card, config }) => [
    `${card} { background: linear-gradient(180deg, rgba(18,26,60,.9), rgba(10,16,40,.92)) !important; border: 0 !important; border-top: 1px solid rgba(255,214,140,.6) !important; border-radius: 14px !important; box-shadow: inset 0 12px 16px -14px rgba(255,190,100,.55), 0 4px 12px rgba(2,6,23,.4) !important; -webkit-backdrop-filter: none !important; backdrop-filter: none !important; }`,
    `.chat-name { font-variant: small-caps; letter-spacing: .05em; }`,
    ...holidaySceneEmblem(config),
  ],
  fairylights: ({ card, config }) => [
    `${card} { background: rgba(255,236,200,.07) !important; border: 1px solid rgba(255,214,140,.26) !important; border-radius: 12px !important; box-shadow: inset 0 1px 0 rgba(255,240,210,.16), 0 8px 18px -12px rgba(255,190,90,.45) !important; }`,
    `.chat-name { letter-spacing: .01em; }`,
    ...holidaySceneEmblem(config),
  ],
  // A mantel shelf in brass over the glow of the fire.
  fireplace: ({ card, config }) => [
    `${card} { background: linear-gradient(180deg, #2a1208, #1c0f0a) !important; border-top: 3px solid #a16207 !important; border-radius: 4px 4px 12px 12px !important; box-shadow: inset 0 -12px 16px -12px rgba(251,146,60,.55), 0 2px 6px rgba(0,0,0,.45) !important; -webkit-backdrop-filter: none !important; backdrop-filter: none !important; }`,
    `.chat-name { font-style: italic; text-shadow: 0 0 8px rgba(251,146,60,.6) !important; }`,
    ...holidaySceneEmblem(config),
  ],
  // A cookie with piped icing.
  gingerbread: ({ card, config }) => [
    hideShapeLayer(card),
    `${card} { background: linear-gradient(180deg, #6e3b1c, #5a2f15) !important; border: 3px dotted rgba(255,250,243,.95) !important; border-radius: 14px !important; box-shadow: inset 0 0 0 3px #6e3b1c, inset 0 0 0 4.5px rgba(255,250,243,.8), 0 3px 0 #3b1d0b, 0 6px 12px rgba(0,0,0,.35) !important; -webkit-backdrop-filter: none !important; backdrop-filter: none !important; }`,
    `.chat-name { font-weight: 700; letter-spacing: .02em; text-shadow: 0 1px 0 #3b1d0b; }`,
    ...holidaySceneEmblem(config),
  ],
  // Gold outline cards; the text stands on the panel.
  holly: ({ card, config }) => [
    `${card} { border-color: rgba(212,175,55,.6) !important; border-radius: 2px 14px 2px 14px !important; }`,
    `.chat-name { font-style: italic; letter-spacing: .03em; }`,
    ...holidaySceneEmblem(config),
  ],
  // White cards with a striped candy top.
  candycane: ({ card, config }) => [
    hideShapeLayer(card),
    `${card} { background: linear-gradient(#ffffff, #ffffff) padding-box, repeating-linear-gradient(-45deg, #dc2626 0 5px, #ffffff 5px 10px) border-box !important; border: 0 solid transparent !important; border-top-width: 4px !important; border-radius: 12px !important; box-shadow: 0 2px 6px rgba(127,29,29,.18) !important; -webkit-backdrop-filter: none !important; backdrop-filter: none !important; }`,
    `.chat-name { font-weight: 700; }`,
    ...holidaySceneEmblem(config),
  ],
  // A running stitch round each patch. The outline is not !important, so a highlighted row's outline still wins.
  sweater: ({ card, config }) => [
    `${card} { outline: 2px dashed rgba(243,233,210,.6); outline-offset: -6px; }`,
    `.chat-name { letter-spacing: .08em; }`,
    ...holidaySceneEmblem(config),
  ],
  halloween: ({ card }) => [
    hideShapeLayer(card),
    `${card} { border: 2px solid #f97316 !important; border-radius: 22px 22px 10px 10px / 30px 30px 10px 10px !important; }`,
    `.chat-name { text-shadow: 0 0 8px #f97316 !important; }`,
  ],
  valentine: ({ card }) => [
    `${card} { border-radius: 18px !important; border: 1px solid rgba(251,113,133,.5) !important; box-shadow: 0 0 12px rgba(251,113,133,.35) !important; }`,
    `.chat-name { font-style: italic; }`,
  ],
  autumn: ({ card }) => [
    hideShapeLayer(card),
    `${card} { border-radius: 2px 18px 2px 18px !important; background: linear-gradient(90deg, rgba(234,88,12,.22), rgba(202,138,4,.08)) !important; }`,
  ],
  newyear: ({ card }) => [
    `${card} { border: 1px solid rgba(253,230,138,.5) !important; background: linear-gradient(90deg, rgba(253,230,138,.13), transparent) !important; border-radius: 4px !important; }`,
    `.chat-text { letter-spacing: .03em; }`,
  ],
  easter: ({ card }) => [
    `${card} { border: 2px dotted #c4b5fd !important; border-radius: 26px 26px 18px 18px !important; }`,
  ],
  summer: ({ card }) => [
    hideShapeLayer(card),
    `${card} { background: rgba(255,255,255,.88) !important; border-radius: 16px !important; border-bottom: 3px solid #f59e0b !important; box-shadow: 0 3px 10px rgba(12,74,110,.25) !important; }`,
  ],
  spring: ({ card }) => [
    `${card} { border-radius: 20px 20px 20px 4px !important; border: 1px solid rgba(134,239,172,.42) !important; }`,
  ],
  carnival: ({ card }) => [
    hideShapeLayer(card),
    `${card} { background: repeating-conic-gradient(rgba(253,224,71,.15) 0 25%, rgba(236,72,153,.15) 0 50%) 0 0 / 18px 18px !important; rotate: -.8deg; }`,
    `${card}:nth-child(even) { rotate: .8deg; }`,
  ],
  // --- Subtle (calm: no loops, no scenes) -------------------------------------------------------------------------
  textonly: ({ panel, card }) => [
    `${panel} { background: transparent !important; box-shadow: none !important; }`,
    `${card} { padding-left: 0 !important; padding-right: 0 !important; }`,
    `.chat-name { font-weight: 800 !important; }`,
    `.chat-text { text-shadow: 0 1px 2px rgba(0,0,0,.95), 0 0 8px rgba(0,0,0,.6); }`,
  ],
  subtitles: ({ card, config }) => [
    `${card} { align-self: center !important; max-width: 100%; justify-content: center !important; text-align: center !important; background: ${fill(config.bubbleColor, config.bubbleOpacity)} !important; border-radius: 2px !important; padding: 2px 10px !important; }`,
    `.chat-name { font-size: .8em; letter-spacing: .05em; }`,
    ...nickOn(config),
  ],
  linework: ({ card }) => [
    `${card} { background: rgba(0,0,0,.22) !important; }`,
    `.chat-name { font-size: .8em; }`,
  ],
  killfeed: ({ card, config }) => [
    `${card} { align-self: flex-end !important; max-width: 100%; background: ${fill(config.bubbleColor, config.bubbleOpacity)} !important; border-radius: 2px !important; padding-top: 3px !important; padding-bottom: 3px !important; }`,
    ...(tagUses(config, "after") ? [] : [`.chat-name::after { content: "\\25B8"; margin-left: .45em; opacity: .75; }`]),
    `.chat-emblem, .chat-divider { display: none !important; }`,
    ...nickOn(config),
  ],
  lowerthird: ({ card, row, config }) => [
    `${card} { background: ${fill(config.bubbleColor, config.bubbleOpacity)} !important; border-left: 6px solid #b91c1c !important; border-radius: 0 !important; }`,
    ...boxesOnCard(row, config),
    `.chat-name { background: #b91c1c !important; color: #ffffff !important; -webkit-text-fill-color: #ffffff !important; border-radius: 0 !important; padding: 0 .55em !important; letter-spacing: .04em; }`,
    `.chat-text { font-weight: 600; }`,
  ],
  texting: ({ card, row, config }) => [
    `${card} { background: ${fill(config.bubbleColor, config.bubbleOpacity)} !important; filter: drop-shadow(0 1px 1px rgba(0,0,0,.18)); }`,
    ...boxesOnCard(row, config),
    `${card}::before { border-color: ${fill(config.bubbleColor, config.bubbleOpacity)} transparent transparent transparent !important; }`,
    `.chat-name { font-size: .76em; font-weight: 600 !important; }`,
    ...nickOn(config),
  ],
  ticket: ({ card, row, config }) => [
    `${card} { background: ${fill(config.bubbleColor, config.bubbleOpacity)} !important; padding-left: 16px !important; padding-right: 16px !important; -webkit-mask: ${ticketNotches}; mask: ${ticketNotches}; }`,
    // Only the tag's fill goes: a gradient, rainbow or shimmer nick paints its letters with a background image.
    `.chat-name { border-width: 0 1.5px 0 0 !important; border-style: dashed !important; border-radius: 0 !important; background-color: transparent !important; padding-right: .6em !important; margin-right: .4em !important; }`,
    ...boxesOnCard(row, config),
    `.chat-emblem, .chat-divider { display: none !important; }`,
    ...nickOn(config),
  ],
  sketch: ({ card, row, config }) => [
    `${card} { background: ${fill(config.bubbleColor, config.bubbleOpacity)} !important; border: 2px solid #334155 !important; border-radius: 255px 15px 225px 15px / 15px 225px 15px 255px !important; }`,
    `.chat-name { background-color: transparent !important; border-radius: 12px 3px 10px 4px / 4px 10px 3px 12px !important; }`,
    ...boxesOnCard(row, config),
    ...nickOn(config),
  ],
  quotes: ({ panel, config }) => [
    `${panel} { background: linear-gradient(90deg, rgba(0,0,0,.5), rgba(0,0,0,0) 85%) !important; }`,
    `.chat-text { font-style: italic; }`,
    `.chat-text::before { content: "\\201C"; margin-right: .1em; opacity: .7; }`,
    `.chat-text::after { content: "\\201D"; margin-left: .1em; opacity: .7; }`,
    `.chat-name { font-size: .8em; font-weight: 600 !important; letter-spacing: .04em; }`,
    ...(tagUses(config, "before") ? [] : [`.chat-name::before { content: "\\2014\\00a0"; opacity: .7; }`]),
  ],
  night: ({ panel }) => [
    `${panel} { box-shadow: inset 0 0 0 1px rgba(255,255,255,.04); }`,
    `.chat-name { opacity: .85; font-weight: 600 !important; }`,
    `.chat-emblem { display: none !important; }`,
    `.chat-divider { opacity: .45; }`,
  ],
  lofi: ({ panel, card, config }) => [
    `${panel} { box-shadow: inset 0 -60px 80px -50px rgba(252,213,206,.18), 0 10px 30px rgba(20,10,30,.45); }`,
    `${card} { border: 1px solid rgba(245,240,255,.14) !important; border-radius: 18px 18px 18px 6px !important; }`,
    `.chat-name { ${config.nameUppercase ? "" : "text-transform: lowercase; "}letter-spacing: .04em; font-weight: 700 !important; }`,
    `.chat-emblem { opacity: .07 !important; }`,
  ],
  editor: ({ panel, card, config }) => [
    `${panel} { counter-reset: chat-line; }`,
    `${card} { counter-increment: chat-line; border-radius: 0 !important; }`,
    // The bubble shapes draw in ::before too (tail, skewed card, tape): the counter takes the place back as plain text.
    `${card}::before { content: counter(chat-line); flex: none; min-width: 1.6em; text-align: right; color: #858585; font-size: ${chatFontPx(config)}px; line-height: ${chatLineHeightPx(config)}px; position: static !important; inset: auto !important; width: auto !important; height: auto !important; margin: 0 !important; transform: none !important; border: 0 !important; background: none !important; box-shadow: none !important; z-index: auto !important; }`,
    ...(config.bubbleShape === "skew" ? [`${card} { background: var(--chat-bubble, transparent) !important; }`] : []),
    ...(tagUses(config, "after") ? [] : [`.chat-name::after { content: " ="; color: #d4d4d4; }`]),
    `.chat-text::before, .chat-text::after { content: "\\""; color: #ce9178; }`,
  ],
  highcontrast: ({ card }) => [
    `${card} + ${card} { border-top: 1px solid rgba(255,255,255,.4) !important; }`,
    `.chat-name { font-weight: 900 !important; }`,
    `.chat-text { letter-spacing: .01em; }`,
  ],
  teletext: ({ panel, config }) => [
    `${panel} { border-radius: 0 !important; background: linear-gradient(90deg, #ff0000 0 16.66%, #00ff00 0 33.33%, #ffff00 0 50%, #0000ff 0 66.66%, #ff00ff 0 83.33%, #00ffff 0) 0 0 / 100% 5px no-repeat, ${chatPanelBackground(config)} !important; }`,
    `.chat-name { border-radius: 0 !important; letter-spacing: .06em; }`,
  ],
  zen: ({ card, config }) => [
    `${card} + ${card} { border-top: 1px solid rgba(63,58,54,.14) !important; }`,
    `.chat-name { font-weight: 400 !important; letter-spacing: .28em; font-size: .76em;${config.nameUppercase ? "" : " text-transform: lowercase;"} }`,
    `.chat-emblem { opacity: .07 !important; transform: none !important; }`,
  ],
  swiss: ({ card }) => [
    `${card} { border-top: 3px solid #111111 !important; border-radius: 0 !important; }`,
    `.chat-name { font-weight: 900 !important; letter-spacing: -.01em; font-size: .85em; }`,
  ],
  ereader: ({ panel }) => [
    `${panel} { box-shadow: inset 0 0 0 1px rgba(0,0,0,.08), 0 6px 18px rgba(0,0,0,.35); }`,
    `.chat-name { font-style: italic; font-weight: 700 !important; }`,
    `.chat-text { -webkit-hyphens: auto; hyphens: auto; }`,
    `.chat-emblem { display: none !important; }`,
  ],
  receipt: ({ panel, card }) => [
    `${panel} { -webkit-mask: ${receiptZigzag}; mask: ${receiptZigzag}; }`,
    `${card} { border-bottom: 1px dashed rgba(41,37,36,.42) !important; border-radius: 0 !important; }`,
    `.chat-name { letter-spacing: .06em; }`,
  ],
  airmail: ({ panel, config }) => [
    `${panel} { border: 7px solid transparent !important; background: linear-gradient(${fill(config.panelColor, config.panelOpacity)}, ${fill(config.panelColor, config.panelOpacity)}) padding-box, repeating-linear-gradient(-45deg, #dc2626 0 10px, ${config.panelColor} 10px 16px, #1d4ed8 16px 26px, ${config.panelColor} 26px 32px) border-box !important; }`,
    `.chat-name { font-style: italic; }`,
    ...nickOn(config),
  ],
  desktop: ({ panel, card, config }) => [
    `${panel} { border: 2px solid !important; border-color: #ffffff #404040 #404040 #ffffff !important; border-radius: 0 !important; }`,
    `${card} { background: ${fill(config.bubbleColor, config.bubbleOpacity)} !important; border: 2px solid !important; border-color: #808080 #ffffff #ffffff #808080 !important; border-radius: 0 !important; }`,
    `.chat-name { background: linear-gradient(90deg, #000080, #1084d0) !important; color: #ffffff !important; -webkit-text-fill-color: #ffffff !important; border-radius: 0 !important; padding: 0 .5em !important; }`,
  ],
} satisfies Record<string, Skin>;

/**
 * What a skin paints instead of what the settings describe, so the settings check, "Bez tła" and the nick colours judge
 * the look as it is drawn. `card`: the card behind the message text in fixed colours, "clear" for a see-through wash the
 * game shows through, "bubble" when the skin paints the bubble colour whatever the bubble switches say. `panel`: the
 * panel it paints. `text`: the colours it paints the message text in. `ownNick`: the nick sits on a label of its own or
 * is painted in the skin's own colours (nothing to fit). A skin that paints a card or a panel with !important must be
 * listed here (a test keeps this in step with the CSS).
 */
export type ChatSkinSurface = {
  card?: readonly string[] | "clear" | "bubble";
  /** Some rows keep the bubble (corkboard: every third note; classic: the even rows, the odd ones are only washed). */
  cardAndBubble?: boolean;
  panel?: readonly string[] | "clear";
  text?: readonly string[];
  ownNick?: boolean;
  /** The skin clears or replaces a nick tag's fill (a box tag's dark plate), so the nick stands right on the card. */
  bareNick?: boolean;
  /**
   * A "clear" card's wash over the panel: each colour of its gradient with its opacity (0 for transparent stops). The
   * game shows through it, but over a panel it tints what the text stands on (space: navy at 55%).
   */
  wash?: readonly ChatWashStop[];
  /** The skin lays the event rows and the header boxes (the minimal title too) on its card itself. */
  boxesOnCard?: boolean;
};

/** One colour of a skin's see-through wash and how strongly it covers what is under it (0 to 1). */
export type ChatWashStop = readonly [color: string, alpha: number];

const SKIN_SURFACES: { readonly [id in keyof typeof SKINS]?: ChatSkinSurface } = {
  classic: { card: "clear", cardAndBubble: true, wash: [["#ffffff", 0.04]] },
  light: { card: ["#ffffff"], panel: ["#eef2f7"] },
  // Its highlighter stroke replaces a box tag's plate under the nick.
  paper: { bareNick: true },
  clear: { panel: "clear" },
  blueprint: { card: "clear", wash: [["#ffffff", 0.03]] },
  corkboard: { card: ["#bbf7d0", "#fbcfe8"], cardAndBubble: true },
  rainbow: { card: ["#11111c"] },
  cyberpunk: { card: ["#fcee0a"], ownNick: true },
  synthwave: { card: "clear", wash: [["#f472b6", 0.2], ["#22d3ee", 0.06]] },
  fps: { card: "clear", wash: [["#ef4444", 0.28], ["#000000", 0]] },
  matrix: { text: ["#86efac", "#dcfce7"] },
  steampunk: { card: "clear", wash: [["#b87333", 0.2], ["#000000", 0.28]] },
  dragon: { card: "clear", wash: [["#ef4444", 0.28], ["#f97316", 0.08]] },
  samurai: { card: "clear", wash: [["#dc2626", 0.14], ["#000000", 0]] },
  western: { card: "clear", wash: [["#e9c46a", 0.13]] },
  bubbles: { card: "clear", wash: [["#ffffff", 0.28], ["#7dd3fc", 0.12]] },
  candy: { card: ["#2e1065"] },
  coffee: { card: ["#fffaf2", "#f6e7d3"] },
  cottoncandy: { card: ["#fce7f3", "#e0f2fe"] },
  lilac: { card: "clear", wash: [["#d8b4fe", 0.15]] },
  unicorn: { card: ["#1f1238"] },
  y2k: { card: "clear", wash: [["#ffffff", 0.36], ["#ffffff", 0.09], ["#ffffff", 0.03]] },
  peach: { card: ["#ffe4cc"] },
  aurora: { card: "clear", wash: [["#ffffff", 0.05]] },
  hologram: { card: "clear", wash: [["#67e8f9", 0.17], ["#f0abfc", 0.16], ["#fde68a", 0.13]] },
  lavalamp: { card: "clear", wash: [["#fb923c", 0.17]] },
  // Paints every nick in its own white-to-grey metal.
  chrome: { card: ["#52525b", "#27272a", "#18181b"], ownNick: true },
  neonwaves: { card: ["#020617"] },
  ocean: { card: "clear", text: ["#e0f2fe"], wash: [["#7dd3fc", 0.18], ["#0e7490", 0.28]] },
  forest: { card: "clear", wash: [["#65a30d", 0.16], ["#000000", 0]] },
  // A 55% wash: the game shows through it (no card; "Bez tła" keeps the shadow), but it darkens a panel under it.
  space: { card: "clear", wash: [["#0f172a", 0.55]] },
  sunset: { card: "clear", wash: [["#fb923c", 0.26], ["#ec4899", 0.12]] },
  desert: { card: "clear", wash: [["#fcd34d", 0.1]] },
  volcano: { card: "clear", wash: [["#ef4444", 0.32], ["#000000", 0.22]] },
  jungle: { card: "clear", wash: [["#22c55e", 0.15]] },
  winter: { card: "clear", wash: [["#142c50", 0.74], ["#0a1830", 0.62]] },
  christmas: { card: ["#2c0d12", "#1d070b"] },
  christmaseve: { card: ["#121a3c", "#0a1028"] },
  fairylights: { card: "clear", wash: [["#ffecc8", 0.07]] },
  fireplace: { card: ["#2a1208", "#1c0f0a"] },
  gingerbread: { card: ["#6e3b1c", "#5a2f15"] },
  candycane: { card: ["#ffffff"] },
  autumn: { card: "clear", wash: [["#ea580c", 0.22], ["#ca8a04", 0.08]] },
  newyear: { card: "clear", wash: [["#fde68a", 0.13], ["#000000", 0]] },
  // White at 88%: over a dark game it is light grey.
  summer: { card: ["#ffffff", "#e0e0e0"] },
  carnival: { card: "clear", wash: [["#fde047", 0.15], ["#ec4899", 0.15]] },
  textonly: { panel: "clear" },
  subtitles: { card: "bubble" },
  linework: { card: "clear", wash: [["#000000", 0.22]] },
  killfeed: { card: "bubble" },
  lowerthird: { card: "bubble", ownNick: true, boxesOnCard: true },
  texting: { card: "bubble", boxesOnCard: true },
  ticket: { card: "bubble", bareNick: true, boxesOnCard: true },
  sketch: { card: "bubble", bareNick: true, boxesOnCard: true },
  quotes: { panel: "clear" },
  desktop: { card: "bubble", ownNick: true },
};

/** What the look's skin paints over the card, the panel, the text or the nick (empty without a skin that does). */
export function chatSkinSurface(config: Pick<CameraChatConfig, "skin">): ChatSkinSurface {
  return config.skin === "none" ? {} : SKIN_SURFACES[config.skin] ?? {};
}

export type ChatSkinId = "none" | keyof typeof SKINS;

export const CHAT_SKIN_IDS: readonly ChatSkinId[] = ["none", ...(Object.keys(SKINS) as (keyof typeof SKINS)[])];

/** The skin hides the bubble shapes' ::before layer: a tail goes, and a skewed bubble (drawn only there) too. */
export function chatSkinHidesShapeLayer(config: CameraChatConfig): boolean {
  if (config.skin === "none") return false;
  return SKINS[config.skin]({ panel: "#p", card: "#c", row: "#r", config }).includes(hideShapeLayer("#c"));
}

/** The skin's rules for a renderer (`panel` and `row` are its selectors); event rows keep their own look. */
export function getChatSkinCss(config: CameraChatConfig, panel: string, row: string): string {
  if (config.skin === "none") return "";
  return SKINS[config.skin]({ panel, card: `${row}:not(.chat-event)`, row, config }).join("\n");
}
