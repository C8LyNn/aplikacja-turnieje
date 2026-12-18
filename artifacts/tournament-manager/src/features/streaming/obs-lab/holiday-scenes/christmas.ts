/**
 * Christmas: a velvet evening. A fir garland with glass bulbs and a red bow along the top, glass baubles hanging from
 * it, a tall lit tree with a foil star standing in the snow at the right edge, soft warm bokeh, a few near snowflakes;
 * below, a snow bank with wrapped presents. The far snow is the look's own particle layer.
 *
 * Same-colour shapes are merged into one path; small discs are drawn as round-capped dots (`M x,y h0` with a stroke
 * as wide as the disc), which keeps the markup small.
 */
import {
  type HolidayLook, type Pt, type Scene,
  RED_BOW, XMAS_BULBS, XMAS_CSS,
  firNeedles, firTier, item, join, quadAt, quadDir, r1, seeded, snowfall, svg,
} from "../chat-scene-kit";

// --- Small path helpers ---------------------------------------------------------------------------------------------

/** A dot at a point: drawn by a round-capped stroke, so its diameter is the stroke width. */
const dot = ([x, y]: Pt) => `M${r1(x)},${r1(y)}h0`;
/** A point turned by `deg` degrees around a centre. */
const turn = ([x, y]: Pt, [cx, cy]: Pt, deg: number): Pt => {
  const a = (deg * Math.PI) / 180;
  return [cx + (x - cx) * Math.cos(a) - (y - cy) * Math.sin(a), cy + (x - cx) * Math.sin(a) + (y - cy) * Math.cos(a)];
};
const at = ([x, y]: Pt) => `${r1(x)},${r1(y)}`;
/** An ellipse centred on `c` with radii rx, ry, turned by `deg`, as two arcs. */
const ellipse = (c: Pt, rx: number, ry: number, deg: number) => {
  const top = turn([c[0], c[1] - ry], c, deg);
  const bottom = turn([c[0], c[1] + ry], c, deg);
  return `M${at(top)}A${rx},${ry} ${deg} 1 0 ${at(bottom)}A${rx},${ry} ${deg} 1 0 ${at(top)}`;
};
/** Whole numbers written one after another, a comma only where the next one has no minus sign to start it. */
const numbers = (values: number[]) => values.map((v, k) => (k > 0 && v >= 0 ? `,${v}` : `${v}`)).join("");
/**
 * Fir needles from the kit, written as relative strokes (the same strokes, about half as long): each needle is a
 * relative move and the line after it (the line needs no command letter after a move), drawn from whichever of its ends
 * is the shorter move from the last one (a round-capped stroke looks the same either way).
 */
const compactNeedles = (d: string) => {
  let pen: Pt | null = null;
  return [...d.matchAll(/M(-?\d+),(-?\d+) L(-?\d+),(-?\d+)/g)].map((m) => {
    const ends: [Pt, Pt] = [[Number(m[1]), Number(m[2])], [Number(m[3]), Number(m[4])]];
    if (!pen) {
      pen = ends[1];
      return `M${ends[0][0]},${ends[0][1]}l${numbers([ends[1][0] - ends[0][0], ends[1][1] - ends[0][1]])}`;
    }
    const from = pen;
    const ways = [ends, [ends[1], ends[0]] as [Pt, Pt]].map(([a, b]) => numbers([a[0] - from[0], a[1] - from[1], b[0] - a[0], b[1] - a[1]]));
    const flip = ways[1]!.length < ways[0]!.length;
    pen = flip ? ends[0] : ends[1];
    return `m${ways[flip ? 1 : 0]}`;
  }).join("");
};
/** A four-point sparkle of radius 6 centred on 0,0. */
const SPARKLE = "M0,-6Q0,0 6,0Q0,0 0,6Q0,0 -6,0Q0,0 0,-6Z";

// --- The tree (viewBox 0 -24 128 324, standing on y 300) -----------------------------------------------------------

const CX = 64;
const TIERS = [4, 4, 6, 6, 8, 8].map((n, i) => { const a = 16 + 36 * i; return { a, b: a + 50 + 4 * i, hw: 13 + 9 * i, n }; });

function treeArt(lights: string): string {
  let tiers = "";
  let shadow = "";
  let snow = "";
  for (let i = TIERS.length - 1; i >= 0; i -= 1) {
    const { a, b, hw, n } = TIERS[i]!;
    const { full, lit } = firTier(CX, a, b, hw, n);
    tiers += `<path d="${full}" fill="#0f3d25"/><path d="${lit}" fill="#1a5c36"/>`;
    const step = (2 * hw) / n;
    // Each tier's shadow on the tier below: a dark band under its scalloped hem (all hems in one stroke, drawn after the tiers).
    shadow += `M${CX + hw},${b}` + Array.from({ length: n }, (_, k) => `Q${r1(CX + hw - step * (k + 0.5))},${b + 7} ${r1(CX + hw - step * (k + 1))},${b}`).join("");
    // Snow on the tips: on every other scallop, a white crescent that follows its lower edge just inside it.
    for (let s = 0; s < n; s += 2) {
      const p0: Pt = [CX - hw + step * s, b - 1.3];
      const p1: Pt = [CX - hw + step * (s + 0.5), b + 5.7];
      const p2: Pt = [CX - hw + step * (s + 1), b - 1.3];
      const blossom = (u: number, v: number): Pt => [0, 1].map((k) => (1 - u) * (1 - v) * p0[k]! + ((1 - u) * v + u * (1 - v)) * p1[k]! + u * v * p2[k]!) as Pt;
      snow += `M${at(blossom(0.14, 0.14))}Q${at(blossom(0.14, 0.86))} ${at(blossom(0.86, 0.86))}`;
    }
  }
  // Baubles: two a tier, ruby, gold and sapphire; each a dark rim, the colour and a glint (merged by colour).
  const random = seeded(77);
  const colors = [["#c8102e", "#7a0a1c"], ["#d9a521", "#8a6414"], ["#1f6fbf", "#123f6e"]] as const;
  const rim = ["", "", ""];
  const face = ["", "", ""];
  let glint = "";
  TIERS.forEach(({ b, hw }, i) => [0, 1].forEach((k) => {
    const x = CX + (k ? 1 : -1) * hw * (0.25 + random() * 0.4);
    const y = b - 9 - random() * 10;
    const c = (i + k) % 3;
    rim[c] += dot([x, y]);
    face[c] += dot([x - 0.7, y - 0.7]);
    glint += dot([x - 1.7, y - 1.8]);
  }));
  // Gold bead strands draped across the middle of each tier, the other way from the light strings.
  const beads = TIERS.map(({ a, b, hw }) => { const h = b - a; return `M${r1(CX + 0.42 * hw)},${r1(a + 0.48 * h)}Q${r1(CX - 0.05 * hw)},${r1(a + 0.86 * h)} ${r1(CX - 0.5 * hw)},${r1(a + 0.56 * h)}`; }).join("");
  // No trunk: the lowest tier and the snow bank always hide it.
  return tiers + `<path d="${shadow}" transform="translate(0,2.6)" stroke="#04140b" stroke-width="5.2" stroke-opacity=".55" fill="none"/>`
    + `<g fill="none" stroke-linecap="round"><path d="${beads}" stroke="#f3cf6b" stroke-width="1.5" stroke-dasharray="0 3" opacity=".9"/><path d="${snow}" stroke="#f4f8fd" stroke-width="2.6" opacity=".92"/>`
    + colors.map(([, d], c) => `<path d="${rim[c]}" stroke="${d}" stroke-width="8.4"/>`).join("")
    + colors.map(([f], c) => `<path d="${face[c]}" stroke="${f}" stroke-width="6.6"/>`).join("")
    + `<path d="${glint}" stroke="#ffffff" stroke-width="2" opacity=".85"/>${lights}</g>`;
}

/** The warm light strings: static wires and cores, a soft two-step halo per light; half of them twinkle, in four phases. */
function treeLights(): { cores: string; halos: string } {
  let wires = "";
  let cores = "";
  let still = "";
  const phases = ["", "", "", ""];
  let index = 0;
  for (const { b, hw, n } of TIERS) {
    const p0: Pt = [CX - 0.85 * hw, b - 16];
    const c: Pt = [CX, b - 2];
    const p1: Pt = [CX + 0.9 * hw, b - 22];
    wires += `M${at(p0)}Q${at(c)} ${at(p1)}`;
    const count = 1 + n / 2;
    for (let j = 0; j < count; j += 1, index += 1) {
      const light = quadAt(p0, c, p1, (j + 0.5) / count);
      cores += dot(light);
      if (index % 2 === 0) phases[(index / 2) % 4] += dot(light);
      else still += dot(light);
    }
  }
  const halo = (d: string) => `<path d="${d}" stroke-width="10" stroke-opacity=".14"/><path d="${d}" stroke-width="5.6" stroke-opacity=".3"/>`;
  return {
    // Drawn inside the art's round-capped group, after the baubles.
    cores: `<path d="${wires}" stroke="#3a2f1f" stroke-width=".6" opacity=".8"/><path d="${cores}" stroke="#ffe6a6" stroke-width="3.4"/><path d="${cores}" stroke="#fffdf2" stroke-width="1.6"/>`,
    halos: `<g fill="none" stroke="#ffd27a" stroke-linecap="round">${halo(still)}${phases.map((d, k) => `<g class="cs-xmas-light" style="animation-delay: ${-r1(k * 0.8)}s">${halo(d)}</g>`).join("")}</g>`,
  };
}

/** The foil star: slow rays, a breathing halo, a two-tone star and three sparkles that come and go. */
function treeStar(): string {
  const point = (r: number, k: number): Pt => [CX + r * Math.sin((k * Math.PI) / 5), 8 - r * Math.cos((k * Math.PI) / 5)];
  const star = Array.from({ length: 10 }, (_, k) => point(k % 2 ? 4.8 : 11.5, k));
  const ray = (deg: number) => `M${CX},8L${at(turn([62.4, -26], [CX, 8], deg))} ${at(turn([65.6, -26], [CX, 8], deg))}Z`;
  const sparkles = ([[45, -2, 0.75, -1.8], [85, 19, 0.6, -0.6], [79, -15, 0.5, -3]] as const)
    .map(([x, y, s, delay]) => `<g transform="translate(${x},${y}) scale(${s})"><path class="cs-christmas-spark" style="animation-delay: ${delay}s" d="${SPARKLE}" fill="#fff6d6"/></g>`).join("");
  return `<g class="cs-christmas-rays"><path d="${[0, 90, 180, 270].map(ray).join("")}" fill="#ffe9a8" opacity=".2"/><path d="${[45, 135, 225, 315].map(ray).join("")}" fill="#ffe9a8" opacity=".1"/></g>`
    + `<g class="cs-christmas-star-halo" fill="#ffd970"><circle cx="${CX}" cy="8" r="28" opacity=".07"/><circle cx="${CX}" cy="8" r="17" opacity=".14"/></g>`
    + `<path d="M${star.map(at).join(" ")}Z" fill="#e9a21f" stroke="#ffe08a" stroke-width=".6" stroke-linejoin="round"/>`
    + `<path d="M${[[CX, 8] as Pt, ...star.slice(5), star[0]!].map(at).join(" ")}Z" fill="#ffe08a"/>` + sparkles;
}

function tree(): string {
  const box = { right: "-46px", bottom: 0, width: "176px", height: "80%" };
  const view = "0 -24 128 324";
  const lights = treeLights();
  // A faint warm light on the wall behind the tree, then the tree in three layers (art, twinkling halos, star).
  return item("christmas-wall", { right: "-70px", bottom: "4%", width: "250px", height: "70%" })
    + item("christmas-tree", box, svg(view, treeArt(lights.cores), "xMaxYMax meet"))
    + item("", box, svg(view, lights.halos, "xMaxYMax meet"))
    + item("", box, svg(view, treeStar(), "xMaxYMax meet"));
}

// --- The garland along the top (viewBox 0 0 800 70) -----------------------------------------------------------------
//
// Four swags of 200 units with the bow on the middle cusp (400,13). The svg is cut to the panel from the middle at the
// larger of width / 800 and 84 / 70, so up to a 960 px wide panel it keeps the scale of 1.2: a 420 px panel shows the
// two swags around the bow, a wider one more of the outer swags at the same size. Past 960 px it grows with the panel,
// and the baubles' box grows with it (see `baubles`). Six swags would keep the size up to 1440 px, but at about 7 kB
// more markup than the look's budget allows.

const SWAG_COUNT = 4;
const GARLAND_WIDTH = 200 * SWAG_COUNT;
const SWAGS: Array<[Pt, Pt, Pt]> = Array.from({ length: SWAG_COUNT }, (_, k): [Pt, Pt, Pt] => [
  k === 0 ? [-12, 2] : [200 * k, 4], [200 * k + 100, 58], k === SWAG_COUNT - 1 ? [GARLAND_WIDTH + 12, 2] : [200 * k + 200, 4],
]);
/** The swags from the middle out: the two around the bow come first, so they get the same needles and bulb colours at any width. */
const MIDDLE_OUT = Array.from({ length: SWAG_COUNT }, (_, n) => SWAG_COUNT / 2 + (n % 2 ? (n + 1) / 2 - 1 : -n / 2 - 1));
const shift = (swags: Array<[Pt, Pt, Pt]>, dy: number) => swags.map((swag) => swag.map(([x, y]) => [x, y + dy]) as [Pt, Pt, Pt]);
const WIRE = shift(SWAGS, 4);

function garlandArt(): string {
  const swags = MIDDLE_OUT.map((k) => SWAGS[k]!);
  const needles = (seed: number, along: Array<[Pt, Pt, Pt]>, per: number, spread: number, length: [number, number], stroke: string, width: number, extra = "") =>
    `<path d="${compactNeedles(firNeedles(seed, along, per, spread, length))}" stroke="${stroke}" stroke-width="${width}"${extra}/>`;
  return `<path d="${WIRE.map(([p0, c, p1]) => `M${at(p0)}Q${at(c)} ${at(p1)}`).join("")}" stroke="#1c1917" stroke-width=".8" fill="none"/>`
    + `<g fill="none" stroke-linecap="round">`
    + needles(11, swags, 120, 10, [7, 12], "#0a2e1c", 2.2)
    + needles(12, swags, 100, 8, [6, 10], "#14532d", 1.8)
    + needles(13, swags, 70, 6, [4, 8], "#2f7d4a", 1.4)
    + needles(14, shift(swags, -3), 24, 2, [0.5, 1.5], "#eef4fb", 2.8, ` opacity=".85"`)
    + `</g>${coneClusters()}<g transform="translate(${GARLAND_WIDTH / 2},13) scale(1.25)">${RED_BOW}</g>`;
}

/** At the low point of each swag: two pine cones hanging from the garland with three red berries on top. */
function coneClusters(): string {
  let cones = "";
  let scales = "";
  let berries = "";
  let shine = "";
  for (const [p0, c, p1] of SWAGS) {
    const [x, y] = quadAt(p0, c, p1, 0.5);
    for (const [dx, dy, deg] of [[-4.2, 8, 20], [4, 9, -16]] as const) {
      const centre: Pt = [x + dx, y + dy];
      cones += ellipse(centre, 3.4, 5.8, deg);
      for (const [sx, sy] of [[0, -3.4], [-1.7, -1.2], [1.7, -1.2], [0, 1], [-1.6, 3.2], [1.6, 3.2]] as const) scales += dot(turn([centre[0] + sx, centre[1] + sy], centre, deg));
    }
    for (const [bx, by] of [[-2.2, 2], [1.8, 1.2], [-0.2, 4.6]] as const) {
      berries += dot([x + bx, y + by]);
      shine += dot([x + bx - 0.7, y + by - 0.7]);
    }
  }
  return `<path d="${cones}" fill="#5e3a1d"/><g fill="none" stroke-linecap="round"><path d="${scales}" stroke="#9a6435" stroke-width="1.7"/>`
    + `<path d="${berries}" stroke="#c8102e" stroke-width="4.2"/><path d="${shine}" stroke="#ffffff" stroke-width="1.1" opacity=".75"/></g>`;
}

/** Where the bulbs sit on each swag (t along the wire): none under the bow or the cones. */
const OUTER_STOPS = [0.06, 0.17, 0.28, 0.39, 0.61, 0.72, 0.83, 0.94];
const BULB_STOPS = SWAGS.map((_, k) => (k === SWAG_COUNT / 2 - 1 ? [0.06, 0.17, 0.28, 0.39, 0.61, 0.72, 0.815] : k === SWAG_COUNT / 2 ? [0.185, 0.28, 0.39, 0.61, 0.72, 0.83, 0.94] : OUTER_STOPS));

/** A short step (dx, dy) to one decimal, with no leading zeros and a comma only where needed: keeps the paths short. */
const step = ([x, y]: Pt) => {
  const short = (v: number) => String(r1(v)).replace(/^(-?)0\./, "$1.");
  return `${short(x)}${r1(y) < 0 ? "" : ","}${short(y)}`;
};

/**
 * Glass bulbs clipped to the garland wire, turned to it: 7 or 8 a swag in the five bulb colours. Each colour twinkles
 * together, a little after the one before it, so a slow wave runs along the string; the glass never goes out. The
 * glass is a round-capped stroke as wide as the bulb (4.8 x 6.8 units), so each bulb takes a few characters.
 */
function garlandLights(): string {
  let caps = "";
  let glints = "";
  const glass = ["", "", "", "", ""];
  const halos = ["", "", "", "", ""];
  let n = 0;
  for (const swag of MIDDLE_OUT) {
    const [p0, c, p1] = WIRE[swag]!;
    for (const t of BULB_STOPS[swag]!) {
      const [x, y] = quadAt(p0, c, p1, t);
      const [tx, ty] = quadDir(p0, c, p1, t);
      const deg = Math.round((Math.atan2(ty, tx) * 180) / Math.PI);
      const local = (lx: number, ly: number) => turn([x + lx, y + 1 + ly], [x, y + 1], deg);
      const down = (length: number) => turn([0, length], [0, 0], deg);
      const k = n % 5;
      n += 1;
      halos[k] += dot(local(0, 3.2));
      caps += `M${at(local(0, -1.6))}l${step(down(2.2))}`;
      glass[k] += `M${at(local(0, 2.2))}l${step(down(2))}`;
      glints += `M${at(local(-0.7, 1.9))}l${step(down(1))}`;
    }
  }
  return halos.map((d, k) => `<g class="cs-xmas-light" style="animation-delay: ${-r1(k * 0.64)}s" fill="none" stroke="${XMAS_BULBS[k]}" stroke-linecap="round"><path d="${d}" stroke-width="18" stroke-opacity=".13"/><path d="${d}" stroke-width="10.4" stroke-opacity=".3"/></g>`).join("")
    + `<path d="${caps}" stroke="#4b4540" stroke-width="2.6"/>`
    + `<g fill="none" stroke-linecap="round">${glass.map((d, k) => `<path d="${d}" stroke="${XMAS_BULBS[k]}" stroke-width="4.8"/>`).join("")}`
    + `<path d="${glints}" stroke="#fffbeb" stroke-width="1.6" opacity=".95"/></g>`;
}

function garland(): string {
  const box = { left: 0, right: 0, top: "-4px", height: "84px" };
  const view = `0 0 ${GARLAND_WIDTH} 70`;
  return item("", box, svg(view, garlandArt(), "xMidYMin slice")) + item("", box, svg(view, garlandLights(), "xMidYMin slice"));
}

/**
 * A glass bauble hanging from the garland on a gold thread, swinging a little. `middle` is where its centre hangs, in
 * px from the bow at the garland's smallest scale (1.2): its place in the box of `baubles`, which is 960 px wide there.
 */
const bauble = (middle: number, thread: number, size: number, color: string, glow: string, time: number, delay: number, glitter = false) =>
  item(`christmas-bauble${glitter ? " cs-christmas-glitter" : ""}`, {
    left: `calc(${Math.round((50 + middle / 9.6) * 100) / 100}% - ${size / 2}px)`, top: "8px", width: `${size}px`, height: `${thread + size}px`, "--s": `${size}px`, "--b": color, "--g": glow,
    transformOrigin: "50% 0", animation: `cs-swing ${time}s ease-in-out ${delay}s infinite alternate`,
  }, "<i></i><b></b>");

/**
 * The baubles' box: as wide as the garland's 800 units at the scale of 1.2 (960 px, centred on the bow), or as the
 * panel when that is wider. Then the garland grows with the panel, and so do the baubles' places along it (in % of
 * this box) and the box's drop (the wire hangs lower; margins in % follow the panel's width).
 */
const baubles = (...hanging: string[]) =>
  item("", { left: "calc(50% - max(480px, 50%))", top: 0, width: "max(960px, 100%)", marginTop: "max(0px, calc(4.38% - 42px))" }, hanging.join(""));

/** Soft warm out-of-focus lights in the room behind: [left %, top %, size px, colour, alpha]. */
const BOKEH: Array<[number, number, number, string, number]> = [
  [10, 16, 54, "255,196,110", 0.17], [30, 32, 30, "255,140,140", 0.13], [50, 12, 70, "255,214,150", 0.1],
  [66, 40, 36, "255,180,90", 0.14], [6, 48, 26, "250,160,180", 0.11], [86, 26, 24, "255,230,170", 0.16],
];

// --- The lower part -------------------------------------------------------------------------------------------------

/** A 2.5D wrapped box with a ribbon and a bow. */
const present = (x: number, y: number, w: number, h: number, d: number, face: string, top: string, side: string, ribbon: string) => {
  const up = r1(y - d * 0.6);
  const mid = x + w / 2;
  return `<path d="M${x},${y}L${x + d},${up} ${x + w + d},${up} ${x + w},${y}Z" fill="${top}"/>`
    + `<path d="M${x + w},${y}L${x + w + d},${up} ${x + w + d},${r1(up + h)} ${x + w},${y + h}Z" fill="${side}"/>`
    + `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${face}"/>`
    + `<path d="M${mid - 2},${y + h}V${y}L${mid - 2 + d},${up} ${mid + 2 + d},${up} ${mid + 2},${y}V${y + h}Z" fill="${ribbon}"/>`
    + `<path d="M${r1(mid + d / 2)},${r1(y - d * 0.3)}c-7,-8 -12,-2 -1,1c7,-8 12,-2 1,1" stroke="${ribbon}" stroke-width="2.2" fill="none" stroke-linecap="round"/>`;
};

/** Glints on the snow: [left %, bottom px, delay s]. */
const SNOW_GLINTS: Array<[number, number, number]> = [[37, 30, -0.4], [48, 13, -2.2], [58, 33, -1.3], [66, 9, -3]];

export const look: HolidayLook = {
  scene: (): Scene => join(
    BOKEH.map(([left, top, size, c, a], i) => item("christmas-bokeh", {
      left: `${left}%`, top: `${top}%`, width: `${size}px`, height: `${size}px`, "--c": c, "--a": a,
      animation: `cs-fantasy-float ${18 + 2 * i}s ease-in-out ${-3 * i}s infinite alternate`,
    })).join(""),
    tree(),
    garland(),
    // Where they hung at the default 420 px width (16%, 37% and 63% then), now measured from the bow.
    baubles(
      bauble(-129.8, 40, 26, "#c8102e", "rgba(242,84,91,.35)", 6.2, -2),
      bauble(-45.6, 22, 18, "#d9a521", "rgba(246,183,60,.35)", 5.4, -1, true),
      bauble(64.6, 30, 20, "#1f6fbf", "rgba(90,169,230,.3)", 6.8, -4),
    ),
    snowfall({ seed: 211, count: 5, size: [14, 21], duration: [13, 19], opacity: 0.85, near: true }),
  ),
  ground: () => join(
    item("", { left: 0, right: 0, bottom: 0, height: "54px" }, svg("0 0 1200 100",
      `<path d="M0,42C200,10 380,30 600,34C820,38 1000,8 1200,30L1200,100L0,100Z" fill="#9fb2d1" opacity=".88"/>`
      + `<path d="M0,42C200,10 380,30 600,34C820,38 1000,8 1200,30" stroke="#dfe8f5" stroke-width="1.5" fill="none" opacity=".7"/>`
      + `<path d="M0,62C240,40 420,58 640,56C860,54 1000,40 1200,52L1200,100L0,100Z" fill="#eef3f9"/>`
      + `<path d="M0,62C240,40 420,58 640,56C860,54 1000,40 1200,52" stroke="#ffffff" stroke-width="2" fill="none" opacity=".8"/>`, "none")),
    item("christmas-warm", { left: "3%", bottom: 0, width: "130px", height: "30px" }),
    item("", { left: "5%", bottom: "6px", width: "120px", height: "56px" }, svg("0 0 120 60",
      `<ellipse cx="60" cy="56.5" rx="57" ry="3.2" fill="#8d9cb8" opacity=".45"/>`
      + present(4, 30, 30, 26, 8, "#b3122b", "#d63a4f", "#7a0c1e", "#f6c453")
      + present(40, 18, 26, 38, 7, "#14532d", "#2f7d4a", "#0a2e1c", "#f3f4f6")
      + present(74, 34, 34, 22, 8, "#1f4f8f", "#3a72b8", "#12325c", "#f08cc0"), "xMidYMax meet")),
    SNOW_GLINTS.map(([left, bottom, delay]) => item("christmas-glint", { left: `${left}%`, bottom: `${bottom}px`, animationDelay: `${delay}s` })).join(""),
  ),
  sceneCss: [
    ...XMAS_CSS,
    ".chat-scene .cs-christmas-bokeh { border-radius: 50%; background: radial-gradient(circle, rgba(var(--c), calc(var(--a) * 1.15)) 0, rgba(var(--c), var(--a)) 45%, rgba(var(--c), calc(var(--a) * .5)) 60%, rgba(var(--c), 0) 70%); }",
    ".cs-christmas-bauble::before { content: \"\"; position: absolute; left: 50%; top: 0; bottom: calc(var(--s) + 2px); width: 1px; background: linear-gradient(#e9c46a, #a07a2a); }",
    ".cs-christmas-bauble i { position: absolute; left: 0; right: 0; bottom: 0; height: var(--s); border-radius: 50%; background: radial-gradient(circle at 34% 30%, rgba(255,255,255,.95) 0 5%, rgba(255,255,255,.35) 10%, transparent 22%), radial-gradient(circle at 70% 80%, rgba(255,255,255,.22) 0 5%, transparent 12%), radial-gradient(circle at 45% 42%, var(--b) 0 50%, #12020a 120%); box-shadow: inset -3px -4px 7px rgba(0,0,0,.45), 0 0 14px var(--g); }",
    ".cs-christmas-bauble b { position: absolute; left: 50%; bottom: calc(var(--s) - 2px); width: 7px; height: 5px; margin-left: -3.5px; border-radius: 2px 2px 1px 1px; background: linear-gradient(90deg, #7a5c1e, #f5d77a 45%, #a67c2d); }",
    ".cs-christmas-glitter i { background: radial-gradient(circle at 34% 30%, rgba(255,255,255,.95) 0 5%, transparent 18%), radial-gradient(circle, rgba(255,248,214,.9) 0 .6px, transparent 1.2px) 0 0 / 4px 4px, radial-gradient(circle at 45% 42%, var(--b) 0 50%, #2a1a02 120%); }",
    ".cs-christmas-rays { transform-box: fill-box; transform-origin: center; animation: cs-spin 40s linear -4s infinite; }",
    ".cs-christmas-star-halo { animation: cs-glow 4s ease-in-out infinite alternate; }",
    "@keyframes cs-christmas-spark { 0%, 100% { opacity: 0; transform: scale(.3) rotate(0deg); } 50% { opacity: 1; transform: scale(1) rotate(30deg); } }",
    ".cs-christmas-spark { transform-box: fill-box; transform-origin: center; animation: cs-christmas-spark 3.6s ease-in-out infinite; }",
    // A full chat: the lights and sparkles hold still (whatever they show at that moment), so nothing flickers behind the text.
    "[data-chat-level=\"3\"] .chat-scene .cs-xmas-light, [data-chat-level=\"3\"] .chat-scene .cs-christmas-spark, [data-chat-level=\"3\"] .chat-scene .cs-christmas-glint { animation-play-state: paused !important; }",
    ".chat-scene .cs-christmas-wall { background: radial-gradient(closest-side, rgba(255,186,100,.12), rgba(255,186,100,.05) 55%, transparent); }",
  ],
  groundCss: [
    ".chat-scene .cs-christmas-warm { background: radial-gradient(ellipse at 50% 100%, rgba(255,200,120,.28), transparent 70%); }",
    ".chat-scene .cs-christmas-glint { width: 11px; height: 11px; margin-left: -5.5px; background: radial-gradient(circle, #ffffff 0 1px, transparent 2px), linear-gradient(90deg, transparent, rgba(255,214,140,.95) 50%, transparent) center / 100% 1px no-repeat, linear-gradient(transparent, rgba(255,214,140,.95) 50%, transparent) center / 1px 100% no-repeat; animation: cs-christmas-spark 3.6s ease-in-out infinite; }",
  ],
  // Messages at the top start right under the garland: the baubles hanging from it would show in pieces between the
  // rows, so they step back from the first message (the garland stays).
  topCss: [
    ".chat-scene .cs-christmas-bauble { transition: opacity 1.4s ease; }",
    "[data-chat-level=\"1\"] .cs-christmas-bauble, [data-chat-level=\"2\"] .cs-christmas-bauble, [data-chat-level=\"3\"] .cs-christmas-bauble { opacity: 0; }",
  ],
};
