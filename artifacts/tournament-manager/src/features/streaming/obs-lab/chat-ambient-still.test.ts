// Background effects with motion reduced (prefers-reduced-motion, e.g. Windows animation effects off; OBS's browser
// source follows that setting too): the renderers stop the particles, so snow, hearts, rain... must not be left above or
// below the panel where they start. With motion on, everything stays as it was (old OBS addresses).
import assert from "node:assert/strict";
import { test } from "node:test";
import { CHAT_AMBIENTS, DEFAULT_CAMERA_CHAT_CONFIG } from "./camera-chat-settings";
import { ambientStyleText, chatAmbientParticles, chatAmbientStillTops, getChatDecorCss } from "./chat-decor";
import { generateStreamElementsWidget } from "./stream-elements-widget";

const REDUCED_START = "@media (prefers-reduced-motion: reduce) { ";
const REDUCED = /^@media \(prefers-reduced-motion: reduce\) \{ (\.chat-amb(?:ient >|-fog)[^\n]*) \}$/m;

/** Where each particle stands with motion reduced, by the CSS: its still rule, else its own start. */
function stillTops(css: string, particles: ReturnType<typeof chatAmbientParticles>): number[] {
  const rules = REDUCED.exec(css)?.[1] ?? "";
  const still = new Map([...rules.matchAll(/:nth-child\((\d+)\) \{ top: ([\d.]+)% !important; \}/g)].map((rule) => [Number(rule[1]) - 1, Number(rule[2])]));
  return particles.map((particle, index) => still.get(index) ?? Number.parseFloat(particle.style.top));
}

test("with motion reduced every background effect still shows: particles that start outside the panel stand on it", () => {
  for (const ambient of CHAT_AMBIENTS.filter((kind) => kind !== "none")) {
    for (const ambientDensity of [4, 16, 40]) {
      const config = { ...DEFAULT_CAMERA_CHAT_CONFIG, ambient, ambientDensity };
      const particles = chatAmbientParticles(config);
      const label = `${ambient} x${ambientDensity}`;
      for (const css of [getChatDecorCss(config, ".p", ".r"), generateStreamElementsWidget(config).css]) {
        const tops = stillTops(css, particles);
        assert.equal(tops.length, ambientDensity, label);
        for (const top of tops) assert.ok(top >= 0 && top <= 96, `${label}: ${top}%`);
        // The still places and the faint fog apply only with motion reduced: with motion on, !important tops would stop
        // the falling particles.
        for (const line of css.split("\n").filter((rule) => rule.includes(".chat-amb:nth-child") || rule.includes(".chat-amb-fog { opacity"))) {
          assert.ok(line.startsWith(REDUCED_START), `${label}: ${line.slice(0, 80)}`);
        }
      }
      // Only the particles that start outside get a place; the others keep theirs.
      chatAmbientStillTops(config).forEach((top, index) => {
        const start = Number.parseFloat(particles[index]!.style.top);
        assert.equal(top === null, start >= 0 && start <= 100, `${label} #${index}`);
      });
    }
  }
  // Snow spreads over the whole panel, not in one band.
  const snow = chatAmbientStillTops({ ...DEFAULT_CAMERA_CHAT_CONFIG, ambient: "snow" }).map((top) => Number.parseFloat(top!));
  assert.ok(Math.min(...snow) < 20 && Math.max(...snow) > 80, snow.join(" "));
  // Stopped fog keeps about the faintness it has when it moves (.15-.4), instead of full opacity.
  assert.match(getChatDecorCss({ ...DEFAULT_CAMERA_CHAT_CONFIG, ambient: "fog" }, ".p", ".r"), /^@media \(prefers-reduced-motion: reduce\) \{ \.chat-amb-fog \{ opacity: \.3; \} \}$/m);
  // The widget stops the particles with motion reduced (the reason for the rules above).
  assert.match(generateStreamElementsWidget({ ...DEFAULT_CAMERA_CHAT_CONFIG, ambient: "snow" }).css, /\.chat-amb, \.chat-live-dot, \.chat-burst \{ animation: none !important; \}/);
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
