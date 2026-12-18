/**
 * Christmas sweater (spec section 6.7): a red hand-knit jumper. A Fair Isle yoke (stars and trees) across the top,
 * two reindeer facing a Nordic star knitted into the chest, pompoms on twisted cords beside them, a few single cream
 * stitches over the body and a ribbed hem at the bottom. Every stitch is a V, so the motifs read as knitted, not as
 * pixels. Almost static: only the two pompoms swing.
 */
import { type HolidayLook, type Scene, item, join, svg } from "../chat-scene-kit";

const CREAM = "#f3e9d2";
const BAND = "#7a1626";
const GREEN = "#2f7a4a";
const GOLD = "#e3b04b";
/** One stitch, in px, for the yoke, the hem and the body knit (they share one grid centred on the panel). */
const STITCH = 6;

const r2 = (value: number) => Math.round(value * 100) / 100;

// --- Knit charts ----------------------------------------------------------------------------------------------------
// One letter per stitch: c cream, g green, y gold, r red, "." the ground. A chart becomes one path per colour of whole
// runs.

const COLORS: Record<string, string> = { c: CREAM, g: GREEN, y: GOLD, r: "#e0413f" };

function chart(rows: string[]): string {
  const runs: Record<string, string[]> = {};
  rows.forEach((row, y) => {
    for (const run of row.matchAll(/([a-z])\1*/g)) (runs[run[1]!] ??= []).push(`M${run.index!},${y} h${run[0].length} v1 h-${run[0].length} Z`);
  });
  return Object.entries(runs).map(([key, d]) => `<path d="${d.join(" ")}" fill="${COLORS[key]}"/>`).join("");
}

/** The V of every stitch drawn into the chart itself (for a chart that may be scaled off the shared grid). */
function stitched(rows: string[]): string {
  const seams: string[] = [];
  const legs: string[] = [];
  rows.forEach((row, y) => [...row].forEach((stitch, x) => {
    if (stitch === ".") return;
    seams.push(`M${x},${r2(y + 0.04)} L${r2(x + 0.5)},${y + 1} L${x + 1},${r2(y + 0.04)}`);
    legs.push(`M${r2(x + 0.24)},${r2(y + 0.12)} L${r2(x + 0.5)},${r2(y + 0.7)} L${r2(x + 0.76)},${r2(y + 0.12)}`);
  }));
  return chart(rows)
    + `<path d="${legs.join(" ")}" stroke="#ffffff" stroke-opacity=".25" stroke-width=".2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`
    + `<path d="${seams.join(" ")}" stroke="#1a0006" stroke-opacity=".32" stroke-width=".12" stroke-linejoin="round" fill="none"/>`;
}

/** A border row repeated across `2 * half + 1` stitches; index 0 of the pattern is the centre stitch. */
const repeat = (pattern: string, half: number) =>
  Array.from({ length: 2 * half + 1 }, (_, k) => pattern[(((k - half) % pattern.length) + pattern.length) % pattern.length]!).join("");

const STAR8 = ["c..c..c", ".c.c.c.", "..ccc..", "cccyccc", "..ccc..", ".c.c.c.", "c..c..c"];
const TREE7 = ["...y...", "..ggg..", ".ggrgg.", "..ggg..", ".rgggy.", "ggggggg", "...g..."];
/** A star centred on stitch 0 and a tree on stitch 9 of every 18. */
const MOTIFS = STAR8.map((star, r) => `${star.slice(3)}..${TREE7[r]}..${star.slice(0, 3)}`);

const BAND_HALF = 110;
const YOKE_ROWS = ["g", "cc.c", "c...", ".", ...MOTIFS, ".", "c...", "cc.c", "g"];
/** The hem: the yoke's edge again, then a row of small cream diamonds with gold centres ("peerie"). */
const HEM_ROWS = ["g", "cc.c", "c...", ".", "c.....", "yc...c", "c.....", "."];

const REINDEER = [
  "......c.c....",
  ".....c.c.c...",
  "......ccc....",
  ".......c..c..",
  ".......cccc..",
  "........ccccc",
  "........cc...",
  "c.......cc...",
  ".ccccccccc...",
  ".ccccccccc...",
  "..cc...cc....",
  "..c.c..c.c...",
  "..c.c..c.c...",
];
const SELBU = [
  ".....c.c.....",
  "....cc.cc....",
  "...ccc.ccc...",
  "ccc.cc.cc.ccc",
  ".ccc.c.c.ccc.",
  "..ccc...ccc..",
  "......y......",
  "..ccc...ccc..",
  ".ccc.c.c.ccc.",
  "ccc.cc.cc.ccc",
  "...ccc.ccc...",
  "....cc.cc....",
  ".....c.c.....",
];
/** Two reindeer facing a Nordic star (43 x 13 stitches). */
const CHEST = REINDEER.map((deer, r) => `${deer}..${SELBU[r]}..${[...deer].reverse().join("")}`);
const CHEST_WIDTH = CHEST[0]!.length * STITCH;
/** The chest keeps 58 px free on each side for a pompom; on a narrow panel it shrinks (its stitches are drawn in it). */
const CHEST_BOX = `min(${CHEST_WIDTH}px, calc(100% - 116px))`;
/** A pompom (40 px) hangs 8 px outside the chest, never closer than 10 px to the panel's edge (it swings about 6 px). */
const POMPOM_AT = `max(10px, calc(50% - ${CHEST_WIDTH / 2 + 48}px))`;

/** A full-width band of a chart on the stitch grid: the centre stitch of the chart sits on the centre of the panel. */
const band = (name: string, rows: string[], place: Record<string, string | number>) =>
  item(name, { left: 0, right: 0, height: `${rows.length * STITCH}px`, ...place },
    svg(`0 0 ${2 * BAND_HALF + 1} ${rows.length}`, chart(rows.map((row) => repeat(row, BAND_HALF))), "xMidYMid slice"));

// --- Pompoms --------------------------------------------------------------------------------------------------------

/** A pompom on a twisted cord, swinging from an eyelet under the yoke. */
function pompom(side: "left" | "right", cord: number, colors: [string, string, string], time: number, delay: number): string {
  const [yarn, shade, twist] = colors;
  return item("sweater-pin", { [side]: POMPOM_AT, top: "84px", width: "40px", height: `${cord + 42}px` },
    item("sweater-hang", { left: 0, top: "4px", width: "40px", height: `${cord + 38}px`, transformOrigin: "50% 0", animation: `cs-swing ${time}s ease-in-out ${delay}s infinite alternate` },
      item("sweater-cord", { left: "18px", top: 0, width: "4px", height: `${cord + 8}px`, "--a": yarn, "--b": twist })
      + item("sweater-shadow", { left: "8px", bottom: "-7px", width: "38px", height: "34px" })
      + item("sweater-fuzz", { left: 0, bottom: 0, width: "40px", height: "40px", "--p": yarn })
      + item("sweater-pom", { left: "4px", bottom: "4px", width: "32px", height: "32px", "--p": yarn, "--d": shade }))
    + item("sweater-eyelet", { left: "15px", top: 0, width: "10px", height: "10px" }));
}

// --- Glints ---------------------------------------------------------------------------------------------------------

/**
 * A gold sequin catching the light now and then (opacity and transform only). The tree tops of the yoke sit on the
 * stitch grid, 54 px + 108 px * k from the centre, 27 px down; their delays keep them dark in a frozen frame.
 */
const glint = (left: string, top: string, time: number, delay: number) =>
  item("sweater-glint", { left: `calc(${left} - 11px)`, top: `calc(${top} - 11px)`, width: "22px", height: "22px", animation: `cs-sweater-glint ${time}s ease-in-out ${delay}s infinite` });
const TREE_GLINTS = [-3, -2, -1, 0, 1, 2].map((k, index) =>
  glint(`50% + ${54 + 108 * k}px`, "27px", [6.2, 7.4, 5.6, 6.8, 7.8, 5.9][index]!, -[1.1, 3.6, 0.4, 2.5, 4.4, 1.9][index]!)).join("");

// --- Knit texture ---------------------------------------------------------------------------------------------------
// A V stitch per 6 x 6 tile: a light band along each leg and a dark seam where the legs meet. The left leg runs from
// the top-left corner to the bottom centre (a 63.4deg gradient, the leg at 2.68 px), the right one from the top-right
// corner (116.6deg, at 5.37 px). The same stops hold in a wider tile (the rib), since both are measured from a corner.

const leg = (angle: number, at: number, color: string, half: number) =>
  `linear-gradient(${angle}deg, transparent ${(at - half).toFixed(2)}px, ${color} ${at.toFixed(2)}px, transparent ${(at + half).toFixed(2)}px)`;
const knit = (light: number, dark: number) => [
  leg(63.4, 3.98, `rgba(255,255,255,${light})`, 1.1), leg(116.6, 4.07, `rgba(255,255,255,${light})`, 1.1),
  leg(63.4, 2.38, `rgba(0,0,0,${dark})`, 0.7), leg(116.6, 5.67, `rgba(0,0,0,${dark})`, 0.7),
];
/** Tiles centred like the charts: `50% 0` puts a stitch edge 3 px left of the panel's centre, as in a band. */
const tiled = (layers: string[], size: string, at = "50% 0") => layers.map((layer) => `${layer} ${at} / ${size}`).join(", ");

const BODY_KNIT = tiled(knit(0.08, 0.26), "6px 6px");
const BAND_KNIT = tiled(knit(0.1, 0.3), "6px 6px");
const RIB_KNIT = tiled([...knit(0.1, 0.3), "linear-gradient(90deg, transparent 6px, rgba(0,0,0,.42) 6px)"], "9px 6px");
/** Single cream stitches ("lice"): one in every 36 x 36 tile, twice, staggered, on the stitch grid. */
const LICE = [`calc(50% + 3px) 0`, `calc(50% + 21px) 18px`].map((at) => `conic-gradient(at 6px 6px, transparent 75%, ${CREAM} 0) ${at} / 36px 36px`).join(", ");

export const look: HolidayLook = {
  scene: (): Scene => join(
    item("sweater-body", { inset: 0 }),
    item("sweater-lice", { left: 0, right: 0, top: "198px", bottom: "86px" }),
    item("sweater-knit", { inset: 0 }),
    item("sweater-chest", { left: 0, right: 0, margin: "0 auto", top: "108px", width: CHEST_BOX, aspectRatio: `${CHEST[0]!.length} / ${CHEST.length}` },
      svg(`0 0 ${CHEST[0]!.length} ${CHEST.length}`, stitched(CHEST))
      // The gold stitch in the middle of the star; this one is lit in a frozen frame.
      + glint("50%", "50%", 5.4, -4.1)),
    band("sweater-yoke", YOKE_ROWS, { top: 0 }),
    item("sweater-sequins", { left: 0, right: 0, top: 0, height: "90px" }, TREE_GLINTS),
    pompom("left", 52, [CREAM, "#c9b89a", "#9a2035"], 6.4, -2),
    pompom("right", 84, [GREEN, "#1c4d2e", CREAM], 5.8, -4),
  ),
  ground: () => join(
    band("sweater-hem", HEM_ROWS, { bottom: "38px" }),
    item("sweater-rib", { left: 0, right: 0, bottom: 0, height: "38px" }),
  ),
  sceneCss: [
    ".chat-scene .cs-sweater-body { background: radial-gradient(ellipse 75% 45% at 50% 38%, rgba(255,255,255,.05), transparent 70%), linear-gradient(90deg, rgba(0,0,0,.24), transparent 10%, transparent 90%, rgba(0,0,0,.24)); }",
    `.chat-scene .cs-sweater-knit { background: ${BODY_KNIT}; }`,
    // They fade out just above the hem, so no stitch is cut in half by it whatever the panel's height.
    `.chat-scene .cs-sweater-lice { opacity: .45; background: ${LICE}; -webkit-mask-image: linear-gradient(#000 calc(100% - 36px), transparent); mask-image: linear-gradient(#000 calc(100% - 36px), transparent); }`,
    `.chat-scene .cs-sweater-yoke, .chat-scene .cs-sweater-hem { background: ${BAND}; }`,
    ".chat-scene .cs-sweater-yoke { box-shadow: 0 2px 5px rgba(0,0,0,.3); }",
    `.cs-sweater-yoke::after, .cs-sweater-hem::after { content: ""; position: absolute; inset: 0; background: ${BAND_KNIT}; }`,
    ".cs-sweater-yoke svg, .cs-sweater-hem svg { shape-rendering: crispEdges; }",
    // The chest and the body stitches step back as the chat fills; the pompoms stop swinging in a full chat.
    ".chat-scene .cs-sweater-chest, .chat-scene .cs-sweater-lice { transition: opacity 1.4s ease; }",
    "[data-chat-level=\"2\"] .cs-sweater-chest { opacity: .8; }",
    "[data-chat-level=\"2\"] .cs-sweater-lice { opacity: .25; }",
    "[data-chat-level=\"3\"] .cs-sweater-chest, [data-chat-level=\"3\"] .cs-sweater-lice { opacity: 0; }",
    // !important: the pompoms carry their swing inline.
    "[data-chat-level=\"3\"] .cs-sweater-hang { animation-play-state: paused !important; }",
    ".chat-scene .cs-sweater-sequins { transition: opacity 1.4s ease; }",
    "[data-chat-level=\"3\"] .cs-sweater-sequins { opacity: 0; }",
    "@keyframes cs-sweater-glint { 0%, 64%, 100% { opacity: 0; transform: scale(.3) rotate(-30deg); } 76% { opacity: 1; transform: scale(1) rotate(0deg); } 88% { opacity: 0; transform: scale(.45) rotate(25deg); } }",
    ".chat-scene .cs-sweater-glint { opacity: 0; background: radial-gradient(circle, #fffef5 0 7%, rgba(255,232,160,.75) 15%, rgba(255,232,160,0) 40%), linear-gradient(90deg, transparent 46.5%, #fffbe6 50%, transparent 53.5%), linear-gradient(0deg, transparent 46.5%, #fffbe6 50%, transparent 53.5%); -webkit-mask-image: radial-gradient(circle, #000 12%, transparent 66%); mask-image: radial-gradient(circle, #000 12%, transparent 66%); }",
    ".chat-scene .cs-sweater-eyelet { border-radius: 50%; background: radial-gradient(circle at 50% 45%, #2a070d 0 28%, #efe3c8 36% 56%, #a8977a 66%); box-shadow: 0 1px 2px rgba(0,0,0,.4); }",
    ".chat-scene .cs-sweater-cord { border-radius: 2px; background: repeating-linear-gradient(150deg, var(--a) 0 2.5px, var(--b) 2.5px 5px); box-shadow: 1px 0 1px rgba(0,0,0,.3); }",
    ".chat-scene .cs-sweater-shadow { border-radius: 50%; background: radial-gradient(closest-side, rgba(24,0,6,.45), rgba(24,0,6,0)); }",
    ".chat-scene .cs-sweater-fuzz { border-radius: 50%; background: repeating-conic-gradient(from 2deg, var(--p) 0 3deg, transparent 3deg 7deg); -webkit-mask-image: radial-gradient(circle, #000 50%, transparent 70%); mask-image: radial-gradient(circle, #000 50%, transparent 70%); }",
    ".chat-scene .cs-sweater-pom { border-radius: 50%; background: radial-gradient(circle at 36% 30%, rgba(255,255,255,.45), rgba(255,255,255,0) 38%), radial-gradient(circle at 58% 62%, rgba(0,0,0,0) 44%, rgba(0,0,0,.36) 76%), repeating-conic-gradient(from 0deg, var(--p) 0 3deg, var(--d) 3deg 5deg); -webkit-mask-image: radial-gradient(circle, #000 62%, transparent 73%); mask-image: radial-gradient(circle, #000 62%, transparent 73%); }",
  ],
  groundCss: [
    `.chat-scene .cs-sweater-rib { background: linear-gradient(180deg, rgba(0,0,0,.34), transparent 26%, transparent 76%, rgba(0,0,0,.34)), ${RIB_KNIT}, #8a1a2b; }`,
  ],
  // Messages at the top start right under the yoke: the chest and the pompoms below it would show in pieces between
  // the rows, so they step back from the first message (the hem and the rib stay, the picture's ground).
  topCss: [
    ".chat-scene .cs-sweater-pin { transition: opacity 1.4s ease; }",
    "[data-chat-level=\"1\"] .cs-sweater-chest, [data-chat-level=\"1\"] .cs-sweater-pin, [data-chat-level=\"2\"] .cs-sweater-chest, [data-chat-level=\"2\"] .cs-sweater-pin, [data-chat-level=\"3\"] .cs-sweater-pin { opacity: 0; }",
  ],
  // Messages at the bottom: the hem's contrasting top stripes would show in the gap between two rows like a seam, so
  // the hem steps back as the chat fills (the rib stays).
  bottomCss: [
    ".chat-scene .cs-sweater-hem { transition: opacity 1.4s ease; }",
    "[data-chat-level=\"2\"] .cs-sweater-hem { opacity: .25; }",
    "[data-chat-level=\"3\"] .cs-sweater-hem { opacity: 0; }",
  ],
};
