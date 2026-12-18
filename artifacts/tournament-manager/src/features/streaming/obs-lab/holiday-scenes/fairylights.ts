/**
 * Fairy lights (spec section 6.2), "Girlanda świateł": the calm look. A warm, near-black evening framed by a strand of
 * glass bulbs: swags along the top hung from fir sprigs with berries, a fir bough with a velvet bow in each top corner,
 * short drops ending in a bulb or an ornament, soft out-of-focus lights behind them, a strand down each side and one
 * lying along the bottom between two sprigs with glass baubles.
 *
 * Readability: everything bright stays in the top band, the side gutters and the bottom strip; the greenery is dark, so
 * it may reach a little further. Motion is calm and cheap: halos breathe by opacity, the drops sway by transform, a few
 * soft lights fade; nothing has a filter. The drops and the soft lights step back as the chat fills.
 */
import { type HolidayLook, type Pt, type Scene, RED_BOW, XMAS_CSS, cubicAt, item, join, quadAt, quadDir, r1, seeded, svg } from "../chat-scene-kit";

// --- Small helpers ----------------------------------------------------------------------------------------------------

type Pos = number | string;
/** A position moved by `px`: plain px for a number, calc() for a % or calc base. */
const at = (base: Pos, px: number) => typeof base === "number" ? `${r1(base + px)}px`
  : Math.abs(px) < 0.05 ? base : `calc(${base} ${px < 0 ? "-" : "+"} ${r1(Math.abs(px))}px)`;
const rad = (deg: number) => (deg * Math.PI) / 180;
/** A filled circle as path data (several of one colour merge into one path). */
const dot = ([x, y]: Pt, r: number) => `M${r1(x + r)},${r1(y)} A${r},${r} 0 1 0 ${r1(x - r)},${r1(y)} A${r},${r} 0 1 0 ${r1(x + r)},${r1(y)} Z`;
/** A five-point star as path data. */
const star = ([cx, cy]: Pt, r: number, inner: number) => `M${Array.from({ length: 10 }, (_, k) => {
  const a = -Math.PI / 2 + (k * Math.PI) / 5; const rr = k % 2 ? inner : r;
  return `${r1(cx + Math.cos(a) * rr)},${r1(cy + Math.sin(a) * rr)}`;
}).join(" L")} Z`;

/**
 * Fir needles along quadratic branches: the kit's firNeedles maths (integer coordinates, one path per call), written
 * compactly because these sprigs are drawn many times: each needle is a relative move from the end of the one before
 * and a relative line (`m dx,dy l dx,dy`), the first move absolute.
 */
function needles(seed: number, branches: Array<[Pt, Pt, Pt]>, per: number, spread: number, [min, max]: [number, number]): string {
  const random = seeded(seed); const i = Math.round;
  let path = ""; let px = 0; let py = 0;
  for (const [p0, c, p1] of branches) for (let k = 0; k < per; k++) {
    const t = k / (per - 1); const [x, y] = quadAt(p0, c, p1, t); const [tx, ty] = quadDir(p0, c, p1, t);
    const off = (random() * 2 - 1) * spread; const sx = i(x - ty * off); const sy = i(y + tx * off);
    const angle = (random() < 0.5 ? -1 : 1) * (0.6 + random() * 0.7) + (random() < 0.5 ? 0 : Math.PI);
    const len = min + random() * (max - min);
    const ex = i(sx + (tx * Math.cos(angle) - ty * Math.sin(angle)) * len); const ey = i(sy + (tx * Math.sin(angle) + ty * Math.cos(angle)) * len);
    path += `${path ? `m${sx - px},${sy - py}` : `M${sx},${sy}`}l${ex - sx},${ey - sy}`;
    px = ex; py = ey;
  }
  return path;
}

// --- Parts ------------------------------------------------------------------------------------------------------------

/** A twisted green wire: a dark core with a lighter twist on it; the stretched boxes keep it thin (non-scaling). */
const wire = (d: string) => `<path d="${d}" stroke="#1f2a1c" stroke-width="2.1" fill="none" stroke-linecap="round" vector-effect="non-scaling-stroke"/>`
  + `<path d="${d}" stroke="#7d8d66" stroke-width=".9" stroke-dasharray="1.3 1.3" fill="none" opacity=".5" vector-effect="non-scaling-stroke"/>`;

type BulbOptions = { scale?: number; halo?: "h" | "t" | "none"; breathe?: boolean; delay?: number };
/**
 * One glass bulb hanging from (left, top), turned by `angle` around its socket, with its halo drawn first so the glass
 * sits on it. The bulb is one span: glass, socket and glint are its backgrounds, its clip path is the C9 shape. The
 * halo is 18px ("h") or 14px ("t", the steady ones along the bottom); breathing halos only change opacity.
 */
function bulb(left: Pos, top: Pos, angle: number, tone: number, o: BulbOptions = {}): string {
  const s = o.scale ?? 1;
  const reach = 10.5 * s;
  const dx = -Math.sin(rad(angle)) * reach;
  const dy = Math.cos(rad(angle)) * reach - 1;
  const glow = o.halo === "none" ? "" : item(`fairylights-${o.halo ?? "h"}${o.breathe ? " cs-fairylights-c" : ""}`, {
    left: at(left, Math.abs(dx) < 2 ? 0 : dx), top: at(top, dy), ...(o.breathe ? { animationDelay: `${-r1(o.delay ?? 0)}s` } : {}),
  });
  return glow + item(`fairylights-b${tone}`, { left: at(left, 0), top: at(top, 0), transform: `rotate(${angle}deg)${s !== 1 ? ` scale(${s})` : ""}` });
}

/** A fir sprig: a dark mass along the branches, needles in three greens over it (dark, mid, a few light tips). */
const bough = (seed: number, branches: Array<[Pt, Pt, Pt]>, per: number, body = 6, spread = 1) =>
  `<path d="${branches.map(([a, c, b]) => `M${a[0]},${a[1]}Q${c[0]},${c[1]} ${b[0]},${b[1]}`).join("")}" stroke="#0d1f15" stroke-width="${body}" stroke-linecap="round" fill="none"/>`
  + `<g stroke-linecap="round"><path d="${needles(seed, branches, per, 2.4 * spread, [4, 7])}" stroke="#16402a" stroke-width="1.8"/>`
  + `<path d="${needles(seed + 1, branches, per, 2 * spread, [3.5, 6])}" stroke="#2d6f45" stroke-width="1.2"/>`
  + `<path d="${needles(seed + 2, branches, Math.max(3, Math.round(per / 2)), 1.6 * spread, [3, 5])}" stroke="#74ad78" stroke-width=".8"/></g>`;

/** A few red berries with a glint each. */
const berries = (points: Pt[], r = 2.2) =>
  `<path d="${points.map((p) => dot(p, r)).join(" ")}" fill="#b0142e"/><path d="${points.map(([x, y]) => dot([x - r * 0.35, y - r * 0.35], r * 0.32)).join(" ")}" fill="#ffb1bb"/>`;

/** A glass bauble centred on (x, y): cap, body, a shine along the top and the warm light of the strand along the bottom. */
const bauble = ([x, y]: Pt, r: number, body: string, shine: string) =>
  `<rect x="${r1(x - r * 0.3)}" y="${r1(y - r - 1.4)}" width="${r1(r * 0.6)}" height="1.8" rx=".5" fill="#c49a44"/><path d="${dot([x, y], r)}" fill="${body}"/>`
  + `<path d="M${r1(x - r * 0.62)},${r1(y - r * 0.38)} Q${r1(x - r * 0.35)},${r1(y - r * 0.72)} ${r1(x + r * 0.08)},${r1(y - r * 0.74)}" stroke="${shine}" stroke-width="${r1(r * 0.24)}" stroke-linecap="round" fill="none" opacity=".9"/>`
  + `<path d="M${r1(x - r * 0.55)},${r1(y + r * 0.5)} Q${x},${r1(y + r * 1.05)} ${r1(x + r * 0.6)},${r1(y + r * 0.45)}" stroke="#ffd59a" stroke-width=".7" fill="none" opacity=".5"/>`;

// --- The top strand ---------------------------------------------------------------------------------------------------

const TOP_PIN = 1;
const TOP_SAG = 8;
const TOP_SWAGS = 5;
const TOP_PER = 4;
/** Height of the wire at t (0..1) along any top swag, in px. */
const topY = (t: number) => TOP_PIN + 4 * TOP_SAG * t * (1 - t);
const swagX = (k: number, t: number) => `${r1((100 / TOP_SWAGS) * (k + t))}%`;

function topStrand(): string {
  const random = seeded(421);
  const d = `M0,${TOP_PIN} ` + Array.from({ length: TOP_SWAGS }, (_, k) => `Q${r1((100 / TOP_SWAGS) * (k + 0.5))},${TOP_PIN + 2 * TOP_SAG} ${r1((100 / TOP_SWAGS) * (k + 1))},${TOP_PIN}`).join(" ");
  let html = item("", { left: 0, right: 0, top: 0, height: "30px" }, svg("0 0 100 30", wire(d), "none"));
  let i = 0;
  for (let k = 0; k < TOP_SWAGS; k++) for (let j = 1; j <= TOP_PER; j++, i++) {
    const t = j / (TOP_PER + 1);
    // Hanging by its weight, a little turned by the slope of the wire.
    const angle = Math.round((t - 0.5) * 22 + random() * 8 - 4);
    html += bulb(swagX(k, t), r1(topY(t)), angle, (i % 3) + 1, { scale: 0.88, breathe: i % 2 === 0, delay: (i * 0.73) % 5.6 });
  }
  return html;
}

/** Fir sprigs with berries where the strand is hung (20%, 40%, 60%, 80%). */
function sprigs(): string {
  return [20, 40, 60, 80].map((x, n) => item("", { left: `calc(${x}% - 24px)`, top: "-4px", width: "48px", height: "24px" }, svg("0 0 48 24",
    bough(510 + n * 7, [[[24, 6], [14, 3], [3, 9]], [[24, 6], [34, 3], [45, 8]], [[24, 6], [23, 11], [21 + n * 1.5, 17]]], 5, 5)
    + berries([[21.6, 8.2], [26, 8.6], [23.8, 11.6]], 2.1), "xMidYMid meet"))).join("");
}

/** A fir bough with a velvet bow and berries in each top corner, where the strands start. */
function topCorners(): string {
  const body = bough(530, [[[0, 6], [30, 1], [66, 9]], [[5, 0], [9, 30], [5, 62]], [[2, 3], [18, 11], [30, 21]]], 9, 8)
    + berries([[31, 10.5], [35.2, 12.6], [31.6, 14.8]], 2.1)
    + `<g transform="translate(15,10) scale(.52)">${RED_BOW}</g>`;
  return item("", { left: "-3px", top: "-3px", width: "70px", height: "66px" }, svg("0 0 70 66", body, "xMinYMin meet"))
    + item("", { right: "-3px", top: "-3px", width: "70px", height: "66px", transform: "scaleX(-1)" }, svg("0 0 70 66", body, "xMinYMin meet"));
}

// --- Drops and soft lights (they step back as the chat fills) ---------------------------------------------------------

type Drop = { x: string; y: number; length: number; end: "bulb" | "star" | "red" | "gold" };
/** Bulbs hang from the lowest point of the inner swags, ornaments from the sprigs; the corners stay clear. */
const DROPS: Drop[] = [
  { x: "20%", y: 13, length: 24, end: "star" },
  { x: swagX(1, 0.5), y: topY(0.5), length: 54, end: "bulb" },
  { x: "40%", y: 13, length: 34, end: "red" },
  { x: swagX(2, 0.5), y: topY(0.5), length: 40, end: "bulb" },
  { x: "60%", y: 13, length: 30, end: "gold" },
  { x: swagX(3, 0.5), y: topY(0.5), length: 60, end: "bulb" },
  { x: "80%", y: 13, length: 20, end: "star" },
];

function drops(): string {
  const random = seeded(4711);
  return item("fairylights-near", { left: 0, right: 0, top: 0, height: "130px" }, DROPS.map((drop, i) => {
    const sway = r1(5.5 + random() * 3);
    const L = drop.length;
    const end = drop.end === "bulb" ? ""
      : drop.end === "star" ? `<path d="${star([6, L + 6.4], 5.8, 2.5)}" fill="#a9792a"/><path d="${star([5.6, L + 5.9], 3.6, 1.6)}" fill="#f0cf78"/>`
      : bauble([6, L + 6.2], 4.7, drop.end === "red" ? "#8e1024" : "#a9781f", drop.end === "red" ? "#ff8796" : "#ffe6a0");
    const line = `<path d="M6,0 V${L + (drop.end === "bulb" ? 1 : 0.6)}" stroke="#2f3a29" stroke-width=".9"/>`;
    const light = drop.end === "bulb" ? bulb("6px", L, 0, (i % 3) + 1, { scale: 0.74, breathe: true, delay: random() * 5.6 }) : "";
    return item("fairylights-drop", { left: `calc(${drop.x} - 6px)`, top: `${r1(drop.y)}px`, width: "12px", height: `${L + 14}px`, animation: `cs-fairylights-sway ${sway}s ease-in-out ${-r1(random() * sway)}s infinite alternate` },
      svg(`0 0 12 ${L + 14}`, line + end) + light);
  }).join(""));
}

/**
 * A second, finer strand further back: tiny lights on copper wire in three deep swags (it steps back first). It hangs
 * from the front wire: its ends and cusps sit on it (the front wire is about 8 px down where they meet).
 */
function backStrand(): string {
  const random = seeded(4242);
  const pin = 8; const sag = 62; const swags = 3; const per = 6;
  const d = `M0,${pin} ` + Array.from({ length: swags }, (_, k) => `Q${r1((100 / swags) * (k + 0.5))},${pin + 2 * sag} ${r1((100 / swags) * (k + 1))},${pin}`).join(" ");
  let lights = "";
  for (let k = 0; k < swags; k++) for (let j = 0; j < per; j++) {
    const t = (j + 0.5) / per;
    const twinkle = (k * per + j) % 3 === 1;
    lights += item(`fairylights-m${twinkle ? " cs-fairylights-mt" : ""}`, {
      left: `${r1((100 / swags) * (k + t))}%`, top: `${r1(pin + 4 * sag * t * (1 - t))}px`, ...(twinkle ? { animationDelay: `${-r1(random() * 3.8)}s` } : {}),
    });
  }
  return item("fairylights-far", { left: 0, right: 0, top: 0, height: "140px" },
    svg("0 0 100 140", `<path d="${d}" stroke="#9a6d3c" stroke-width=".8" fill="none" opacity=".55" vector-effect="non-scaling-stroke"/>`, "none") + lights);
}

// --- The side strands -------------------------------------------------------------------------------------------------

const SIDE_SEGMENTS = [[7, 0, 12, 8, 2, 17, 7, 25], [7, 25, 12, 33, 2, 42, 7, 50], [7, 50, 12, 58, 2, 67, 7, 75], [7, 75, 12, 83, 2, 92, 7, 100]];
const SIDE_WIRE = `M7,0 ${SIDE_SEGMENTS.map((p) => `C${p[2]},${p[3]} ${p[4]},${p[5]} ${p[6]},${p[7]}`).join(" ")}`;
const SIDE_STOPS = [0.05, 0.19, 0.33, 0.47, 0.61, 0.75, 0.89];

/** A strand down one side, in the gutter beside the messages (the right one is the left one mirrored). */
function side(right: boolean): string {
  const random = seeded(right ? 77 : 76);
  const bulbs = SIDE_STOPS.map((g, i) => {
    const segment = Math.min(3, Math.floor(g * 4));
    const [x, y] = cubicAt(SIDE_SEGMENTS[segment]!, g * 4 - segment);
    const angle = (i % 2 ? 1 : -1) * Math.round(8 + random() * 10);
    return bulb(r1(x), `${r1(y)}%`, angle, ((i + (right ? 1 : 0)) % 3) + 1, { scale: 0.82, breathe: i % 2 === 1, delay: random() * 5.6 });
  }).join("");
  return item("", { [right ? "right" : "left"]: 0, top: "26px", width: "16px", height: "calc(100% - 50px)", ...(right ? { transform: "scaleX(-1)" } : {}) },
    svg("0 0 16 100", wire(SIDE_WIRE), "none") + bulbs);
}

// --- The lower part ---------------------------------------------------------------------------------------------------

/** The strand lying along the bottom, bulbs on their sides with small steady halos (they stay below the cards). */
function bottomStrand(): string {
  const random = seeded(433);
  const d = "M0,12 Q6.25,6 12.5,12 T25,12 T37.5,12 T50,12 T62.5,12 T75,12 T87.5,12 T100,12";
  // Six bulbs between the corner sprigs (the wire runs on under the greenery).
  const bulbs = Array.from({ length: 6 }, (_, n) => {
    const i = n + 1;
    const crest = i % 2 === 0;
    const angle = (crest ? 1 : -1) * Math.round(68 + random() * 14);
    return bulb(`${r1(6.25 + 12.5 * i)}%`, crest ? 9 : 15, angle, (i % 3) + 1, { scale: 0.8, halo: "t" });
  }).join("");
  return item("", { left: 0, right: 0, bottom: 0, height: "20px" }, svg("0 0 100 20", wire(d), "none") + bulbs);
}

/** A low fir garland along the bottom, under the lying strand (drawn 800 wide and cut to the panel, never stretched). */
function bottomGarland(): string {
  const swags = Array.from({ length: 8 }, (_, k): [Pt, Pt, Pt] => [[k * 100, 17], [k * 100 + 50, k % 2 ? 20 : 14], [k * 100 + 100, 17]]);
  return item("", { left: 0, right: 0, bottom: "-2px", height: "24px" }, svg("0 0 800 24", bough(601, swags, 10, 9, 1.6), "xMidYMax slice"));
}

/** Two glass baubles and berries in each bottom corner, with a sprig up the side where the side strand comes down. */
function bottomCorners(): string {
  const body = bough(560, [[[4, 36], [8, 18], [5, 0]]], 10, 7)
    + bauble([24, 25], 5.4, "#8e1024", "#ff8796") + bauble([35.5, 28.5], 4.2, "#a9781f", "#ffe6a0")
    + berries([[13.5, 22.5], [17.3, 24.6], [13.3, 26.6]], 2);
  return item("", { left: "-4px", bottom: "-3px", width: "60px", height: "36px" }, svg("0 0 60 36", body, "xMinYMax meet"))
    + item("", { right: "-4px", bottom: "-3px", width: "60px", height: "36px", transform: "scaleX(-1)" }, svg("0 0 60 36", body, "xMinYMax meet"));
}

// --- Rules ------------------------------------------------------------------------------------------------------------

const SCENE_CSS = [
  ...XMAS_CSS,
  // A C9 glass bulb in one span: glint, socket and lit glass are backgrounds, the clip path gives the shape.
  ".chat-scene .cs-fairylights-b1, .chat-scene .cs-fairylights-b2, .chat-scene .cs-fairylights-b3 { width: 10px; height: 16px; margin: -1px 0 0 -5px; transform-origin: 50% 0; clip-path: path('M3,0 H7 V3.6 C9.9,5.3 10,10.4 5,16 C0,10.4 0.1,5.3 3,3.6 Z'); background: radial-gradient(1.3px 2.5px at 3.4px 7.6px, rgba(255,255,255,.95) 35%, rgba(255,255,255,0)), linear-gradient(90deg, #1d2119, #7b836b 42%, #171a13) 3px 0 / 4px 4.6px no-repeat, radial-gradient(ellipse 60% 48% at 50% 66%, #fffbea 0 16%, var(--c) 58%, var(--e) 100%); }",
  ".cs-fairylights-b1 { --c: #ffd385; --e: #c27622; }",
  ".cs-fairylights-b2 { --c: #ffb94e; --e: #a85314; }",
  ".cs-fairylights-b3 { --c: #ffe2a6; --e: #cc8f3a; }",
  // Halos: 18px (h) or 14px (t), centred on the glass by their margins; some breathe (c).
  ".chat-scene .cs-fairylights-h, .chat-scene .cs-fairylights-t { width: 18px; height: 18px; margin: -9px 0 0 -9px; border-radius: 50%; opacity: .72; background: radial-gradient(circle, rgba(255,220,150,.85) 0, rgba(255,196,108,.34) 32%, rgba(255,196,108,0) 68%); }",
  ".chat-scene .cs-fairylights-t { width: 14px; height: 14px; margin: -7px 0 0 -7px; opacity: .5; }",
  ".cs-fairylights-c { animation: cs-xmas-calm 5.6s ease-in-out infinite alternate; }",
  // The tiny lights of the back strand: a bright point in a soft glow, one span each; some twinkle slowly.
  ".chat-scene .cs-fairylights-m { width: 12px; height: 12px; margin: -6px 0 0 -6px; border-radius: 50%; background: radial-gradient(circle, #fff8e4 0 13%, rgba(255,214,140,.55) 24%, rgba(255,190,100,.16) 44%, rgba(255,190,100,0) 68%); }",
  ".cs-fairylights-mt { animation: cs-fairylights-twinkle 3.8s ease-in-out infinite alternate; }",
  ".chat-scene .cs-fairylights-drop { transform-origin: 50% 0; }",
  "@keyframes cs-fairylights-sway { from { transform: rotate(-2.2deg); } to { transform: rotate(2.2deg); } }",
  "@keyframes cs-fairylights-twinkle { from { opacity: .35; } to { opacity: 1; } }",
  // The drops and the soft lights step back as the chat fills; in a full chat the halos rest, dimmer.
  ".chat-scene .cs-fairylights-far, .chat-scene .cs-fairylights-near { transition: opacity 1.4s ease; }",
  "[data-chat-level=\"1\"] .cs-fairylights-far { opacity: .85; }",
  "[data-chat-level=\"2\"] .cs-fairylights-far { opacity: .7; }",
  "[data-chat-level=\"2\"] .cs-fairylights-near { opacity: .85; }",
  "[data-chat-level=\"3\"] .cs-fairylights-far { opacity: .5; }",
  "[data-chat-level=\"3\"] .cs-fairylights-near { opacity: .6; }",
  "[data-chat-level=\"3\"] .cs-fairylights-h { animation-play-state: paused !important; opacity: .45 !important; }",
];

export const look: HolidayLook = {
  scene: (): Scene => join(
    item("", { left: 0, right: 0, top: 0, height: "26px", background: "linear-gradient(180deg, rgba(255,200,120,.08), rgba(255,200,120,0))" }),
    backStrand(),
    drops(),
    side(false),
    side(true),
    topStrand(),
    sprigs(),
    topCorners(),
  ),
  ground: () => join(
    item("", { left: 0, right: 0, bottom: 0, height: "14px", background: "linear-gradient(0deg, rgba(255,196,110,.08), rgba(255,196,110,0))" }),
    bottomGarland(),
    bottomStrand(),
    bottomCorners(),
  ),
  sceneCss: SCENE_CSS,
  // Messages at the top start right under the strand: the drops hanging from it would show in pieces between the rows,
  // so they step back from the first message (the strand and the far lights stay).
  topCss: [
    "[data-chat-level=\"1\"] .cs-fairylights-near, [data-chat-level=\"2\"] .cs-fairylights-near, [data-chat-level=\"3\"] .cs-fairylights-near { opacity: 0; }",
  ],
};
