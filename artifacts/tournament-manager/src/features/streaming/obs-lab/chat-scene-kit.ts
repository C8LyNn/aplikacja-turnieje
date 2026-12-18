/**
 * The scene kit: the drawing helpers every theme scene is built from (a seeded generator, placed pieces, svg boxes,
 * things that fall or cross the panel, stars, pines, mountains, skylines, hills...), the holiday-look shape and the
 * Christmas kit shared by the holiday looks (curve maths, fir needles and tiers, velvet bows, the bulb colours, snowfall
 * that moves only by transform, a crosser that moves only by transform, and the rules of those moving parts).
 *
 * chat-scenes.ts and the holiday modules in holiday-scenes/ draw with these. Everything here is built from constants
 * (never from anything the streamer or a viewer types) and is deterministic, so the preview, the OBS page and the
 * StreamElements widget draw exactly the same picture.
 */

export type Style = Record<string, string | number>;
export type Scene = { html: string; css: string[] };

// --- Small helpers ------------------------------------------------------------------------------------------------

/** Small deterministic generator (mulberry32): the same scene in every renderer and on every reload. */
export function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

export const r1 = (value: number) => Math.round(value * 10) / 10;

export const styleText = (style: Style) =>
  Object.entries(style)
    .map(([key, value]) => `${key.startsWith("--") ? key : key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}: ${value}`)
    .join("; ");

/** An absolutely placed piece of the scene. */
export const item = (name: string, style: Style, inner = "") =>
  `<span class="cs${name ? ` cs-${name}` : ""}" style="${styleText(style)}">${inner}</span>`;

export const svg = (viewBox: string, body: string, fit = "xMidYMid meet", style = "") =>
  `<svg viewBox="${viewBox}" preserveAspectRatio="${fit}"${style ? ` style="${style}"` : ""}>${body}</svg>`;

/** A smooth, irregular line repeating every 600 units, drawn twice (0..1200) so it can scroll without a seam. */
export function periodicCurve(seed: number, crests: number, low: number, high: number): string {
  const random = seeded(seed);
  const count = crests * 2;
  const step = 600 / count;
  const base = Array.from({ length: count }, (_, index): [number, number] => {
    const x = index === 0 ? 0 : step * index + (random() - 0.5) * step * 0.6;
    const crest = index % 2 === 0;
    const y = crest ? low + random() * (high - low) * 0.3 : low + (high - low) * (0.62 + random() * 0.38);
    return [x, y];
  });
  const at = (k: number): [number, number] => {
    const wrap = Math.floor(k / count);
    const [x, y] = base[((k % count) + count) % count]!;
    return [x + wrap * 600, y];
  };
  let path = `M0,${r1(at(0)[1])}`;
  for (let k = 0; k < count * 2; k += 1) {
    const [p0, p1, p2, p3] = [at(k - 1), at(k), at(k + 1), at(k + 2)];
    path += ` C${r1(p1[0] + (p2[0] - p0[0]) / 6)},${r1(p1[1] + (p2[1] - p0[1]) / 6)} ${r1(p2[0] - (p3[0] - p1[0]) / 6)},${r1(p2[1] - (p3[1] - p1[1]) / 6)} ${r1(p2[0])},${r1(p2[1])}`;
  }
  return path;
}

export type WaveOptions = {
  seed: number;
  crests: number;
  height: number;
  color: string;
  foam?: string;
  duration: number;
  back?: boolean;
  bob: number;
  /** true: filled above the line (the surface seen from below); false: filled below it (the sea). */
  top: boolean;
  offset?: number;
  /** Where a sea wave sits (its top edge), instead of resting on the bottom. */
  at?: string;
};

/** A wave band that scrolls, swells and bobs at its own pace; two or three of them never line up. */
export function waveLayer(options: WaveOptions): string {
  const curve = periodicCurve(options.seed, options.crests, 16, 84);
  const fill = `<path d="${curve}${options.top ? " L1200,0 L0,0 Z" : " L1200,100 L0,100 Z"}" fill="${options.color}"/>`;
  const foam = options.foam ? `<path d="${curve}" fill="none" stroke="${options.foam}" stroke-width="1.6" vector-effect="non-scaling-stroke"/>` : "";
  const edge: Style = options.at ? { top: options.at } : options.top ? { top: `${options.offset ?? 0}px` } : { bottom: `${options.offset ?? 0}px` };
  const swell = `transform-origin: 50% ${options.top ? "0" : "100%"}; animation: cs-swell ${r1(options.bob * 1.4)}s ease-in-out infinite alternate`;
  return item("", { left: 0, width: "100%", height: `${options.height}px`, ...edge, animation: `cs-bob ${options.bob}s ease-in-out infinite alternate` },
    item("", { left: 0, top: 0, width: "200%", height: "100%", animation: `${options.back ? "cs-drift-back" : "cs-drift"} ${options.duration}s linear infinite` },
      svg("0 0 1200 100", fill + foam, "none", swell)));
}

export type FallOptions = {
  seed: number;
  count: number;
  shapes: string[];
  viewBox: string;
  size: [number, number];
  duration: [number, number];
  spin: "flutter" | "tumble" | "rock";
  rise?: boolean;
  opacity?: number;
};

/** Things that fall (leaves, eggs, candy) or rise (ice, motes), each swaying and turning at its own pace. */
export function fallers(options: FallOptions): string {
  const random = seeded(options.seed);
  const between = ([min, max]: [number, number]) => min + (max - min) * random();
  return Array.from({ length: options.count }, (_, index) => {
    const size = Math.round(between(options.size));
    const time = r1(between(options.duration));
    const swayTime = r1(2.6 + random() * 2.4);
    const spinTime = r1(options.spin === "flutter" ? 2.4 + random() * 2.6 : 6 + random() * 6);
    const spin = options.spin === "flutter" ? "cs-flutter" : options.spin === "tumble" ? (index % 2 ? "cs-spin" : "cs-spin-back") : "cs-rock";
    const motion = options.rise ? "cs-rise" : "cs-fall";
    return item("", {
      left: `${r1(random() * 92)}%`,
      top: options.rise ? "104%" : "-12%",
      width: `${size}px`,
      height: `${size}px`,
      opacity: options.opacity ?? 1,
      animation: `${motion} ${time}s linear ${-r1(random() * time)}s infinite`,
    }, item("", { inset: 0, animation: `cs-sway ${swayTime}s ease-in-out ${-r1(random() * swayTime)}s infinite alternate` },
      svg(options.viewBox, options.shapes[index % options.shapes.length]!, "xMidYMid meet",
        `animation: ${spin} ${spinTime}s ${options.spin === "rock" ? "ease-in-out" : "linear"} ${-r1(random() * spinTime)}s infinite${options.spin === "rock" ? " alternate" : ""}`)));
  }).join("");
}

export type CrossOptions = {
  name: string;
  body: string;
  viewBox: string;
  width: number;
  height: number;
  top: string;
  duration: number;
  delay: number;
  /** Share of the cycle spent crossing; the rest of the time it is off-screen. */
  share?: number;
  back?: boolean;
  bob?: number;
  opacity?: number;
  bodyStyle?: string;
};

/** Something crossing the panel now and then (fish, a ship, a dragon, birds, a race car). */
export function crosser(options: CrossOptions): Scene {
  const share = Math.round((options.share ?? 1) * 1000) / 10;
  const start = `-${options.width + 12}px`;
  const end = "calc(100% + 12px)";
  const [from, to] = options.back ? [end, start] : [start, end];
  const keyframes = `@keyframes cs-${options.name} { 0% { left: ${from}; } ${share}% { left: ${to}; } 100% { left: ${to}; } }`;
  const inner = svg(options.viewBox, options.body, "xMidYMid meet", options.bodyStyle ?? "");
  const flipped = options.back ? item("", { inset: 0, transform: "scaleX(-1)" }, inner) : inner;
  const bobbing = options.bob ? item("", { inset: 0, animation: `cs-bob ${options.bob}s ease-in-out infinite alternate` }, flipped) : flipped;
  return {
    html: item("", {
      left: start,
      top: options.top,
      width: `${options.width}px`,
      height: `${options.height}px`,
      opacity: options.opacity ?? 1,
      animation: `cs-${options.name} ${options.duration}s linear ${options.delay}s infinite`,
    }, bobbing),
    css: [keyframes],
  };
}

export type SlideOptions = Omit<CrossOptions, "body" | "viewBox" | "bodyStyle"> & {
  /** The sprite's markup, drawn in a box of `width` x `height` px (put any spin on an HTML node in it, not in an svg). */
  sprite: string;
};

/**
 * Like `crosser`, but it moves by transform only, so the browser animates it off the main thread (no layout per frame).
 * A full-width strip slides: a percentage of its own width is the panel's width, so it travels from just off one edge
 * to just off the other; the sprite sits at the strip's left end. The holiday looks use this one; the older scenes keep
 * `crosser`, so their pictures stay exactly as they were.
 */
export function slider(options: SlideOptions): Scene {
  const share = Math.round((options.share ?? 1) * 1000) / 10;
  const start = `translateX(-${options.width + 12}px)`;
  const end = "translateX(calc(100% + 12px))";
  const [from, to] = options.back ? [end, start] : [start, end];
  const keyframes = `@keyframes cs-${options.name} { 0% { transform: ${from}; } ${share}% { transform: ${to}; } 100% { transform: ${to}; } }`;
  const flipped = options.back ? item("", { inset: 0, transform: "scaleX(-1)" }, options.sprite) : options.sprite;
  const bobbing = options.bob ? item("", { inset: 0, animation: `cs-bob ${options.bob}s ease-in-out infinite alternate` }, flipped) : flipped;
  return {
    html: item("", {
      left: 0,
      top: options.top,
      width: "100%",
      height: `${options.height}px`,
      opacity: options.opacity ?? 1,
      transform: start,
      animation: `cs-${options.name} ${options.duration}s linear ${options.delay}s infinite`,
    }, item("", { left: 0, top: 0, width: `${options.width}px`, height: "100%" }, bobbing)),
    css: [keyframes],
  };
}

/** Small stars that only fade in and out a little (no pulsing size). */
export function stars(seed: number, count: number, bottom: number, colors: string[]): string {
  const random = seeded(seed);
  return Array.from({ length: count }, (_, index) => {
    const size = r1(1 + random() * 1.8);
    const time = r1(4 + random() * 5);
    return item("star", {
      left: `${r1(random() * 98)}%`,
      top: `${r1(random() * bottom)}%`,
      width: `${size}px`,
      height: `${size}px`,
      background: colors[index % colors.length]!,
      animation: index % 3 === 0 ? `cs-twinkle ${time}s ease-in-out ${-r1(random() * time)}s infinite` : "none",
      opacity: index % 3 === 0 ? 1 : r1(0.45 + random() * 0.5),
    });
  }).join("");
}

/** A row of pine trees as one shape (three tiers and a trunk each). */
export function pines(seed: number, count: number, minHeight: number, maxHeight: number, span = 1200, base = 120): string {
  const random = seeded(seed);
  let path = "";
  for (let index = 0; index < count; index += 1) {
    const x = (span / count) * (index + 0.5) + (random() - 0.5) * (span / count) * 0.8;
    const height = minHeight + random() * (maxHeight - minHeight);
    const width = height * (0.42 + random() * 0.14);
    const top = base - height;
    const tier = (t: number) => top + height * 0.9 * (t / 3);
    const half = (t: number) => (width / 2) * (0.55 + 0.45 * (t / 3));
    const right: string[] = [];
    const left: string[] = [];
    for (let t = 1; t <= 3; t += 1) {
      right.push(`${r1(x + half(t))},${r1(tier(t))}`);
      left.unshift(`${r1(x - half(t))},${r1(tier(t))}`);
      if (t < 3) {
        right.push(`${r1(x + half(t) * 0.45)},${r1(tier(t))}`);
        left.unshift(`${r1(x - half(t) * 0.45)},${r1(tier(t))}`);
      }
    }
    const trunk = Math.max(2, width * 0.05);
    path += `M${r1(x)},${r1(top)} L${right.join(" L")} L${r1(x + trunk)},${r1(tier(3))} L${r1(x + trunk)},${base} L${r1(x - trunk)},${base} L${r1(x - trunk)},${r1(tier(3))} L${left.join(" L")} Z `;
  }
  return path.trim();
}

/** Mountains with snow on the peaks. */
export function mountains(seed: number, color: string, snow: string): string {
  const random = seeded(seed);
  const points: Array<[number, number]> = [[0, 70]];
  const peaks: Array<[number, number, number, number]> = [];
  let x = 0;
  while (x < 1200) {
    const peakX = x + 60 + random() * 90;
    const peakY = 8 + random() * 38;
    const valleyX = peakX + 60 + random() * 90;
    const valleyY = 58 + random() * 28;
    points.push([peakX, peakY], [valleyX, valleyY]);
    peaks.push([peakX, peakY, x, valleyX]);
    x = valleyX;
  }
  const outline = `M${points.map(([px, py]) => `${r1(px)},${r1(py)}`).join(" L")} L1200,100 L0,100 Z`;
  const caps = peaks.map(([px, py]) => {
    const drop = 12 + random() * 6;
    const spread = drop * 1.3;
    return `M${r1(px)},${r1(py)} L${r1(px + spread)},${r1(py + drop)} L${r1(px + spread * 0.4)},${r1(py + drop * 0.7)} L${r1(px)},${r1(py + drop)} L${r1(px - spread * 0.5)},${r1(py + drop * 0.75)} L${r1(px - spread)},${r1(py + drop)} Z`;
  }).join(" ");
  return `<path d="${outline}" fill="${color}"/><path d="${caps}" fill="${snow}"/>`;
}

/** A city skyline with lit windows; some of them flicker. */
export type SkylineBox = { span: number; base: number; minHeight: number; maxHeight: number; minWidth: number; maxWidth: number; window: number; lit: number };
const WIDE_SKYLINE: SkylineBox = { span: 1200, base: 100, minHeight: 30, maxHeight: 92, minWidth: 34, maxWidth: 80, window: 3.5, lit: 0.22 };

export function skyline(seed: number, color: string, lights: string[], flicker: boolean, box: SkylineBox = WIDE_SKYLINE): string {
  const random = seeded(seed);
  let buildings = "";
  let windows = "";
  let x = -4;
  const pitch = box.window * 2.3;
  while (x < box.span) {
    const width = box.minWidth + random() * (box.maxWidth - box.minWidth);
    const height = box.minHeight + random() * (box.maxHeight - box.minHeight);
    const top = box.base - height;
    buildings += `<rect x="${r1(x)}" y="${r1(top)}" width="${r1(width)}" height="${r1(height + 2)}" fill="${color}"/>`;
    if (random() < 0.3) buildings += `<rect x="${r1(x + width / 2 - 1)}" y="${r1(top - box.window * 3)}" width="2" height="${r1(box.window * 3)}" fill="${color}"/>`;
    for (let wy = top + box.window * 1.5; wy < box.base - box.window * 1.2; wy += pitch) {
      for (let wx = x + box.window * 1.4; wx < x + width - box.window * 1.8; wx += pitch) {
        if (random() < box.lit) {
          const light = lights[Math.floor(random() * lights.length)]!;
          const blink = flicker && random() < 0.18 ? ` class="cs-win" style="animation-delay: ${-r1(random() * 6)}s"` : "";
          windows += `<rect x="${r1(wx)}" y="${r1(wy)}" width="${box.window}" height="${r1(box.window * 0.85)}" fill="${light}"${blink}/>`;
        }
      }
    }
    x += width + 1 + random() * 4;
  }
  return buildings + windows;
}

/** A whole city standing on the ground in three planes (far, middle, near) with a wet street glowing at the bottom. */
export function city(seed: number, colors: [string, string, string], lights: string[], street: string): string {
  const far: SkylineBox = { span: 420, base: 400, minHeight: 170, maxHeight: 390, minWidth: 24, maxWidth: 52, window: 2.6, lit: 0.16 };
  const middle: SkylineBox = { span: 420, base: 260, minHeight: 80, maxHeight: 250, minWidth: 28, maxWidth: 60, window: 3, lit: 0.24 };
  const near: SkylineBox = { span: 420, base: 110, minHeight: 36, maxHeight: 104, minWidth: 34, maxWidth: 74, window: 3.4, lit: 0.3 };
  return item("", { left: 0, right: 0, bottom: 0, height: "82%", opacity: 0.5 }, svg("0 0 420 400", skyline(seed, colors[0], lights, false, far), "xMidYMax slice"))
    + item("", { left: 0, right: 0, bottom: 0, height: "54%", opacity: 0.85 }, svg("0 0 420 260", skyline(seed + 1, colors[1], lights, true, middle), "xMidYMax slice"))
    + item("", { left: 0, right: 0, bottom: 0, height: "24%" }, svg("0 0 420 110", skyline(seed + 2, colors[2], lights, true, near), "xMidYMax slice"))
    + item("", { left: 0, right: 0, bottom: 0, height: "9%", background: street });
}

/** A gear with teeth, round holes and an axle. */
export function gear(teeth: number, color: string): string {
  const polar = (radius: number, angle: number) => `${r1(Math.cos(angle) * radius)},${r1(Math.sin(angle) * radius)}`;
  const step = (Math.PI * 2) / teeth;
  const outline: string[] = [];
  for (let index = 0; index < teeth; index += 1) {
    const angle = step * index;
    outline.push(polar(40, angle), polar(50, angle + step * 0.14), polar(50, angle + step * 0.44), polar(40, angle + step * 0.58));
  }
  const circle = (cx: number, cy: number, radius: number) =>
    `M${r1(cx + radius)},${r1(cy)} A${radius},${radius} 0 1 0 ${r1(cx - radius)},${r1(cy)} A${radius},${radius} 0 1 0 ${r1(cx + radius)},${r1(cy)} Z`;
  const holes = Array.from({ length: 5 }, (_, index) => {
    const angle = ((Math.PI * 2) / 5) * index;
    return circle(Math.cos(angle) * 25, Math.sin(angle) * 25, 7);
  }).join(" ");
  return `<path d="M${outline.join(" L")} Z ${holes} ${circle(0, 0, 8)}" fill="${color}" fill-rule="evenodd"/><circle r="34" fill="none" stroke="rgba(0,0,0,.28)" stroke-width="3"/>`;
}

export type Firework = { x: number; y: number; color: string; size: number; duration: number; delay: number };

/** A rocket goes up and bursts into sparks that fall a little and fade. */
export function fireworks(list: Firework[]): Scene {
  const css: string[] = [
    ".cs-fw-burst b { position: absolute; left: 0; top: 0; width: 0; height: 0; }",
    ".cs-fw-burst i { position: absolute; left: -1px; top: -4px; width: 2px; height: 8px; border-radius: 2px; opacity: 0; }",
    ".cs-fw-rocket { width: 2px; height: 12px; margin-left: -1px; border-radius: 2px; background: linear-gradient(180deg, #fff7ed, rgba(253,186,116,0)); opacity: 0; }",
  ];
  const html = list.map((firework, index) => {
    const name = `cs-fw${index}`;
    const timing = `${firework.duration}s ease-out ${firework.delay}s infinite`;
    css.push(
      `@keyframes ${name}-up { 0% { top: 104%; opacity: 0; } 4% { opacity: 1; } 28% { top: ${firework.y}%; opacity: 1; } 30%, 100% { top: ${firework.y}%; opacity: 0; } }`,
      `@keyframes ${name}-fall { 0%, 30% { transform: translateY(0); } 90%, 100% { transform: translateY(16px); } }`,
      `@keyframes ${name}-spark { 0%, 29% { opacity: 0; transform: translateY(0) scale(1); } 32% { opacity: 1; } 62% { opacity: .9; transform: translateY(-${firework.size}px) scale(.9); } 84%, 100% { opacity: 0; transform: translateY(-${firework.size + 6}px) scale(.4); } }`,
      `@keyframes ${name}-flash { 0%, 29% { opacity: 0; transform: scale(.2); } 32% { opacity: .75; transform: scale(1); } 48%, 100% { opacity: 0; transform: scale(1.3); } }`,
      `.${name} i { background: ${firework.color}; box-shadow: 0 0 4px ${firework.color}; animation: ${name}-spark ${timing}; }`,
    );
    const sparks = Array.from({ length: 14 }, (_, spark) => `<b style="transform: rotate(${r1((360 / 14) * spark)}deg)"><i></i></b>`).join("");
    const flash = item("", { left: `-${firework.size}px`, top: `-${firework.size}px`, width: `${firework.size * 2}px`, height: `${firework.size * 2}px`, borderRadius: "50%", background: `radial-gradient(circle, ${firework.color} 0%, transparent 65%)`, opacity: 0, animation: `${name}-flash ${timing}` });
    return item("fw-rocket", { left: `${firework.x}%`, top: "104%", animation: `${name}-up ${timing}` })
      + `<span class="cs cs-fw-burst ${name}" style="left: ${firework.x}%; top: ${firework.y}%; animation: ${name}-fall ${timing}">${flash}${sparks}</span>`;
  }).join("");
  return { html, css };
}

export const join = (...parts: Array<string | Scene>) => {
  const html: string[] = [];
  const css: string[] = [];
  for (const part of parts) {
    if (typeof part === "string") html.push(part);
    else { html.push(part.html); css.push(...part.css); }
  }
  return { html: html.join(""), css };
};

// --- Shapes and lower parts used by many scenes ------------------------------------------------------------------

export const SNOWFLAKE = `<g stroke="#f8fafc" stroke-width="1.6" stroke-linecap="round" fill="none">${Array.from({ length: 6 }, (_, index) => `<path d="M0,0 V-10 M0,-6 L-3,-8.5 M0,-6 L3,-8.5" transform="rotate(${index * 60})"/>`).join("")}</g>`;

/** Soft hills along the bottom (two layers). */
export const hills = (seed: number, back: string, front: string, height: string) =>
  item("", { left: 0, right: 0, bottom: 0, height }, svg("0 0 1200 100",
    `<path d="${periodicCurve(seed, 2, 10, 50)} L1200,100 L0,100 Z" fill="${back}"/><path d="${periodicCurve(seed + 1, 3, 40, 75)} L1200,100 L0,100 Z" fill="${front}"/>`, "none"));

/** A strip of ground drawn in a box of its own (keeps shapes undistorted; the sides are cut on narrow panels). */
export const groundStrip = (body: string, viewBox: string, height: string, style: Style = {}) =>
  item("", { left: 0, right: 0, bottom: 0, height, ...style }, svg(viewBox, body, "xMidYMax slice"));

// --- Holiday looks --------------------------------------------------------------------------------------------------

/**
 * A holiday look's picture. Each look lives in a module of its own in holiday-scenes/ (christmas.ts, winter.ts, ...),
 * which exports `look`; chat-scenes.ts registers them under the look's id.
 */
export type HolidayLook = {
  /** The picture: key parts in the top half and at the sides (messages start at the bottom by default). */
  scene: () => Scene;
  /** The lower part, so the picture is whole when the messages sit at the top. */
  ground?: () => Scene | string;
  /** Rules for the classes and the animation names used in the scene's markup. */
  sceneCss?: string[];
  /** Rules for the classes and the animation names used in the lower part's markup. */
  groundCss?: string[];
  /**
   * Rules added only when the messages sit at the top (they start right under the top band): parts hanging from the
   * top that the rows would cut up step back as the chat fills.
   */
  topCss?: string[];
  /** Rules added only when the messages sit at the bottom (the default). */
  bottomCss?: string[];
};

/**
 * Rules every holiday look gets (chat-scenes.ts adds them). An empty chat shows the picture whole: the top divider,
 * which with no message yet runs across the lower part (or across the top band when the messages sit at the top),
 * shows from the first message on. It only turns invisible, so the list does not move when the first message comes.
 */
export const HOLIDAY_LOOK_CSS = [
  "[data-chat-level=\"0\"] .chat-divider { visibility: hidden; }",
];

// --- Christmas kit ----------------------------------------------------------------------------------------------------
// Shared by the holiday looks. Static art goes in one svg per item; animated details are nodes of their own that move
// only by transform or opacity; nothing that animates has a filter; same-colour shapes are merged into one path; needle
// coordinates are whole numbers. Class and keyframe names: cs-xmas-* for this kit, cs-<look id>-* in a look's module.

export type Pt = [number, number];

/** A point and the unit direction on a quadratic curve p0 -> c -> p1 at t (0..1). */
export const quadAt = (p0: Pt, c: Pt, p1: Pt, t: number): Pt => [(1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * c[0] + t * t * p1[0], (1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * c[1] + t * t * p1[1]];
export const quadDir = (p0: Pt, c: Pt, p1: Pt, t: number): Pt => { const x = 2 * (1 - t) * (c[0] - p0[0]) + 2 * t * (p1[0] - c[0]); const y = 2 * (1 - t) * (c[1] - p0[1]) + 2 * t * (p1[1] - c[1]); const l = Math.hypot(x, y) || 1; return [x / l, y / l]; };
/** A point on a cubic curve given as [x0, y0, x1, y1, x2, y2, x3, y3]. */
export const cubicAt = (p: number[], t: number): Pt => { const u = 1 - t; return [u ** 3 * p[0]! + 3 * u * u * t * p[2]! + 3 * u * t * t * p[4]! + t ** 3 * p[6]!, u ** 3 * p[1]! + 3 * u * u * t * p[3]! + 3 * u * t * t * p[5]! + t ** 3 * p[7]!]; };

/** Fir needles along quadratic swags: ONE path of short strokes per call (integer coordinates). */
export function firNeedles(seed: number, swags: Array<[Pt, Pt, Pt]>, perSwag: number, spread: number, [min, max]: [number, number]): string {
  const random = seeded(seed); const i = Math.round;
  return swags.map(([p0, c, p1]) => Array.from({ length: perSwag }, (_, k) => {
    const t = k / (perSwag - 1); const [x, y] = quadAt(p0, c, p1, t); const [tx, ty] = quadDir(p0, c, p1, t);
    const off = (random() * 2 - 1) * spread; const sx = x - ty * off; const sy = y + tx * off;
    const angle = (random() < 0.5 ? -1 : 1) * (0.6 + random() * 0.7) + (random() < 0.5 ? 0 : Math.PI);
    const len = min + random() * (max - min); const dx = tx * Math.cos(angle) - ty * Math.sin(angle); const dy = tx * Math.sin(angle) + ty * Math.cos(angle);
    return `M${i(sx)},${i(sy)} L${i(sx + dx * len)},${i(sy + dy * len)}`;
  }).join(" ")).join(" ");
}

/** One fir tier: apex (cx,a), curved sides, scalloped hem at y=b, half width hw, n scallops (even). `lit` = left half. No spaces before command letters (shorter, same path). */
export function firTier(cx: number, a: number, b: number, hw: number, n: number): { full: string; lit: string } {
  const h = b - a; const step = (2 * hw) / n;
  const side = (s: 1 | -1) => `C${r1(cx + s * hw * 0.3)},${r1(a + h * 0.5)} ${r1(cx + s * hw * 0.78)},${r1(b - 6)} ${r1(cx + s * hw)},${b}`;
  const hem = (from: number, count: number, dir: 1 | -1) => Array.from({ length: count }, (_, k) => { const x0 = from + dir * k * step; return `Q${r1(x0 + dir * step / 2)},${b + 7} ${r1(x0 + dir * step)},${b}`; }).join("");
  const back = `C${r1(cx - hw * 0.78)},${r1(b - 6)} ${r1(cx - hw * 0.3)},${r1(a + h * 0.5)} ${cx},${a}`;
  return { full: `M${cx},${a}${side(1)}${hem(cx + hw, n, -1)}${back}Z`, lit: `M${cx},${a}${side(-1)}${hem(cx - hw, n / 2, 1)}L${cx},${a}Z` };
}

/** Velvet bow centred on 0,3. */
export const bow = (loop: string, fold: string, tail: string, shine: string, knot: string) =>
  `<path d="M0,3 C-14,-8 -28,-5 -26,5 C-24,13 -10,11 0,3 Z M0,3 C14,-8 28,-5 26,5 C24,13 10,11 0,3 Z" fill="${loop}"/>`
  + `<path d="M0,3 C-10,-3 -20,-2 -20,4 C-16,6 -8,6 0,3 Z M0,3 C10,-3 20,-2 20,4 C16,6 8,6 0,3 Z" fill="${fold}"/>`
  + `<path d="M-2,5 L-10,30 L-5,27 L-2,31 Z M2,5 L10,30 L5,27 L2,31 Z" fill="${tail}"/>`
  + `<path d="M-24,2 C-20,-4 -12,-5 -6,-1" stroke="${shine}" stroke-width="1.2" fill="none" stroke-linecap="round"/><rect x="-4.5" y="-1" width="9" height="8" rx="2.5" fill="${knot}"/>`;
export const RED_BOW = bow("#b3122b", "#7a0c1e", "#9f1027", "#ef4f64", "#8e0f24");
export const XMAS_BULBS = ["#f2545b", "#f6b73c", "#4cc38a", "#5aa9e6", "#f08cc0"];

/**
 * A stellar dendrite snowflake with a fake glow and no filter (centred, viewBox -24 -24 48 48); replaces SNOWFLAKE.
 * All six arms are one path in whole numbers, turned here rather than by transform, so it stays short: three spokes
 * through the middle, and on each arm two pairs of side branches, each pair one bent line through its base on the spoke.
 */
const FLAKE_ARMS = (() => {
  const whole = (v: number) => Math.sign(v) * Math.round(Math.abs(v) + 1e-9) || 0;
  const turned = (x: number, y: number, k: number): [number, number] => {
    const a = (k * Math.PI) / 3;
    return [whole(x * Math.cos(a) - y * Math.sin(a)), whole(x * Math.sin(a) + y * Math.cos(a))];
  };
  const list = (values: number[]) => values.map((v, i) => (i > 0 && v >= 0 ? `,${v}` : `${v}`)).join("");
  let d = "";
  for (let k = 0; k < 3; k += 1) d += `M${list(turned(0, -21, k))}L${list(turned(0, -21, k + 3))}`;
  for (let k = 0; k < 6; k += 1) {
    for (const [base, side, reach] of [[-8, 5.2, -12.4], [-14.4, 3.8, -17.6]] as const) {
      const [a, b, c] = [turned(-side, reach, k), turned(0, base, k), turned(side, reach, k)];
      d += `M${list(a)}l${list([b[0] - a[0], b[1] - a[1], c[0] - b[0], c[1] - b[1]])}`;
    }
  }
  return `<path d="${d}"/>`;
})();
const SNOWFLAKE_DENDRITE = `<g stroke-linecap="round" stroke-linejoin="round" fill="none"><g stroke="#cfe8ff" stroke-width="5.6" stroke-opacity=".32">${FLAKE_ARMS}</g><g stroke="#f8fbff" stroke-width="2.3">${FLAKE_ARMS}</g></g><path d="M0-4.4l3.8,2.2v4.4l-3.8,2.2-3.8-2.2v-4.4z" fill="#f8fbff"/>`;

/**
 * Near-layer snow moved only by transform (no layout per frame), in place of `fallers` for snow. Each flake is three
 * nodes: the full-height column falls, the middle node sways, the svg spins. Needs XMAS_CSS in the look's rules.
 */
export function snowfall(o: { seed: number; count: number; size: [number, number]; duration: [number, number]; opacity: number; near?: boolean }): string {
  const random = seeded(o.seed); const pick = ([a, b]: [number, number]) => a + (b - a) * random();
  return Array.from({ length: o.count }, (_, i) => {
    const size = Math.round(pick(o.size)); const time = r1(pick(o.duration)); const sway = r1(2.8 + random() * 2.4); const spin = r1(8 + random() * 6);
    return item(`xmas-snow${o.near ? " cs-xmas-near" : ""}`, { left: `${r1(random() * 94)}%`, top: 0, width: `${size}px`, height: "100%", opacity: o.opacity, animation: `cs-xmas-snow ${time}s linear ${-r1(random() * time)}s infinite` },
      item("", { left: 0, top: `-${size + 2}px`, width: `${size}px`, height: `${size}px`, animation: `cs-sway ${sway}s ease-in-out ${-r1(random() * sway)}s infinite alternate` },
        svg("-24 -24 48 48", SNOWFLAKE_DENDRITE, "xMidYMid meet", `animation: ${i % 2 ? "cs-spin" : "cs-spin-back"} ${spin}s linear ${-r1(random() * spin)}s infinite`)));
  }).join("");
}

/**
 * Rules of the kit's moving parts (snowfall, twinkling lights, soft halos). Spread them into the scene rules of every
 * look that uses them: the definitions are the same everywhere, so they cannot conflict. Near flakes and halos step
 * back as the chat fills (data-chat-level is on the panel in all three renderers).
 *
 * A level rule that holds a part still says `animation-play-state: paused !important`: a part may carry its animation
 * inline (`animation: ...` in its style), which would otherwise win and keep it running. And a part whose animation
 * changes a property that a level rule sets with !important (opacity here) is paused by that same rule: Chromium does
 * not run such an animation on the compositor, so it would cost main-thread work in every frame.
 */
export const XMAS_CSS = [
  "@keyframes cs-xmas-snow { from { transform: translateY(0); } to { transform: translateY(calc(100% + 26px)); } }",
  "@keyframes cs-xmas-calm { from { opacity: .5; } to { opacity: .95; } }",
  ".cs-xmas-light { animation: cs-twinkle 3.2s ease-in-out infinite; }",
  ".chat-scene .cs-xmas-halo { border-radius: 50%; }",
  ".chat-scene .cs-xmas-near { transition: opacity 1.4s ease; }",
  "[data-chat-level=\"2\"] .cs-xmas-near, [data-chat-level=\"3\"] .cs-xmas-near { opacity: 0 !important; }",
  "[data-chat-level=\"3\"] .cs-xmas-halo { animation-play-state: paused !important; opacity: .45 !important; }",
];
