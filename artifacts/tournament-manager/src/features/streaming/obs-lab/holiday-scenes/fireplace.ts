/**
 * Fireplace, "Kominek" (spec section 6.3): the panel is the front of a brick fireplace on Christmas Eve.
 * Top: a wreath on a red ribbon, a wooden mantel shelf with a fir garland (velvet bows, warm lights, berries), candles at
 * both ends and four knitted stockings that swing a little. Sides: brick pillars warmed by the fire. Lower part (whole
 * when the chat sits at the top): a brick-arched firebox with logs on a grate, a living fire, glowing coals and sparks,
 * gifts on the stone hearth. Everything moves only by transform or opacity; nothing that moves has a filter.
 */
import { type HolidayLook, type Pt, type Scene, XMAS_CSS, item, join, quadAt, quadDir, r1, seeded, svg } from "../chat-scene-kit";

// --- Private drawing helpers ------------------------------------------------------------------------------------------

/** The mantel shelf's top edge: a little below the top, a little lower on tall panels. */
const shelf = (px: number) => `calc(6% + ${70 + px}px)`;

/** Moves, scales and (optionally) mirrors path data written with absolute commands that take x,y pairs (M L Q C Z). */
function place(d: string, dx: number, dy: number, s = 1, mirror = false): string {
  let k = 0;
  return d.replace(/-?\d*\.?\d+/g, (n) => {
    const v = Number(n);
    return `${r1(k++ % 2 === 0 ? (mirror ? -v : v) * s + dx : v * s + dy)}`;
  });
}

/** Round dots as one path of zero-length strokes (draw with stroke-linecap round; the stroke width is the size). */
const dots = (at: Pt[]) => at.map(([x, y]) => `M${r1(x)} ${r1(y)}h0`).join("");

/** An ellipse as path data (relative arcs). */
const oval = (cx: number, cy: number, rx: number, ry = rx) => `M${r1(cx - rx)} ${r1(cy)}a${rx} ${ry} 0 1 0 ${r1(2 * rx)} 0a${rx} ${ry} 0 1 0 ${r1(-2 * rx)} 0z`;

/** A five-pointed star as path data. */
const star = (cx: number, cy: number, r: number) =>
  `M${Array.from({ length: 10 }, (_, k) => { const a = -Math.PI / 2 + (k * Math.PI) / 5; const rr = k % 2 ? r * 0.45 : r; return `${r1(cx + rr * Math.cos(a))} ${r1(cy + rr * Math.sin(a))}`; }).join("L")}Z`;

/** Fir needles along quadratic swags: the kit's firNeedles written shorter (relative moves), whole numbers. */
function needles(seed: number, swags: Array<[Pt, Pt, Pt]>, perSwag: number, spread: number, [min, max]: [number, number]): string {
  const random = seeded(seed);
  const i = Math.round;
  let out = "";
  let pen: Pt | null = null;
  for (const [p0, c, p1] of swags) {
    for (let k = 0; k < perSwag; k += 1) {
      const t = k / (perSwag - 1);
      const [x, y] = quadAt(p0, c, p1, t);
      const [tx, ty] = quadDir(p0, c, p1, t);
      const off = (random() * 2 - 1) * spread;
      const angle = (random() < 0.5 ? -1 : 1) * (0.6 + random() * 0.7) + (random() < 0.5 ? 0 : Math.PI);
      const len = min + random() * (max - min);
      const sx = i(x - ty * off);
      const sy = i(y + tx * off);
      const dx = i((tx * Math.cos(angle) - ty * Math.sin(angle)) * len);
      const dy = i((tx * Math.sin(angle) + ty * Math.cos(angle)) * len);
      out += (pen ? `m${sx - pen[0]} ${sy - pen[1]}` : `M${sx} ${sy}`) + `l${dx} ${dy}`;
      pen = [sx + dx, sy + dy];
    }
  }
  return out;
}

/** A circle as eight quadratic swags (for a wreath of needles). */
const ring = (cx: number, cy: number, r: number): Array<[Pt, Pt, Pt]> => Array.from({ length: 8 }, (_, k) => {
  const a0 = (k * Math.PI) / 4;
  const am = a0 + Math.PI / 8;
  const rc = r / Math.cos(Math.PI / 8);
  return [[cx + r * Math.cos(a0), cy + r * Math.sin(a0)], [cx + rc * Math.cos(am), cy + rc * Math.sin(am)], [cx + r * Math.cos(a0 + Math.PI / 4), cy + r * Math.sin(a0 + Math.PI / 4)]];
});
const onRing = (cx: number, cy: number, r: number, degrees: number): Pt => [cx + r * Math.cos((degrees * Math.PI) / 180), cy + r * Math.sin((degrees * Math.PI) / 180)];

/** Velvet bows (the kit's bow, centred on 0,3) placed at [x, y, scale]; each part of all the bows is one merged path. */
const BOW = {
  tails: "M-2,5 L-10,30 L-5,27 L-2,31 Z M2,5 L10,30 L5,27 L2,31 Z",
  loops: "M0,3 C-14,-8 -28,-5 -26,5 C-24,13 -10,11 0,3 Z M0,3 C14,-8 28,-5 26,5 C24,13 10,11 0,3 Z",
  folds: "M0,3 C-10,-3 -20,-2 -20,4 C-16,6 -8,6 0,3 Z M0,3 C10,-3 20,-2 20,4 C16,6 8,6 0,3 Z",
  knot: "M-4,-1 L4,-1 L4.5,7 L-4.5,7 Z",
};
function bows(at: Array<[number, number, number]>): string {
  const all = (d: string) => at.map(([x, y, s]) => place(d, x, y, s)).join(" ");
  return `<path d="${all(BOW.tails)}" fill="#9f1027"/><path d="${all(BOW.loops)}" fill="#b8142e"/><path d="${all(BOW.folds)}" fill="#7a0c1e"/><path d="${all(BOW.knot)}" fill="#8e0f24"/>`;
}

/** Red berries in clusters of three, each with a glint. */
function berries(at: Pt[], size = 3.4): string {
  const spots = at.flatMap(([x, y]) => [[x, y], [x + size * 0.75, y + size * 0.35], [x + size * 0.25, y + size * 0.8]] as Pt[]);
  return `<path d="${dots(spots)}" stroke="#c81e2b" stroke-width="${size}"/><path d="${dots(spots.map(([x, y]) => [x - size * 0.18, y - size * 0.18]))}" stroke="#ffb3b3" stroke-width="${r1(size * 0.3)}"/>`;
}

// --- Bricks (pure CSS: a running bond, a few bricks in other tones, a lit top edge on every course) -----------------------

/** One 23 x 9px brick in the top left corner of a w x h tile (the rest of the tile shows the mortar). */
const brick = (tone: string, x: number, y: number, w: number, h: number) => `conic-gradient(at 23px 9px, transparent 0 270deg, ${tone} 0) ${x}px ${y}px / ${w}px ${h}px`;
/** Courses are 10px, bricks 24px with a 1px joint, every second course shifted by half a brick; some bricks in other tones. */
const brickWall = ([a, b, c, d]: string[], light: string) => [
  `repeating-linear-gradient(180deg, ${light} 0 1px, transparent 1px 10px)`,
  brick(b!, 0, 20, 72, 60), brick(c!, 24, 40, 96, 100), brick(d!, 48, 80, 120, 140),
  brick(b!, 36, 30, 96, 80), brick(c!, 12, 70, 72, 120), brick(d!, 60, 50, 120, 60), brick(c!, -12, 50, 72, 100), brick(d!, -12, 90, 96, 140),
  brick(a!, 0, 0, 24, 20), brick(a!, 12, 10, 24, 20),
].join(", ");
const PILLAR_BRICKS = ["#7e2f13", "#8f3a19", "#6b2710", "#9c4524"];
const BREAST_BRICKS = ["#2c1309", "#33170b", "#251007", "#391a0c"];

// --- The mantel, the garland, the wreath, candles and stockings ----------------------------------------------------------

/** The garland lies on the shelf with swags over its front: 560 units wide at 1:1 (cut at the sides, larger past 560px). */
const PINS = [0, 140, 280, 420, 560];
const SWAGS: Array<[Pt, Pt, Pt]> = PINS.slice(0, -1).map((x) => [[x, 13], [x + 70, 41], [x + 140, 13]]);
const BOUGH: Array<[Pt, Pt, Pt]> = PINS.slice(0, -1).map((x, k) => [[x - 6, 12], [x + 70, k % 2 ? 10 : 13], [x + 146, 12]]);
const WARM = ["#ffd27a", "#ffb347", "#fff1c9"];
const BULBS = SWAGS.flatMap(([p0, c, p1], k) => [0.24, 0.5, 0.76].map((t, j) => ({ at: quadAt(p0, c, p1, t), color: WARM[(k + j) % 3]!, group: (k + j) % 3 })));

function garland(): string {
  const rope = [...BOUGH, ...SWAGS].map(([p0, c, p1]) => `M${p0[0]} ${p0[1]}Q${c[0]} ${c[1]} ${p1[0]} ${p1[1]}`).join("");
  const green = `<path d="${rope}" stroke="#0c2716" stroke-width="7" fill="none" stroke-linecap="round"/>`
    + `<g fill="none" stroke-linecap="round"><path d="${needles(31, BOUGH, 26, 3, [3, 6])}${needles(33, SWAGS, 28, 3, [4, 7])}" stroke="#14532d" stroke-width="1.6"/>`
    + `<path d="${needles(32, BOUGH, 12, 3, [3, 5])}${needles(34, SWAGS, 16, 3, [3, 6])}" stroke="#2f7d4a" stroke-width="1.2"/>`
    + `<path d="${needles(35, SWAGS, 8, 2, [3, 5])}" stroke="#5aa46a" stroke-width="1"/>`;
  const clusters = PINS.slice(0, -1).flatMap((x) => [[x + 38, 8], [x + 100, 9]] as Pt[]);
  const lights = `<path d="${BULBS.map(({ at: [x, y] }) => `M${r1(x - 1.1)} ${r1(y + 3.2)}h2.2`).join("")}" stroke="#3b2f25" stroke-width="2.2"/>`
    + WARM.map((color) => `<path d="${BULBS.filter((b) => b.color === color).map(({ at: [x, y] }) => `M${r1(x)} ${r1(y + 6.4)}v1.6`).join("")}" stroke="${color}" stroke-width="4.6"/>`).join("")
    + `<path d="${dots(BULBS.map(({ at: [x, y] }) => [x - 0.8, y + 6.2]))}" stroke="#fffbeb" stroke-width="1.3"/></g>`;
  return green + berries(clusters) + bows(PINS.slice(1, -1).map((x) => [x, 11, 0.42])) + lights;
}
/** The soft light around the garland bulbs, in three groups that twinkle out of step (HTML, so only opacity changes). */
const garlandHalos = (group: number) => {
  const at = BULBS.filter((b) => b.group === group).map(({ at: [x, y] }) => [x, y + 7] as Pt);
  return `<g stroke-linecap="round"><path d="${dots(at)}" stroke="#ffc46b" stroke-width="18" opacity=".14"/><path d="${dots(at)}" stroke="#ffd27a" stroke-width="10" opacity=".3"/></g>`;
};

/** The wreath (84 x 86 units at 1:1): needles on a dark ring, berries, gold baubles, pine cones, lights, a bow on top. */
const WREATH = { cx: 42, cy: 48, r: 24 };
const WREATH_LIGHTS = [0, 45, 100, 145, 195, 330].map((deg) => onRing(WREATH.cx, WREATH.cy, WREATH.r + 5, deg));
function wreath(): string {
  const { cx, cy, r } = WREATH;
  const cones = [118, 18].map((deg) => onRing(cx, cy, r + 1, deg));
  const baubles = [70, 170, 300].map((deg) => onRing(cx, cy, r - 3, deg));
  return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#0b2414" stroke-width="15"/>`
    + `<g fill="none" stroke-linecap="round"><path d="${needles(41, ring(cx, cy, r), 17, 7, [4, 8])}" stroke="#14532d" stroke-width="1.7"/>`
    + `<path d="${needles(42, ring(cx, cy, r), 10, 7, [3, 6])}" stroke="#23794a" stroke-width="1.3"/>`
    + `<path d="${needles(43, ring(cx, cy, r - 1), 5, 6, [3, 5])}" stroke="#5aa46a" stroke-width="1"/>`
    + `<path d="${cones.map(([x, y]) => `M${r1(x)} ${r1(y - 1.6)}v3.2`).join("")}" stroke="#6b3d1d" stroke-width="5.6"/>`
    + `<path d="${cones.map(([x, y]) => `M${r1(x - 2.2)} ${r1(y - 1)}h4.4M${r1(x - 2.2)} ${r1(y + 1.2)}h4.4`).join("")}" stroke="#a8693a" stroke-width=".8"/>`
    + `<path d="${dots(baubles)}" stroke="#d4a234" stroke-width="6"/><path d="${dots(baubles.map(([x, y]) => [x - 1, y - 1]))}" stroke="#fff4c2" stroke-width="1.8"/>`
    + `<path d="${dots(WREATH_LIGHTS)}" stroke="#ffe2a1" stroke-width="3.2"/></g>`
    + berries([35, 85, 155, 215, 250, 350].map((deg) => onRing(cx, cy, r + 3, deg)))
    + bows([[cx, 22, 0.6]]);
}
const wreathHalos = (group: number) =>
  `<path d="${dots(WREATH_LIGHTS.filter((_, k) => k % 2 === group))}" stroke="#ffd27a" stroke-width="12" stroke-linecap="round" opacity=".3"/>`;

/** A pair of church candles on a brass dish (32 x 46 units at 1:1), drawn for the left end; `mirror` for the right. */
const CANDLES = {
  body: "M5,9 Q9.5,7 14,9 L14,43 L5,43 Z M17,21 Q22,19 27,21 L27,43 L17,43 Z",
  shade: "M11.6,8.4 Q13,8.6 14,9 L14,43 L11.6,43 Z M24.4,20.3 Q26,20.5 27,21 L27,43 L24.4,43 Z",
  drips: "M5,9 L5,16 Q6,18.2 7,16 L7,11 Z M10.4,9.9 L10.4,13.4 Q11.3,15.2 12.2,13.4 L12.2,9.7 Z M17,21 L17,25.4 Q18,27.2 19,25.4 L19,22.4 Z M23.4,21.9 L23.4,27.6 Q24.4,29.6 25.4,27.6 L25.4,21.6 Z",
  pool: "M5.6,9.2 Q9.5,11 13.4,9.2 Q9.5,7.4 5.6,9.2 Z M17.6,21.2 Q22,23 26.4,21.2 Q22,19.4 17.6,21.2 Z",
  wicks: "M9.5,8.4 L9.5,5.4 M22,20.4 L22,17.4",
  dish: "M1,42 Q16,40 31,42 L30,46 L2,46 Z",
  rim: "M2,42.2 Q16,40.4 30,42.2",
};
function candles(mirror: boolean): string {
  const p = (d: string) => (mirror ? place(d, 32, 0, 1, true) : d);
  return `<path d="${p(CANDLES.body)}" fill="#f3e2bf"/><path d="${p(CANDLES.shade)}" fill="#d3b98c"/><path d="${p(CANDLES.drips)}" fill="#fbf0d8"/>`
    + `<path d="${p(CANDLES.pool)}" fill="#fff7e2"/><path d="${p(CANDLES.wicks)}" stroke="#2a1d16" stroke-width="1.1"/>`
    + `<path d="${p(CANDLES.dish)}" fill="#a87a26"/><path d="${p(CANDLES.rim)}" stroke="#f3d27a" stroke-width=".9" fill="none"/>`;
}
/** A candle flame (viewBox 0 0 40 64, its foot at the bottom centre). */
const CANDLE_FLAME = `<path d="M20 64C11 61 10 50 13 41S18.5 22 20 4C21.5 22 24 32 27 41S29 61 20 64Z" fill="#ffab40"/>`
  + `<path d="M20 63C14.5 60.5 14 53 16 46S19 34 20 24C21 34 22 39 24 46S25.5 60.5 20 63Z" fill="#ffd98a"/>`
  + `<path d="M20 62C17 60 17 55 18 51S20 44 20 40C20 44 21 48 22 51S23 60 20 62Z" fill="#fffaf0"/>`;

/**
 * A knitted stocking (30 x 58 units, the toe to the right; mirrored ones point left): brass holder, ribbon loop, cuff
 * (fluffy fur or ribbed knit), body, heel and toe, optional stripes and a small motif, a shade and a lit edge.
 */
const SOCK = {
  hang: "M13 0h4v3l-1.2 2h-1.6L13 3z",
  body: "M7 16H22V37c0 3 2 4.5 4.5 5.5c3.5 1.5 4.3 6.5 2 9.5c-2 2.8-6 3.2-9.5 2.6l-7-1c-4-.6-6.4-4-5.8-8l.8-5.6z",
  patches: "M6.2 45.6c-.6 4 1.8 7.4 5.8 8l2 .3c-.6-3.9-2.6-7.3-7.2-10.3zM26.5 42.5c3.5 1.5 4.3 6.5 2 9.5c-2 2.8-6 3.2-9.5 2.6c2.4-3.6 3.6-8 7.5-12.1z",
  stripes: "M7 21h15v3H7zM7 28h15v3H7zM7 35h15v2.6H7z",
  shade: "M18.6 17H22V37c0 2.4 1 3.8 2.8 4.8c-3.4-.6-6.2-2.8-6.2-6.2zM8 51.2c4 1.6 14 2.4 21-.2l-.5 1c-2 2.8-6 3.2-9.5 2.6l-7-1c-1.8-.3-3.1-1.1-4-2.4z",
  fur: "M5 10q0-2 2-2h16q2 0 2 2v6q-1.2 2.2-3 .8q-1.4 1.8-3.4.2q-1.6 1.8-3.6 0q-2 1.8-3.6 0q-1.8 1.6-3.4-.2q-1.8 1.4-3-.8z",
  furShade: "M5 13.6q10 1.8 20 0V16q-1.2 2.2-3 .8q-1.4 1.8-3.4.2q-1.6 1.8-3.6 0q-2 1.8-3.6 0q-1.8 1.6-3.4-.2q-1.8 1.4-3-.8z",
  knit: "M5 8h20v10H5z",
  ribs: "M7.5 9v8M10 9v8M12.5 9v8M15 9v8M17.5 9v8M20 9v8M22.5 9v8",
};
type Sock = { body: string; patches: string; cuff: string; cuffShade: string; knit?: boolean; stripes?: string; motif?: "star" | "flake"; motifColor?: string };
function stocking(o: Sock): string {
  const motif = o.motif === "star" ? `<path d="${star(14.5, 28, 4.4)}" fill="${o.motifColor}"/>`
    : o.motif === "flake" ? `<path d="M14.5 23v10M10.2 25.5l8.6 5M10.2 30.5l8.6-5" stroke="${o.motifColor}" stroke-width="1.3" stroke-linecap="round"/>` : "";
  const cuff = o.knit
    ? `<path d="${SOCK.knit}" fill="${o.cuff}"/><path d="${SOCK.ribs}" stroke="${o.cuffShade}" stroke-width=".9"/>`
    : `<path d="${SOCK.fur}" fill="${o.cuff}"/><path d="${SOCK.furShade}" fill="${o.cuffShade}"/>`;
  return `<path d="M11 10Q15 0 19 10" stroke="#7a0c1e" stroke-width="1.4" fill="none"/><path d="${SOCK.hang}" fill="#c9a24a"/><path d="${SOCK.body}" fill="${o.body}"/>`
    + (o.stripes ? `<path d="${SOCK.stripes}" fill="${o.stripes}"/>` : "") + `<path d="${SOCK.patches}" fill="${o.patches}"/>` + motif
    + `<path d="${SOCK.shade}" fill="#1c0a04" opacity=".26"/><path d="M8.6 19v20" stroke="#ffffff" stroke-opacity=".22" stroke-width="1.2"/>` + cuff;
}
const STOCKINGS: Array<{ x: number; time: number; mirror: boolean; sock: Sock }> = [
  { x: 18, time: 4.2, mirror: true, sock: { body: "#c42030", patches: "#f6f1e7", cuff: "#f6f1e7", cuffShade: "#dcd3c4", motif: "star", motifColor: "#f6f1e7" } },
  { x: 38, time: 5.1, mirror: true, sock: { body: "#1a7a42", patches: "#c42030", cuff: "#c42030", cuffShade: "#8e1622", knit: true, stripes: "#f3ede2" } },
  { x: 62, time: 4.6, mirror: false, sock: { body: "#f3ede2", patches: "#1a7a42", cuff: "#c42030", cuffShade: "#8e1622", knit: true, stripes: "#c42030" } },
  { x: 82, time: 5.6, mirror: false, sock: { body: "#c8901c", patches: "#9f1d2a", cuff: "#f6f1e7", cuffShade: "#dcd3c4", motif: "flake", motifColor: "#fff7e6" } },
];

// --- The fire ------------------------------------------------------------------------------------------------------------

/** The brick arch (with a sandstone keystone) and jambs around the firebox opening (240 x 112 units at 1:1). */
function surround(): string {
  const random = seeded(61);
  const tones = PILLAR_BRICKS.map(() => "");
  const point = (rx: number, ry: number, t: number) => `${r1(120 + rx * Math.cos(t))} ${r1(50 - ry * Math.sin(t))}`;
  let key = "";
  for (let k = 0; k < 17; k += 1) {
    const t0 = Math.PI - (k * Math.PI) / 17 - 0.012;
    const t1 = Math.PI - ((k + 1) * Math.PI) / 17 + 0.012;
    const out = k === 8 ? 2 : 0;
    const d = `M${point(86, 30, t0)}L${point(108 + out, 46 + out, t0)}L${point(108 + out, 46 + out, t1)}L${point(86, 30, t1)}Z`;
    if (out) key = d;
    else tones[Math.floor(random() * tones.length)] += d;
  }
  for (const [left, right] of [[12, 34], [206, 228]] as const) {
    for (let row = 0; row < 7; row += 1) {
      for (const [x0, x1] of row % 2 === 0 ? [[left, right - 1]] : [[left, left + 10], [left + 11, right]]) {
        tones[Math.floor(random() * tones.length)] += `M${x0} ${103 - row * 9}h${x1! - x0!}v8h-${x1! - x0!}z`;
      }
    }
  }
  return `<path d="M12,112 L12,50 A108,46 0 0 1 228,50 L228,112 L206,112 L206,50 A86,30 0 0 0 34,50 L34,112 Z" fill="#2a130a"/>`
    + tones.map((d, k) => `<path d="${d}" fill="${PILLAR_BRICKS[k]}"/>`).join("")
    + `<path d="${key}" fill="#8c6f55"/><path d="M113.2 1.8L126.8 1.8" stroke="#d2b089" stroke-width="1.4"/>`
    + `<path d="M12,50 A108,46 0 0 1 228,50" stroke="#e0956a" stroke-opacity=".3" stroke-width="1.2" fill="none"/>`
    + `<path d="M34,112 L34,50 A86,30 0 0 1 206,50 L206,112" stroke="#ff9a3c" stroke-opacity=".32" stroke-width="3" fill="none"/>`
    + `<path d="M34.5,112 L34.5,50 A85.5,29.5 0 0 1 205.5,50 L205.5,112" stroke="#120704" stroke-width="1.2" fill="none"/>`;
}

/** Coals, a grate, three logs and two andirons (150 x 44 units at 1:1). */
const COALS = seeded(71);
const LOGS = `<path d="M14,44 C16,37 26,36 34,38 C42,34 54,36 62,35 C72,33 84,35 94,34 C104,36 116,34 124,37 C132,36 138,39 138,44 Z" fill="#2e0e07"/>`
  + `<g stroke-linecap="round">${[["#c2410c", 5], ["#ff7a1a", 3.6], ["#ffc46b", 2]].map(([color, size], layer) =>
    `<path d="${dots(Array.from({ length: 16 - layer * 4 }, () => [20 + COALS() * 112, 39 + COALS() * 4.4] as Pt))}" stroke="${color}" stroke-width="${size}"/>`).join("")}</g>`
  + `<path d="M22,22 Q20,15 27,14 L120,12 Q128,12 128,19 Q128,25 121,25 L28,27 Q22,27 22,22 Z" fill="#43230f"/>`
  + `<path d="M36,17 L60,16 M70,19 L104,18 M44,23 L84,22" stroke="#2a1408" stroke-width="1.1"/>`
  + `<path d="M36,26 L36,38 M50,25 L50,38 M64,25 L64,38 M78,24 L78,38 M92,24 L92,38 M106,24 L106,38" stroke="#1a1210" stroke-width="2"/>`
  + `<path d="M18,34 Q16,28 22,27 L92,20 Q98,20 98,26 Q98,31 93,32 L24,38 Q18,39 18,34 Z" fill="#5a3317"/>`
  + `<path d="M56,22 Q56,17 62,17 L128,26 Q133,27 132,32 Q131,37 126,36 L60,28 Q56,27 56,22 Z" fill="#4c2a13"/>`
  + `<path d="M24,27.6 L56,24.6 M62,17.8 L127,26.8" stroke="#c0622a" stroke-width="1.3" stroke-linecap="round" opacity=".75"/>`
  + `<path d="M30,30 L52,28 M60,30 L84,27 M70,22 L96,26 M104,29 L122,31" stroke="#2f170a" stroke-width="1.1"/>`
  + `<path d="M34,35 L50,33.4 M66,32.4 L80,31 M86,29.4 L94,28.8 M98,30.4 L112,32.4 M116,33.8 L124,34.6" stroke="#ff8a2a" stroke-width="1.3" stroke-linecap="round"/>`
  + `<path d="${oval(21, 32.6, 3, 5)}${oval(130, 31.4, 2.8, 4.6)}${oval(125, 18.5, 2.8, 5.8)}" fill="#9a6338"/>`
  + `<path d="${oval(21, 32.6, 1.6, 2.8)}${oval(130, 31.4, 1.5, 2.6)}${oval(125, 18.5, 1.5, 3.2)}" fill="none" stroke="#5e3a1d" stroke-width=".8"/>`
  + `<path d="M22,38 L128,38 M28,38 L26,44 M122,38 L124,44" stroke="#15100e" stroke-width="2.6" stroke-linecap="round"/>`
  + `<path d="M12,44 L12,26 M138,44 L138,26" stroke="#15100e" stroke-width="3.2"/>`
  + `<g stroke-linecap="round"><path d="M12 23.6h0M138 23.6h0" stroke="#b8892e" stroke-width="6.8"/><path d="M11 22.6h0M137 22.6h0" stroke="#f6dc8e" stroke-width="2.2"/></g>`;

/** A tongue of fire (viewBox 0 0 40 64, its foot at the bottom centre): red, orange, yellow and a pale core. */
const BACK_FLAME = `<path d="M20 64C6 62 1 52 4 41C6 33 11 29 11 21C15 26 16 31 15 36C18 28 21 18 18 3C28 12 34 24 31 35C34 31 35 26 34 20C40 29 41 44 36 53C33 60 27 64 20 64Z" fill="#d9420f"/>`
  + `<path d="M20 64C10 62 7 54 10 46C12 41 15 38 15 32C18 36 19 40 18 44C21 38 24 31 23 21C29 29 32 39 30 48C31 51 32 49 33 46C35 54 31 63 20 64Z" fill="#f7791e"/>`
  + `<path d="M20 64C14 63 12 58 14 53C15 50 17 48 17 44C20 47 21 50 20 53C23 50 25 45 25 39C29 46 30 54 28 59C26 62 24 64 20 64Z" fill="#fcc43a"/>`;
/** Low licking flames along the front log (viewBox 0 0 60 30, standing on the bottom edge). */
const FRONT_FLAME = `<path d="M2 30C1 25 5 22 7 17C9 21 11 22 13 21C13 15 16 10 19 3C21 11 24 16 27 19C28 15 30 12 32 9C34 15 37 19 40 21C42 17 44 14 47 11C50 18 52 22 55 23C58 26 59 28 58 30Z" fill="#f7861e"/>`
  + `<path d="M8 30C7 27 9 25 11 23C12 25 14 25 16 24C17 19 19 15 21 11C23 17 25 21 28 23C30 20 32 18 33 15C35 20 37 23 40 24C42 22 44 20 46 18C48 22 50 25 52 27C53 28 53 29 53 30Z" fill="#fcc43a"/>`
  + `<path d="M15 30C15 28 17 27 19 26C20 24 21 22 22 19C23 22 25 25 28 26C30 25 32 24 34 22C35 25 37 27 40 28C41 29 42 29 42 30Z" fill="#fff1c2"/>`;

/** Gifts on the hearth either side of the firebox. */
const GIFTS_LEFT = `<path d="M2,16 L30,16 L30,36 L2,36 Z" fill="#b91c2c"/><path d="M0,12 L32,12 L32,17 L0,17 Z" fill="#d42a3b"/><path d="M14,12 L18,12 L18,36 L14,36 Z" fill="#e9b949"/>`
  + `<path d="M16,12 C9,4 5,9 10,11.6 Z M16,12 C23,4 27,9 22,11.6 Z" fill="#f2c94c"/><path d="M27,24 L44,24 L44,36 L27,36 Z" fill="#167a3e"/><path d="M26,21.5 L45,21.5 L45,25 L26,25 Z" fill="#1c8f4a"/>`
  + `<path d="M34,21.5 L37,21.5 L37,36 L34,36 Z" fill="#f3ede2"/><path d="M2,16 L30,16 L30,18 L2,18 Z M27,25 L44,25 L44,26.4 L27,26.4 Z" fill="#000000" opacity=".22"/>`;
const GIFTS_RIGHT = `<path d="M4,12 L26,12 L26,36 L4,36 Z" fill="#efe6d4"/><path d="M2.5,8.5 L27.5,8.5 L27.5,13 L2.5,13 Z" fill="#f8f1e4"/><path d="M13.5,8.5 L16.5,8.5 L16.5,36 L13.5,36 Z M4,23 L26,23 L26,26 L4,26 Z" fill="#c42030"/>`
  + `<path d="M15,8.5 C9,1 5,6 9.6,8.4 Z M15,8.5 C21,1 25,6 20.4,8.4 Z" fill="#d42a3b"/><path d="M25,26 L40,26 L40,36 L25,36 Z" fill="#c9971f"/><path d="M24,24 L41,24 L41,27 L24,27 Z" fill="#e0ae34"/>`
  + `<path d="M31,24 L34,24 L34,36 L31,36 Z" fill="#8e1622"/><path d="M4,12 L26,12 L26,14 L4,14 Z M25,27 L40,27 L40,28.4 L25,28.4 Z" fill="#000000" opacity=".2"/>`;

// --- The look ----------------------------------------------------------------------------------------------------------

const art = (name: string, style: Record<string, string | number>, viewBox: string, body: string, fit = "xMidYMid meet") => item(name, style, svg(viewBox, body, fit));
const flame = (dx: number, bottom: number, w: number, h: number, motion: string) =>
  art("fireplace-flame", { left: `calc(50% + ${dx - w / 2}px)`, bottom: `${bottom}px`, width: `${w}px`, height: `${h}px`, animation: motion }, "0 0 40 64", BACK_FLAME, "xMidYMax meet");
const spark = (dx: number, bottom: number, time: number, delay: number, back: boolean) =>
  item("fireplace-spark", { left: `calc(50% + ${dx}px)`, bottom: `${bottom}px`, width: "3px", height: "3px", animation: `${back ? "cs-fireplace-spark2" : "cs-fireplace-spark"} ${time}s linear ${-delay}s infinite` });
const candleFlame = (side: "left" | "right", x: number, top: number, w: number, h: number, motion: string) =>
  art("fireplace-candle", { [side]: `${x}px`, top: shelf(top), width: `${w}px`, height: `${h}px`, animation: motion }, "0 0 40 64", CANDLE_FLAME, "xMidYMax meet");

export const look: HolidayLook = {
  scene: (): Scene => join(
    // Firelight from below, candlelight at the top, and the brick chimney breast in the shadow between the pillars.
    item("", { inset: 0, background: "radial-gradient(ellipse 70% 45% at 50% 100%, rgba(251,146,60,.16), transparent 70%), radial-gradient(ellipse 60% 22% at 50% 0, rgba(255,196,120,.07), transparent 70%)" }),
    item("fireplace-breast", { left: "24px", right: "24px", top: shelf(26), bottom: 0 }),
    item("fireplace-pillar", { left: 0, top: shelf(26), bottom: 0, width: "24px" }),
    item("fireplace-pillar", { right: 0, top: shelf(26), bottom: 0, width: "24px", transform: "scaleX(-1)" }),
    item("fireplace-capital", { left: 0, top: shelf(25), width: "30px", height: "6px" }),
    item("fireplace-capital", { right: 0, top: shelf(25), width: "30px", height: "6px", transform: "scaleX(-1)" }),
    // The wreath on a ribbon above the mantel, swaying very slightly; its little lights twinkle.
    item("fireplace-wreath", { left: "calc(50% - 42px)", top: 0, width: "84px", height: shelf(-6) },
      item("fireplace-ribbon", { left: "39px", top: 0, width: "6px", bottom: "60px" })
      + art("", { left: 0, bottom: 0, width: "84px", height: "86px" }, "0 0 84 86", wreath())
      + [0, 1].map((group) => art("", { left: 0, bottom: 0, width: "84px", height: "86px", animation: `cs-twinkle 2.8s ease-in-out ${-r1(group * 1.4)}s infinite` }, "0 0 84 86", wreathHalos(group))).join("")),
    // The mantel: a moulded shelf over a frieze.
    item("fireplace-frieze", { left: 0, right: 0, top: shelf(12), height: "14px" }),
    item("fireplace-shelf", { left: "-6px", right: "-6px", top: shelf(0), height: "13px" }),
    // Candles at both ends: their glow, the candles, the flames.
    item("xmas-halo cs-fireplace-halo", { left: "10px", top: shelf(-74), width: "64px", height: "64px", animation: "cs-fireplace-glow 2.6s ease-in-out -0.8s infinite alternate" }),
    item("xmas-halo cs-fireplace-halo", { right: "10px", top: shelf(-74), width: "64px", height: "64px", animation: "cs-fireplace-glow 2.9s ease-in-out -1.9s infinite alternate" }),
    art("", { left: "26px", top: shelf(-46), width: "32px", height: "46px" }, "0 0 32 46", candles(false)),
    art("", { right: "26px", top: shelf(-46), width: "32px", height: "46px" }, "0 0 32 46", candles(true)),
    candleFlame("left", 31.5, -53.5, 8, 13, "cs-fireplace-flicker .9s ease-in-out -0.3s infinite alternate"),
    candleFlame("left", 44.5, -40, 7, 11, "cs-fireplace-flicker 1.1s ease-in-out -0.7s infinite alternate"),
    candleFlame("right", 31.5, -53.5, 8, 13, "cs-fireplace-flicker 1s ease-in-out -0.5s infinite alternate"),
    candleFlame("right", 44.5, -40, 7, 11, "cs-fireplace-flicker .8s ease-in-out -0.2s infinite alternate"),
    // The garland on the shelf and its twinkling lights.
    art("", { left: 0, right: 0, top: shelf(-17), height: "34px" }, "0 0 560 34", garland(), "xMidYMid slice"),
    ...[0, 1, 2].map((group) => art("", { left: 0, right: 0, top: shelf(-17), height: "34px", animation: `cs-twinkle 3.2s ease-in-out ${-r1(group * 1.07)}s infinite` }, "0 0 560 34", garlandHalos(group), "xMidYMid slice")),
    // Four stockings hanging from brass holders.
    ...STOCKINGS.map(({ x, time, mirror, sock }, index) => item("fireplace-stocking", {
      left: `calc(${x}% - 17px)`, top: shelf(4), width: "34px", height: "66px",
      animation: `cs-fireplace-swing ${time}s ease-in-out ${-r1(index * 1.3 + 0.4)}s infinite alternate`,
    }, svg("0 0 30 58", stocking(sock), "xMidYMin meet", mirror ? "transform: scaleX(-1)" : ""))),
  ),
  ground: (): Scene => join(
    // Firelight on the lower wall and the floor.
    item("fireplace-glow", { left: 0, right: 0, bottom: 0, height: "190px" }),
    // The firebox: its sooty back wall lit from below, a living glow, the fire, the coals and logs, sparks.
    item("fireplace-hollow", { left: "calc(50% - 86px)", bottom: "12px", width: "172px", height: "92px" }),
    item("fireplace-hollow cs-fireplace-hollow-glow", { left: "calc(50% - 86px)", bottom: "12px", width: "172px", height: "92px" }),
    flame(-30, 30, 36, 56, "cs-fireplace-flame 1.5s ease-in-out -0.4s infinite alternate"),
    flame(30, 30, 34, 52, "cs-fireplace-flame 1.3s ease-in-out -0.9s infinite alternate"),
    flame(2, 30, 46, 68, "cs-fireplace-lick 1.9s ease-in-out -1.1s infinite alternate"),
    art("", { left: "calc(50% - 75px)", bottom: "12px", width: "150px", height: "44px" }, "0 0 150 44", LOGS),
    item("fireplace-coals", { left: "calc(50% - 64px)", bottom: "12px", width: "128px", height: "24px" }),
    art("fireplace-flame", { left: "calc(50% - 34px)", bottom: "35px", width: "68px", height: "34px", animation: "cs-fireplace-lick 1.2s ease-in-out -0.3s infinite alternate" }, "0 0 60 30", FRONT_FLAME, "xMidYMax meet"),
    spark(-22, 52, 2.6, 0.4, false), spark(6, 60, 3.1, 1.6, true), spark(26, 54, 2.8, 2.2, false), spark(-6, 58, 3.4, 0.9, true), spark(14, 50, 2.4, 1.2, false),
    // The brick arch with a stone keystone around the opening.
    art("", { left: "calc(50% - 120px)", bottom: "12px", width: "240px", height: "112px" }, "0 0 240 112", surround()),
    // The stone hearth, warm in front of the fire, and gifts on it.
    item("fireplace-hearth", { left: 0, right: 0, bottom: 0, height: "12px" }),
    art("", { left: "calc(50% - 160px)", bottom: "12px", width: "46px", height: "36px" }, "0 0 46 36", GIFTS_LEFT),
    art("", { left: "calc(50% + 112px)", bottom: "12px", width: "42px", height: "36px" }, "0 0 42 36", GIFTS_RIGHT),
  ),
  sceneCss: [
    ...XMAS_CSS,
    `.chat-scene .cs-fireplace-pillar { background: ${brickWall(PILLAR_BRICKS, "rgba(255,196,160,.16)")}; background-color: #2a130a; }`,
    ".chat-scene .cs-fireplace-pillar::after { content: \"\"; position: absolute; inset: 0; background: linear-gradient(0deg, rgba(251,146,60,.26), rgba(251,146,60,.05) 45%, transparent 75%), linear-gradient(270deg, rgba(0,0,0,.45) 0 2px, rgba(255,170,90,.12) 2px, transparent 9px); }",
    `.chat-scene .cs-fireplace-breast { background: ${brickWall(BREAST_BRICKS, "rgba(255,190,150,.05)")}; background-color: #1a0b05; opacity: .8; -webkit-mask-image: linear-gradient(0deg, #000, rgba(0,0,0,.55) 45%, rgba(0,0,0,.25)); mask-image: linear-gradient(0deg, #000, rgba(0,0,0,.55) 45%, rgba(0,0,0,.25)); }`,
    ".chat-scene .cs-fireplace-capital { border-radius: 0 0 4px 0; background: linear-gradient(180deg, #8a4a16, #5c2c0b); box-shadow: 0 2px 3px rgba(0,0,0,.45); }",
    ".chat-scene .cs-fireplace-shelf { border-radius: 2px; background: linear-gradient(180deg, #f2bd68 0, #c98a3a 1px, #a8661f 3px, #8a4a16 6px, #6a3410 10px, #43200a 13px); box-shadow: 0 8px 10px -4px rgba(0,0,0,.65), 0 1px 0 rgba(0,0,0,.4); }",
    ".chat-scene .cs-fireplace-frieze { background: linear-gradient(180deg, #2a1207 0 2px, #4b250e 2px, #3d1c09 10px, #7a4618 10px 11px, #2a1207 11px); box-shadow: 0 6px 10px -2px rgba(0,0,0,.5); }",
    ".chat-scene .cs-fireplace-ribbon { background: linear-gradient(90deg, #7a0c1e, #c8203a 40%, #e2556a 55%, #9f1027); }",
    ".chat-scene .cs-fireplace-wreath { transform-origin: 50% 0; animation: cs-fireplace-sway 7s ease-in-out -2s infinite alternate; }",
    ".chat-scene .cs-fireplace-halo { background: radial-gradient(circle, rgba(255,204,128,.42), rgba(251,146,60,.13) 42%, transparent 70%); }",
    ".chat-scene .cs-fireplace-candle, .chat-scene .cs-fireplace-flame { transform-origin: 50% 100%; }",
    ".chat-scene .cs-fireplace-stocking { transform-origin: 50% 0; }",
    "@keyframes cs-fireplace-flicker { 0% { transform: scale(1, 1) skewX(0deg); } 25% { transform: scale(.94, 1.1) skewX(-5deg); } 50% { transform: scale(1.04, .9) skewX(3deg); } 75% { transform: scale(.96, 1.06) skewX(-2deg); } 100% { transform: scale(1, .96) skewX(4deg); } }",
    "@keyframes cs-fireplace-glow { 0% { opacity: .62; } 30% { opacity: 1; } 55% { opacity: .76; } 80% { opacity: .95; } 100% { opacity: .7; } }",
    "@keyframes cs-fireplace-swing { from { transform: rotate(-3deg); } to { transform: rotate(3deg); } }",
    "@keyframes cs-fireplace-sway { from { transform: rotate(-1.2deg); } to { transform: rotate(1.2deg); } }",
  ],
  groundCss: [
    ".chat-scene .cs-fireplace-glow { background: radial-gradient(ellipse 60% 70% at 50% 100%, rgba(251,146,60,.32), rgba(251,146,60,.1) 50%, transparent 75%); animation: cs-fireplace-glow 2.2s ease-in-out infinite alternate; }",
    `.chat-scene .cs-fireplace-hollow { border-radius: 86px 86px 0 0 / 30px 30px 0 0; background: radial-gradient(ellipse 62% 58% at 50% 100%, rgba(255,186,96,.5), rgba(234,88,12,.26) 45%, transparent 78%), linear-gradient(180deg, rgba(0,0,0,.62), transparent 55%), ${brickWall(BREAST_BRICKS, "rgba(255,170,120,.06)")}; background-color: #160803; }`,
    ".chat-scene .cs-fireplace-hollow-glow { background: radial-gradient(ellipse 55% 50% at 50% 100%, rgba(255,206,128,.38), transparent 72%); animation: cs-fireplace-glow 1.7s ease-in-out -0.6s infinite alternate; }",
    ".chat-scene .cs-fireplace-coals { border-radius: 50%; background: radial-gradient(ellipse at 50% 80%, rgba(255,140,40,.5), transparent 70%); animation: cs-fireplace-glow 1.3s ease-in-out -0.2s infinite alternate; }",
    ".chat-scene .cs-fireplace-spark { border-radius: 50%; background: #ffe3a3; box-shadow: 0 0 4px 1px rgba(251,146,60,.8); opacity: 0; }",
    ".chat-scene .cs-fireplace-hearth { background: radial-gradient(ellipse 34% 120% at 50% 0, rgba(255,150,60,.34), transparent 70%), repeating-linear-gradient(90deg, transparent 0 63px, rgba(0,0,0,.4) 63px 64px, rgba(255,236,210,.12) 64px 65px) 50% 0 / 100% 100%, linear-gradient(180deg, #b0a092 0, #857668 1px, #5f544b 3px, #443b35 8px, #2e2723); box-shadow: 0 -1px 0 rgba(0,0,0,.4); }",
    "@keyframes cs-fireplace-flame { 0% { transform: scale(1, 1) skewX(0deg); } 33% { transform: scale(.94, 1.08) skewX(-3deg); } 66% { transform: scale(1.04, .94) skewX(3deg); } 100% { transform: scale(1, 1.04) skewX(-1deg); } }",
    "@keyframes cs-fireplace-lick { 0% { transform: scale(1, .92) skewX(2deg); } 40% { transform: scale(.9, 1.12) skewX(-4deg); } 70% { transform: scale(1.06, .98) skewX(3deg); } 100% { transform: scale(.96, 1.06) skewX(-2deg); } }",
    "@keyframes cs-fireplace-spark { 0% { transform: translate(0, 0); opacity: 0; } 15% { opacity: 1; } 70% { opacity: .8; } 100% { transform: translate(6px, -42px); opacity: 0; } }",
    "@keyframes cs-fireplace-spark2 { 0% { transform: translate(0, 0); opacity: 0; } 15% { opacity: 1; } 70% { opacity: .8; } 100% { transform: translate(-7px, -38px); opacity: 0; } }",
  ],
  // Messages at the top start right over the mantel: the wreath above it and the stockings below it would show in
  // pieces between the rows (toes under the last one), so they step back from the first message.
  topCss: [
    ".chat-scene .cs-fireplace-wreath, .chat-scene .cs-fireplace-stocking { transition: opacity 1.4s ease; }",
    "[data-chat-level=\"1\"] .cs-fireplace-wreath, [data-chat-level=\"2\"] .cs-fireplace-wreath, [data-chat-level=\"3\"] .cs-fireplace-wreath, [data-chat-level=\"1\"] .cs-fireplace-stocking, [data-chat-level=\"2\"] .cs-fireplace-stocking, [data-chat-level=\"3\"] .cs-fireplace-stocking { opacity: 0; }",
  ],
};
