/**
 * Winter ("Zima"): a moonlit spruce forest. A full moon with its halo, stars, sparkles and a rare shooting star above,
 * frost ferns in the top corners, a moonlit mountain range behind a far forest and a frozen lake, snow-laden spruces at
 * the sides; rolling blue moonlit snow and a snowman below. The look's own particles are the only snow (the scene draws
 * none). The moon is the light: lit faces and snow on the right, shade on the left.
 */
import { type HolidayLook, type Pt, type Scene, item, join, quadAt, r1, seeded, stars, svg } from "../chat-scene-kit";

const rd = Math.round;
const mid = (a: Pt, b: Pt): Pt => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];

/** Path data in whole numbers, written with relative commands after the first point (about a third shorter). */
class Pen {
  d = "";
  private x = 0;
  private y = 0;
  private rel(p: Pt): string { const x = rd(p[0]); const y = rd(p[1]); const out = `${x - this.x},${y - this.y}`; this.x = x; this.y = y; return out; }
  move(p: Pt): this { this.x = rd(p[0]); this.y = rd(p[1]); this.d += `${this.d ? " " : ""}M${this.x},${this.y}`; return this; }
  line(p: Pt): this { this.d += ` l${this.rel(p)}`; return this; }
  quad(c: Pt, p: Pt): this { const cx = rd(c[0]) - this.x; const cy = rd(c[1]) - this.y; this.d += ` q${cx},${cy} ${this.rel(p)}`; return this; }
  close(): this { this.d += " z"; return this; }
}
/** A closed soft outline through the points (quadratic curves between the midpoints). */
function blob(points: Pt[], pen = new Pen()): Pen {
  const n = points.length;
  pen.move(mid(points[n - 1]!, points[0]!));
  for (let k = 0; k < n; k++) pen.quad(points[k]!, mid(points[k]!, points[(k + 1) % n]!));
  return pen.close();
}

/** Four-point sparkle centred on x,y (path data). */
const sparkle = (x: number, y: number, s: number) =>
  `M${r1(x)},${r1(y - s)} L${r1(x + s * 0.2)},${r1(y - s * 0.2)} L${r1(x + s)},${r1(y)} L${r1(x + s * 0.2)},${r1(y + s * 0.2)} L${r1(x)},${r1(y + s)} L${r1(x - s * 0.2)},${r1(y + s * 0.2)} L${r1(x - s)},${r1(y)} L${r1(x - s * 0.2)},${r1(y - s * 0.2)} Z`;

// --- Frost ferns: the kit's fern, with the soft glow drawn on the stems only (half the markup) ---------------------

function fernParts(seed: number): { stems: string; barbs: string } {
  const random = seeded(seed); let stems = ""; let barbs = "";
  for (let f = 0; f < 6; f++) {
    const angle = (f / 5) * (Math.PI / 2) * 0.9 + 0.05 + (random() - 0.5) * 0.12; const len = 46 + random() * 48; const bend = (random() - 0.5) * 0.5;
    const pts = Array.from({ length: 12 }, (_, k) => { const s = (k / 11) * len; const a = angle + bend * (k / 11); return [Math.cos(a) * s, Math.sin(a) * s, a] as const; });
    stems += `M0,0 ${pts.map(([x, y]) => `L${rd(x)},${rd(y)}`).join(" ")} `;
    pts.slice(2).forEach(([x, y, a], k) => { const barb = (1 - k / 10) * (7 + random() * 5); for (const side of [-1, 1]) { const b = a + side * 0.85; barbs += `M${rd(x)},${rd(y)} l${rd(x + Math.cos(b) * barb) - rd(x)},${rd(y + Math.sin(b) * barb) - rd(y)} `; } });
  }
  return { stems: stems.trim(), barbs: barbs.trim() };
}
const fern = (side: "left" | "right", seed: number) => {
  const { stems, barbs } = fernParts(seed);
  return item("", { [side]: "-2px", top: "-2px", width: "150px", height: "118px", ...(side === "right" ? { transform: "scaleX(-1)" } : {}) }, svg("0 0 120 95",
    `<g fill="none" stroke-linecap="round"><path d="${stems}" stroke="#e0f2fe" stroke-width="2.6" opacity=".16"/><path d="${stems} ${barbs}" stroke="#eaf6ff" stroke-width=".7" opacity=".62"/></g>`, "xMinYMin meet"));
};

// --- Mountains: moonlit peaks with snow caps, the faces away from the moon in shade --------------------------------

type Peak = [x: number, h: number, left: number, right: number];
function range(seed: number, peaks: Peak[], base: number): string {
  const random = seeded(seed);
  const body = new Pen(); const snow = new Pen(); const shade = new Pen(); const rim = new Pen();
  for (const [x, h, wl, wr] of peaks) {
    const top = base - h; const apex: Pt = [x, top];
    const lj: Pt = [x - wl * 0.45, base - h * (0.5 + random() * 0.12)];
    const rj: Pt = [x + wr * 0.5, base - h * (0.46 + random() * 0.12)];
    body.move([x - wl, base]).line(lj).line(apex).line(rj).line([x + wr, base]).close();
    const depth = 0.34 + random() * 0.12;
    const along = (to: Pt): Pt => { const t = (h * depth) / (to[1] - top); return [x + (to[0] - x) * t, top + h * depth]; };
    const right = along(rj); const left = along(lj);
    snow.move(apex).line(right);
    for (let k = 1; k <= 5; k++) snow.line([right[0] + ((left[0] - right[0]) * k) / 6, top + h * depth + (k % 2 ? h * (0.04 + random() * 0.1) : -h * random() * 0.06)]);
    snow.line(left).close();
    shade.move(apex).line(lj).line([x - wl, base]).line([x + wr * 0.1, base]).line([x + wr * 0.05, base - h * 0.42]).line([x - wl * 0.05, base - h * 0.72]).close();
    rim.move(apex).line(rj);
  }
  return `<path d="${body.d}" fill="#22406c"/><path d="${snow.d}" fill="#a9bfdf"/><path d="${shade.d}" fill="#07142a" opacity=".42"/><path d="${rim.d}" stroke="#eef5ff" stroke-width="1.2" opacity=".55" fill="none" vector-effect="non-scaling-stroke"/>`;
}
const MOUNTAINS = range(57, [[300, 95, 160, 120], [470, 128, 170, 150], [640, 98, 120, 150], [790, 112, 140, 130], [960, 84, 130, 170]], 150);

// --- Far forest: two rows of plain pines, the front row with snowy tips ---------------------------------------------

function pineRow(seed: number, count: number, minH: number, maxH: number, base: number): { trees: string; snow: string } {
  const random = seeded(seed); const trees = new Pen(); const snow = new Pen();
  for (let k = 0; k < count; k++) {
    const x = (k + random() * 0.6) * (1200 / count); const h = minH + random() * (maxH - minH); const w = h * 0.32; const knee = base - h * 0.55;
    trees.move([x, base - h]).line([x + w * 0.55, knee]).line([x + w * 0.3, knee]).line([x + w, base]).line([x - w, base]).line([x - w * 0.3, knee]).line([x - w * 0.55, knee]).close();
    snow.move([x, base - h]).line([x + w * 0.3, base - h * 0.76]).line([x - w * 0.04, base - h * 0.8]).line([x - w * 0.3, base - h * 0.77]).close();
  }
  return { trees: trees.d, snow: snow.d };
}
const FOREST = (() => {
  const back = pineRow(9, 36, 40, 70, 120); const front = pineRow(10, 30, 60, 100, 124);
  return `<path d="${back.trees}" fill="#18325a" opacity=".85"/><path d="${front.trees}" fill="#132948"/><path d="${front.snow}" fill="#7f99c2" opacity=".75"/>`;
})();

// --- Snow-laden spruces, painted bottom tier first so every tier hangs over the snow of the one below ---------------

type SpruceColors = { body: string; shade: string; snow: string };
function spruce(cx: number, base: number, h: number, tiers: number, seed: number, c: SpruceColors): { art: string; glints: Pt[] } {
  const random = seeded(seed);
  const step = (h - 16) / (tiers + 0.9); const th = step * 1.9;
  const layers: string[] = []; const glints: Pt[] = [];
  for (let t = 0; t < tiers; t++) {
    const yt = base - h + t * step; const yb = yt + th; const w = h * (0.07 + (0.25 * t) / (tiers - 1));
    const wr = w * (0.92 + random() * 0.16); const wl = w * (0.92 + random() * 0.16);
    const apex: Pt = [cx, yt]; const cR: Pt = [cx + wr * 0.38, yt + th * 0.62]; const cL: Pt = [cx - wl * 0.38, yt + th * 0.62];
    const tipR: Pt = [cx + wr, yb]; const tipL: Pt = [cx - wl, yb];
    const sideR = (u: number) => quadAt(apex, cR, tipR, u); const sideL = (u: number) => quadAt(apex, cL, tipL, u);
    const n = 1 + rd((wr + wl) / 50); const gap = (wr + wl) / (n + 1);
    const body = new Pen().move(apex).quad(cR, tipR); const hang: Pt[] = [];
    for (let k = 1; k <= n; k++) {
      const x = cx + wr - gap * k;
      body.line([x + gap / 2, yb - th * (0.15 + random() * 0.08)]).line([x, yb + random() * 4 - 1]);
      hang.push([x, yb - th * (0.13 + random() * 0.08)], [x - gap / 2, yb - th * (0.29 + random() * 0.06)]);
    }
    body.line(tipL).quad(cL, apex).close();
    // The snow cushion: up the left side, a lumpy top, down the right side, hanging lumps over the branch tips.
    const depth = 0.56 + random() * 0.1;
    const a = sideL(depth); const b = sideR(depth - 0.04);
    const top: Pt[] = [1, 2, 3].map((j) => [a[0] + ((b[0] - a[0]) * j) / 4, a[1] + ((b[1] - a[1]) * j) / 4 - th * (0.04 + random() * 0.07)] as Pt);
    // It stops short of the outer tips (the needles stick out from under it); the lit top has a smooth underside.
    const under = hang.slice(0, -1);
    const lift = (p: Pt): Pt => [cx + (p[0] - cx) * 0.94, p[1] - th * 0.12];
    layers.unshift(`<path d="${body.d}" fill="${c.body}"/><path d="${blob([sideL(0.9), sideL(0.76), a, ...top, b, sideR(0.76), sideR(0.91), ...under]).d}" fill="${c.shade}"/><path d="${blob([sideL(0.78), a, ...top, b, sideR(0.78), ...under.filter((_, k) => k % 2 === 0).map(lift)]).d}" fill="${c.snow}"/>`);
    if (t % 2 === 1) glints.push(top[2]!);
  }
  return { art: layers.join(""), glints };
}
const NEAR: SpruceColors = { body: "#0c2541", shade: "#7690b9", snow: "#d6e3f4" };
const BACK: SpruceColors = { body: "#14304f", shade: "#647ea6", snow: "#aec2de" };
const glintLayer = (points: Pt[], from: number) =>
  points.map((p, k) => `<path class="cs-winter-glint" style="animation-delay: ${-r1(((from + k) * 1.37) % 4.6)}s" d="${sparkle(p[0], p[1], 3.6)}" fill="#ffffff"/>`).join("");
const tree = (side: "left" | "right", offset: string, width: string, height: string, art: { art: string; glints: Pt[] }, glintFrom: number) => {
  const box = { [side]: offset, bottom: 0, width, height };
  const fit = side === "left" ? "xMinYMax meet" : "xMaxYMax meet";
  return item("", box, svg("0 0 120 300", art.art, fit)) + (art.glints.length ? item("", box, svg("0 0 120 300", glintLayer(art.glints, glintFrom), fit)) : "");
};

// --- Sky -------------------------------------------------------------------------------------------------------------

/** Four-point sparkle stars (drawn by the rules): [left %, top %, size px, delay s]. */
const SPARKS: Array<[left: number, top: number, size: number, delay: number]> = [[22, 21, 12, 0], [43, 8, 9, 2.1], [58, 27, 13, 3.4], [8, 33, 10, 1.2]];

// --- The frozen lake's near shore and the rolling snow below it ------------------------------------------------------

const SHORE = "M0,10 C130,2 300,14 520,8 C760,2 960,14 1200,6";
const DRIFT1 = "M0,84 C180,62 380,90 620,74 C820,62 1000,84 1200,70";
const DRIFT2 = "M0,148 C240,124 420,152 660,138 C880,126 1040,148 1200,134";
const FIELD = `<path d="${SHORE} L1200,200 L0,200 Z" fill="#1a3256"/><path d="${DRIFT1} L1200,200 L0,200 Z" fill="#1d3760"/><path d="${DRIFT2} L1200,200 L0,200 Z" fill="#213d68"/>`
  + `<g fill="none" stroke="#b9cff0"><path d="${SHORE} ${DRIFT1} ${DRIFT2}" stroke-width="7" opacity=".05" vector-effect="non-scaling-stroke"/><path d="${SHORE} ${DRIFT1} ${DRIFT2}" stroke-width="1.2" opacity=".32" vector-effect="non-scaling-stroke"/></g>`;

// --- Below: the snowman (lit from the right, his shadow falls left) ---------------------------------------------------

const SNOWMAN = `<ellipse cx="13" cy="59" rx="17" ry="2.6" fill="#071226" opacity=".45"/><circle cx="20" cy="46" r="13" fill="#9fb4d3"/><circle cx="21.5" cy="44.5" r="11.6" fill="#d6e2f2"/><circle cx="20" cy="26" r="9.5" fill="#9fb4d3"/><circle cx="21.2" cy="25" r="8.4" fill="#d6e2f2"/><circle cx="20" cy="11" r="7" fill="#9fb4d3"/><circle cx="21" cy="10.2" r="6.2" fill="#e2ebf7"/><circle cx="17.5" cy="9.5" r=".9" fill="#111827"/><circle cx="22" cy="9.5" r=".9" fill="#111827"/><path d="M20,11.5 L27,12.6 L20,13.6 Z" fill="#ea7a2a"/><path d="M11,24 L2,17 M4,19 L2,21 M29,24 L38,17 M36,19 L38,15" stroke="#5b3a1a" stroke-width="1.3" stroke-linecap="round"/><path d="M13,5.5 C13,-1 27,-1 27,5.5 Z" fill="#b3122b"/><rect x="12" y="4" width="16" height="3" rx="1.2" fill="#f3e9d2"/><circle cx="20" cy="-2.5" r="2.6" fill="#f3e9d2"/><path d="M12,17.5 C16,20.5 24,20.5 28,17.5 L28,20 C24,23 16,23 12,20 Z" fill="#b3122b"/><path d="M23,20 L25,29 L28,28 L26,20 Z" fill="#b3122b"/><path d="M14,18.6 L14,21.4 M18,19.4 L18,22.2 M22,19.4 L22,22.2" stroke="#f3e9d2" stroke-width="1"/><circle cx="20" cy="27" r=".9" fill="#111827"/><circle cx="20" cy="31" r=".9" fill="#111827"/>`;
/** A stag on the lake shore, facing into the picture; the moon rims his back. */
const DEER = `<ellipse cx="16" cy="40" rx="14" ry="1.3" fill="#07142a" opacity=".45"/><path d="M3,12.4 C3.3,11 5.2,9.4 7.8,8.6 L9.2,7 L12.4,5.8 L11.2,8.6 C12.4,11 14,14.6 16.8,16.8 C20,17.6 26,17.4 31,17.2 C33,17.1 34.4,18.6 34.4,20.4 L35.4,20.6 L34.4,21.8 C34.2,23.6 33.8,25.2 33.4,26.4 C33.2,28.6 33.6,30.6 34,32.4 L33.2,40 L32,40 L32.6,33 C32,31 31.2,29.4 30.8,28.4 L30.2,31 L30.4,40 L29.2,40 L29.1,31 L28.6,27.4 C25,26 20.6,26 17.8,25.4 L17.6,28 L17.8,40 L16.6,40 L16.4,28.4 L15.6,27.8 L15.2,40 L14,40 L14,28 C13.2,26 12.2,23.6 12.2,21.6 C12,19.4 10.6,16.6 9.2,14.8 C8,14 6.2,13.9 4.8,13.8 C3.8,13.7 3.1,13.2 3,12.4 Z" fill="#0b1d36"/><path d="M9.8,7.6 C9.4,4.8 8.2,2.6 6.2,0.8 M9.1,4.6 L6.6,4 M8,2.8 L8.2,-0.2 M10.8,7.2 C11.8,4.6 12.2,2.2 13.8,0 M11.6,4 L14.2,3.2 M12.6,1.6 L11.6,-0.6" stroke="#0b1d36" stroke-width=".9" stroke-linecap="round" fill="none"/><path d="M16.8,16.8 C20,17.6 26,17.4 31,17.2 C33,17.1 34.4,18.6 34.4,20.4" stroke="#a9c0e3" stroke-width=".6" opacity=".55" fill="none" stroke-linecap="round"/>`;

/** A candle lantern standing in the snow by the snowman: the one warm light under the cold moon. */
const LANTERN = `<path d="M4,3.2 C4,.4 8,.4 8,3.2" stroke="#2b2622" stroke-width=".9" fill="none"/><rect x="2.6" y="5" width="6.8" height="9" fill="#ffd27a"/><ellipse cx="6" cy="10.6" rx="1.2" ry="2.2" fill="#fff4c8"/><path d="M2.6,5 V14 M9.4,5 V14" stroke="#2b2622" stroke-width="1"/><path d="M3,3 L9,3 L10.4,5.2 L1.6,5.2 Z M1.8,14 L10.2,14 L9.4,16 L2.6,16 Z" fill="#2b2622"/><path d="M1.9,4.4 C2.4,2.4 9.6,2.4 10.1,4.4 C8,3.9 4,3.9 1.9,4.4 Z" fill="#e6eef9"/>`;

const FRONT_SNOW = "M0,58 C260,36 460,58 700,54 C900,50 1040,38 1200,48";
/** Glitter on the snow: [left %, distance from the bottom px]. */
const DUST: Array<[number, number]> = [[18, 30], [33, 12], [52, 26], [64, 8], [77, 34], [88, 18]];
/** Glitter on the rolling snow: [left %, px below the middle]. */
const FIELD_DUST: Array<[number, number]> = [[36, 74], [57, 112], [46, 168], [70, 150]];

export const look: HolidayLook = {
  scene: (): Scene => join(
    item("", { inset: 0, background: "radial-gradient(ellipse 62% 42% at 76% 13%, rgba(186,214,250,.11), transparent 70%), linear-gradient(180deg, transparent 16%, rgba(120,160,220,.08) 40%, rgba(120,160,220,.1) 47%, transparent 52%)" }),
    stars(61, 16, 42, ["#ffffff", "#cfe8ff"]),
    ...SPARKS.map(([left, top, size, delay]) => item("winter-spark", { left: `${left}%`, top: `${top}%`, width: `${size}px`, height: `${size}px`, animationDelay: `${-delay}s` })),
    item("winter-meteor", { left: "30%", top: "9%", width: "76px", height: "2px" }),
    item("winter-ring", { right: "calc(4% - 16px)", top: "calc(-2% - 20px)", width: "210px", height: "210px" }),
    item("winter-halo", { right: "4%", top: "-2%", width: "170px", height: "170px" }),
    item("winter-moon", { right: "calc(4% + 66px)", top: "calc(-2% + 66px)", width: "38px", height: "38px" }),
    item("", { left: 0, right: 0, top: "calc(50% - 150px)", height: "140px", opacity: 0.92 }, svg("0 0 1200 150", MOUNTAINS, "xMidYMax slice")),
    item("", { left: 0, right: 0, top: "calc(50% - 64px)", height: "56px", background: "linear-gradient(180deg, transparent, rgba(56,88,140,.4))" }),
    item("winter-ice", { left: "-12%", right: "-12%", top: "calc(50% - 12px)", height: "56px" }),
    item("", { left: 0, right: 0, top: "calc(50% - 76px)", height: "80px" }, svg("0 0 1200 120", FOREST, "xMidYMax slice")),
    item("winter-mist", { left: "-10%", right: "-10%", top: "calc(50% - 18px)", height: "40px" }),
    item("winter-sheen", { left: "calc(96% - 109px)", top: "calc(50% + 2px)", width: "48px", height: "38px" }),
    item("", { left: 0, right: 0, top: "calc(50% + 32px)", bottom: 0 }, svg("0 0 1200 200", FIELD, "none")),
    item("", { left: "24%", right: "-24%", top: "calc(50% + 34px)", height: "36%", background: "radial-gradient(ellipse 46% 64% at 50% 0, rgba(160,192,236,.09), transparent 75%)" }),
    item("", { left: "57%", top: "calc(50% - 4px)", width: "40px", height: "44px" }, svg("0 -2 40 42", DEER, "xMidYMax meet")),
    ...FIELD_DUST.map(([left, below], k) => item("winter-dust", { left: `${left}%`, top: `calc(50% + ${below}px)`, animationDelay: `${-r1(k * 1.7 + 0.6)}s` })),
    fern("left", 41),
    fern("right", 43),
    tree("left", "30px", "100px", "38%", spruce(60, 300, 290, 4, 5, BACK), 0),
    tree("right", "40px", "90px", "32%", spruce(60, 300, 290, 4, 6, BACK), 3),
    tree("left", "-30px", "126px", "60%", spruce(60, 300, 290, 6, 3, NEAR), 5),
    tree("right", "-34px", "118px", "52%", spruce(60, 300, 290, 6, 4, NEAR), 9),
  ),
  ground: () => join(
    item("", { left: 0, right: 0, bottom: 0, height: "64px" }, svg("0 0 1200 100",
      `<path d="M0,40 C220,14 420,34 640,30 C860,26 1020,10 1200,26 L1200,100 L0,100 Z" fill="#233e68"/><path d="${FRONT_SNOW} L1200,100 L0,100 Z" fill="#2b4877"/><path d="${FRONT_SNOW}" stroke="#cfe3ff" stroke-width="2" opacity=".7" fill="none" vector-effect="non-scaling-stroke"/>`, "none")),
    ...DUST.map(([left, bottom], k) => item("winter-dust", { left: `${left}%`, bottom: `${bottom}px`, animationDelay: `${-r1(k * 1.3)}s` })),
    item("winter-pool", { left: "calc(7% + 20px)", bottom: "4px", width: "76px", height: "20px" }),
    item("winter-glow", { left: "calc(7% + 22px)", bottom: "-16px", width: "72px", height: "72px" }),
    item("", { left: "7%", bottom: "12px", width: "48px", height: "72px" }, svg("0 -10 40 72", SNOWMAN, "xMidYMax meet")),
    item("", { left: "calc(7% + 51px)", bottom: "13px", width: "13px", height: "22px" }, svg("0 0 12 16", LANTERN, "xMidYMax meet")),
  ),
  sceneCss: [
    ".chat-scene .cs-winter-ring { border-radius: 50%; background: radial-gradient(circle, transparent 0 52%, rgba(219,234,254,.035) 58%, rgba(219,234,254,.06) 63%, rgba(219,234,254,.03) 67%, transparent 71%); }",
    ".chat-scene .cs-winter-halo { border-radius: 50%; background: radial-gradient(circle, rgba(219,234,254,.24) 0, rgba(191,219,254,.08) 34%, transparent 64%); animation: cs-glow 7s ease-in-out infinite alternate; }",
    ".chat-scene .cs-winter-moon { border-radius: 50%; background: radial-gradient(circle at 62% 60%, rgba(148,163,184,.35) 0 9%, transparent 11%), radial-gradient(circle at 36% 40%, rgba(148,163,184,.3) 0 6%, transparent 8%), radial-gradient(circle at 40% 38%, #fbfdff 0, #e6eefb 55%, #c9d7ee 100%); box-shadow: 0 0 18px rgba(219,234,254,.5); }",
    ".chat-scene .cs-winter-spark { border-radius: 50%; background: radial-gradient(circle, rgba(219,234,254,.35) 0, transparent 60%); animation: cs-winter-spark 5.4s ease-in-out infinite; }",
    ".chat-scene .cs-winter-spark::before { content: \"\"; position: absolute; inset: 0; background: radial-gradient(circle, #ffffff 0 14%, #eef4ff 30%); clip-path: polygon(50% 0, 56% 44%, 100% 50%, 56% 56%, 50% 100%, 44% 56%, 0 50%, 44% 44%); }",
    "@keyframes cs-winter-spark { 0%, 100% { opacity: .35; transform: scale(.55); } 50% { opacity: 1; transform: scale(1); } }",
    ".chat-scene .cs-winter-meteor { border-radius: 2px; background: linear-gradient(90deg, rgba(219,234,254,0), rgba(244,248,255,.95)); opacity: 0; animation: cs-winter-meteor 14s ease-in 6s infinite; }",
    "@keyframes cs-winter-meteor { 0%, 90% { opacity: 0; transform: translate(0, 0) rotate(160deg); } 91% { opacity: 1; } 96%, 100% { opacity: 0; transform: translate(-120px, 44px) rotate(160deg); } }",
    ".chat-scene .cs-winter-ice { background: radial-gradient(ellipse 18% 60% at 76% 40%, rgba(214,230,252,.2), transparent 70%), linear-gradient(180deg, rgba(126,164,220,.34), rgba(70,104,160,.26) 60%, rgba(52,84,136,.2)); }",
    ".chat-scene .cs-winter-mist { background: radial-gradient(ellipse 40% 50% at 30% 50%, rgba(191,219,254,.13), transparent 70%), radial-gradient(ellipse 36% 50% at 75% 60%, rgba(191,219,254,.11), transparent 70%); animation: cs-winter-mist 26s ease-in-out infinite alternate; }",
    "@keyframes cs-winter-mist { from { transform: translateX(-3%); } to { transform: translateX(3%); } }",
    ".chat-scene .cs-winter-sheen { background: radial-gradient(ellipse 13% 46% at 50% 42%, rgba(236,244,255,.5), transparent 100%), radial-gradient(ellipse 50% 34% at 50% 22%, rgba(236,244,255,.14), transparent 100%); animation: cs-glow 6s ease-in-out infinite alternate; }",
    ".chat-scene .cs-winter-pool { border-radius: 50%; background: radial-gradient(ellipse 50% 50% at 50% 50%, rgba(255,206,130,.24), transparent 100%); }",
    ".chat-scene .cs-winter-glow { border-radius: 50%; background: radial-gradient(circle, rgba(255,214,140,.34) 0, rgba(255,186,96,.12) 36%, transparent 68%); animation: cs-winter-flicker 2.6s ease-in-out infinite alternate; }",
    "@keyframes cs-winter-flicker { 0% { opacity: .78; transform: scale(.96); } 40% { opacity: 1; transform: scale(1.03); } 70% { opacity: .86; transform: scale(.99); } 100% { opacity: .96; transform: scale(1.02); } }",
    ".chat-scene .cs-winter-dust { width: 3px; height: 3px; border-radius: 50%; background: #f4f8ff; box-shadow: 0 0 4px rgba(219,234,254,.9); animation: cs-twinkle 3.8s ease-in-out infinite; }",
    ".cs-winter-glint { transform-box: fill-box; transform-origin: center; animation: cs-winter-glint 4.6s ease-in-out infinite; }",
    "@keyframes cs-winter-glint { 0%, 70%, 100% { opacity: 0; transform: scale(.3); } 35% { opacity: .95; transform: scale(1); } }",
    "[data-chat-level=\"2\"] .cs-winter-meteor, [data-chat-level=\"3\"] .cs-winter-meteor { visibility: hidden; }",
    "[data-chat-level=\"3\"] .cs-winter-spark, [data-chat-level=\"3\"] .cs-winter-glint, [data-chat-level=\"3\"] .cs-winter-mist { animation-play-state: paused !important; }",
  ],
};
