// The chat moves as it is set, whatever the system's "reduce motion" says. OBS's browser source follows that Windows
// setting (animation effects off, or "adjust for best performance"), so obeying it stopped the whole chat on stream:
// entries, emotes, scenes, and background effects that start outside the panel (snow, hearts, rain...) showed nothing.
// A calmer chat is the look's own choice ("Efekty": gentle or still). The preview shows what goes on stream.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { afterEach, test } from "node:test";
import React from "react";
import { cleanup, render } from "@testing-library/react";
import { type CameraChatConfig, CHAT_AMBIENTS, DEFAULT_CAMERA_CHAT_CONFIG } from "./camera-chat-settings";
import { CameraChatWidget } from "./CameraChatWidget";
import { CHAT_LIGHTS_LIFT, ambientStyleText, chatAmbientKindCss, chatAmbientParticles, chatLightSwags, getChatDecorCss } from "./chat-decor";
import { CHAT_PRESET_IDS, chatPresetConfig } from "./chat-presets";
import { CHAT_SCENE_IDS } from "./chat-scenes";
import { CHAT_SKIN_IDS } from "./chat-skins";
import { generateStreamElementsWidget } from "./stream-elements-widget";

afterEach(cleanup);

/** Every moving part at once: entries, frame, panel, header dot, nick style, emote burst, events with confetti, combos. */
const BUSY: CameraChatConfig = {
  ...DEFAULT_CAMERA_CHAT_CONFIG,
  animationStyle: "pop",
  frameStyle: "rotate",
  panelAnimation: "float",
  headerStyle: "bar",
  headerText: "Live",
  headerLive: true,
  nameStyle: "rainbow",
  newMessageEffect: "shine",
  textReveal: "words",
  emoteBurst: true,
  showEmotes: true,
  streamEvents: true,
  eventConfetti: true,
  comboMessages: true,
  goalKind: "follow",
  hypeMeter: true,
};

function previewCss(config: CameraChatConfig): string {
  const view = render(<CameraChatWidget config={config} messages={[{ id: "1", name: "Ala", text: "hej" }]} />);
  const css = [...view.container.querySelectorAll("style")].map((style) => style.textContent ?? "").join("\n");
  view.unmount();
  return css;
}

test("no renderer stops the chat when the system asks for reduced motion: preview, OBS page and widget move alike", () => {
  const looks: [string, CameraChatConfig][] = [
    ["busy", BUSY],
    ...CHAT_AMBIENTS.map((ambient): [string, CameraChatConfig] => [`ambient ${ambient}`, { ...BUSY, ambient }]),
    ...CHAT_SCENE_IDS.map((scene): [string, CameraChatConfig] => [`scene ${scene}`, { ...BUSY, scene }]),
    ...CHAT_SKIN_IDS.map((skin): [string, CameraChatConfig] => [`skin ${skin}`, { ...BUSY, skin }]),
    ...(["rainbow", "shimmer"] as const).map((nameStyle): [string, CameraChatConfig] => [`name ${nameStyle}`, { ...BUSY, nameStyle }]),
    ...CHAT_PRESET_IDS.map((id): [string, CameraChatConfig] => [`preset ${id}`, chatPresetConfig(id)]),
  ];
  for (const [label, config] of looks) {
    assert.doesNotMatch(generateStreamElementsWidget(config).css, /prefers-reduced-motion/, `${label}: widget`);
    assert.doesNotMatch(previewCss(config), /prefers-reduced-motion/, `${label}: preview and OBS page`);
  }
});

test("the moving particles of old OBS addresses stay exactly as they were", () => {
  const first = (ambient: "snow" | "code" | "fog", ambientDensity: number) =>
    chatAmbientParticles({ ...DEFAULT_CAMERA_CHAT_CONFIG, ambient, ambientDensity }).slice(0, 2).map((particle) => `${particle.className} | ${ambientStyleText(particle)}`);
  assert.deepEqual(first("snow", 16), [
    "chat-amb chat-amb-dot | left: 59.8%; top: -8%; width: 4px; height: 4px; background: #ffffff; animation: chat-amb-fall 10.1s linear -6s infinite",
    "chat-amb chat-amb-dot | left: 9.6%; top: -8%; width: 4.6px; height: 4.6px; background: #ffffff; animation: chat-amb-fall 11.3s linear -8.5s infinite",
  ]);
  assert.deepEqual(first("code", 40), [
    "chat-amb chat-amb-code | left: 75.5%; top: -40%; font-size: 13.9px; color: #ffffff; animation: chat-amb-code 4.6s linear -0.4s infinite",
    "chat-amb chat-amb-code | left: 56.2%; top: -40%; font-size: 12.4px; color: #ffffff; animation: chat-amb-code 4.7s linear -4s infinite",
  ]);
  assert.deepEqual(first("fog", 4), [
    "chat-amb chat-amb-fog | left: -8%; top: 48.4%; width: 95px; height: 31px; background: radial-gradient(closest-side, #ffffff, transparent); animation: chat-amb-fog 25s ease-in-out -17.1s infinite alternate",
    "chat-amb chat-amb-fog | left: 36.4%; top: 26.4%; width: 151px; height: 48px; background: radial-gradient(closest-side, #ffffff, transparent); animation: chat-amb-fog 23s ease-in-out -6s infinite alternate",
  ]);
});

test("the Christmas particles are pinned too: flakes, lights and glints move only by transform and opacity", () => {
  const first = (ambient: "flakes" | "lights" | "glints") =>
    chatAmbientParticles({ ...DEFAULT_CAMERA_CHAT_CONFIG, ambient, ambientDensity: 12 }).slice(0, 2).map((particle) => `${particle.className} | ${ambientStyleText(particle)}`);
  assert.deepEqual(first("flakes"), [
    "chat-amb chat-amb-flake chat-amb-flake-far | left: 76.7%; top: 0; height: 100%; font-size: 6.8px; color: #ffffff; animation: chat-amb-flake 16.2s linear -0.4s infinite",
    "chat-amb chat-amb-flake chat-amb-flake-mid | left: 20.7%; top: 0; height: 100%; font-size: 11.9px; color: #ffffff; animation: chat-amb-flake 12.5s linear -1s infinite",
  ]);
  assert.deepEqual(first("lights"), [
    "chat-amb chat-amb-bulb | left: 4.2%; top: 3.3%; color: #ff4d4d; animation: chat-amb-bulb 4.3s ease-in-out -1s infinite alternate",
    "chat-amb chat-amb-bulb | left: 12.5%; top: 5.2%; color: #ffb43a; animation: chat-amb-bulb 3s ease-in-out -2.9s infinite alternate",
  ]);
  assert.deepEqual(first("glints"), [
    "chat-amb chat-amb-glint | left: 11.1%; top: 6.3%; width: 17px; height: 17px; color: #ffffff; animation: chat-amb-glint 8.9s ease-in-out -7.4s infinite",
    "chat-amb chat-amb-glint | left: 91.9%; top: 22.7%; width: 26px; height: 26px; color: #ffffff; animation: chat-amb-glint 6.5s ease-in-out -3.4s infinite",
  ]);
  for (const ambient of ["flakes", "lights", "glints"] as const) {
    const css = generateStreamElementsWidget({ ...DEFAULT_CAMERA_CHAT_CONFIG, ambient }).css;
    const keyframes = [...css.matchAll(/@keyframes (chat-amb-(?:flake|bulb|glint)[\w-]*) \{(.*)\}/g)];
    assert.ok(keyframes.length > 0, `${ambient}: the widget has its keyframes`);
    for (const [, name, body] of keyframes) {
      assert.doesNotMatch(body!, /\b(?:top|left|width|height|margin)\s*:/, `${ambient}: @keyframes ${name} moves nothing that needs layout`);
    }
  }
});

const CHRISTMAS_KINDS = ["flakes", "lights", "glints"] as const;
/** The one animation each Christmas particle runs on its own span. */
const OWN_ANIMATION = { flakes: "chat-amb-flake", lights: "chat-amb-bulb", glints: "chat-amb-glint" } as const;

/**
 * sha256 (first 16 hex digits) of the particles and the decor CSS of each old kind at densities 4, 12 and 40, messages
 * at the top and at the bottom. Taken after checking all of them byte for byte against 9eafa44d (and densities 16 too):
 * an old OBS address must draw exactly what it drew.
 */
const OLD_PARTICLE_PINS: Record<string, string> = {
  snow: "cf83b4419f78d3b6",
  sparkles: "5e9387b638522de0",
  hearts: "03e8f327e56104d2",
  bubbles: "c63ff9e795aa36ef",
  stars: "d00181387b96a910",
  confetti: "4228c6cdae55f889",
  rain: "fdf077d6c5ad836f",
  fireflies: "5289115fd6b504af",
  petals: "db024d1e7da44385",
  leaves: "87b2a676822da58c",
  pixels: "cdf41c5f09fab7e6",
  code: "ba96d45316c7f69c",
  embers: "3436c013283e6396",
  music: "20806368361f19a1",
  fog: "deee8b6baedf75c9",
};

test("every old particle kind stays byte for byte: particles and CSS at densities 4, 12 and 40, both anchors", () => {
  const old = CHAT_AMBIENTS.filter((kind) => kind !== "none" && !(CHRISTMAS_KINDS as readonly string[]).includes(kind));
  assert.deepEqual(old, Object.keys(OLD_PARTICLE_PINS), "the fifteen old kinds, in their old order");
  for (const ambient of old) {
    const hash = createHash("sha256");
    for (const ambientDensity of [4, 12, 40]) {
      for (const chatAnchor of ["top", "bottom"] as const) {
        const config: CameraChatConfig = { ...DEFAULT_CAMERA_CHAT_CONFIG, ambient, ambientDensity, chatAnchor };
        hash.update(JSON.stringify(chatAmbientParticles(config)));
        hash.update(getChatDecorCss(config, ".p", ".r"));
      }
    }
    assert.equal(hash.digest("hex").slice(0, 16), OLD_PARTICLE_PINS[ambient], `${ambient}: old OBS addresses draw what they drew`);
  }
});

test("every Christmas particle runs its kind's own motion, by transform and opacity only, and no filter", () => {
  const layoutOrFilter = /\b(?:top|left|right|bottom|width|height|inset|margin(?:-[a-z]+)?|padding(?:-[a-z]+)?|filter)\s*:/;
  for (const ambient of CHRISTMAS_KINDS) {
    for (const ambientDensity of [4, 12, 40]) {
      for (const chatAnchor of ["top", "bottom"] as const) {
        const config: CameraChatConfig = { ...DEFAULT_CAMERA_CHAT_CONFIG, ambient, ambientDensity, chatAnchor };
        const label = `${ambient}, ${ambientDensity}, messages at the ${chatAnchor}`;
        const particles = chatAmbientParticles(config);
        assert.equal(particles.length, ambientDensity, label);
        for (const particle of particles) {
          assert.equal(particle.style.animation.split(" ")[0], OWN_ANIMATION[ambient], `${label}: ${particle.className} runs ${particle.style.animation}`);
          assert.doesNotMatch(particle.style.animation, /,/, `${label}: one animation a particle`);
          assert.doesNotMatch(ambientStyleText(particle), /filter/, label);
        }
        const css = chatAmbientKindCss(config);
        const keyframes = new Map(css.flatMap((rule) => {
          const found = /^@keyframes ([\w-]+) \{(.*)\}$/.exec(rule);
          return found ? [[found[1]!, found[2]!] as const] : [];
        }));
        // Every animation the kind names, the ::before / ::after ones too.
        const used = new Set<string>([OWN_ANIMATION[ambient]]);
        for (const rule of css.filter((item) => !item.startsWith("@keyframes"))) {
          for (const [, value] of rule.matchAll(/\banimation(?:-name)?\s*:\s*([^;}]+)/g)) {
            for (const part of value!.split(",")) {
              const name = part.trim().split(/\s+/)[0]!;
              assert.match(name, /^chat-amb-[\w-]+$/, `${label}: ${rule}`);
              used.add(name);
            }
          }
        }
        for (const name of used) {
          const body = keyframes.get(name);
          assert.ok(body, `${label}: @keyframes ${name} is defined`);
          assert.doesNotMatch(body, layoutOrFilter, `${label}: @keyframes ${name} moves nothing that needs layout or a filter`);
        }
        assert.doesNotMatch(css.join("\n"), /filter\s*:/, `${label}: no filter on the particles (it would repaint every frame)`);
      }
    }
  }
});

/** sha256 (first 16 hex digits) of each Christmas kind's own CSS at the default density. */
const CHRISTMAS_CSS_PINS: Record<string, string> = {
  "flakes/bottom": "5599378d7cc817bf",
  "flakes/top": "5599378d7cc817bf",
  "lights/bottom": "b3daa945210e0ccb",
  "lights/top": "f7c4841873e60324",
  "glints/bottom": "0714b5b876b9055c",
  "glints/top": "0714b5b876b9055c",
};

test("the Christmas particles' CSS is pinned, and every shape, depth and quiet phase is drawn", () => {
  for (const ambient of CHRISTMAS_KINDS) {
    for (const chatAnchor of ["bottom", "top"] as const) {
      const config: CameraChatConfig = { ...DEFAULT_CAMERA_CHAT_CONFIG, ambient, chatAnchor };
      const css = chatAmbientKindCss(config);
      const label = `${ambient}, messages at the ${chatAnchor}`;
      assert.equal(createHash("sha256").update(css.join("\n")).digest("hex").slice(0, 16), CHRISTMAS_CSS_PINS[`${ambient}/${chatAnchor}`], label);
      const decor = getChatDecorCss(config, ".p", ".r");
      for (const rule of css) assert.ok(decor.includes(rule), `${label}: the decor CSS carries ${rule}`);
      for (const name of new Set(chatAmbientParticles(config).flatMap((particle) => particle.className.split(" ")))) {
        assert.match(decor, new RegExp(`\\.${name}(?![\\w-])[^{}]*\\{`), `${label}: .${name} has a rule`);
      }
    }
  }
  const flakes = chatAmbientKindCss({ ...DEFAULT_CAMERA_CHAT_CONFIG, ambient: "flakes" }).join("\n");
  assert.match(flakes, /\.chat-amb-flake-mid::before \{ content: "\\2745";/, "the middle flakes are crystals");
  assert.match(flakes, /\.chat-amb-flake-near::before \{ content: "\\2744\\FE0E";/, "the near flakes are the big text snowflake, never a colour emoji");
  assert.match(flakes, /\.chat-amb-flake-far::before \{ border-radius: 50%; background: radial-gradient\(circle, currentColor/, "the far flakes are soft discs");
  assert.deepEqual([...flakes.matchAll(/\.chat-amb-flake-(far|mid|near) \{ opacity: ([\d.]+); \}/g)].map((found) => `${found[1]} ${found[2]}`), ["far .5", "mid .78", "near .95"], "three depths, the far ones faintest");
  assert.match(flakes, /\.chat-amb-flake-mid::before, \.chat-amb-flake-near::before \{ animation: chat-amb-flake-rock /, "the crystals rock as they fall");
  assert.doesNotMatch(flakes, /chat-amb-flake-far[^{}]*\{[^}]*animation/, "the far discs only fall: no animation of their own (each one costs main-thread time)");
  const glint = chatAmbientKindCss({ ...DEFAULT_CAMERA_CHAT_CONFIG, ambient: "glints" }).find((rule) => rule.startsWith("@keyframes chat-amb-glint "));
  assert.match(glint ?? "", /\{ 0%, 58%, 100% \{ opacity: 0;/, "a glint is out most of the time");
  const lights = chatAmbientKindCss({ ...DEFAULT_CAMERA_CHAT_CONFIG, ambient: "lights" }).join("\n");
  assert.match(lights, /\.chat-amb-bulb \{ width: 7px; height: 10px;[^}]*background: radial-gradient/, "a glass bulb");
  assert.match(lights, /\.chat-amb-bulb::before \{ content: "";[^}]*background: #27272a; \}/, "with its socket");
});

test("the bulbs hang on the wire: one swag count for both, every bulb on the curve the wire draws", () => {
  for (const ambientDensity of [4, 8, 12, 16, 24, 40]) {
    for (const chatAnchor of ["bottom", "top"] as const) {
      const config: CameraChatConfig = { ...DEFAULT_CAMERA_CHAT_CONFIG, ambient: "lights", ambientDensity, chatAnchor };
      const label = `${ambientDensity} bulbs, messages at the ${chatAnchor}`;
      const swags = chatLightSwags(config);
      const wire = /\.chat-ambient::before \{[^}]*\}/.exec(getChatDecorCss(config, ".p", ".r"))?.[0] ?? "";
      if (chatAnchor === "bottom") {
        assert.equal(swags, Math.max(2, Math.round(ambientDensity / 6)), label);
        assert.ok(wire.includes("left: 0; right: 0; top: 0; height: 6%;") && wire.includes("radial-gradient(ellipse 50% 100% at 50% 0,") && wire.includes(`0 0 / calc(100% / ${swags}) 100% repeat-x;`), `${label}: the wire hangs in ${swags} swags along the top: ${wire}`);
      } else {
        assert.equal(swags, 1, `${label}: one swag`);
        assert.ok(
          wire.includes(`left: 0; right: 0; top: calc(94% - ${CHAT_LIGHTS_LIFT}px); height: 6%;`) && wire.includes("border-top: 0; border-radius: 0 0 50% 50% / 0 0 100% 100%;"),
          `${label}: one half ellipse from side border to side border, just above the bottom: ${wire}`,
        );
      }
      for (const bulb of chatAmbientParticles(config)) {
        const phase = ((parseFloat(bulb.style.left) / 100) * swags) % 1;
        const wireAt = Math.sqrt(Math.max(0, 1 - (2 * phase - 1) ** 2)) * 6;
        let top = parseFloat(bulb.style.top);
        if (chatAnchor === "top") {
          const found = /^calc\(([\d.]+)% - (\d+)px\)$/.exec(bulb.style.top);
          assert.ok(found && Number(found[2]) === CHAT_LIGHTS_LIFT, `${label}: ${bulb.style.top}`);
          top = Number(found[1]) - 94;
        }
        // Rounding the left to 0.1% moves a bulb by under 0.2% of the height; a wrong swag count moves some by over 1%.
        assert.ok(Math.abs(top - wireAt) <= 0.3, `${label}: the bulb at ${bulb.style.left} (${bulb.style.top}) sits on the wire (${wireAt.toFixed(2)}%)`);
      }
    }
  }
});
