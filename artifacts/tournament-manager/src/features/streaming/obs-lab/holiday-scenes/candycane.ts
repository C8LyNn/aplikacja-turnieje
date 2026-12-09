/**
 * Candy cane (spec section 6.6), the only light look. Striped canes hooked over the top of the panel swing a little
 * (one with a holly sprig, two with green satin bows); sugar sparkles twinkle between them and rose-rimmed flakes
 * drift down; peppermints sit at the sides. Below, pink sugar-snow drifts with a tall cane planted at each side,
 * a wrapped mint and gumdrops, and a peppermint that rolls across now and then.
 *
 * Every cane is one svg: a soft cast shadow, a rose edge (so the white reads on the pink panel), the white tube,
 * diagonal red and thin green stripes that follow the hook, then a shade on the inner side and a shine on the outer
 * side. Static art is one svg per piece; the moving parts (the rolling peppermint too) move only by transform or
 * opacity.
 */
import { type HolidayLook, type Pt, type Scene, XMAS_CSS, bow, item, join, periodicCurve, r1, seeded, slider, svg } from "../chat-scene-kit";

/** An svg that keeps its proportions, centred (the default fit, so the attribute is left out to keep the markup small). */
const art = (viewBox: string, body: string, style = "") => `<svg viewBox="${viewBox}"${style ? ` style="${style}"` : ""}>${body}</svg>`;
const polar = (r: number, a: number) => `${r1(Math.cos(a) * r)},${r1(Math.sin(a) * r)}`;

// --- Canes ----------------------------------------------------------------------------------------------------------

type CaneLine = { at: (s: number) => { p: Pt; n: Pt }; total: number; hy: number; arc: [number, number] };

/**
 * A cane's centre line by arc length s: up the shaft from its foot, over the hook, down the tip. `n` is the unit normal
 * toward the inside of the hook. The shaft stands at x = a; the hook bends toward `dir`; its top is at y = top.
 */
function caneLine(a: number, top: number, shaft: number, radius: number, tip: number, dir: 1 | -1): CaneLine {
  const hy = top + radius;
  const arc = Math.PI * radius;
  const cx = a + dir * radius;
  const at = (s: number): { p: Pt; n: Pt } => {
    if (s <= shaft) return { p: [a, hy + shaft - s], n: [dir, 0] };
    if (s <= shaft + arc) {
      const phi = (s - shaft) / radius;
      const ux = -dir * Math.cos(phi);
      const uy = -Math.sin(phi);
      return { p: [cx + ux * radius, hy + uy * radius], n: [-ux, -uy] };
    }
    return { p: [a + dir * 2 * radius, hy + s - shaft - arc], n: [-dir, 0] };
  };
  return { at, total: shaft + arc + tip, hy, arc: [shaft, shaft + arc] };
}

/** Points along the line between two arc lengths, `off` units toward the inside of the hook (negative: outside). */
function along(line: CaneLine, from: number, to: number, off: number, step: number): Pt[] {
  const a = Math.max(0, Math.min(line.total, from));
  const b = Math.max(0, Math.min(line.total, to));
  const marks = [a, b, ...line.arc.filter((s) => s > a && s < b)];
  for (let s = Math.max(a, line.arc[0]) + step; s < Math.min(b, line.arc[1]); s += step) marks.push(s);
  marks.sort((x, y) => x - y);
  const unique = marks.filter((s, index) => index === 0 || s - marks[index - 1]! > 0.05);
  return unique.map((s) => {
    const { p, n } = line.at(s);
    return [p[0] + n[0] * off, p[1] + n[1] * off];
  });
}

/** A polyline as path data, with H and V where a step is level or upright (shorter markup). */
function pathOf(points: Pt[]): string {
  let px = r1(points[0]![0]);
  let py = r1(points[0]![1]);
  let d = `M${px},${py}`;
  for (const [x0, y0] of points.slice(1)) {
    const x = r1(x0);
    const y = r1(y0);
    d += x === px ? `V${y}` : y === py ? `H${x}` : `L${x},${y}`;
    px = x;
    py = y;
  }
  return d;
}

/** Diagonal stripes wrapped round the tube: each stripe a band whose inner edge runs `skew` ahead of its outer edge. */
function stripes(line: CaneLine, half: number, period: number, offset: number, width: number, skew: number): string {
  const bands: string[] = [];
  const clamp = (v: number) => Math.max(0, Math.min(line.total, v));
  for (let s = offset - period; s < line.total + period; s += period) {
    // A stripe cut down to a sliver by an end of the cane would show as a stray line on the white cap: leave it out.
    if (clamp(s + width + skew) - clamp(s + skew) + clamp(s + width - skew) - clamp(s - skew) < width * 0.8) continue;
    const inner = along(line, s + skew, s + width + skew, half, 2.6);
    const outer = along(line, s - skew, s + width - skew, -half, 2.6).reverse();
    if (inner.length + outer.length < 3 || (inner.length < 2 && outer.length < 2)) continue;
    bands.push(`${pathOf([...inner, ...outer])}Z`);
  }
  return bands.join("");
}

const GREEN_BOW = bow("#16a34a", "#166534", "#15803d", "#86efac", "#14532d");
const HOLLY_LEAF = "M0,0 Q2,-4.6 4,-3.2 Q5.4,-5.8 7.8,-3.8 Q9.8,-5.4 11.2,-2.8 Q13,-2.6 14,0 Q13,2.6 11.2,2.8 Q9.8,5.4 7.8,3.8 Q5.4,5.8 4,3.2 Q2,4.6 0,0 Z";
/** The middle vein of a holly leaf turned by `deg` (path data). */
const vein = (deg: number) => `M${polar(1.6, (deg * Math.PI) / 180)} L${polar(12.4, (deg * Math.PI) / 180)}`;

/** Two holly leaves and three berries, centred on x,y. */
const hollySprig = (x: number, y: number) =>
  `<g transform="translate(${r1(x)},${r1(y)})">`
  + `<path d="${HOLLY_LEAF}" fill="#166534" transform="rotate(152)"/><path d="${HOLLY_LEAF}" fill="#15803d" transform="rotate(24)"/>`
  + `<g stroke-linecap="round"><path d="${vein(152)} ${vein(24)}" stroke="#86efac" stroke-opacity=".55" stroke-width=".7"/>`
  + `<path d="M-2.4,1.4h0M2.2,1.8h0M0,-1.6h0" stroke="#7f1d1d" stroke-width="5.4"/><path d="M-2.4,1.4h0M2.2,1.8h0M0,-1.6h0" stroke="#dc2626" stroke-width="4.2"/>`
  + `<path d="M-3.2,.6h0M1.4,1h0M-.8,-2.4h0" stroke="#ffffff" stroke-opacity=".85" stroke-width="1.1"/></g></g>`;

type CaneSpec = { shaft: number; t: number; radius: number; tip: number; dir: 1 | -1; deco?: "bow" | "holly"; mound?: boolean };
type CaneArt = { body: string; width: number; height: number; apex: Pt; foot: number };

const SIDE = 15;

/** One cane in its own box (1 unit = 1 px): `apex` is the top of the hook's centre line, `foot` the x of the shaft. */
function caneArt(o: CaneSpec): CaneArt {
  const half = o.t / 2;
  const top = half + 1.5;
  const a = o.dir === 1 ? SIDE : SIDE + 2 * o.radius;
  const line = caneLine(a, top, o.shaft, o.radius, o.tip, o.dir);
  const bottom = line.hy + o.shaft;
  const width = SIDE * 2 + 2 * o.radius;
  const height = Math.ceil(bottom + half + (o.mound ? 9 : 5));
  const d = `M${a},${r1(bottom)} V${r1(line.hy)} A${o.radius},${o.radius} 0 0 ${o.dir === 1 ? 1 : 0} ${r1(a + o.dir * 2 * o.radius)},${r1(line.hy)} V${r1(line.hy + o.tip)}`;
  const period = o.t * 1.4;
  const red = o.t * 0.58;
  const thin = o.t * 0.13;
  const skew = o.t * 0.4;
  const end = line.total;
  let body = `<g fill="none" stroke-linecap="round">`
    + `<path d="${d}" transform="translate(2.2,3)" stroke="#881337" stroke-opacity=".15" stroke-width="${o.t}"/>`
    + `<path d="${d}" stroke="#9f1239" stroke-opacity=".5" stroke-width="${r1(o.t + 1.6)}"/>`
    + `<path d="${d}" stroke="#fffafa" stroke-width="${o.t}"/>`
    + `<path d="${stripes(line, half - 0.1, period, 0, red, skew)}" fill="#dc2626"/>`
    + `<path d="${stripes(line, half - 0.1, period, red + (period - red - thin) / 2, thin, skew)}" fill="#16a34a"/>`
    + `<path d="${pathOf(along(line, 1, end - 1, half * 0.56, 3.2))}" stroke="#7f1d1d" stroke-opacity=".17" stroke-width="${r1(o.t * 0.34)}"/>`
    + `<path d="${pathOf(along(line, 2.5, end - 2, -half * 0.46, 3.2))}" stroke="#ffffff" stroke-opacity=".85" stroke-width="${r1(o.t * 0.2)}"/></g>`;
  if (o.deco === "bow") body += `<g transform="translate(${a},${r1(line.hy + 1)}) scale(${r1(o.t * 0.045)}) rotate(${o.dir * -6})">${GREEN_BOW}</g>`;
  if (o.deco === "holly") body += hollySprig(a, line.hy + 5);
  if (o.mound) {
    const y = bottom + 3;
    body += `<path d="M${a - 20},${r1(y + 6)} C${a - 16},${r1(y - 5)} ${a + 16},${r1(y - 5)} ${a + 20},${r1(y + 6)} Z" fill="#fff7f8" stroke="#fda4af" stroke-width="1"/>`;
  }
  return { body, width, height, apex: [r1(a + o.dir * o.radius), r1(top - half)], foot: a };
}

/** Canes hooked over the top edge: where across (the outer two kept off the frame on narrow panels), how long, how they swing. */
const HANGING: Array<CaneSpec & { x: string; swing: [number, number] }> = [
  { x: "max(7%, 26px)", shaft: 44, t: 10, radius: 11.5, tip: 8, dir: 1, swing: [4.6, -1.2] },
  { x: "23%", shaft: 86, t: 11, radius: 12.5, tip: 9, dir: -1, swing: [5.4, -3.1], deco: "bow" },
  { x: "50%", shaft: 60, t: 12, radius: 13.5, tip: 9, dir: 1, swing: [5, -0.4], deco: "holly" },
  { x: "77%", shaft: 76, t: 11, radius: 12.5, tip: 9, dir: -1, swing: [5.8, -2.2], deco: "bow" },
  { x: "min(93%, 100% - 26px)", shaft: 40, t: 10, radius: 11.5, tip: 8, dir: -1, swing: [4.9, -4] },
];

const hangingCane = (spec: (typeof HANGING)[number]) => {
  const cane = caneArt(spec);
  return item("candycane-hang", {
    left: `calc(${spec.x} - ${cane.apex[0]}px)`, top: "2px", width: `${cane.width}px`, height: `${cane.height}px`,
    transformOrigin: `${cane.apex[0]}px ${cane.apex[1]}px`, animation: `cs-swing ${spec.swing[0]}s ease-in-out ${spec.swing[1]}s infinite alternate`,
  }, art(`0 0 ${cane.width} ${cane.height}`, cane.body));
};

/** A tall cane planted in the snow at a side, its hook turned inward. */
const plantedCane = (side: "left" | "right", spec: CaneSpec) => {
  const cane = caneArt(spec);
  const edge = side === "left" ? cane.foot - 13 : cane.width - cane.foot - 13;
  return item("", { [side]: `-${edge}px`, bottom: "2px", width: `${cane.width}px`, height: `${cane.height}px` }, art(`0 0 ${cane.width} ${cane.height}`, cane.body));
};

// --- Peppermints, candies, sparkles, flakes -------------------------------------------------------------------------

/** Eight curved blades of a peppermint swirl (one path), radius r, centred on 0,0. */
const swirl = (r: number) => Array.from({ length: 8 }, (_, k) => {
  const a0 = (k * Math.PI) / 4;
  const a1 = a0 + Math.PI / 8;
  return `M0,0Q${polar(r * 0.6, a0 - 0.6)} ${polar(r, a0)}A${r1(r)},${r1(r)} 0 0 1 ${polar(r, a1)}Q${polar(r * 0.6, a1 - 0.6)} 0,0Z`;
}).join("");

/** The white disc and its shadow (radius r), the swirl that may spin, and the gloss that stays put. */
const mintShadow = (r: number) => `<circle cx="1.4" cy="2.2" r="${r1(r + 0.2)}" fill="#881337" opacity=".16"/>`;
const mintDisc = (r: number) => `<circle r="${r}" fill="#fffafa" stroke="#9f1239" stroke-opacity=".42" stroke-width="1"/>`;
const mintBase = (r: number) => mintShadow(r) + mintDisc(r);
const mintSwirl = (r: number, color: string) => `<path d="${swirl(r * 0.86)}" fill="${color}"/><circle r="${r1(r * 0.19)}" fill="#fffafa"/>`;
const mintGloss = (r: number) =>
  `<g fill="none" stroke-linecap="round"><path d="M${polar(r * 0.78, Math.PI * 1.12)}A${r1(r * 0.78)},${r1(r * 0.78)} 0 0 1 ${polar(r * 0.78, Math.PI * 1.38)}" stroke="#ffffff" stroke-opacity=".92" stroke-width="${r1(r * 0.13)}"/>`
  + `<path d="M${polar(r * 0.9, Math.PI * 0.12)}A${r1(r * 0.9)},${r1(r * 0.9)} 0 0 1 ${polar(r * 0.9, Math.PI * 0.42)}" stroke="#7f1d1d" stroke-opacity=".18" stroke-width="${r1(r * 0.12)}"/></g>`;

/** Cellophane twisted at both ends round a mint of radius 15 (viewBox -36 -19 72 40). */
const WRAPPER = `<path d="M-14,-6 C-19,-8 -24,-14 -32,-13 C-28,-7 -29,-3 -34,0 C-29,3 -28,7 -32,13 C-24,14 -19,8 -14,6 Z M14,-6 C19,-8 24,-14 32,-13 C28,-7 29,-3 34,0 C29,3 28,7 32,13 C24,14 19,8 14,6 Z" fill="#ffffff" fill-opacity=".78" stroke="#be123c" stroke-opacity=".4" stroke-width=".8" stroke-linejoin="round"/>`
  + `<g fill="none" stroke="#be123c" stroke-linecap="round"><path d="M-19,-3L-29,-9M-20,1L-31,3M-19,4L-27,10M19,-3L29,-9M20,1L31,3M19,4L27,10" stroke-opacity=".24" stroke-width=".7"/>`
  + `<path d="M-15.5,-5C-17,-2 -17,2 -15.5,5M15.5,-5C17,-2 17,2 15.5,5" stroke-opacity=".45" stroke-width="1.6"/></g>`;
const wrappedMint = (color: string) => WRAPPER + mintBase(15) + mintSwirl(15, color) + mintGloss(15)
  + `<path d="M-9,-10C-3,-14 5,-14 10,-10" stroke="#ffffff" stroke-opacity=".5" stroke-width="2.4" fill="none" stroke-linecap="round"/>`;

/** A sugared gumdrop at x,y (base width 16 at scale 1). */
const gumdrop = (x: number, y: number, s: number, color: string, dark: string) =>
  `<g transform="translate(${x},${y}) scale(${s})"><ellipse cx="1.2" cy="6.6" rx="9.4" ry="2.4" fill="#881337" opacity=".14"/>`
  + `<path d="M-8,6C-8.5,-2 -4.5,-7 0,-7C4.5,-7 8.5,-2 8,6C3,7.4 -3,7.4 -8,6Z" fill="${color}" stroke="${dark}" stroke-opacity=".35" stroke-width=".7"/>`
  + `<path d="M-4.6,-2.6C-3.8,-4.6 -2.4,-5.6 -1,-5.8M-4,1.2h0M-1,-2h0M2.2,0h0M-2,3.6h0M4.2,3.2h0M1,-4.4h0" stroke="#ffffff" stroke-opacity=".85" stroke-width="1.3" fill="none" stroke-linecap="round"/></g>`;
const GUMDROPS = gumdrop(14, 18, 1.15, "#dc2626", "#7f1d1d") + gumdrop(33, 21, 0.95, "#16a34a", "#14532d") + gumdrop(24, 25, 0.85, "#fff7f8", "#be123c");

/** A four-point sugar glint: a rose star with a white core (viewBox -7 -7 14 14). */
const SPARK = `<path d="M0,-6.6Q1.5,-1.5 6.6,0Q1.5,1.5 0,6.6Q-1.5,1.5 -6.6,0Q-1.5,-1.5 0,-6.6Z" fill="#f43f5e" fill-opacity=".8"/><circle r="1.5" fill="#ffffff"/>`;
/** left %, top %, size px, seconds */
const SPARKS: Array<[number, number, number, number]> = [[14, 14, 16, 3.4], [36, 25, 12, 4.1], [63, 17, 15, 3.8], [87, 28, 13, 4.6], [27, 39, 11, 3.1], [71, 41, 12, 4.4]];

/** A white flake with a soft rose rim (viewBox -12 -12 24 24): three lines through the centre, a V of side branches on each arm. */
const FLAKE_D = Array.from({ length: 6 }, (_, k) => {
  const c = Math.cos((k * Math.PI) / 3);
  const s = Math.sin((k * Math.PI) / 3);
  const turn = (x: number, y: number) => `${r1(x * c - y * s)},${r1(x * s + y * c)}`;
  return (k < 3 ? `M${turn(0, -10.5)}L${turn(0, 10.5)}` : "") + `M${turn(-2.8, -8.4)}L${turn(0, -5.6)} ${turn(2.8, -8.4)}`;
}).join("");
const ROSE_FLAKE = `<g fill="none" stroke-linecap="round"><path d="${FLAKE_D}" stroke="#e11d48" stroke-opacity=".36" stroke-width="3"/><path d="${FLAKE_D}" stroke="#ffffff" stroke-width="1.3"/></g><path d="M0,-2.2L1.9,-1.1V1.1L0,2.2L-1.9,1.1V-1.1Z" fill="#ffffff"/>`;

/** Near flakes that move only by transform (the kit's snowfall, with this look's flake); they step back as the chat fills. */
function sugarSnow(seed: number, count: number): string {
  const random = seeded(seed);
  return Array.from({ length: count }, (_, i) => {
    const size = Math.round(10 + random() * 6);
    const time = r1(15 + random() * 8);
    const sway = r1(2.8 + random() * 2.4);
    const spin = r1(9 + random() * 6);
    return item("xmas-snow cs-xmas-near", { left: `${r1(4 + (i / count) * 88 + random() * 6)}%`, top: 0, width: `${size}px`, height: "100%", opacity: 0.95, animation: `cs-xmas-snow ${time}s linear ${-r1(random() * time)}s infinite` },
      item("", { left: 0, top: `-${size + 2}px`, width: `${size}px`, height: `${size}px`, animation: `cs-sway ${sway}s ease-in-out ${-r1(random() * sway)}s infinite alternate` },
        art("-12 -12 24 24", ROSE_FLAKE, `animation: ${i % 2 ? "cs-spin" : "cs-spin-back"} ${spin}s linear ${-r1(random() * spin)}s infinite`)));
  }).join("");
}

/**
 * The peppermint that rolls across the snow, in a 24 x 26 px box (1 unit = 1 px, the disc's centre 12 px from the top
 * left): its shadows stay under it and the gloss on top; only the disc and the swirl turn, on an HTML node of their own
 * (a turning node inside an svg would be redrawn on the main thread in every frame).
 */
const ROLLING_MINT = art("-12 -12 24 26", `<ellipse cx="0" cy="11.4" rx="9" ry="1.6" fill="#881337" opacity=".16"/>${mintShadow(10.5)}`)
  + item("", { left: 0, top: 0, width: "24px", height: "24px", animation: "cs-spin 1.9s linear infinite" }, art("-12 -12 24 24", mintDisc(10.5) + mintSwirl(10.5, "#dc2626")))
  + art("-12 -12 24 26", mintGloss(10.5));

// --- The ground (viewBox 0 0 1200 100, stretched) -------------------------------------------------------------------

const BACK_DRIFT = periodicCurve(341, 2, 6, 44);
const FRONT_DRIFT = periodicCurve(342, 3, 44, 72);

export const look: HolidayLook = {
  scene: (): Scene => join(
    // Candy paper: a soft light from the top over a pink wash, a faint wrapper stripe fading out by the middle.
    item("", { inset: 0, background: "radial-gradient(ellipse 80% 34% at 50% 0, rgba(255,255,255,.85), transparent 72%), linear-gradient(180deg, rgba(255,247,248,.5), rgba(255,228,230,.45))" }),
    item("", { left: 0, right: 0, top: 0, height: "12px", background: "linear-gradient(180deg, rgba(159,18,57,.12), transparent)" }),
    item("", { inset: 0, background: "repeating-linear-gradient(-45deg, rgba(225,29,72,.045) 0 12px, transparent 12px 30px)", "-webkit-mask-image": "linear-gradient(180deg, #000, transparent 44%)", maskImage: "linear-gradient(180deg, #000, transparent 44%)" }),
    sugarSnow(631, 4),
    ...SPARKS.map(([x, y, size, time], i) => item("candycane-spark", {
      left: `${x}%`, top: `${y}%`, width: `${size}px`, height: `${size}px`, animation: `cs-candycane-twinkle ${time}s ease-in-out ${-r1((i * 1.3) % time)}s infinite`,
    }, art("-7 -7 14 14", SPARK))),
    item("", { left: "6px", top: "33%", width: "48px", height: "48px" },
      art("-21 -21 42 42", mintBase(18)) + art("-21 -21 42 42", mintSwirl(18, "#dc2626"), "animation: cs-spin 26s linear infinite") + art("-21 -21 42 42", mintGloss(18))),
    item("", { right: "0", top: "47%", width: "68px", height: "38px", animation: "cs-wiggle 3.8s ease-in-out -1.4s infinite alternate" }, art("-36 -19 72 40", wrappedMint("#16a34a"))),
    // Two small mints low at the sides, kept clear of the tall canes planted below (those stand 120-145 px high).
    item("", { left: "9px", bottom: "calc(150px + 7%)", width: "30px", height: "30px" }, art("-21 -21 42 42", mintBase(18) + mintSwirl(18, "#16a34a") + mintGloss(18))),
    item("", { right: "10px", bottom: "calc(128px + 4%)", width: "26px", height: "26px" }, art("-21 -21 42 42", mintBase(18) + mintSwirl(18, "#dc2626") + mintGloss(18), "transform: rotate(20deg)")),
    ...HANGING.map(hangingCane),
  ),
  ground: () => join(
    item("", { left: 0, right: 0, bottom: 0, height: "70px" }, svg("0 0 1200 100",
      `<path d="${BACK_DRIFT} L1200,100 L0,100 Z" fill="#fbcfe8" fill-opacity=".9"/><path d="${BACK_DRIFT}" fill="none" stroke="#ffffff" stroke-opacity=".8" stroke-width="1.6" vector-effect="non-scaling-stroke"/>`
      + `<path d="${FRONT_DRIFT} L1200,100 L0,100 Z" fill="#fff7f8"/><g fill="none"><path d="${FRONT_DRIFT}" transform="translate(0,7)" stroke="#fda4af" stroke-opacity=".22" stroke-width="7" vector-effect="non-scaling-stroke"/><path d="${FRONT_DRIFT}" stroke="#fda4af" stroke-width="1.4" vector-effect="non-scaling-stroke"/></g>`, "none")),
    slider({ name: "candycane-roll", sprite: ROLLING_MINT, width: 24, height: 26, top: "calc(100% - 30px)", duration: 22, delay: -6, share: 0.5 }),
    item("", { left: "15%", bottom: "6px", width: "72px", height: "40px" }, art("-36 -19 72 40", wrappedMint("#dc2626"))),
    item("", { left: "calc(66% - 26px)", bottom: "4px", width: "58px", height: "43px" }, art("0 0 46 34", GUMDROPS)),
    plantedCane("left", { shaft: 104, t: 12, radius: 14, tip: 10, dir: 1, deco: "bow", mound: true }),
    plantedCane("right", { shaft: 84, t: 11, radius: 13, tip: 9, dir: -1, deco: "holly", mound: true }),
  ),
  sceneCss: [
    ...XMAS_CSS,
    "@keyframes cs-candycane-twinkle { 0%, 100% { opacity: .15; transform: scale(.55) rotate(0deg); } 50% { opacity: 1; transform: scale(1) rotate(45deg); } }",
    ".chat-scene .cs-candycane-spark { transition: opacity 1.4s ease; }",
    // The sparkles fade out as the chat fills and stop (they twinkle by opacity, which the rule holds with !important).
    "[data-chat-level=\"2\"] .cs-candycane-spark, [data-chat-level=\"3\"] .cs-candycane-spark { opacity: 0 !important; animation-play-state: paused !important; }",
    // A full chat: the canes stop swinging (!important, since they carry their swing inline).
    "[data-chat-level=\"3\"] .cs-candycane-hang { animation-play-state: paused !important; }",
  ],
};
