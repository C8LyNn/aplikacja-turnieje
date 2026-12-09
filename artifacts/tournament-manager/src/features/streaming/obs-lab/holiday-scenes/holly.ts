/**
 * Mistletoe and holly (spec section 6.5): deep green and gold. A gold cord hangs in two swags along the top, with a
 * light running along its beads; lush corners of fir and glossy holly with red berries sit in both top corners; a
 * mistletoe bunch on a red velvet ribbon and bow hangs in the middle; holly vines trail down both sides; below lies an
 * evergreen garland with holly, pinecones and a gold bow. Moving parts change only transform or opacity, and nothing
 * that moves has a filter. Everything is drawn from constants in this file and the scene kit.
 */
import { type HolidayLook, type Pt, type Scene, RED_BOW, bow, cubicAt, item, join, quadAt, quadDir, r1, seeded, svg } from "../chat-scene-kit";

// --- Path helpers -------------------------------------------------------------------------------------------------

/** Numbers of a path command, a comma before each one that is not negative (the minus sign separates the rest). */
const nums = (...values: number[]) => values.map((value, index) => (index && value >= 0 ? `,${value}` : `${value}`)).join("");

/** A closed outline of quadratic pieces as one sub-path: absolute start, then relative pieces (shorter markup). */
function quadOutline(points: Pt[]): string {
  const [start, ...rest] = points.map(([x, y]): Pt => [r1(x), r1(y)]);
  let [cx, cy] = start!;
  let d = `M${nums(cx, cy)}`;
  for (let k = 0; k + 1 < rest.length; k += 2) {
    const [c, e] = [rest[k]!, rest[k + 1]!];
    d += `q${nums(r1(c[0] - cx), r1(c[1] - cy), r1(e[0] - cx), r1(e[1] - cy))}`;
    [cx, cy] = e;
  }
  return `${d}Z`;
}

// --- Holly leaves, berries, fir needles ------------------------------------------------------------------------------

/** Leaf colours: the half that faces the light, the half in shade, the midrib. Front (0) to back (2). */
const TONES = [
  { lit: "#23874c", shade: "#125c33", vein: "#bbf7d0" },
  { lit: "#1a733f", shade: "#0e4b29", vein: "#a7f3c4" },
  { lit: "#145f35", shade: "#0b3c21", vein: "" },
] as const;

/** The spec's holly leaf (tip to tip along x, -15..15), upper edge with its spines; the lower edge is its mirror. */
const LEAF_EDGE: Pt[] = [[-15, 0], [-11, -2], [-11, -6], [-8, -3], [-4, -6.4], [-2, -2.6], [2, -6.4], [4.4, -2.6], [9, -5.6], [9, -1.8], [15, 0]];
const LEAF_EDGE_LOW: Pt[] = LEAF_EDGE.map(([x, y]) => [x, -y]);

/** [stalk x, stalk y, angle in degrees, scale, tone, arch] */
type Leaf = [number, number, number, number, number, number?];

/** A glossy holly leaf as path data: the lit half, the half in shade (split along an arched midrib) and the midrib. */
function leafParts([x, y, angle, scale, tone, bend = 1.2]: Leaf) {
  const a = (angle * Math.PI) / 180;
  const cos = Math.cos(a);
  const sin = Math.sin(a);
  const at = ([px, py]: Pt, arched = true): Pt => {
    const ly = (arched ? py - bend * (1 - (px / 15) ** 2) : py) * scale;
    const lx = (px + 15) * scale;
    return [x + lx * cos - ly * sin, y + lx * sin + ly * cos];
  };
  const half = (edge: Pt[]) => quadOutline([...edge.map((p) => at(p)), at([0, -2 * bend], false), at(edge[0]!)]);
  const upLit = cos >= 0;
  const side = upLit ? -1 : 1;
  const q = (...points: Pt[]) => points.map((p) => nums(r1(p[0]), r1(p[1]))).join(" ");
  return {
    tone,
    lit: half(upLit ? LEAF_EDGE : LEAF_EDGE_LOW),
    shade: half(upLit ? LEAF_EDGE_LOW : LEAF_EDGE),
    vein: `M${q(at([-14, 0]))}Q${q(at([0, -2 * bend], false), at([13, 0]))}M${q(at([-7, side * 2]))}Q${q(at([0, side * 3.4]), at([7, side * 2.4]))}`,
    width: scale,
  };
}

/** Holly leaves merged by tone (back tones first): two fills per tone and, with `detail`, one stroke of midribs. */
function leafSet(leaves: Leaf[], detail = true): string {
  let out = "";
  for (const tone of [2, 1, 0]) {
    const parts = leaves.filter((leaf) => leaf[4] === tone).map(leafParts);
    if (!parts.length) continue;
    const colors = TONES[tone]!;
    out += `<path d="${parts.map((p) => p.shade).join("")}" fill="${colors.shade}"/><path d="${parts.map((p) => p.lit).join("")}" fill="${colors.lit}"/>`;
    if (detail && colors.vein) {
      const width = r1(0.5 * Math.max(...parts.map((p) => p.width)));
      out += `<path d="${parts.map((p) => p.vein).join("")}" stroke="${colors.vein}" stroke-width="${width}" fill="none" opacity=".5" stroke-linecap="round"/>`;
    }
  }
  return out;
}

/** Berries as round dots (zero-length strokes with round caps): a dark rim, the bright body and a glint. */
function berries(points: Pt[], radius: number, colors = ["#7f1d1d", "#dc2626", "#fee2e2"]): string {
  const dots = (dx: number, dy: number) => points.map(([x, y]) => `M${nums(r1(x + dx), r1(y + dy))}h0`).join("");
  const dot = (d: string, color: string, width: number) => `<path d="${d}" stroke="${color}" stroke-width="${r1(width)}" stroke-linecap="round"/>`;
  return dot(dots(0, 0), colors[0]!, radius * 2)
    + dot(dots(-radius * 0.16, -radius * 0.18), colors[1]!, radius * 1.6)
    + dot(dots(-radius * 0.36, -radius * 0.4), colors[2]!, radius * 0.5);
}

/**
 * Fir needles in a herringbone along quadratic boughs: every `step` units one needle leans forward to each side, so the
 * bough reads as a branch, not as scattered sticks. One path per call, whole numbers, relative line ends.
 */
function boughs(seed: number, curves: Array<[Pt, Pt, Pt]>, step: number, [min, max]: [number, number], lean = 0.85): string {
  const random = seeded(seed);
  const i = Math.round;
  let d = "";
  for (const [p0, c, p1] of curves) {
    const length = Math.hypot(c[0] - p0[0], c[1] - p0[1]) + Math.hypot(p1[0] - c[0], p1[1] - c[1]);
    const count = Math.max(2, Math.round(length / step));
    for (let k = 0; k <= count; k += 1) {
      const [x, y] = quadAt(p0, c, p1, (k + random() * 0.6) / (count + 0.6));
      const [tx, ty] = quadDir(p0, c, p1, k / count);
      for (const sideSign of [-1, 1]) {
        const angle = sideSign * (lean + (random() - 0.5) * 0.7);
        const len = min + random() * (max - min);
        const off = (random() - 0.5) * 3;
        d += `M${nums(i(x - ty * off), i(y + tx * off))}l${nums(i((tx * Math.cos(angle) - ty * Math.sin(angle)) * len), i((tx * Math.sin(angle) + ty * Math.cos(angle)) * len))}`;
      }
    }
  }
  return d;
}

const stroke = (d: string, color: string, width: number, extra = "") =>
  `<path d="${d}" stroke="${color}" stroke-width="${width}" stroke-linecap="round" fill="none"${extra}/>`;
const quads = (curves: Array<[Pt, Pt, Pt]>) => curves.map(([p0, c, p1]) => `M${nums(...p0)}Q${nums(...c)} ${nums(...p1)}`).join("");

// --- Corner cluster, side vine, mistletoe ----------------------------------------------------------------------------

/** Fir and holly for the top-left corner (viewBox 0 0 150 96; the right corner is its mirror). */
const CORNER = (() => {
  const fir: Array<[Pt, Pt, Pt]> = [[[22, 18], [70, 4], [120, 3]], [[22, 18], [10, 54], [5, 92]], [[26, 22], [58, 30], [86, 28]]];
  return stroke(quads(fir), "#082d1a", 6)
    + stroke(boughs(5101, fir, 4.2, [7, 12], 0.8), "#0b3a21", 2.2)
    + stroke(boughs(5102, fir, 6.4, [5, 9], 0.75), "#1a6a3e", 1.5)
    + leafSet([
      [34, 21, -10, 1.3, 2], [27, 27, 118, 1.2, 2], [30, 25, 152, 1, 1],
      [32, 25, 58, 1.45, 1], [34, 24, 22, 1.55, 0], [30, 28, 92, 1.2, 0, 1.6],
    ])
    + berries([[31, 24], [37.4, 25.6], [32.4, 30.6], [26.4, 28.6], [38, 31.6], [27.6, 22]], 3.4);
})();

/**
 * A holly vine trailing down the left edge from under the corner (viewBox 0 0 44 190; the right edge gets its mirror):
 * a woody stem, leaves that alternate and get smaller towards the end, and two berry clusters.
 */
const VINE = (() => {
  const stems = [[10, 0, 26, 34, 6, 70, 15, 104], [15, 104, 24, 134, 8, 162, 12, 190]];
  const nodes: Array<[number, number]> = [[0, 0.08], [0, 0.33], [0, 0.58], [0, 0.83], [1, 0.12], [1, 0.45], [1, 0.8]];
  const leaves: Leaf[] = [];
  const fruit: Pt[] = [];
  nodes.forEach(([s, t], k) => {
    const [x, y] = cubicAt(stems[s]!, t);
    const [x1, y1] = cubicAt(stems[s]!, t + 0.02);
    const along = (Math.atan2(y1 - y, x1 - x) * 180) / Math.PI;
    const right = k % 2 === 0;
    leaves.push([x, y, along + (right ? -56 : 64), r1((right ? 0.88 : 0.74) * (1 - 0.3 * (k / 6))), k % 3 === 1 ? 1 : k % 2 ? 2 : 0, 1]);
    if (k === 1) fruit.push([x + 4, y + 1], [x + 8.4, y + 3.4], [x + 3.6, y + 5.8], [x + 7.8, y + 8]);
    if (k === 4) fruit.push([x + 3.6, y + 1.4], [x + 7.6, y + 3.8], [x + 3.4, y + 6]);
  });
  return stroke(stems.map((p) => `M${p[0]},${p[1]}C${nums(...p.slice(2, 4))} ${nums(...p.slice(4, 6))} ${nums(...p.slice(6, 8))}`).join(""), "#0b3520", 2.6)
    + stroke(stems.map((p) => `M${p[0] + 0.6},${p[1]}C${nums(p[2]! + 0.6, p[3]!)} ${nums(p[4]! + 0.6, p[5]!)} ${nums(p[6]! + 0.6, p[7]!)}`).join(""), "#2f6b3f", 0.7, ` opacity=".7"`)
    + leafSet(leaves, false) + berries(fruit, 2.6);
})();

/** Mistletoe: a red velvet ribbon and bow over a downward fan of olive leaves and pearly berries (viewBox 0 0 84 112). */
const MISTLETOE = (() => {
  const hub: Pt = [42, 44];
  // [angle, length, half width, colour pair]: back leaves first.
  const leaves: Array<[number, number, number, number]> = [
    [42, 27, 4.4, 0], [138, 27, 4.4, 0], [66, 30, 4.6, 1], [114, 30, 4.6, 1],
    [18, 22, 4, 2], [162, 22, 4, 2], [90, 27, 4.6, 2],
  ];
  const colors = [["#7d9e3c", "#4e7227"], ["#a3c457", "#668f30"], ["#b8d66a", "#78a23c"]];
  const fills = colors.map(() => ({ lit: "", shade: "" }));
  let veins = "";
  for (const [angle, length, width, pair] of leaves) {
    const a = (angle * Math.PI) / 180;
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    const at = (px: number, py: number) => nums(r1(hub[0] + px * cos - py * sin), r1(hub[1] + px * sin + py * cos));
    const half = (s: number) => `M${at(3, 0)}C${at(length * 0.3, s * width * 0.36)} ${at(length * 0.5, s * width)} ${at(length * 0.75, s * width)}C${at(length * 0.95, s * width)} ${at(length * 1.02, s * width * 0.4)} ${at(length, 0)}Z`;
    const lightSide = cos >= 0 ? -1 : 1;
    fills[pair]!.shade += half(-lightSide);
    fills[pair]!.lit += half(lightSide);
    veins += `M${at(5, 0)}L${at(length * 0.86, 0)}`;
  }
  return `<path d="M40.2,0H43.8V38H40.2Z" fill="#a3132b"/><path d="M42.5,0V37" stroke="#e2475c" stroke-width=".8" opacity=".55"/>`
    + `<path d="M42,44l-11,11M42,44l0,14M42,44l11,11" stroke="#5f7a1e" stroke-width="1.4" stroke-linecap="round" fill="none"/>`
    + fills.map((fill, k) => `<path d="${fill.shade}" fill="${colors[k]![1]}"/><path d="${fill.lit}" fill="${colors[k]![0]}"/>`).join("")
    + stroke(veins, "#eef7d2", 0.6, ` opacity=".45"`)
    + `<g transform="translate(42,37) scale(.56)">${RED_BOW}</g>`
    + berries([[38.6, 45.6], [45.4, 46], [42, 49.6], [35.6, 50.4], [48.4, 50.8], [42, 43.2]], 2.7, ["#8b9bb0", "#f1f5f9", "#ffffff"]);
})();

/** A small gold rosette where the two swags meet (viewBox -8 -8 16 16). */
const ROSETTE = `<circle r="6.4" fill="#7a5c1e"/><circle r="5.2" fill="#d4af37"/><circle r="3.3" fill="#a8822a"/><circle cx="-1.3" cy="-1.5" r="1.4" fill="#fff4c2"/>`
  + `<path d="M0,-6.2V-3.4M0,6.2V3.4M-6.2,0H-3.4M6.2,0H3.4" stroke="#fde68a" stroke-width=".7" opacity=".7"/>`;

// --- The gold cord ----------------------------------------------------------------------------------------------------

/** Two swags of gold cord (x in % of the width, y in px); each has beads where a light runs from the corner inwards. */
const SWAGS: Array<[Pt, Pt, Pt]> = [[[9, 6], [30, 46], [50, 7]], [[91, 6], [70, 46], [50, 7]]];
const cordStroke = (color: string, width: number, extra = "") => stroke(quads(SWAGS), color, width, ` vector-effect="non-scaling-stroke"${extra}`);

function beads(): string {
  let html = "";
  SWAGS.forEach((swag) => [0.2, 0.36, 0.52, 0.68, 0.84].forEach((t, index) => {
    const [x, y] = quadAt(swag[0], swag[1], swag[2], t);
    html += item("holly-bead", { left: `calc(${r1(x)}% - 3px)`, top: `${r1(y - 2.4)}px` }, item("holly-glint", { animationDelay: `${r1(index * 0.24 - 5.6)}s` }));
  }));
  return html;
}

// --- The lower part: an evergreen garland ---------------------------------------------------------------------------

/**
 * The garland's rope in a 420-wide box stretched to the panel (the needles' strokes keep their width), so it is the
 * same height at any width; the holly, pinecones and bow sit on it in boxes of their own and are never stretched.
 */
const ROPE: Array<[Pt, Pt, Pt]> = [[[-8, 38], [52, 32], [110, 38]], [[110, 38], [162, 44], [214, 38]], [[214, 38], [266, 32], [318, 38]], [[318, 38], [370, 44], [428, 38]]];
const GARLAND = stroke(quads(ROPE), "#08301b", 13, ` vector-effect="non-scaling-stroke"`)
  + stroke(boughs(4021, ROPE, 3.8, [7, 11]), "#0d4427", 2, ` vector-effect="non-scaling-stroke"`)
  + stroke(boughs(4022, ROPE, 5.6, [5, 8], 0.7), "#1d7041", 1.4, ` vector-effect="non-scaling-stroke"`);

/** A pinecone lying on the garland: rows of scales over a dark core, centred on 0,0 and pointing to +x. */
const PINECONE = (() => {
  let scales = "";
  [[-8, 2], [-4, 3], [0, 3], [4, 3], [8, 2]].forEach(([row, count], r) => {
    for (let k = 0; k < count!; k += 1) scales += `M${nums(r1(row! - 1.6), r1((k - (count! - 1) / 2) * 4.2 - 2.1))}q${nums(r === 4 ? 2.6 : 3.6, 2.1, 0, 4.2)}`;
  });
  return `<ellipse rx="11" ry="6.8" fill="#3d1f08"/><path d="${scales}" fill="#8a5a2b" stroke="#c4925a" stroke-width=".7"/>`;
})();

/** The kit's velvet bow in a brighter gold, so it shines on the dark garland. */
const BRIGHT_GOLD_BOW = bow("#d4af37", "#94701f", "#b8902e", "#fff1b8", "#8a6a1c");

/** Holly on the garland, in a 64x44 box whose rope line is y=34: leaves to both sides, berries on top. */
const sprigOnRope = (leaves: Leaf[], fruit: Pt[]) => leafSet(leaves, false) + berries(fruit, 2.8);
const GROUND_SPRIGS = {
  wide: sprigOnRope([[30, 34, -152, 0.95, 1], [33, 34, -32, 1, 0], [31, 36, -94, 0.8, 2]], [[31, 33], [36.2, 35.4], [30.2, 38]]),
  pair: sprigOnRope([[30, 34, -156, 0.9, 0], [33, 34, -26, 0.95, 1]], [[31.4, 33.2], [36.4, 35.6]]),
};

/** Pieces on the garland: [left %, width px, viewBox, body]; a piece is centred on its left %. */
const ON_GARLAND: Array<[number, number, string, string]> = [
  [5, 64, "0 0 64 44", GROUND_SPRIGS.pair],
  [22, 30, "-14 -16 28 22", `<g transform="rotate(16)">${PINECONE}</g>`],
  [38, 64, "0 0 64 44", GROUND_SPRIGS.wide],
  [54, 30, "-14 -16 28 22", `<g transform="rotate(-12)">${PINECONE}</g>`],
  [64, 64, "0 0 64 44", GROUND_SPRIGS.pair],
  [80, 64, "0 0 64 44", `${leafSet([[30, 34, -166, 1.05, 1], [34, 34, -14, 1.05, 1]], false)}<g transform="translate(32,22) scale(.74)">${BRIGHT_GOLD_BOW}</g>`],
  [95, 64, "0 0 64 44", GROUND_SPRIGS.wide],
];

// --- The look ---------------------------------------------------------------------------------------------------------

/** Four-point gold sparkles where light catches the cord and the leaves (shaped in CSS): [left, top, size, delay]. */
const SPARKS: Array<[string, string, number, number]> = [["24%", "50px", 12, -0.6], ["77%", "46px", 10, -2.1], ["37%", "66px", 9, -3.3], ["64%", "74px", 11, -1.4], ["8%", "150px", 10, -2.7], ["91%", "182px", 9, -0.2]];

export const look: HolidayLook = {
  scene: (): Scene => join(
    // Candle-warm light from the top and a soft dark rim: depth without covering anything.
    item("", { inset: 0, background: "radial-gradient(ellipse 80% 36% at 50% 0, rgba(250,204,21,.11), transparent 72%), radial-gradient(ellipse 120% 80% at 50% 45%, transparent 62%, rgba(1,20,11,.32) 100%)" }),
    // The vines step back as the chat fills: they sit behind the edges of the messages.
    item("holly-step", { left: "-4px", top: "72px", width: "44px", height: "46%" }, svg("0 0 44 190", VINE, "xMinYMin meet")),
    item("holly-step", { right: "-4px", top: "84px", width: "44px", height: "46%", transform: "scaleX(-1)" }, svg("0 0 44 190", VINE, "xMinYMin meet")),
    // The gold cord in two swags, its beads and the light running along them.
    item("", { left: 0, right: 0, top: 0, height: "48px" }, svg("0 0 100 48",
      cordStroke("#021a0e", 4.6, ` opacity=".45" transform="translate(0,1.6)"`) + cordStroke("#9a7420", 3.2) + cordStroke("#d9b54a", 2) + cordStroke("#7a5c1e", 3.2, ` stroke-dasharray="1.4 3.8" opacity=".5"`) + cordStroke("#fff1b8", 0.9, ` opacity=".8" transform="translate(0,-.6)"`), "none")),
    beads(),
    // A soft glow behind the mistletoe, then the mistletoe swinging from the rosette where the swags meet.
    item("holly-halo", { left: "calc(50% - 66px)", top: "-4px", width: "132px", height: "132px", animation: "cs-holly-glow 4.6s ease-in-out -1.3s infinite alternate" }),
    item("holly-mistletoe", { left: "calc(50% - 50px)", top: "2px", width: "100px", height: "133px", transformOrigin: "50% 0", animation: "cs-swing 5.2s ease-in-out -1s infinite alternate" }, svg("0 0 84 112", MISTLETOE)),
    item("", { left: "calc(50% - 8px)", top: "-1px", width: "16px", height: "16px" }, svg("-8 -8 16 16", ROSETTE)),
    // Fir and holly in both top corners: the outer item mirrors, the inner one sways from the corner.
    item("", { left: "-12px", top: "-12px", width: "176px", height: "113px" },
      item("holly-sprig", { inset: 0, transformOrigin: "14px 14px", animation: "cs-holly-sway 7s ease-in-out -2s infinite alternate" }, svg("0 0 150 96", CORNER, "xMinYMin meet"))),
    item("", { right: "-12px", top: "-12px", width: "176px", height: "113px", transform: "scaleX(-1)" },
      item("holly-sprig", { inset: 0, transformOrigin: "14px 14px", animation: "cs-holly-sway 7.6s ease-in-out -5s infinite alternate" }, svg("0 0 150 96", CORNER, "xMinYMin meet"))),
    item("holly-step", { inset: 0 }, SPARKS.map(([left, top, size, delay]) =>
      item("holly-spark", { left, top, width: `${size}px`, height: `${size}px`, animationDelay: `${delay}s` })).join("")),
  ),
  ground: () => join(
    item("", { left: 0, right: 0, bottom: 0, height: "50px" }, svg("0 0 420 50", GARLAND, "none")),
    ...ON_GARLAND.map(([left, width, viewBox, body]) => item("", { left: `calc(${left}% - ${width / 2}px)`, bottom: "4px", width: `${width}px`, height: "44px" }, svg(viewBox, body, "xMidYMax meet"))),
  ),
  sceneCss: [
    "@keyframes cs-holly-sway { from { transform: rotate(-2.5deg); } to { transform: rotate(2.5deg); } }",
    "@keyframes cs-holly-shine { 0% { opacity: 0; transform: scale(.4); } 5% { opacity: 1; transform: scale(1); } 14%, 100% { opacity: 0; transform: scale(.5); } }",
    "@keyframes cs-holly-spark { 0%, 100% { opacity: .15; transform: scale(.55) rotate(0deg); } 50% { opacity: 1; transform: scale(1) rotate(45deg); } }",
    "@keyframes cs-holly-glow { from { opacity: .55; } to { opacity: 1; } }",
    ".chat-scene .cs-holly-bead { width: 6px; height: 6px; border-radius: 50%; background: radial-gradient(circle at 35% 35%, #fff7d1 0%, #e9c45a 38%, #9a7420 100%); }",
    ".chat-scene .cs-holly-glint { left: -4px; top: -4px; width: 14px; height: 14px; border-radius: 50%; opacity: 0; background: radial-gradient(circle, rgba(255,251,235,.95) 0%, rgba(253,230,138,.55) 30%, transparent 66%); animation: cs-holly-shine 5.6s ease-out infinite; }",
    ".chat-scene .cs-holly-spark { clip-path: polygon(50% 0, 59% 41%, 100% 50%, 59% 59%, 50% 100%, 41% 59%, 0 50%, 41% 41%); background: radial-gradient(circle, #fffbeb 0 14%, #fde68a 36%, #d9b54a 100%); animation: cs-holly-spark 3.8s ease-in-out infinite; }",
    ".chat-scene .cs-holly-halo { border-radius: 50%; background: radial-gradient(circle, rgba(254,243,199,.2) 0%, rgba(254,243,199,.07) 46%, transparent 70%); }",
    ".chat-scene .cs-holly-step { transition: opacity 1.4s ease; }",
    "[data-chat-level=\"2\"] .cs-holly-step { opacity: .55; }",
    "[data-chat-level=\"3\"] .cs-holly-step { opacity: .3; }",
    "[data-chat-level=\"3\"] .cs-holly-glint, [data-chat-level=\"3\"] .cs-holly-spark { animation-play-state: paused !important; }",
  ],
  // Messages at the top start right under the cord: the mistletoe hanging behind the first rows steps back from the
  // first message, its glow too (the glow pulses by opacity, so the rule holds it with !important and stops it).
  topCss: [
    ".chat-scene .cs-holly-mistletoe, .chat-scene .cs-holly-halo { transition: opacity 1.4s ease; }",
    "[data-chat-level=\"1\"] .cs-holly-mistletoe, [data-chat-level=\"2\"] .cs-holly-mistletoe, [data-chat-level=\"3\"] .cs-holly-mistletoe { opacity: 0; }",
    "[data-chat-level=\"1\"] .cs-holly-halo, [data-chat-level=\"2\"] .cs-holly-halo, [data-chat-level=\"3\"] .cs-holly-halo { opacity: 0 !important; animation-play-state: paused !important; }",
  ],
};
