/**
 * Gingerbread ("Pierniki", spec 6.4): a plum winter night under the eave of a gingerbread house. Along the top run
 * fish-scale shingles, icing dripping off the edge and candies pressed into it; iced cookies (a Toruń heart, a star,
 * a tree, a snowflake, a gingerbread man and a little house) swing on red-and-white twine below it, and sugar snow
 * falls. In the lower part a gingerbread house with a glowing window and a smoking chimney, a gingerbread man, gumdrops
 * and a tree of stacked star cookies stand on icing snow in front of a fence of iced pickets.
 *
 * Static art is one svg per piece; what moves (the cookies, the snow, the window light, the smoke, the little man)
 * moves only by transform or opacity and has no filter.
 */
import { type HolidayLook, type Scene, item, join, r1, seeded, svg } from "../chat-scene-kit";

const DOUGH = "#b0662f";
const DOUGH_DARK = "#7a3f17";
const BAKED = "#6b3615";
const ICING = "#fffaf3";
const RED = "#e0473f";
const GREEN = "#3fb26b";
const GOLD = "#f6b73c";
const PINK = "#f08cc0";

type Point = [number, number];

/** Round dots as path data (two arcs each), to merge many dots of one colour into one path. */
const dots = (points: Point[], r: number) => points.map(([x, y]) => `M${r1(x - r)},${r1(y)} a${r},${r} 0 1 0 ${r1(2 * r)},0 a${r},${r} 0 1 0 ${r1(-2 * r)},0`).join(" ");
/** Tiny dots as zero-length strokes (draw them with a round line cap). */
const specks = (points: Point[]) => points.map(([x, y]) => `M${r1(x)},${r1(y)}h.01`).join("");

/** A star polygon (path data): `points` tips, outer and inner radius, y squashed by `squash` (a star seen from above). */
function starPath(cx: number, cy: number, points: number, outer: number, inner: number, turn = 0, squash = 1, round: (value: number) => number = r1): string {
  return `${Array.from({ length: points * 2 }, (_, k) => {
    const angle = (k / (points * 2)) * Math.PI * 2 - Math.PI / 2 + turn;
    const radius = k % 2 === 0 ? outer : inner;
    return `${k === 0 ? "M" : "L"}${round(cx + Math.cos(angle) * radius)},${round(cy + Math.sin(angle) * radius * squash)}`;
  }).join(" ")} Z`;
}

/**
 * A baked cookie: its darker underside shows below it and piped icing (dots or a line) runs just inside its edge (the
 * shape scaled by `inset` about `centre`). `round` rounds the tips with a stroke of the cookie's own colour.
 */
function cookie(shape: string, centre: Point, inset: number, rest: string, o: { round?: number; piping?: "dots" | "line" | "none" } = {}): string {
  const edge = (color: string) => (o.round ? ` stroke="${color}" stroke-width="${o.round}" stroke-linejoin="round"` : "");
  const [cx, cy] = centre;
  const piping = o.piping ?? "dots";
  const icing = piping === "none" ? ""
    : `<path d="${shape}" fill="none" stroke="${ICING}" stroke-width="${r1(1.6 / inset)}"${piping === "dots" ? ` stroke-dasharray="0 ${r1(3.1 / inset)}"` : ""} stroke-linecap="round" stroke-linejoin="round" transform="translate(${cx},${cy}) scale(${inset}) translate(${-cx},${-cy})"/>`;
  return `<path d="${shape}" fill="${DOUGH_DARK}"${edge(DOUGH_DARK)} transform="translate(0,1.7)"/><path d="${shape}" fill="${DOUGH}"${edge(DOUGH)}/>${icing}${rest}`;
}

/** A little red bow where the twine is tied to a cookie. */
const tie = (x: number, y: number) =>
  `<path d="M${x},${y} c-3,-3.4 -6.6,-2.6 -5.6,.8 c.8,2.4 3.4,1.4 5.6,-.8 Z m0,0 c3,-3.4 6.6,-2.6 5.6,.8 c-.8,2.4 -3.4,1.4 -5.6,-.8 Z m-.6,.6 l-2.6,4.8 1.8,-.2 1.6,-4 Z m1.2,0 l2.6,4.8 -1.8,-.2 -1.6,-4 Z" fill="${RED}"/><circle cx="${x}" cy="${y}" r="1.5" fill="#b91c1c"/>`;

// --- The hanging cookies -------------------------------------------------------------------------------------------

const HEART = cookie("M20,34 C8,25 1,18 1,10 C1,4 6,0 11,0 C15,0 18,2 20,6 C22,2 25,0 29,0 C34,0 39,4 39,10 C39,18 32,25 20,34 Z", [20, 15], 0.8,
  `<path d="M10.5,15 C15,20.5 25,20.5 29.5,15" stroke="${ICING}" stroke-width="1.5" fill="none" stroke-linecap="round"/>`
  + `<path d="${dots([[10.5, 15], [29.5, 15]], 1.1)}" fill="${ICING}"/><circle cx="20" cy="24.5" r="2" fill="${RED}"/><circle cx="19.4" cy="23.9" r=".6" fill="#ffd6d2"/>`
  + tie(20, 5.4));

const STAR = cookie(starPath(0, 0, 5, 17.5, 8), [0, 0], 0.74,
  `<circle r="2.6" fill="${GREEN}"/><circle cx="-.8" cy="-.8" r=".8" fill="#c9f2d9"/>`
  + `<path d="${dots(Array.from({ length: 5 }, (_, k): Point => { const a = (k / 5) * Math.PI * 2 - Math.PI / 2 + Math.PI / 5; return [Math.cos(a) * 5.6, Math.sin(a) * 5.6]; }), 0.8)}" fill="${ICING}"/>`
  + tie(0, -16.4), { round: 3 });

const TREE = cookie("M18,2 L27,13 L23.5,13 L31,23.5 L27,23.5 L34.5,34.5 L21,34.5 L21,41 L15,41 L15,34.5 L1.5,34.5 L9,23.5 L5,23.5 L12.5,13 L9,13 Z", [18, 22], 0.8,
  `<path d="M11.5,14.6 Q18,19.4 24.5,14.6 M8.2,25.2 Q18,31.4 27.8,25.2" stroke="${ICING}" stroke-width="1.4" fill="none" stroke-linecap="round"/>`
  + `<path d="${dots([[14.6, 17.4], [22.6, 28.4]], 1.3)}" fill="${RED}"/><path d="${dots([[21.4, 17.2], [12.4, 28.2]], 1.3)}" fill="${GOLD}"/><circle cx="18" cy="29.6" r="1.3" fill="${PINK}"/>`
  + tie(18, 3), { round: 2.2, piping: "none" });

/** A fluted round cookie: a disc with a dashed round-capped rim (twelve bumps), a piped snowflake on it. */
const FLAKE_ICING = Array.from({ length: 6 }, (_, k) => {
  const a = (k / 6) * Math.PI * 2 - Math.PI / 2;
  const at = (radius: number, turn = 0) => `${r1(Math.cos(a + turn) * radius)},${r1(Math.sin(a + turn) * radius)}`;
  const branch = (side: number) => `M${at(6.2)} L${r1(Math.cos(a) * 6.2 + Math.cos(a + side * 0.85) * 3.8)},${r1(Math.sin(a) * 6.2 + Math.sin(a + side * 0.85) * 3.8)}`;
  return `M${at(2.6)} L${at(11.4)} ${branch(1)} ${branch(-1)}`;
}).join(" ");
const fluted = (fill: string, extra = "") => `<circle r="15.4" fill="${fill}" stroke="${fill}" stroke-width="4.6" stroke-dasharray="0 8.07" stroke-linecap="round"${extra}/>`;
const SNOWFLAKE = fluted(DOUGH_DARK, ` transform="translate(0,1.7)"`) + fluted(DOUGH)
  + `<circle r="13.2" fill="none" stroke="${ICING}" stroke-width="1.6" stroke-dasharray="0 3.1" stroke-linecap="round"/>`
  + `<path d="${FLAKE_ICING}" stroke="${ICING}" stroke-width="1.5" fill="none" stroke-linecap="round"/><circle r="2" fill="#7cc6f0"/>` + tie(0, -17.4);

const MAN_SHAPE = "M16,2 C20,2 21,6 20,9 L27,12 C29,13 28,16 26,16 L21,15 L23,28 C23,31 19,31 18,28 L16,22 L14,28 C13,31 9,31 9,28 L11,15 L6,16 C4,16 3,13 5,12 L12,9 C11,6 12,2 16,2 Z";
const MAN = cookie(MAN_SHAPE, [16, 16], 1,
  `<path d="${dots([[14.4, 5.4], [17.6, 5.4]], 0.85)}" fill="${ICING}"/>`
  + `<path d="M14,7.5 Q16,9.1 18,7.5 M6.6,12.6 L8,15.2 M25.4,12.6 L24,15.2 M10.2,26.4 L13.4,26.4 M18.6,26.4 L21.8,26.4" stroke="${ICING}" stroke-width=".9" fill="none" stroke-linecap="round"/>`
  + `<circle cx="16" cy="12.4" r="1.25" fill="${RED}"/><circle cx="16" cy="16.4" r="1.25" fill="${GREEN}"/><circle cx="16" cy="20.2" r="1.1" fill="${GOLD}"/>`, { piping: "none" });

const LITTLE_HOUSE = cookie("M4,18 L20,4 L36,18 L36,40 L4,40 Z", [20, 25], 0.8,
  `<path d="M2.6,19.2 L20,3.6 L37.4,19.2" stroke="${ICING}" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`
  + `<path d="M15,40 V32 C15,25.4 25,25.4 25,32 V40 Z" fill="${ICING}"/><path d="M9,21 h6 v6 h-6 Z M25,21 h6 v6 h-6 Z" fill="${GOLD}"/>`
  + `<path d="M12,21 V27 M9,24 H15 M28,21 V27 M25,24 H31" stroke="${BAKED}" stroke-width=".8"/><circle cx="23" cy="34.5" r=".9" fill="${GOLD}"/>`
  + tie(20, 3.2), { round: 1 });

type Hanging = { body: string; viewBox: string; x: number; length: number; width: number; height: number; time: number; delay: number };
const COOKIES: Hanging[] = [
  { body: HEART, viewBox: "0 -2 40 38", x: 8.5, length: 62, width: 52, height: 46, time: 6, delay: 1.1 },
  { body: STAR, viewBox: "-20 -20 40 40", x: 25, length: 20, width: 40, height: 40, time: 5.2, delay: 3.4 },
  { body: TREE, viewBox: "0 0 36 44", x: 42, length: 50, width: 36, height: 44, time: 6.4, delay: 0.4 },
  { body: SNOWFLAKE, viewBox: "-20 -20 40 40", x: 59, length: 22, width: 38, height: 38, time: 5.6, delay: 2.6 },
  { body: MAN, viewBox: "0 0 32 32", x: 76, length: 56, width: 38, height: 38, time: 5.8, delay: 4.3 },
  { body: LITTLE_HOUSE, viewBox: "0 0 40 42", x: 91.5, length: 34, width: 44, height: 46, time: 6.6, delay: 1.9 },
];

/** Each cookie swings from the eave on its twine (the eave is drawn later and hides the twine's top). */
const hangingCookies = () => COOKIES.map((c) => item("gingerbread-hang", {
  left: c.x < 50 ? `max(4px, calc(${c.x}% - ${c.width / 2}px))` : `min(calc(100% - ${c.width + 4}px), calc(${c.x}% - ${c.width / 2}px))`, top: "32px", width: `${c.width}px`, height: `${c.length + c.height}px`,
  animation: `cs-swing ${c.time}s ease-in-out ${-c.delay}s infinite alternate`,
}, item("gingerbread-ribbon", { height: `${c.length + Math.round(c.height / 3)}px` })
  + item("", { left: 0, bottom: 0, width: `${c.width}px`, height: `${c.height}px` }, svg(c.viewBox, c.body)))).join("");

// --- The eave --------------------------------------------------------------------------------------------------------

const EAVE_WIDTH = 640;

/** Fish-scale shingles, the lowest row first so every higher row's rounded edge lies over the row below it. */
function shingles(): string {
  const random = seeded(31);
  const rows: Array<[number, string, string]> = [[10, "#8f4c22", "#9a5528"], [3, "#9a5528", "#a85f2e"], [-4, "#a85f2e", "#b56a35"]];
  return rows.map(([y, tone, other], row) => {
    const paths: [string, string] = ["", ""];
    for (let k = -1; k * 16 < EAVE_WIDTH + 16; k += 1) paths[random() < 0.5 ? 0 : 1] += `M${k * 16 + (row % 2) * 8},${y}h16v6a8,7 0 0 1 -16,0z`;
    return paths.map((d, i) => `<path d="${d}" fill="${i === 0 ? tone : other}"/>`).join("");
  }).join("");
}

/** The icing along the eave and its drips (spec 6.4, walked right to left; each drip is a curve down and a mirrored one up). */
function icingDrips(): string {
  const random = seeded(23);
  let d = `M0,24 H${EAVE_WIDTH} V30`;
  let x = EAVE_WIDTH;
  while (x > 0) {
    const w = 7 + random() * 7;
    const len = 4 + random() * (random() < 0.3 ? 22 : 10);
    const gap = 3 + random() * 9;
    const [g, l, h, s] = [Math.round(gap), Math.round(len), Math.round(w / 2), Math.round(w * 0.15)];
    d += ` h${-g} c0,${Math.round(len * 0.6)} ${-s},${l} ${-h},${l} s${-h},${-Math.round(len * 0.4)} ${-h},${-l}`;
    x -= gap + w;
  }
  return `${d} L0,30 Z`;
}

/** Candies pressed into the icing: gumdrops and peppermints (a disc with a dashed red rim makes the pinwheel) in turn. */
function eaveCandies(): string {
  const colors = [RED, GREEN, GOLD, PINK];
  const gum = colors.map(() => "");
  let shine = ""; let sugar: Point[] = []; let mint = ""; let swirl = "";
  for (let i = 0; i * 48 + 24 < EAVE_WIDTH; i += 1) {
    const x = i * 48 + 24;
    if (i % 2 === 0) {
      gum[(i / 2) % colors.length] += `M${x - 6.5},27.5 C${x - 6.5},14.5 ${x + 6.5},14.5 ${x + 6.5},27.5 Z`;
      shine += `M${r1(x - 3.4)},22.4 c0,-2.4 1,-3.8 2.2,-4.2`;
      sugar = [...sugar, [x + 2.4, 20.6], [x - 0.6, 25], [x + 3.6, 24.6]];
    } else {
      mint += `M${x - 5.8},23.6 a5.8,5.8 0 1 0 11.6,0 a5.8,5.8 0 1 0 -11.6,0`;
      swirl += `M${x - 2.9},23.6 a2.9,2.9 0 1 0 5.8,0 a2.9,2.9 0 1 0 -5.8,0`;
    }
  }
  return gum.map((d, i) => `<path d="${d}" fill="${colors[i]}" stroke="${BAKED}" stroke-opacity=".35" stroke-width=".8"/>`).join("")
    + `<path d="${shine}" stroke="#ffffff" stroke-opacity=".75" stroke-width="1.3" fill="none" stroke-linecap="round"/>`
    + `<path d="${specks(sugar)}" stroke="#ffffff" stroke-opacity=".85" stroke-width="1.1" stroke-linecap="round"/>`
    + `<path d="${mint}" fill="#ffffff" stroke="#e8d9c4" stroke-width=".7"/><path d="${swirl}" fill="none" stroke="${RED}" stroke-width="5" stroke-dasharray="2.28 2.28"/>`;
}

const DRIPS = icingDrips();
const EAVE = `<g stroke="${BAKED}" stroke-width=".8">${shingles()}</g><path d="${DRIPS}" fill="${BAKED}" opacity=".45" transform="translate(0,2)"/><path d="${DRIPS}" fill="${ICING}"/>${eaveCandies()}`;

// --- The night sky and the sugar snow -----------------------------------------------------------------------------------

/** Static stars as round dots that stay round on any panel (stretched box, non-scaling strokes); a few twinkle. */
const SKY = (() => {
  const random = seeded(57);
  const points = Array.from({ length: 22 }, (): Point => [2 + random() * 96, 22 + random() * 64]);
  const line = (list: Point[], color: string, width: number) => `<path d="${specks(list)}" stroke="${color}" stroke-width="${width}" stroke-linecap="round" vector-effect="non-scaling-stroke"/>`;
  return svg("0 0 100 100", line(points.slice(0, 12), "#f5d0a9", 1.6) + line(points.slice(12), "#fff1cc", 2.2), "none");
})();
/** A pale crescent moon with a soft halo, low on the right side of the sky (static). */
const MOON = `<path d="M25,5 A16,16 0 1 0 36,27 A13.5,13.5 0 0 1 25,5 Z" fill="#fff1cc"/><path d="M14,15 a2,2 0 1 0 4,0 a2,2 0 1 0 -4,0 M12,26 a1.4,1.4 0 1 0 2.8,0 a1.4,1.4 0 1 0 -2.8,0 M20,32 a1.1,1.1 0 1 0 2.2,0 a1.1,1.1 0 1 0 -2.2,0" fill="#f0dcae"/>`;
const TWINKLES: Array<[number, number, number]> = [[18, 31, 0.4], [47, 24, 2.1], [64, 52, 3.3], [9, 63, 2.6], [36, 72, 0.9]];

/** Soft round flakes: each falls in a full-height column (transform only); the flake is the column's ::before and sways. */
function sugarSnow(seed: number, count: number): string {
  const random = seeded(seed);
  return Array.from({ length: count }, () => {
    const size = r1(4 + random() * 3.6);
    const time = r1(13 + random() * 9);
    const sway = r1(3 + random() * 2.4);
    return item("gingerbread-snow", { left: `${r1(1 + random() * 96)}%`, width: `${size}px`, opacity: r1(0.7 + random() * 0.3), "--s": `${sway}s`, "--d": `${-r1(random() * sway)}s`, animation: `cs-gingerbread-snow ${time}s linear ${-r1(random() * time)}s infinite` });
  }).join("");
}

// --- The lower part ---------------------------------------------------------------------------------------------------

/** Iced pickets behind a bank of icing snow (a wide strip; the sides are cut on narrow panels). */
const FENCE_WIDTH = 1000;
const FENCE = (() => {
  let pickets = "M4,58"; let caps = "M4.6,23.4";
  for (let px = 4; px < FENCE_WIDTH; px += 20) { pickets += "v-34 l5,-6 5,6 v34z m20,0"; caps += "l4.4,-4.8 4.4,4.8 m11.2,0"; }
  const bank = "M0,50 Q100,43 200,50 T400,50 T600,50 T800,50 T1000,50";
  const random = seeded(67);
  const glitter = specks(Array.from({ length: 34 }, (): Point => [random() * FENCE_WIDTH, 57 + random() * 12]));
  const hills = "M0,16 C110,-8 250,-12 370,6 C470,-6 590,-16 720,2 C820,-10 920,-6 1000,8";
  /** Far gingerbread cottages on the hills, each with one lit window. */
  const cottages: Point[] = [[120, 2], [284, 3], [514, 1], [646, 3], [890, 4]];
  return `<path d="${hills} V60 H0 Z" fill="#3b2135"/><path d="${hills}" stroke="#f5e6cf" stroke-opacity=".3" stroke-width="1.6" fill="none"/>`
    + `<path d="${cottages.map(([x, y]) => `M${x},${y} v-9 l7,-7 7,7 v9 z`).join("")}" fill="#22102a"/>`
    + `<path d="${cottages.map(([x, y]) => `M${x - 1},${y - 8} l8,-8 8,8`).join("")}" stroke="${ICING}" stroke-opacity=".75" stroke-width="1.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`
    + `<path d="${cottages.map(([x, y]) => `M${x + 5},${y - 6} h4 v4 h-4 z`).join("")}" fill="${GOLD}"/>`
    + `<path d="M0,33 H${FENCE_WIDTH} M0,45 H${FENCE_WIDTH}" stroke="#7d421c" stroke-width="4"/>`
    + `<path d="${pickets}" fill="#a85f2e" stroke="${BAKED}" stroke-width=".8"/>`
    + `<path d="${caps}" stroke="${ICING}" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`
    + `<path d="M9,29.5 H${FENCE_WIDTH}" stroke="${ICING}" stroke-width="2" stroke-dasharray="0 20" stroke-linecap="round"/>`
    + `<path d="${bank} V72 H0 Z" fill="${ICING}"/><path d="${bank}" stroke="#e8d9c4" stroke-width="3" fill="none" transform="translate(0,4)"/>`
    + `<path d="${glitter}" stroke="#b9d4ee" stroke-width="1.6" stroke-linecap="round"/>`;
})();

/** The gingerbread house (spectacle's shape, with a snow drift at its foot and the chimney behind the roof). */
const HOUSE = (() => {
  const candy: Point[][] = [[], [], []];
  for (let row = 0; row < 4; row += 1) {
    const span = 14 + 15 * row;
    for (let i = 0; i <= row + 1; i += 1) candy[(row + i) % 3]!.push([50 - span / 2 + (span / (1 + row)) * i, 22 + 7 * row]);
  }
  return `<rect x="66" y="12" width="10" height="20" fill="#8a4522"/><path d="M65,13 H77" stroke="${ICING}" stroke-width="3" stroke-linecap="round"/>`
    + `<rect x="16" y="44" width="68" height="52" fill="#a0522d"/><rect x="16" y="46" width="68" height="5" fill="${BAKED}" opacity=".45"/>`
    + `<path d="M8,48 L50,10 L92,48 Z" fill="#7c3f12"/>`
    + `<path d="M8,48 Q14,55 20,48 T32,48 T44,48 T56,48 T68,48 T80,48 T92,48 M50,10 L8,48 M50,10 L92,48" fill="none" stroke="${ICING}" stroke-width="3.4" stroke-linecap="round"/>`
    + ["#f472b6", ICING, "#4ade80"].map((color, i) => `<path d="${dots(candy[i]!, 2.6)}" fill="${color}"/>`).join("")
    + `<rect x="24" y="56" width="16" height="14" rx="1" fill="#fde047" stroke="${ICING}" stroke-width="1.8"/><path d="M32,56 V70 M24,63 H40" stroke="${ICING}" stroke-width="1.6"/>`
    + `<path d="M56,96 V70 C56,62 72,62 72,70 V96 Z" fill="#5b2a0c" stroke="${ICING}" stroke-width="1.8"/><circle cx="69" cy="82" r="1.2" fill="${GOLD}"/>`
    + `<circle cx="64" cy="58" r="5" fill="${ICING}"/><path d="M64,53 A5,5 0 0 1 69,58 L64,58 Z M64,63 A5,5 0 0 1 59,58 L64,58 Z" fill="#dc2626"/>`
    + `<path d="M16,93 H56 M72,93 H84" stroke="${ICING}" stroke-width="2.4" stroke-dasharray="2 3"/>`
    + `<path d="M4,100 C8,94 18,93 28,96 C38,93 48,95 54,97 L56,100 Z M70,100 C74,95 84,93 96,97 L98,100 Z" fill="${ICING}"/>`;
})();

/** A tree of stacked star cookies iced green, sugar pearls on the tips, a gold star on top (seen a little from above). */
const STAR_TREE = (() => {
  const layers: Point[] = [[97, 35], [85, 29.5], [74, 24.5], [64, 20], [55, 15.5], [47, 11.5], [40.5, 8]];
  return layers.map(([cy, radius], index) => {
    const turn = index % 2 ? Math.PI / 8 : 0;
    const shape = starPath(40, cy, 8, radius, radius * 0.66, turn, 0.36, Math.round);
    const tips = Array.from({ length: 8 }, (_, k): Point => {
      const a = (k / 8) * Math.PI * 2 - Math.PI / 2 + turn;
      return [40 + Math.cos(a) * radius * 0.9, cy + 1 + Math.sin(a) * radius * 0.9 * 0.36];
    }).filter(([, y]) => y > cy);
    return `<path d="${shape}" fill="${DOUGH_DARK}" stroke="${DOUGH_DARK}" transform="translate(0,3)"/>`
      + `<path d="${shape}" fill="#2f9e5a" stroke="#3fb26b"/>`
      + `<path d="${specks(tips)}" stroke="${ICING}" stroke-linecap="round"/>`;
  }).join("")
    + `<path d="${starPath(40, 32, 5, 8.6, 3.8)}" fill="${GOLD}" stroke="${GOLD}" stroke-width="1.6"/><path d="${starPath(40, 32, 5, 4.4, 1.9)}" fill="#fde68a"/>`;
})();

/** Smoke from the chimney, piped in icing like the rest of the house. */
const SMOKE = `<path d="M11,39 C6,35 7,30 12,29 C17,28 18,23 13,21 C8,19 9,14 14,13 C18,12 19,8 16,5 C14,3 15,1 17,1" stroke="${ICING}" stroke-width="2.2" fill="none" stroke-linecap="round" opacity=".9"/>`;

const GUMDROPS = ([[14, 12, RED], [34, 10, GREEN], [50, 8, GOLD]] as Array<[number, number, string]>).map(([x, h, color]) =>
  `<path d="M${x - h},22 C${x - h},${r1(22 - h * 1.9)} ${x + h},${r1(22 - h * 1.9)} ${x + h},22 Z" fill="${color}" stroke="${BAKED}" stroke-opacity=".35" stroke-width=".8"/>`
  + `<path d="M${r1(x - h * 0.5)},${r1(22 - h * 0.5)} c0,${r1(-h * 0.4)} ${r1(h * 0.2)},${r1(-h * 0.65)} ${r1(h * 0.4)},${r1(-h * 0.75)}" stroke="#ffffff" stroke-opacity=".75" stroke-width="1.4" fill="none" stroke-linecap="round"/>`
  + `<path d="${specks([[x + h * 0.3, 22 - h * 0.9], [x - h * 0.1, 22 - h * 0.35], [x + h * 0.55, 22 - h * 0.3]])}" stroke="#ffffff" stroke-opacity=".85" stroke-width="1.1" stroke-linecap="round"/>`).join("");

export const look: HolidayLook = {
  scene: (): Scene => join(
    item("gingerbread-warm", { left: "8%", right: "8%", top: "40px", height: "42%", background: "radial-gradient(ellipse at 50% 0, rgba(255,170,80,.2), transparent 70%)" }),
    item("gingerbread-moon", { right: "calc(6% - 20px)", top: "calc(19% + 52px)", width: "96px", height: "96px", borderRadius: "50%", background: "radial-gradient(circle, rgba(255,241,204,.2) 0, rgba(255,241,204,.07) 42%, rgba(255,241,204,0) 68%)" }, item("", { left: "26px", top: "26px", width: "44px", height: "44px" }, svg("0 0 40 40", MOON))),
    item("", { inset: 0 }, SKY),
    TWINKLES.map(([x, y, delay]) => item("gingerbread-twinkle", { left: `${x}%`, top: `${y}%`, animation: `cs-twinkle 4.6s ease-in-out ${-delay}s infinite` })).join(""),
    sugarSnow(61, 8),
    hangingCookies(),
    item("", { left: 0, right: 0, top: 0, height: "100px" }, svg(`0 0 ${EAVE_WIDTH} 84`, EAVE, "xMidYMin slice")),
  ),
  ground: () => join(
    item("", { left: 0, right: 0, bottom: 0, height: "58px" }, svg(`0 0 ${FENCE_WIDTH} 72`, FENCE, "xMidYMax slice")),
    item("", { right: "calc(3% + 74px)", bottom: "9px", width: "62px", height: "26px" }, svg("0 0 62 26", GUMDROPS)),
    item("", { right: "3%", bottom: "6px", width: "74px", height: "100px" }, svg("0 0 80 108", `<g stroke-width="2" stroke-linejoin="round">${STAR_TREE}</g>`, "xMidYMax meet")),
    item("", { left: "2%", bottom: "4px", width: "88px", height: "88px" }, svg("0 0 100 100", HOUSE)
      + item("gingerbread-window", { left: "6px", top: "36px", width: "44px", height: "44px", animation: "cs-glow 2.8s ease-in-out -1.2s infinite alternate" })
      + item("gingerbread-smoke", { left: "50px", top: "-29px", width: "24px", height: "40px", animation: "cs-gingerbread-smoke 3.6s ease-in-out -1s infinite alternate" }, svg("0 0 24 40", SMOKE))),
    item("gingerbread-man", { left: "calc(2% + 92px)", bottom: "12px", width: "32px", height: "32px", animation: "cs-wiggle 1.6s ease-in-out -0.4s infinite alternate" }, svg("0 0 32 32", MAN)),
  ),
  sceneCss: [
    ".chat-scene .cs-gingerbread-hang { transform-origin: 50% 0; }",
    ".chat-scene .cs-gingerbread-ribbon { left: 50%; top: 0; width: 2px; margin-left: -1px; background: repeating-linear-gradient(180deg, #e0473f 0 4px, #fff1e6 4px 6px); }",
    ".chat-scene .cs-gingerbread-twinkle { width: 3px; height: 3px; margin: -1.5px 0 0 -1.5px; border-radius: 50%; background: #fff8e7; box-shadow: 0 0 4px 1px rgba(255,236,200,.7); }",
    "@keyframes cs-gingerbread-snow { from { transform: translateY(0); } to { transform: translateY(calc(100% + 16px)); } }",
    ".chat-scene .cs-gingerbread-snow { top: 0; height: 100%; transition: opacity 1.4s ease; }",
    ".chat-scene .cs-gingerbread-snow::before { content: \"\"; position: absolute; left: 0; top: -10px; width: 100%; aspect-ratio: 1; border-radius: 50%; background: radial-gradient(circle, #ffffff 0 40%, rgba(255,250,243,.55) 56%, rgba(255,250,243,0) 72%); animation: cs-sway var(--s) ease-in-out var(--d) infinite alternate; animation-play-state: inherit; }",
    ".chat-scene .cs-gingerbread-warm, .chat-scene .cs-gingerbread-moon { transition: opacity 1.4s ease; }",
    "[data-chat-level=\"2\"] .cs-gingerbread-snow, [data-chat-level=\"3\"] .cs-gingerbread-snow { opacity: 0 !important; }",
    "[data-chat-level=\"3\"] .cs-gingerbread-warm { opacity: .45; }",
    "[data-chat-level=\"3\"] .cs-gingerbread-moon { opacity: 0; }",
  ],
  groundCss: [
    ".chat-scene .cs-gingerbread-window { border-radius: 50%; background: radial-gradient(circle, rgba(255,226,120,.7) 0, rgba(255,190,70,.3) 34%, rgba(255,190,70,0) 68%); }",
    "@keyframes cs-gingerbread-smoke { from { opacity: .62; transform: translateY(3px) scaleY(.9); } to { opacity: 1; transform: translateY(-2px) scaleY(1.05); } }",
    ".chat-scene .cs-gingerbread-smoke { transform-origin: 50% 100%; }",
    ".chat-scene .cs-gingerbread-man { transform-origin: 50% 100%; }",
  ],
  // Messages at the top start right under the eave: the cookies and their twine would show in pieces between the
  // rows, so they step back from the first message (the eave stays).
  topCss: [
    ".chat-scene .cs-gingerbread-hang { transition: opacity 1.4s ease; }",
    "[data-chat-level=\"1\"] .cs-gingerbread-hang, [data-chat-level=\"2\"] .cs-gingerbread-hang, [data-chat-level=\"3\"] .cs-gingerbread-hang { opacity: 0; }",
  ],
};
