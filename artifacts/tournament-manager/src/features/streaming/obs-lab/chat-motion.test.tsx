// The chat moves as it is set, whatever the system's "reduce motion" says. OBS's browser source follows that Windows
// setting (animation effects off, or "adjust for best performance"), so obeying it stopped the whole chat on stream:
// entries, emotes, scenes, and background effects that start outside the panel (snow, hearts, rain...) showed nothing.
// A calmer chat is the look's own choice ("Efekty": gentle or still). The preview shows what goes on stream.
import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import React from "react";
import { cleanup, render } from "@testing-library/react";
import { type CameraChatConfig, CHAT_AMBIENTS, DEFAULT_CAMERA_CHAT_CONFIG } from "./camera-chat-settings";
import { CameraChatWidget } from "./CameraChatWidget";
import { ambientStyleText, chatAmbientParticles } from "./chat-decor";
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
