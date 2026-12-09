/**
 * Christmas Eve (Wigilia): the evening the first star comes out. A deep indigo dusk with a starry sky and a big, softly
 * glowing first star with slow rays at the upper right; three woven straw stars hanging in the upper left; a small gold
 * sleigh crossing now and then and a rare shooting star; snowy spruces at both edges; below, a far forest on a snowy
 * ridge, a village with warm windows and a church, and a log cottage with a candle in the window, smoke from the
 * chimney, a fence and a lantern.
 *
 * Static art is one svg per piece with same-colour shapes merged into one path, written short (rounded, relative);
 * small discs and windows are strokes. Moving parts are nodes of their own that change only transform or opacity
 * (the sleigh too: it slides by transform).
 */
import { type HolidayLook, type Pt, type Scene, item, join, r1, seeded, slider, stars, svg } from "../chat-scene-kit";

// --- Small path helpers ---------------------------------------------------------------------------------------------

const xy = ([x, y]: Pt) => `${r1(x)},${r1(y)}`;
/** A dot, or a disc: drawn by a round-capped stroke as wide as the disc. */
const dot = (p: Pt) => `M${xy(p)}h0`;
const rect = (x: number, y: number, w: number, h: number) => `M${r1(x)},${r1(y)}h${r1(w)}v${r1(h)}h${r1(-w)}Z`;

/**
 * The same path, shorter: every point is rounded (whole numbers, or one decimal with `tenths`) and written relative to
 * the one before, so the markup stays small. Takes M L H V Q C Z (absolute) and h v (relative), as drawn here.
 */
function compact(d: string, tenths = false): string {
  const round = tenths ? r1 : Math.round;
  const tokens = d.match(/[MLHVQCZhv]|-?(?:\d+\.?\d*|\.\d+)/g) ?? [];
  const size: Record<string, number> = { M: 2, L: 2, H: 1, V: 1, h: 1, v: 1, Q: 4, C: 6, Z: 0 };
  let out = "";
  let last = "";
  let cur: Pt = [0, 0];
  let start: Pt = [0, 0];
  const text = (n: number) => String(round(n) || 0).replace(/^(-?)0\./, "$1.");
  const emit = (command: string, values: number[]) => {
    let body = "";
    values.map(text).forEach((part, k) => { body += k && !part.startsWith("-") ? `,${part}` : part; });
    if (command === last && command !== "m" && command !== "z") out += (body.startsWith("-") ? "" : " ") + body;
    else out += command + body;
    last = command;
  };
  for (let k = 0; k < tokens.length;) {
    const command = tokens[k]!;
    const n = size[command]!;
    const args = tokens.slice(k + 1, k + 1 + n).map(Number);
    k += 1 + n;
    const abs = (x: number, y: number): Pt => [round(x), round(y)];
    if (command === "Z") { emit("z", []); cur = start; continue; }
    if (command === "M") { const p = abs(args[0]!, args[1]!); if (out) emit("m", [p[0] - cur[0], p[1] - cur[1]]); else emit("M", p); cur = p; start = p; continue; }
    if (command === "L") { const p = abs(args[0]!, args[1]!); emit("l", [p[0] - cur[0], p[1] - cur[1]]); cur = p; continue; }
    if (command === "H" || command === "h") { const x = round(command === "H" ? args[0]! : cur[0] + args[0]!); emit("h", [x - cur[0]]); cur = [x, cur[1]]; continue; }
    if (command === "V" || command === "v") { const y = round(command === "V" ? args[0]! : cur[1] + args[0]!); emit("v", [y - cur[1]]); cur = [cur[0], y]; continue; }
    const points = Array.from({ length: n / 2 }, (_, j) => abs(args[2 * j]!, args[2 * j + 1]!));
    emit(command === "Q" ? "q" : "c", points.flatMap((p) => [p[0] - cur[0], p[1] - cur[1]]));
    cur = points[points.length - 1]!;
  }
  return out;
}

/** A smooth line through points (inner points are control points, the midpoints are on the line); `lead` draws to the first. */
const smooth = (points: Pt[], lead = true) => {
  let d = lead ? `L${xy(points[0]!)}` : "";
  for (let k = 1; k < points.length - 1; k += 1) {
    const [a, b] = [points[k]!, points[k + 1]!];
    d += `Q${xy(a)} ${k === points.length - 2 ? xy(b) : xy([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2])}`;
  }
  return d;
};

// --- Palette --------------------------------------------------------------------------------------------------------

const GOLD = "#fde68a";
const WALL = "#131a3a";
const SNOW = "#d0dcf0";
const SNOW_SHADE = "#8fa3c8";
const SNOW_RIM = "#f2f7ff";
const WINDOW = "#ffcc66";
const WINDOW_WARM = "#ffb84d";

// --- Sky --------------------------------------------------------------------------------------------------------------

/** Faint star dust: tiny dots, thicker towards the top (stretched box, the dots keep their size). */
function skyDust(seed: number, count: number): string {
  const random = seeded(seed);
  let faint = "";
  let bright = "";
  for (let k = 0; k < count; k += 1) {
    const point: Pt = [random() * 100, Math.pow(random(), 1.6) * 64];
    if (random() < 0.2) bright += dot(point);
    else faint += dot(point);
  }
  const stroke = (d: string, color: string, opacity: number, width: number) =>
    `<path d="${d}" stroke="${color}" stroke-opacity="${opacity}" stroke-width="${width}" stroke-linecap="round" fill="none" vector-effect="non-scaling-stroke"/>`;
  return item("", { inset: 0 }, svg("0 0 100 100", stroke(faint, "#c7d2fe", 0.38, 1) + stroke(bright, "#eef2ff", 0.7, 1.4), "none"));
}

/** The first star at the upper right: a breathing halo, slow rays, a tail towards the village, a lens streak, the core. */
const STAR_X = "72%";
const STAR_Y = "13%";
const sx = (dx: number) => `calc(${STAR_X} - ${dx}px)`;
const sy = (dy: number) => `calc(${STAR_Y} - ${dy}px)`;
const STAR_CORE = `<path d="M0,-32 C1.4,-7 7,-1.4 32,0 C7,1.4 1.4,7 0,32 C-1.4,7 -7,1.4 -32,0 C-7,-1.4 -1.4,-7 0,-32 Z" fill="#fff6dc"/>`
  + `<path d="M0,-15 C1,-3 3,-1 15,0 C3,1 1,3 0,15 C-1,3 -3,1 -15,0 C-3,-1 -1,-3 0,-15 Z" fill="#fff6dc" opacity=".7" transform="rotate(45)"/>`
  + `<circle r="3.4" fill="#ffffff"/>`;
const firstStar = () => join(
  item("", { left: sx(160), top: sy(160), width: "320px", height: "320px", borderRadius: "50%", background: "radial-gradient(circle, rgba(253,230,170,.08), rgba(165,180,252,.03) 40%, transparent 66%)" }),
  item("christmaseve-halo", { left: sx(85), top: sy(85), width: "170px", height: "170px" }),
  item("christmaseve-rays", { left: sx(115), top: sy(115), width: "230px", height: "230px" }),
  item("", { left: sx(140), top: sy(4), width: "140px", height: "8px", borderRadius: "4px", transformOrigin: "100% 50%", transform: "rotate(-24deg)", background: "linear-gradient(90deg, transparent, rgba(255,236,190,.12))" }),
  item("", { left: sx(140), top: sy(1), width: "140px", height: "2px", transformOrigin: "100% 50%", transform: "rotate(-24deg)", background: "linear-gradient(90deg, transparent, rgba(255,244,214,.45))" }),
  item("", { left: sx(72), top: sy(0.5), width: "144px", height: "1px", background: "linear-gradient(90deg, transparent, rgba(255,246,220,.5), transparent)" }),
  item("christmaseve-core", { left: sx(34), top: sy(34), width: "68px", height: "68px" }, svg("-34 -34 68 68", STAR_CORE)),
);

/** A rare gold sleigh with two deer, facing left (flipped) and leaving a trail of sparkle. */
const DEER = `<path d="M0,8 C0,4 4,3 10,3 H17 C20,3 21,1 22,-2 L24,-1 C24,3 23,6 21,8 C20,10 17,11 15,11 H5 C2,11 0,11 0,8 Z"/>`
  + `<path d="M3,10 L1,17 M6,11 L7,17 M13,11 L11,17 M17,10 L20,16 M22,-2 L20,-6 M22,-2 L25,-6 M20,-6 L18,-7 M25,-6 L27,-8" stroke="${GOLD}" stroke-width="1" stroke-linecap="round" fill="none"/>`;
const EVE_SLEIGH = `<g fill="${GOLD}">`
  + `<path d="M8,14 H30 C33,14 34,18 33,21 H12 C9,21 7,18 8,14 Z M15,14 C14,8 18,5 21,6 C25,5 27,9 25,14 Z"/>`
  + `<g transform="translate(56,8)">${DEER}</g><g transform="translate(86,8)">${DEER}</g></g>`
  + `<path d="M8,14 C6,9 8,5 12,6" stroke="${GOLD}" stroke-width="1.2" fill="none" stroke-linecap="round"/>`
  + `<path d="M4,25 H34 C38,25 40,22 39,19 M14,21 V25 M28,21 V25" stroke="${GOLD}" stroke-width="1.6" fill="none" stroke-linecap="round"/>`
  + `<path d="M33,15 Q46,12 58,16 M70,15 Q80,12 88,16" stroke="${GOLD}" stroke-width=".8" fill="none"/>`
  + [0, 1, 2, 3, 4].map((k) => `<circle cx="${-2 - k * 5}" cy="${r1(20 + k * 0.8)}" r="${r1(1.2 - k * 0.17)}" fill="${GOLD}" opacity="${r1(0.8 - k * 0.15)}"/>`).join("");
const sleigh = (): Scene => {
  const ride = slider({ name: "christmaseve-sleigh", sprite: svg("0 -8 120 36", EVE_SLEIGH), width: 84, height: 25, top: "30%", duration: 48, delay: -30, share: 0.2, back: true, bob: 3.2, opacity: 0.75 });
  return { html: item("christmaseve-sky", { inset: 0 }, ride.html), css: ride.css };
};

// --- Straw stars hanging in the upper left ---------------------------------------------------------------------------------

/** A woven straw star: eight slim rays (four long), eight short ones between, a red thread ring and a gold knot. */
function strawStar(radius: number): string {
  let main = "";
  let small = "";
  let lit = "";
  for (let k = 0; k < 8; k += 1) {
    const a = (k * Math.PI) / 4 - Math.PI / 2;
    const [cx, cy] = [Math.cos(a), Math.sin(a)];
    const len = k % 2 ? radius * 0.74 : radius;
    main += `M${xy([-cy * 1.25, cx * 1.25])}L${xy([cx * len, cy * len])}L${xy([cy * 1.25, -cx * 1.25])}Z`;
    lit += `M${xy([cx * 2.4, cy * 2.4])}L${xy([cx * len * 0.86, cy * len * 0.86])}`;
    const b = a + Math.PI / 8;
    const [bx, by] = [Math.cos(b), Math.sin(b)];
    small += `M${xy([-by * 0.7, bx * 0.7])}L${xy([bx * radius * 0.5, by * radius * 0.5])}L${xy([by * 0.7, -bx * 0.7])}Z`;
  }
  const ring = Array.from({ length: 8 }, (_, k) => { const a = (k * Math.PI) / 4 + Math.PI / 8 - Math.PI / 2; return `${k ? "L" : "M"}${xy([Math.cos(a) * radius * 0.3, Math.sin(a) * radius * 0.3])}`; }).join("") + "Z";
  return `<path d="${compact(small, true)}" fill="#c9973f"/><path d="${compact(main, true)}" fill="#ecc56b"/>`
    + `<path d="${compact(lit, true)}" stroke="#fff4d2" stroke-width=".45" stroke-linecap="round" fill="none"/>`
    + `<path d="${compact(ring, true)}" stroke="#c42a40" stroke-width=".8" fill="none"/><circle r="1.3" fill="#f6d27a"/>`;
}
/** A straw star on a thread from the top edge, swinging a little. */
const hangingStar = (left: number, thread: number, radius: number, time: number, delay: number) =>
  item("", { left: `${left - radius - 2}px`, top: 0, width: `${2 * radius + 4}px`, height: `${thread + 2 * radius + 4}px`, transformOrigin: "50% 0", animation: `cs-swing ${time}s ease-in-out ${delay}s infinite alternate` },
    svg(`${-radius - 2} 0 ${2 * radius + 4} ${thread + 2 * radius + 4}`, `<path d="M0,0 V${thread + 2}" stroke="#d8b25a" stroke-opacity=".7" stroke-width=".6"/><circle cy="${thread + 1}" r=".9" fill="#c42a40"/><g transform="translate(0,${thread + radius + 2})">${strawStar(radius)}</g>`));

// --- Spruces ---------------------------------------------------------------------------------------------------------------

type Spruce = { body: string; snow: string; under: string; rim: string };

/** A spruce of drooping layers in a 0 0 100 300 box (trunk at the bottom centre), with snow clumps on every layer. */
function spruce(seed: number, tiers: number): Spruce {
  const random = seeded(seed);
  const cx = 50;
  const top = 10;
  const bottom = 286;
  let body = rect(46.5, 280, 7, 20);
  let snow = "";
  let under = "";
  let rim = "";
  for (let i = 0; i < tiers; i += 1) {
    const yb = top + ((bottom - top) * (i + 1)) / tiers;
    const ya = i === 0 ? top : yb - ((bottom - top) / tiers) * 1.9;
    const w = 7 + 41 * Math.pow((i + 1) / tiers, 0.85);
    const hem = (x: number) => yb - 7 * (1 - Math.pow(Math.abs(x - cx) / w, 2));
    const teeth = 3 + Math.round(w / 10);
    const edge: Pt[] = [];
    for (let k = 0; k <= teeth * 2; k += 1) {
      const x = cx + w - (2 * w * k) / (teeth * 2);
      edge.push([x, hem(x) + (k % 2 ? 2.5 + random() * 3 : 0) + (k === 0 || k === teeth * 2 ? 3 : 0)]);
    }
    body += `M${cx},${r1(ya)}C${xy([cx + w * 0.42, ya + (yb - ya) * 0.5])} ${xy([cx + w * 0.92, yb - 7])} ${xy(edge[0]!)}`
      + `${edge.slice(1).map((p) => `L${xy(p)}`).join("")}C${xy([cx - w * 0.92, yb - 7])} ${xy([cx - w * 0.42, ya + (yb - ya) * 0.5])} ${cx},${r1(ya)}Z`;
    // two or three clumps of snow resting on the layer
    const clumps = w > 24 ? [[-0.86, -0.3], [-0.2, 0.32], [0.42, 0.9]] : [[-0.8, -0.05], [0.12, 0.86]];
    for (const [from, to] of clumps) {
      const x0 = cx + w * from!;
      const x1 = cx + w * to!;
      const h = 3.2 + random() * 2.6 + w * 0.05;
      const tops: Pt[] = [0, 0.22, 0.52, 0.8, 1].map((t, k) => { const x = x0 + (x1 - x0) * t; return [x, hem(x) - 2 - (k === 0 || k === 4 ? 0 : h * (0.7 + random() * 0.45))]; });
      const bottoms: Pt[] = [1, 0.5, 0].map((t) => { const x = x0 + (x1 - x0) * t; return [x, hem(x) - 0.5 + (t === 0.5 ? 1.8 : 0)]; });
      snow += `M${xy(tops[0]!)}${smooth(tops, false)}${smooth(bottoms)}Z`;
      under += `M${xy([bottoms[0]![0] - 1, bottoms[0]![1] + 0.8])}${smooth(bottoms.map(([x, y]) => [x, y + 0.8] as Pt), false)}`;
      if (from! > -0.3) rim += `M${xy(tops[1]!)}${smooth(tops.slice(1, 4), false)}`;
    }
  }
  return { body: compact(body), snow: compact(snow, true), under: compact(under, true), rim: compact(rim, true) };
}
const paintSpruce = (p: Spruce, body: string, snow: string, shade: string) =>
  `<path d="${p.body}" fill="${body}"/><path d="${p.under}" stroke="${shade}" stroke-width="1.6" stroke-linecap="round" fill="none"/>`
  + `<path d="${p.snow}" fill="${snow}"/><path d="${p.rim}" stroke="${SNOW_RIM}" stroke-width="1.1" stroke-linecap="round" fill="none" opacity=".85"/>`;
const SPRUCE_LEFT = paintSpruce(spruce(5, 7), "#10173a", "#b6c5e2", "#5f729c");
const SPRUCE_RIGHT = paintSpruce(spruce(6, 8), "#111839", SNOW, "#6f84ae");

// --- Far ridge and village ------------------------------------------------------------------------------------------------

/** A forested ridge far away (840-wide box, 1:1 on most panels, cut at the sides on narrow ones). */
function farRidge(): string {
  const random = seeded(41);
  let trees = "";
  for (let k = 0; k < 74; k += 1) {
    const x = Math.round(k * 11.6 + random() * 7);
    const base = 62 + Math.sin(x / 90) * 6 + Math.sin(x / 37) * 3;
    const h = 10 + random() * 18;
    const W = Math.round(h * 0.3);
    const A = Math.round(h * 0.18);
    const C = Math.round(h * 0.08);
    const B = Math.round(h * 0.5);
    trees += `M${x},${Math.round(base - h)}l${A},${B}h${-C}l${W - A + C},${Math.round(h) - B + 2}h${-2 * W}l${W - A + C},${B - Math.round(h) - 2}h${-C}z`;
  }
  const line = "M0,64 C120,54 220,70 340,62 C460,54 560,68 680,60 C760,55 810,60 840,58";
  const hills = "M0,40 C90,30 170,44 270,36 C370,28 450,40 560,33 C660,27 760,38 840,32";
  const farms = [[96, 55], [233, 63], [508, 58], [615, 61], [742, 56]].map(([x, y]) => dot([x!, y!])).join("");
  return `<path d="${hills} L840,90 L0,90 Z" fill="#232c5a" opacity=".7"/><path d="${hills}" stroke="#8090c0" stroke-width="1" stroke-opacity=".25" fill="none"/>`
    + `<path d="${line} L840,90 L0,90 Z" fill="#26315e"/><path d="${line}" stroke="#6274a8" stroke-width="1" stroke-opacity=".45" fill="none"/><path d="${trees}" fill="#171e47"/>`
    + `<path d="${farms}" stroke="${WINDOW_WARM}" stroke-opacity=".22" stroke-width="7" stroke-linecap="round" fill="none"/><path d="${farms}" stroke="${WINDOW}" stroke-width="1.8" stroke-linecap="round" fill="none"/>`;
}

type House = { x: number; w: number; h: number; roof: number; chimney: boolean; lit: number[]; blink?: number };

/** Houses along the ridge foot: walls, snowy roofs with a lit right rim, chimneys, warm windows, a church in the middle. */
function village(): string {
  const random = seeded(31);
  const base = 58;
  const houses: House[] = [];
  let x = 6;
  let index = 0;
  while (x < 820) {
    const w = 26 + random() * 18;
    if (x > 318 && x < 386) { x = 412; continue; }
    houses.push({ x, w, h: 15 + random() * 10, roof: 9 + random() * 6, chimney: random() < 0.55, lit: [random() < 0.75 ? 1 : 0, random() < 0.5 ? 1 : 0], blink: index % 3 === 1 ? index : undefined });
    x += w + 10 + random() * 22;
    index += 1;
  }
  let walls = "";
  let roofs = "";
  let shade = "";
  let rims = "";
  let caps = "";
  let lit = "";
  let dark = "";
  let halos = "";
  let muntins = "";
  let blink = "";
  for (const house of houses) {
    const top = base - house.h;
    const apex = top - house.roof;
    const mid = house.x + house.w / 2;
    walls += rect(house.x, top, house.w, house.h + 4);
    if (house.chimney) {
      const cx = house.x + house.w * 0.72;
      walls += rect(cx, apex + house.roof * 0.35 - 7, 4, 9);
      caps += rect(cx - 0.8, apex + house.roof * 0.35 - 8.5, 5.6, 2.2);
    }
    roofs += `M${r1(house.x - 3)},${r1(top + 1)}L${r1(mid)},${r1(apex)}L${r1(house.x + house.w + 3)},${r1(top + 1)}Q${r1(mid + house.w * 0.3)},${r1(top + 3)} ${r1(mid)},${r1(top + 1.5)}Q${r1(mid - house.w * 0.3)},${r1(top + 3.4)} ${r1(house.x - 3)},${r1(top + 1)}Z`;
    shade += `M${r1(house.x - 3)},${r1(top + 1)}L${r1(mid)},${r1(apex)}L${r1(mid)},${r1(top + 1.5)}Q${r1(mid - house.w * 0.3)},${r1(top + 3.4)} ${r1(house.x - 3)},${r1(top + 1)}Z`;
    rims += `M${r1(mid)},${r1(apex)}L${r1(house.x + house.w + 3)},${r1(top + 1)}`;
    house.lit.forEach((on, k) => {
      const wx = house.x + house.w * (k ? 0.6 : 0.2);
      const wy = top + 5;
      if (house.w < 32 && k) return;
      if (!on) { dark += `M${r1(wx + 2.5)},${r1(wy)}v6`; return; }
      if (house.blink !== undefined && k === 0) blink += `<rect x="${r1(wx)}" y="${r1(wy)}" width="5" height="6" fill="${WINDOW}" class="cs-win" style="animation-delay: ${-r1((house.blink * 1.7) % 6)}s"/>`;
      else lit += `M${r1(wx + 2.5)},${r1(wy)}v6`;
      halos += dot([wx + 2.5, wy + 3]);
      muntins += `M${r1(wx + 2.5)},${r1(wy)}v6M${r1(wx)},${r1(wy + 3)}h5`;
    });
  }
  // The church: nave, tower with a spire, a lit rose window and an open, lit door.
  const cx = 350;
  const church = rect(cx, base - 24, 44, 28) + rect(cx + 15, base - 46, 14, 50) + `M${cx + 13},${base - 46}L${cx + 22},${base - 72}L${cx + 31},${base - 46}Z`;
  const churchSnow = `M${cx - 3},${base - 23}L${cx + 15},${base - 34}L${cx + 15},${base - 30}L${cx + 2},${base - 22}Z M${cx + 29},${base - 30}L${cx + 29},${base - 34}L${cx + 47},${base - 23}L${cx + 42},${base - 22}Z M${cx + 12},${base - 45}L${cx + 22},${base - 72}L${cx + 32},${base - 45}L${cx + 27},${base - 46}L${cx + 22},${base - 62}L${cx + 17},${base - 46}Z`;
  const churchLit = `<circle cx="${cx + 22}" cy="${base - 36}" r="3.2" fill="${WINDOW}"/><path d="M${cx + 18},${base + 4}V${base - 7}A4,4 0 0 1 ${cx + 26},${base - 7}V${base + 4}Z" fill="${WINDOW}"/>`;
  const churchArch = `M${cx + 6},${base - 6}V${base - 14}A2.5,2.5 0 0 1 ${cx + 11},${base - 14}V${base - 6}Z M${cx + 33},${base - 6}V${base - 14}A2.5,2.5 0 0 1 ${cx + 38},${base - 14}V${base - 6}Z`;
  // Small snowy firs between the houses.
  let firs = "";
  let firSnow = "";
  for (const fx of [150, 300, 330, 404, 560, 700, 780]) {
    const h = 16 + ((fx * 7) % 9);
    for (let t = 0; t < 3; t += 1) {
      const y0 = base + 2 - h + t * h * 0.28;
      const y1 = y0 + h * 0.42;
      const w = h * (0.18 + t * 0.07);
      firs += `M${fx},${r1(y0)}L${r1(fx + w)},${r1(y1)}L${r1(fx - w)},${r1(y1)}Z`;
      firSnow += `M${r1(fx - w)},${r1(y1)}L${r1(fx - w * 0.5)},${r1(y1 - 2)}L${r1(fx + w * 0.5)},${r1(y1 - 1.4)}L${r1(fx + w)},${r1(y1)}Z`;
    }
  }
  const drift = "M0,57 C120,51 260,61 380,56 C500,51 620,59 840,54";
  return `<path d="${compact(halos, true)}" stroke="${WINDOW_WARM}" stroke-opacity=".13" stroke-width="16" stroke-linecap="round" fill="none"/>`
    + `<path d="${dot([cx + 22, base - 36])}${dot([cx + 22, base - 2])}" stroke="${WINDOW_WARM}" stroke-opacity=".13" stroke-width="20" stroke-linecap="round" fill="none"/>`
    + `<path d="${compact(walls + church, true)}" fill="${WALL}"/>`
    + `<path d="${compact(firs, true)}" fill="#10183a"/><path d="${compact(firSnow, true)}" fill="${SNOW_SHADE}"/>`
    + `<path d="${compact(roofs, true)}" fill="${SNOW}"/><path d="${compact(shade + churchSnow, true)}" fill="${SNOW_SHADE}" opacity=".55"/>`
    + `<path d="${compact(rims, true)}" stroke="${SNOW_RIM}" stroke-width="1" fill="none" stroke-linecap="round"/><path d="${compact(caps, true)}" fill="${SNOW}"/>`
    + `<path d="${compact(churchSnow)}" fill="${SNOW}" opacity=".7"/>`
    + `<path d="${compact(lit, true)}" stroke="${WINDOW}" stroke-width="5" fill="none"/>${churchLit}${blink}`
    + `<path d="${compact(dark, true)}" stroke="#0c1230" stroke-width="5" fill="none"/><path d="${churchArch}" fill="#0c1230"/>`
    + `<path d="${compact(muntins, true)}" stroke="#7a4a12" stroke-width=".7" fill="none"/>`
    + `<path d="${drift} L840,70 L0,70 Z" fill="#22305c"/><path d="${drift}" stroke="#c3d1ec" stroke-opacity=".45" stroke-width="1.2" fill="none"/>`;
}

// --- The cottage (lower right), with smoke, a fence and a lantern ----------------------------------------------------------

const COTTAGE = [
  // warm light on the snow under the windows, glow around them
  `<path d="M14,76 L34,76 L40,86 L8,86 Z M52,76 L72,76 L78,86 L46,86 Z" fill="${WINDOW}" opacity=".08"/>`,
  `<path d="${dot([23.5, 55])}${dot([60.5, 55])}" stroke="${WINDOW_WARM}" stroke-opacity=".12" stroke-width="30" stroke-linecap="round" fill="none"/>`,
  // fence to the left, lantern post
  `<path d="M-50,70 V54 M-41,70 V53 M-32,70 V54 M-10,70 V54 M-1,70 V55 M-53,58 H2 M-53,64 H2" stroke="#0b1029" stroke-width="2" fill="none"/>`,
  `<path d="M-21,74 V48 M-25,48 H-17" stroke="#0b1029" stroke-width="1.6" fill="none"/><path d="M-24.5,40 L-17.5,40 L-18.5,47 L-23.5,47 Z" fill="#0b1029"/><path d="M-23,41.5 L-19,41.5 L-19.6,46 L-22.4,46 Z" fill="${WINDOW}"/>`,
  `<path d="${dot([-50, 53.5])}${dot([-41, 52.5])}${dot([-32, 53.5])}${dot([-10, 53.5])}${dot([-1, 54.5])}${dot([-21, 39])}" stroke="${SNOW}" stroke-width="2.6" stroke-linecap="round" fill="none"/>`,
  `<path d="M-54,57.2 H2 M-54,63.2 H2" stroke="${SNOW_SHADE}" stroke-width=".8" fill="none" opacity=".8"/>`,
  // chimney, roof and its snow, icicles
  `<path d="${rect(56, 10, 8, 22)}M2,38 L42,10 L82,38 Z" fill="${WALL}"/>`,
  `<path d="M0,39 L42,7 L84,39 Q77,42.5 70,39.8 Q63,43 56,40 Q49,42.8 42,40 Q35,43 28,40 Q21,42.6 14,39.8 Q7,42.4 0,39 Z" fill="${SNOW}"/>`,
  `<path d="M0,39 L42,7 L42,40 Q35,43 28,40 Q21,42.6 14,39.8 Q7,42.4 0,39 Z" fill="${SNOW_SHADE}" opacity=".5"/>`,
  `<path d="M42,7 L84,39" stroke="${SNOW_RIM}" stroke-width="1.2" stroke-linecap="round"/>`,
  `<path d="${rect(54.5, 7.5, 11, 3.5)}M12,41 L13,45.5 L14,41 Z M24,41.5 L25,47 L26,41.5 Z M33,41.5 L34,44.5 L35,41.5 Z M50,41.5 L51,46 L52,41.5 Z M66,41.5 L67,44 L68,41.5 Z M74,41 L75,45 L76,41 Z" fill="${SNOW}"/>`,
  // log wall with a lit right edge, logs, door with a wreath
  `<path d="${rect(10, 40, 64, 36)}" fill="#18214a"/><path d="${rect(68, 40, 6, 36)}" fill="#1d2853"/>`,
  `<path d="M10,46 H74 M10,52 H74 M10,58 H74 M10,64 H74 M10,70 H74" stroke="${WALL}" stroke-width=".9" fill="none"/>`,
  `<path d="${rect(36, 54, 12, 22)}" fill="#0f1530"/>`,
  `<circle cx="42" cy="60" r="3.2" stroke="#2f6b4a" stroke-width="1.7" fill="none"/><path d="${dot([42, 63])}" stroke="#d1243f" stroke-width="2" stroke-linecap="round"/>`,
  // windows (they flicker now and then), a candle, muntins, snowy sills
  `<rect x="17" y="48" width="13" height="13" fill="${WINDOW}" class="cs-win" style="animation-delay: -2.4s"/>`,
  `<rect x="54" y="48" width="13" height="13" fill="${WINDOW}" class="cs-win" style="animation-delay: -4.9s"/>`,
  `<path d="${rect(19.5, 56.5, 2, 4.5)}" fill="#fff7e6"/><path d="M20.5,53.2 C21.6,54.6 21.4,55.8 20.5,56.2 C19.6,55.8 19.4,54.6 20.5,53.2 Z" fill="#fff3b0"/>`,
  `<path d="M23.5,48 V61 M17,54.5 H30 M60.5,48 V61 M54,54.5 H67" stroke="#7a4a12" stroke-width="1.2" fill="none"/>`,
  `<path d="${rect(15.5, 61, 16, 2.2)}${rect(52.5, 61, 16, 2.2)}${rect(34.5, 74.5, 15, 2)}" fill="${SNOW}"/>`,
].join("");

const smoke = [10, 13, 16, 19].map((size, k) => item("christmaseve-smoke", { left: `${60 - size / 2}px`, top: `${5 - size / 2}px`, width: `${size}px`, height: `${size}px`, animationDelay: `${-k * 2.5}s` })).join("");
const lanternGlow = item("christmaseve-lantern", { left: "-39px", top: "25px", width: "36px", height: "36px" });

/** The snow in front: two drifts with a lit rim and a few glints. */
function frontSnow(): string {
  const random = seeded(77);
  let glints = "";
  for (let k = 0; k < 26; k += 1) glints += dot([random() * 840, 14 + random() * 14]);
  const back = "M0,12 C100,6 210,16 330,11 C450,6 560,14 680,9 C750,6 800,10 840,8";
  const front = "M0,19 C140,12 280,22 420,16 C540,11 660,19 840,14";
  return `<path d="${back} L840,30 L0,30 Z" fill="#273766"/><path d="${front} L840,30 L0,30 Z" fill="#2e4175"/>`
    + `<path d="${back}" stroke="#b8c8e6" stroke-opacity=".35" stroke-width="1" fill="none"/><path d="${front}" stroke="#d6e4fa" stroke-opacity=".55" stroke-width="1.3" fill="none"/>`
    + `<path d="${compact(glints, true)}" stroke="#f8fbff" stroke-opacity=".75" stroke-width="1.2" stroke-linecap="round" fill="none"/>`;
}

// --- The look -------------------------------------------------------------------------------------------------------------

export const look: HolidayLook = {
  scene: (): Scene => join(
    // dusk: a violet and amber glow over the horizon
    item("", { left: 0, right: 0, bottom: "70px", height: "240px", background: "linear-gradient(180deg, transparent, rgba(129,140,248,.09) 45%, rgba(244,114,182,.06) 72%, rgba(251,191,36,.1) 100%)" }),
    skyDust(83, 90),
    stars(81, 22, 50, ["#ffffff", "#dbeafe", "#fde68a"]),
    firstStar(),
    item("christmaseve-shoot", { left: "5%", top: "31%", width: "70px", height: "2px" }),
    sleigh(),
    hangingStar(42, 24, 15, 5.6, -1.4),
    hangingStar(80, 50, 11, 4.8, -3.1),
    hangingStar(113, 14, 9, 5.2, -0.6),
    item("", { left: 0, right: 0, bottom: "40px", height: "90px" }, svg("0 0 840 90", farRidge(), "xMidYMax slice")),
    item("", { left: 0, right: 0, bottom: "16px", height: "70px" }, svg("0 0 840 70", village(), "xMidYMax slice")),
    item("", { left: "-30px", bottom: 0, width: "96px", height: "36%" }, svg("0 0 100 300", SPRUCE_LEFT, "xMinYMax meet")),
    item("", { right: "-28px", bottom: 0, width: "112px", height: "50%" }, svg("0 0 100 300", SPRUCE_RIGHT, "xMaxYMax meet")),
  ),
  ground: (): Scene => join(
    item("", { right: "84px", bottom: "12px", width: "84px", height: "76px" }, svg("0 0 84 76", COTTAGE) + lanternGlow + smoke),
    item("", { left: 0, right: 0, bottom: 0, height: "30px" }, svg("0 0 840 30", frontSnow(), "xMidYMax slice")),
  ),
  sceneCss: [
    ".chat-scene .cs-christmaseve-halo { border-radius: 50%; background: radial-gradient(circle, rgba(255,244,214,.55) 0, rgba(253,224,138,.2) 16%, rgba(253,224,138,.06) 34%, transparent 60%); animation: cs-glow 5s ease-in-out infinite alternate; }",
    ".chat-scene .cs-christmaseve-rays { border-radius: 50%; background: repeating-conic-gradient(from 0deg, rgba(255,240,200,.16) 0 2deg, transparent 2deg 22.5deg); -webkit-mask-image: radial-gradient(circle, #000 0 12%, transparent 60%); mask-image: radial-gradient(circle, #000 0 12%, transparent 60%); animation: cs-spin 90s linear infinite; transition: opacity 1.4s ease; }",
    ".cs-christmaseve-core { animation: cs-christmaseve-pulse 4.2s ease-in-out infinite alternate; }",
    "@keyframes cs-christmaseve-pulse { from { transform: scale(.94); opacity: .85; } to { transform: scale(1.04); opacity: 1; } }",
    ".chat-scene .cs-christmaseve-shoot { border-radius: 2px; background: linear-gradient(90deg, rgba(255,255,255,0), rgba(255,250,235,.85)); opacity: 0; transform-origin: 100% 50%; animation: cs-christmaseve-shoot 19s ease-in 4s infinite; }",
    "@keyframes cs-christmaseve-shoot { 0%, 93% { opacity: 0; transform: translate(0, 0) rotate(22deg) scaleX(.3); } 94.5% { opacity: 1; } 98%, 100% { opacity: 0; transform: translate(120px, 48px) rotate(22deg) scaleX(1); } }",
    ".chat-scene .cs-christmaseve-sky { transition: opacity 1.4s ease; }",
    "[data-chat-level=\"2\"] .cs-christmaseve-shoot, [data-chat-level=\"3\"] .cs-christmaseve-shoot { visibility: hidden; }",
    "[data-chat-level=\"3\"] .cs-christmaseve-sky { opacity: 0; }",
    // A full chat: the hidden sky's sleigh and its bob stop too. !important, since they carry their animation inline.
    "[data-chat-level=\"3\"] .cs-christmaseve-sky .cs { animation-play-state: paused !important; }",
    "[data-chat-level=\"3\"] .cs-christmaseve-rays { opacity: .5; }",
  ],
  groundCss: [
    ".chat-scene .cs-christmaseve-smoke { border-radius: 50%; background: radial-gradient(circle, rgba(214,224,242,.22), rgba(214,224,242,.08) 45%, transparent 70%); opacity: 0; animation: cs-christmaseve-smoke 10s ease-out infinite; }",
    "@keyframes cs-christmaseve-smoke { 0% { transform: translate(0, 0) scale(.5); opacity: 0; } 12% { opacity: 1; } 100% { transform: translate(-20px, -58px) scale(3, 2.4); opacity: 0; } }",
    ".chat-scene .cs-christmaseve-lantern { border-radius: 50%; background: radial-gradient(circle, rgba(255,204,102,.42), rgba(255,184,77,.12) 40%, transparent 70%); animation: cs-glow 3.6s ease-in-out infinite alternate; }",
  ],
};
