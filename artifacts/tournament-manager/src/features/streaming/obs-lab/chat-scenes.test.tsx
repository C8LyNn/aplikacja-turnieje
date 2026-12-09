// Theme scenes: an animated picture behind the messages, the same in the preview, the OBS page and the native
// StreamElements widget; fixed, safe markup; valid shapes; every animation defined; readable text on top.
import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import React from "react";
import { cleanup, render } from "@testing-library/react";
import { JSDOM } from "jsdom";
import { t } from "@/i18n";
import CameraChatOverlay from "./CameraChatOverlay";
import { CameraChatWidget } from "./CameraChatWidget";
import { generateStreamElementsWidget } from "./stream-elements-widget";
import { chatEventLabels } from "./chat-event-labels";
import { CHAT_SCENE_BACKDROP, CHAT_SCENE_IDS, CHAT_SCENE_LEVEL_OPACITY, type ChatSceneId, chatSceneFor, chatSceneHtml, chatSceneLevel, getChatSceneCss } from "./chat-scenes";
import { HOLIDAY_LOOK_CSS, XMAS_CSS } from "./chat-scene-kit";
import { type CameraChatConfig, DEFAULT_CAMERA_CHAT_CONFIG, cameraChatConfigFromSearch, cameraChatConfigToSearch } from "./camera-chat-settings";
import { chatPresetConfig, CHAT_PRESET_CATEGORIES, CHAT_PRESET_IDS } from "./chat-presets";
import { chatTextBackdrop, checkChatSetup } from "./chat-setup-check";
import { getChatDecorCss } from "./chat-decor";

afterEach(() => { cleanup(); window.history.replaceState({}, "", "/"); });

const SCENES = CHAT_SCENE_IDS.filter((id) => id !== "none");
/** The Christmas looks: the holidays group without New Year's Eve. */
const HOLIDAY_SCENES = CHAT_PRESET_CATEGORIES.holidays.filter((id) => id !== "newyear") as ChatSceneId[];

/** SVG path data: every command gets the right count of numbers. */
const PATH_ARGS: Record<string, number> = { M: 2, L: 2, T: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, A: 7, Z: 0 };
function pathProblem(d: string): string | null {
  const tokens = d.match(/[MmLlHhVvCcSsQqTtAaZz]|-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/g) ?? [];
  if (tokens.join("").length < d.replace(/[\s,]/g, "").length) return "unknown characters";
  let command = "";
  let count = 0;
  const close = () => {
    if (!command) return null;
    const need = PATH_ARGS[command.toUpperCase()]!;
    return (need === 0 ? count !== 0 : count === 0 || count % need !== 0) ? `${command} with ${count} numbers` : null;
  };
  for (const token of tokens) {
    if (/[A-Za-z]/.test(token)) {
      const problem = close();
      if (problem) return problem;
      command = token;
      count = 0;
    } else if (!command) {
      return "number before a command";
    } else {
      count += 1;
    }
  }
  return close();
}

test("most themes have a scene; old addresses and unknown values get none", () => {
  assert.ok(SCENES.length >= 60, `${SCENES.length} scenes`);
  for (const id of SCENES) assert.ok((CHAT_PRESET_IDS as readonly string[]).includes(id), `${id} is a theme`);
  for (const id of CHAT_PRESET_IDS) assert.equal(chatPresetConfig(id).scene, chatSceneFor(id), id);
  for (const id of ["ocean", "forest", "space", "sunset", "autumn", "newyear", "easter", "summer", "fantasy", "steampunk", "dragon", "aurora", "candy", "mint", "coffee", "cyberpunk", "racing", "newspaper", ...HOLIDAY_SCENES]) {
    assert.equal(chatPresetConfig(id as never).scene, id, `${id} got the scene the owner asked for`);
  }
  assert.equal(DEFAULT_CAMERA_CHAT_CONFIG.scene, "none");
  assert.equal(cameraChatConfigFromSearch("layout=right&messages=5").scene, "none", "an old address keeps its look");
  assert.equal(cameraChatConfigFromSearch("scene=%3Cscript%3E").scene, "none");
  const ocean = chatPresetConfig("ocean");
  assert.equal(cameraChatConfigFromSearch(cameraChatConfigToSearch(ocean)).scene, "ocean");
  assert.equal(chatSceneHtml(DEFAULT_CAMERA_CHAT_CONFIG), "");
  assert.equal(getChatSceneCss(DEFAULT_CAMERA_CHAT_CONFIG, ".p", ".r"), "");
});

test("every scene is fixed, safe markup with valid shapes and every animation defined", () => {
  for (const id of SCENES) {
    const html = chatSceneHtml({ scene: id });
    const css = getChatSceneCss({ scene: id }, ".panel", ".row");
    assert.ok(html.length > 100, `${id} draws something`);
    assert.doesNotMatch(html + css, /url\(|javascript:|@import|<script|<iframe|<img|\shref=|\son[a-z]+=/i, id);
    assert.equal(css.split("{").length, css.split("}").length, `${id}: balanced braces`);
    for (const line of css.split("\n")) {
      assert.equal(line.split("{").length, line.split("}").length, `${id}: one whole rule a line: ${line.slice(0, 60)}`);
      if (!line.startsWith("@")) assert.equal(line.split("{").length, 2, `${id}: one rule a line: ${line.slice(0, 60)}`);
    }
    for (const match of html.matchAll(/\sd="([^"]*)"/g)) assert.equal(pathProblem(match[1]!), null, `${id}: ${match[1]!.slice(0, 60)}`);
    assert.doesNotMatch(html, /<(?:animate(?:Transform|Motion)?|set)\b/i, `${id}: no SMIL animation (it runs on the main thread, outside the CSS rules)`);
    const used = new Set([...(html + css).matchAll(/animation(?:-name)?:\s*([a-z][\w-]*)/g)].map((match) => match[1]!));
    for (const name of used) if (name !== "none") assert.ok(css.includes(`@keyframes ${name} `), `${id}: @keyframes ${name}`);
    assert.doesNotMatch(css, /prefers-reduced-motion/, `${id}: moves whatever the system's motion setting (OBS follows it)`);
    assert.ok(css.includes(`.row { -webkit-backdrop-filter: ${CHAT_SCENE_BACKDROP.light}; backdrop-filter: ${CHAT_SCENE_BACKDROP.light}; }`), `${id}: messages blur and dim what is behind light text`);
    assert.equal(chatSceneHtml({ scene: id }), html, `${id}: the same scene on every call`);
    const dom = new JSDOM(`<div>${html}</div>`);
    assert.ok(dom.window.document.querySelectorAll(".cs").length > 0, `${id} parses as HTML`);
    dom.window.close();
  }
});

function nativeScene(config: CameraChatConfig) {
  const snippets = generateStreamElementsWidget(config, t("obsLab.nowy"), chatEventLabels());
  const dom = new JSDOM(`<!doctype html><html><head><style>${snippets.css}</style></head><body>${snippets.html}</body></html>`, { runScripts: "outside-only" });
  dom.window.eval(snippets.js);
  const scene = dom.window.document.querySelector(".chat-scene")?.innerHTML ?? null;
  dom.window.close();
  return { scene, css: snippets.css };
}

test("every scene is a whole picture: something in the lower half too, since messages may sit at the top", () => {
  for (const id of SCENES) {
    const html = chatSceneHtml({ scene: id });
    const lower = /bottom: /.test(html)
      || /top: (?:[5-9]\d(?:\.\d)?|100)%/.test(html)
      || /top: calc\((?:[5-9]\d|100)%/.test(html)
      || /cs-(?:fall|rise) /.test(html);
    assert.ok(lower, `${id} draws something low in the panel`);
  }
});

// --- The Christmas looks: light to run, and their level rules really apply ----------------------------------------------

type Declaration = { property: string; value: string; important: boolean };
type SceneRule = { selectors: string[]; body: string; line: string; order: number };

/** Declarations of a rule body or a style attribute. */
const declarations = (body: string): Declaration[] => body.split(";").flatMap((part) => {
  const match = /^\s*([\w-]+)\s*:\s*([\s\S]*?)\s*$/.exec(part);
  return match ? [{ property: match[1]!, value: match[2]!.replace(/\s*!important$/, ""), important: /!important$/.test(match[2]!) }] : [];
});

/** A scene's rules (one a line): plain rules, and the bodies of its @keyframes by name. */
function sceneRules(css: string) {
  const rules: SceneRule[] = [];
  const keyframes = new Map<string, string>();
  for (const [order, line] of css.split("\n").entries()) {
    const frames = /^@keyframes ([\w-]+) \{(.*)\}$/.exec(line);
    if (frames) keyframes.set(frames[1]!, frames[2]!);
    else if (!line.startsWith("@")) rules.push({ selectors: line.slice(0, line.indexOf("{")).split(",").map((selector) => selector.trim()), body: line.slice(line.indexOf("{") + 1, line.lastIndexOf("}")), line, order });
  }
  return { rules, keyframes };
}

/** Selector specificity as one number (ids, then classes, attributes and pseudo-classes, then types). */
function specificity(selector: string): number {
  let rest = selector.replace(/::?(?:before|after)\b/g, "");
  const ids = (rest.match(/#[\w-]+/g) ?? []).length;
  const attributes = (rest.match(/\[[^\]]*\]/g) ?? []).length;
  rest = rest.replace(/\[[^\]]*\]/g, " ").replace(/#[\w-]+/g, " ");
  const classes = (rest.match(/[.:][\w-]+/g) ?? []).length;
  const types = (rest.replace(/[.:][\w-]+/g, " ").match(/[a-z][\w-]*/gi) ?? []).length;
  return ids * 10000 + (attributes + classes) * 100 + types;
}

const animationNames = (value: string) => [...value.matchAll(/\b(cs-[\w-]+)/g)].map((match) => match[1]!);
const setsProperty = (body: string, property: string) => new RegExp(`(?:^|[{;\\s])${property}\\s*:`).test(body);
const LAYOUT_PROPERTY = /(?:^|[{;\s])(?:left|right|top|bottom|inset(?:-[a-z-]+)?|(?:min-|max-)?(?:width|height)|margin(?:-[a-z]+)?|padding(?:-[a-z]+)?|font-size|line-height|letter-spacing|border(?:-[a-z]+)?-width)\s*:/;
const FILTER = /(?:^|[{;\s])filter\s*:/;

type PlayState = { paused: boolean; important: boolean; inline: boolean; specificity: number; order: number };
type Part = { animations: Set<string>; filtered: boolean; playStates: PlayState[] };

/**
 * The look's markup in a panel at a level, with what the rules give each part: its animations (inline or from a rule,
 * pseudo-elements included), whether a filter applies to it, and every animation / animation-play-state declaration
 * that reaches it, for a small cascade (JSDOM does not compute !important or specificity).
 */
function lookAt(html: string, css: string, level: number) {
  const { rules, keyframes } = sceneRules(css);
  const dom = new JSDOM(`<div class="p" data-chat-level="${level}"><div class="chat-scene">${html}</div></div>`);
  const document = dom.window.document;
  const scene = document.querySelector(".chat-scene")!;
  const parts = new Map<Element, Part>();
  const part = (element: Element) => {
    if (!parts.has(element)) parts.set(element, { animations: new Set(), filtered: false, playStates: [] });
    return parts.get(element)!;
  };
  const take = (element: Element, list: Declaration[], from: { inline: boolean; specificity: number; order: number }, pseudo: boolean) => {
    for (const { property, value, important } of list) {
      if (property === "animation" || property === "animation-name") for (const name of animationNames(value)) part(element).animations.add(name);
      if (pseudo) continue;
      if (property === "filter" && value !== "none") part(element).filtered = true;
      if (property === "animation") part(element).playStates.push({ paused: /\bpaused\b/.test(value), important, ...from });
      if (property === "animation-play-state") part(element).playStates.push({ paused: value === "paused", important, ...from });
    }
  };
  for (const element of scene.querySelectorAll("*")) {
    take(element, declarations(element.getAttribute("style") ?? ""), { inline: true, specificity: 0, order: 0 }, false);
    if (element.hasAttribute("filter")) part(element).filtered = true;
  }
  for (const rule of rules) {
    const list = declarations(rule.body).filter(({ property }) => /^(?:animation|animation-name|animation-play-state|filter)$/.test(property));
    if (!list.length) continue;
    for (const selector of rule.selectors) {
      const pseudo = /::?(?:before|after)\b/.test(selector);
      const plain = selector.replace(/::?(?:before|after)\b/g, "").trim();
      if (!plain) continue;
      for (const element of document.querySelectorAll(plain)) if (scene.contains(element) && element !== scene) take(element, list, { inline: false, specificity: specificity(selector), order: rule.order }, pseudo);
    }
  }
  /** The play state the cascade gives a part: !important first (inline before the sheet), then inline, specificity, order. */
  const paused = (element: Element) => {
    const rank = (state: PlayState) => [state.important ? (state.inline ? 3 : 2) : (state.inline ? 1 : 0), state.specificity, state.order];
    const winner = [...(parts.get(element)?.playStates ?? [])].sort((a, b) => {
      const [x, y] = [rank(a), rank(b)];
      return x[0]! - y[0]! || x[1]! - y[1]! || x[2]! - y[2]!;
    }).pop();
    return winner?.paused ?? false;
  };
  const matches = (selector: string) => [...document.querySelectorAll(selector.replace(/::?(?:before|after)\b/g, "").trim())].filter((element) => scene.contains(element) && element !== scene);
  return { dom, scene, rules, keyframes, parts, paused, matches };
}

const levelOf = (selector: string) => Number(/\[data-chat-level="(\d)"\]/.exec(selector)?.[1] ?? Number.NaN);
const pausesWithImportant = (body: string) => declarations(body).some(({ property, value, important }) => property === "animation-play-state" && value === "paused" && important);

test("holiday scenes stay light: small markup, nothing moved by layout, no filter on or around a moving part", () => {
  assert.equal(HOLIDAY_SCENES.length, 9);
  for (const id of HOLIDAY_SCENES) assert.ok(CHAT_SCENE_IDS.includes(id), `${id} is a scene`);
  const animatedFilter = (rule: string) => /animation/.test(rule) && FILTER.test(rule);
  for (const id of HOLIDAY_SCENES) {
    const html = chatSceneHtml({ scene: id });
    assert.ok(html.length <= 36000, `${id}: ${html.length} characters of markup`);
    const elements = (html.match(/<[a-z]/g) ?? []).length;
    assert.ok(elements <= 400, `${id}: ${elements} elements`);
    assert.doesNotMatch(html, /cs-(?:fall|rise) /, `${id}: snow and sparks move by transform, not by top`);
    for (const anchor of ["bottom", "top"] as const) {
      const css = getChatSceneCss({ scene: id, chatAnchor: anchor }, ".p", ".r");
      assert.deepEqual(css.split("\n").filter(animatedFilter), [], `${id}: no rule animates something with a filter`);
      const styles = [...html.matchAll(/style="([^"]*)"/g)].map((match) => match[1]!);
      assert.deepEqual(styles.filter(animatedFilter), [], `${id}: no inline style animates something with a filter`);
      for (const level of [0, 1, 2, 3]) {
        const look = lookAt(html, css, level);
        const used = new Set([...look.parts.values()].flatMap((part) => [...part.animations]));
        for (const name of used) {
          const frames = look.keyframes.get(name) ?? "";
          // A part moved by left, top, width, margin... costs layout work in every frame; transform and opacity do not.
          assert.doesNotMatch(frames, LAYOUT_PROPERTY, `${id}: @keyframes ${name} moves something by layout`);
          assert.doesNotMatch(frames, FILTER, `${id}: @keyframes ${name} animates a filter`);
        }
        // A filter on a moving part, or on anything around it, is redrawn in every frame.
        for (const [element, part] of look.parts) {
          if (!part.animations.size) continue;
          for (let node: Element | null = element; node && node !== look.scene; node = node.parentElement) {
            assert.ok(!look.parts.get(node)?.filtered, `${id} (${anchor}, level ${level}): a filter on or around a moving part (${[...part.animations].join(", ")})`);
          }
        }
        look.dom.window.close();
      }
    }
  }
});

test("holiday scenes: every level rule meets the parts it names, and a part held still really stops", () => {
  const shared = new Set([...XMAS_CSS, ...HOLIDAY_LOOK_CSS]);
  for (const id of HOLIDAY_SCENES) {
    const html = chatSceneHtml({ scene: id });
    for (const anchor of ["bottom", "top"] as const) {
      const css = getChatSceneCss({ scene: id, chatAnchor: anchor }, ".p", ".r");
      assert.ok(css.split("\n").includes("[data-chat-level=\"0\"] .chat-divider { visibility: hidden; }"), `${id}: an empty chat shows the picture without the divider`);
      const looks = [0, 1, 2, 3].map((level) => lookAt(html, css, level));
      for (const rule of looks[0]!.rules) {
        const levelSelectors = rule.selectors.filter((selector) => /\[data-chat-level="\d"\]/.test(selector));
        if (!levelSelectors.length) continue;
        // An inline \`animation\` resets the play state and beats a plain rule: holding a part still needs !important.
        if (/animation-play-state\s*:\s*paused/.test(rule.body)) assert.ok(pausesWithImportant(rule.body), `${id}: ${rule.line.slice(0, 90)} pauses without !important`);
        for (const selector of levelSelectors) {
          const look = looks[levelOf(selector)]!;
          const met = look.matches(selector);
          // The look's own level rules name parts that are in its markup (the shared kit rules may not apply to it).
          if (!shared.has(rule.line) && /\.cs-/.test(selector)) assert.ok(met.length > 0, `${id} (${anchor}): no part meets ${selector}`);
          for (const element of met) {
            const part = look.parts.get(element);
            if (!part?.animations.size) continue;
            // An !important value on a property the part's own animation changes keeps that animation off the compositor
            // (main-thread work in every frame), so such a rule holds the animation still too.
            for (const { property, important } of declarations(rule.body)) {
              if (!important || property === "animation-play-state") continue;
              for (const name of part.animations) {
                if (setsProperty(look.keyframes.get(name) ?? "", property)) assert.ok(pausesWithImportant(rule.body), `${id}: ${selector} sets ${property} !important on ${name} without pausing it`);
              }
            }
            if (/animation-play-state\s*:\s*paused/.test(rule.body)) assert.ok(look.paused(element), `${id} (${anchor}, level ${levelOf(selector)}): ${selector} meets a part that keeps moving (${[...part.animations].join(", ")})`);
          }
        }
      }
      if (id === "christmas") {
        const near = looks[2]!.matches("[data-chat-level=\"2\"] .cs-xmas-near");
        assert.ok(near.length >= 5, "christmas: the near snow fades in a fuller chat");
        const lights = looks[3]!.matches("[data-chat-level=\"3\"] .chat-scene .cs-xmas-light");
        assert.ok(lights.length >= 5 && lights.every((element) => looks[3]!.paused(element)), "christmas: the garland and tree lights hold still in a full chat");
      }
      for (const look of looks) look.dom.window.close();
    }
  }
});

test("holiday scenes: rules for where the messages sit go only to that side, and only the holiday looks have them", () => {
  const lines = (scene: ChatSceneId, chatAnchor?: "top" | "bottom") => getChatSceneCss({ scene, chatAnchor }, ".p", ".r").split("\n");
  for (const id of HOLIDAY_SCENES) assert.deepEqual(lines(id), lines(id, "bottom"), `${id}: the default is the bottom`);
  const sweaterTop = lines("sweater", "top");
  const sweaterBottom = lines("sweater", "bottom");
  assert.ok(sweaterBottom.some((line) => /\[data-chat-level="3"\] \.cs-sweater-hem \{ opacity: 0; \}/.test(line)), "sweater: at the bottom the hem steps back");
  assert.ok(!sweaterTop.some((line) => line.includes(".cs-sweater-hem { opacity")), "sweater: at the top the hem stays (the messages are far from it)");
  assert.ok(sweaterTop.some((line) => line.includes("[data-chat-level=\"1\"] .cs-sweater-pin")), "sweater: at the top the pompoms step back from the first message");
  for (const [id, part] of [["christmas", "cs-christmas-bauble"], ["fireplace", "cs-fireplace-stocking"], ["gingerbread", "cs-gingerbread-hang"], ["fairylights", "cs-fairylights-near"], ["holly", "cs-holly-mistletoe"]] as const) {
    assert.ok(lines(id, "top").some((line) => line.includes(`[data-chat-level="1"] .${part}`)), `${id}: at the top, ${part} steps back from the first message`);
    assert.ok(!lines(id, "bottom").some((line) => line.includes(`[data-chat-level="1"] .${part}`)), `${id}: at the bottom, ${part} stays`);
  }
  for (const id of ["ocean", "newyear", "halloween"] as const) {
    assert.deepEqual(lines(id, "top"), lines(id, "bottom"), `${id}: the old scenes do not depend on the anchor`);
    assert.ok(!lines(id).some((line) => line.includes(".chat-divider")), `${id}: keeps its divider`);
  }
});

test("the scene is the same in the preview, the OBS page and the native widget, rules included", () => {
  const configs: CameraChatConfig[] = [
    ...(["ocean", "dragon", "cyberpunk", "christmas", "fairylights", "fireplace", "newyear"] as const).map((id) => chatPresetConfig(id)),
    { ...chatPresetConfig("sweater"), chatAnchor: "top" },
    { ...chatPresetConfig("sweater"), chatAnchor: "bottom" },
    { ...chatPresetConfig("christmas"), chatAnchor: "top" },
  ];
  for (const config of configs) {
    const id = `${config.scene} (${config.chatAnchor})`;
    const native = nativeScene(config);
    window.history.replaceState({}, "", `/stream/overlay/camera-chat?source=streamelements&${cameraChatConfigToSearch(config)}`);
    const page = render(<CameraChatOverlay />);
    const onPage = page.container.querySelector(".chat-scene")?.innerHTML ?? null;
    const pageCss = [...page.container.querySelectorAll("style")].map((style) => style.textContent).join("\n");
    page.unmount();
    const preview = render(<CameraChatWidget config={config} messages={[{ id: "1", name: "A", text: "hej" }]} />);
    const inPreview = preview.container.querySelector(".chat-scene")?.innerHTML ?? null;
    const previewCss = [...preview.container.querySelectorAll("style")].map((style) => style.textContent).join("\n");
    preview.unmount();
    assert.ok(native.scene && native.scene.length > 100, `${id}: the widget draws the scene`);
    assert.equal(onPage, native.scene, `${id}: OBS page = widget`);
    assert.equal(inPreview, native.scene, `${id}: preview = widget`);
    // Every scene rule, with each renderer's own selectors for the panel and a message (the anchor rules included).
    for (const line of getChatSceneCss(config, ".se-panel", ".se-message").split("\n")) assert.ok(native.css.includes(line), `${id}: widget CSS has ${line.slice(0, 70)}`);
    for (const line of getChatSceneCss(config, ".obs-chat-panel", ".obs-chat-message").split("\n")) {
      assert.ok(previewCss.includes(line), `${id}: preview CSS has ${line.slice(0, 70)}`);
      assert.ok(pageCss.includes(line), `${id}: OBS page CSS has ${line.slice(0, 70)}`);
    }
  }
  const plain = nativeScene({ ...DEFAULT_CAMERA_CHAT_CONFIG });
  assert.equal(plain.scene, null, "no scene, no layer");
});

test("an empty chat shows the scene in full; as messages arrive it steps back, the same in all three renderers", () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5, 9].map((count) => chatSceneLevel(count, 5)), [0, 1, 1, 2, 3, 3, 3]);
  assert.deepEqual([0, 1, 3, 4, 7, 8].map((count) => chatSceneLevel(count, 10)), [0, 1, 1, 2, 2, 3]);
  assert.equal(chatSceneLevel(1, 1), 1);
  const css = getChatDecorCss(chatPresetConfig("ocean"), ".p", ".r");
  for (const level of [1, 2, 3] as const) {
    assert.ok(css.includes(`.p[data-chat-level="${level}"] .chat-scene { opacity: ${CHAT_SCENE_LEVEL_OPACITY.scene[level]};`), `scene level ${level}`);
    assert.ok(css.includes(`.p[data-chat-level="${level}"] .chat-ambient { opacity: ${CHAT_SCENE_LEVEL_OPACITY.particles[level]}; }`), `particles level ${level}`);
  }
  assert.ok(CHAT_SCENE_LEVEL_OPACITY.scene.every((value, index, all) => index === 0 || value < all[index - 1]!), "fuller chat, quieter scene");
  assert.match(css, /\.chat-scene, \.chat-ambient \{ transition: opacity 1\.4s ease/);
  assert.match(getChatDecorCss(chatPresetConfig("matrix"), ".p", ".r"), /data-chat-level="3"\] \.chat-ambient/, "particles without a scene step back too");
  assert.doesNotMatch(getChatDecorCss({ ...DEFAULT_CAMERA_CHAT_CONFIG }, ".p", ".r"), /data-chat-level/, "nothing to step back, no rules");

  const config: CameraChatConfig = { ...chatPresetConfig("ocean"), maxMessages: 5 };
  const snippets = generateStreamElementsWidget(config, t("obsLab.nowy"), chatEventLabels());
  const dom = new JSDOM(`<!doctype html><html><head><style>${snippets.css}</style></head><body>${snippets.html}</body></html>`, { runScripts: "outside-only" });
  dom.window.eval(snippets.js);
  const panel = dom.window.document.querySelector(".se-panel")!;
  const levels = [panel.getAttribute("data-chat-level")];
  for (let index = 1; index <= 5; index += 1) {
    dom.window.dispatchEvent(new dom.window.CustomEvent("onEventReceived", { detail: { listener: "message", event: { data: { displayName: `U${index}`, nick: `u${index}`, text: `hej ${index}`, msgId: `m${index}`, userId: `u${index}`, displayColor: "#1E90FF" } } } }));
    levels.push(panel.getAttribute("data-chat-level"));
  }
  dom.window.close();
  assert.deepEqual(levels, ["0", "1", "1", "2", "3", "3"], "the widget steps the scene back message by message");
  for (const count of [0, 1, 3, 5]) {
    const messages = Array.from({ length: count }, (_, index) => ({ id: String(index), name: `U${index}`, text: "hej" }));
    const view = render(<CameraChatWidget config={config} messages={messages} />);
    assert.equal(view.container.querySelector(".obs-chat-panel")!.getAttribute("data-chat-level"), String(chatSceneLevel(count, 5)), `preview with ${count} messages`);
    view.unmount();
  }
});

test("text stays readable over the scenes, and Matrix keeps its code rain behind dark plates", () => {
  for (const id of SCENES) {
    assert.deepEqual(checkChatSetup({ ...chatPresetConfig(id), ignoredUsers: "x" }, "Live").filter((issue) => issue.id === "contrast"), [], `${id} is readable`);
  }
  const matrix = chatPresetConfig("matrix");
  assert.deepEqual(chatTextBackdrop(matrix), ["#000000"], "every Matrix message sits on a dark plate");
  assert.equal(matrix.nameStyle, "plain");
  assert.doesNotMatch(getChatDecorCss(matrix, ".p", ".r"), /#15803d !important/, "older messages are no longer dimmed into the rain");
  const space = chatPresetConfig("space");
  assert.deepEqual([space.panelAnimation, space.ambient], ["none", "none"], "space no longer pulses");
  assert.match(chatSceneHtml(space), /cs-space-comet/);
  assert.match(getChatSceneCss(space, ".p", ".r"), /@keyframes cs-space-ship /, "a ship passes now and then");
});
