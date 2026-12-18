import type {
  EditorState,
  EffectInstance,
  StreamElementsExport,
} from "../core/types";

import {
  getEffectModule,
} from "../effects/registry";

import { generateAdvancedStreamElementsExport } from "./streamElementsAdvanced";
import { getLayerTimelineAnimation } from "../animation/timeline";
import { getLayerMotionAnimation } from "../animation/motion";

import {
  normalizeStreamElementsTriggerOptions,
  type StreamElementsTriggerOptions,
  type StreamElementsRouteInput,
  normalizeStreamElementsRoutes,
} from "./triggerOptions";

export function generateStreamElementsExport(
  state: EditorState,
  triggerOptions: Partial<StreamElementsTriggerOptions> = {},
  routes?: readonly StreamElementsRouteInput[],
): StreamElementsExport {
  // Two compatible runtime models coexist: the original global StreamElements
  // routing (PR #9) and the advanced, per-layer event/priority queue (PR #8).
  // Explicit global routes win; otherwise triggered layers use advanced mode.
  const policy = normalizeStreamElementsTriggerOptions(triggerOptions);
  const hasLayerEvents = state.effects.some(
    (effect) => effect.enabled && effect.trigger?.source === "event",
  );
  // The legacy widget has no timeline or motion runtime: a timed or moving layer would play as a plain
  // continuous effect, unlike the preview. The advanced runtime plays both (and starts untriggered layers at once).
  const hasLayerTiming = state.effects.some(
    (effect) => effect.enabled && (getLayerTimelineAnimation(effect) !== null || getLayerMotionAnimation(effect) !== null),
  );
  if (routes === undefined && policy.mode === "always" && (hasLayerEvents || hasLayerTiming)) {
    return generateAdvancedStreamElementsExport(state);
  }

  const enabledEffects =
    state.effects.filter(
      (effect) => effect.enabled,
    );

  const config =
    enabledEffects.map(
      (effect) => ({
        instanceId:
          effect.instanceId,

        effectId:
          effect.effectId,

        seed:
          effect.seed,

        settings:
          effect.settings,
      }),
    );

  return {
    html:
      generateHtml(),

    css:
      generateCss(
        enabledEffects,
      ),

    javascript:
      generateJavaScript(
        config,
        normalizeStreamElementsTriggerOptions(triggerOptions),
        routes === undefined ? undefined : normalizeStreamElementsRoutes(
          routes,
          enabledEffects.map((effect) => effect.instanceId),
        ),
      ),

    estimatedDomNodes:
      estimateDomNodes(
        enabledEffects,
      ),

    estimatedPerformanceCost:
      estimatePerformanceCost(
        enabledEffects,
      ),
  };
}

function generateHtml(): string {
  return `
<div id="animated-effects-root"></div>
`.trim();
}

function generateCss(
  effects:
    EffectInstance[],
): string {
  const usedCss =
    uniqueEffectIds(
      effects,
    )
      .map(
        (effectId) =>
          getEffectModule(
            effectId,
          )?.css,
      )
      .filter(
        (
          css,
        ): css is string =>
          Boolean(css),
      )
      .join("\n\n");

  return `
html,
body {
  margin: 0;
  width: 100%;
  height: 100%;
  overflow: hidden;
  background: transparent;
}

#animated-effects-root {
  position: fixed;
  inset: 0;
  width: 100%;
  height: 100%;
  overflow: hidden;
  pointer-events: none;
}

.ae-layer {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  overflow: hidden;
  transform-origin: center;
  pointer-events: none;
}

${usedCss}
`.trim();
}

function generateJavaScript(
  config: Array<{
    instanceId: string;
    effectId: string;
    seed: number;
    settings:
      EffectInstance["settings"];
  }>,
  trigger: StreamElementsTriggerOptions,
  routes?: ReturnType<typeof normalizeStreamElementsRoutes>,
): string {
  const effectIds =
    [
      ...new Set(
        config.map(
          (effect) =>
            effect.effectId,
        ),
      ),
    ];

  const renderers =
    effectIds
      .map(
        (effectId) => {
          const module =
            getEffectModule(
              effectId,
            );

          if (!module) {
            return null;
          }

          return {
            effectId,
            rendererName:
              module
                .streamElementsRendererName,
            source:
              module
                .streamElementsRendererSource,
          };
        },
      )
      .filter(
        (
          renderer,
        ): renderer is {
          effectId: string;
          rendererName: string;
          source: string;
        } =>
          renderer !== null,
      );

  const rendererSources =
    renderers
      .map(
        (renderer) =>
          renderer.source,
      )
      .join("\n\n");

  const rendererMap =
    renderers
      .map(
        (renderer) =>
          `${JSON.stringify(
            renderer.effectId,
          )}: ${renderer.rendererName}`,
      )
      .join(",\n  ");

  return `
const effects = ${JSON.stringify(
    config,
    null,
    2,
  )};

const aeTrigger = ${JSON.stringify(trigger)};
const aeMultiMode = ${routes !== undefined};
const aeRoutes = ${JSON.stringify(routes ?? [])};

function aeCreateSeededRandom(seed) {
  let value = seed >>> 0;

  return function () {
    value += 0x6d2b79f5;

    let result = value;

    result = Math.imul(
      result ^ (result >>> 15),
      result | 1
    );

    result ^=
      result +
      Math.imul(
        result ^ (result >>> 7),
        result | 61
      );

    return (
      (
        result ^
        (result >>> 14)
      ) >>> 0
    ) / 4294967296;
  };
}

function aeAreaClip(area) {
  switch (area) {
    case "left":
      return "inset(0 50% 0 0)";

    case "center":
      return "inset(0 25% 0 25%)";

    case "right":
      return "inset(0 0 0 50%)";

    case "top":
      return "inset(0 0 50% 0)";

    case "bottom":
      return "inset(50% 0 0 0)";

    case "full":
    default:
      return "none";
  }
}

function aeHexToHsl(hex) {
  const normalized =
    /^#[0-9a-f]{6}$/i.test(hex)
      ? hex.slice(1)
      : "a88cff";

  const r =
    parseInt(
      normalized.slice(0, 2),
      16
    ) / 255;

  const g =
    parseInt(
      normalized.slice(2, 4),
      16
    ) / 255;

  const b =
    parseInt(
      normalized.slice(4, 6),
      16
    ) / 255;

  const max =
    Math.max(r, g, b);

  const min =
    Math.min(r, g, b);

  const delta =
    max - min;

  let h = 0;

  if (delta !== 0) {
    if (max === r) {
      h =
        60 *
        (
          (
            (g - b) /
            delta
          ) %
          6
        );
    } else if (max === g) {
      h =
        60 *
        (
          (b - r) /
          delta +
          2
        );
    } else {
      h =
        60 *
        (
          (r - g) /
          delta +
          4
        );
    }
  }

  if (h < 0) {
    h += 360;
  }

  const l =
    (max + min) / 2;

  const s =
    delta === 0
      ? 0
      : delta /
        (
          1 -
          Math.abs(
            2 * l -
            1
          )
        );

  return {
    h: h,
    s: s * 100,
    l: l * 100
  };
}

function aeColorizeFilter(s) {
  if (!s.colorize) {
    return "";
  }

  const hsl =
    aeHexToHsl(
      s.color || "#a88cff"
    );

  if (hsl.s < 4) {
    const whiteBrightness =
      Math.max(
        .55,
        Math.min(
          1.8,
          .45 +
          hsl.l / 70
        )
      );

    return (
      "grayscale(1) " +
      "saturate(0) " +
      "brightness(" +
      whiteBrightness +
      ") "
    );
  }

  const saturation =
    Math.round(
      380 +
      hsl.s * 10
    );

  const rotate =
    hsl.h - 40;

  const colorBrightness =
    Math.max(
      .62,
      Math.min(
        1.55,
        .58 +
        hsl.l / 105
      )
    );

  return (
    "grayscale(1) " +
    "sepia(1) " +
    "saturate(" +
    saturation +
    "%) " +
    "hue-rotate(" +
    rotate +
    "deg) " +
    "brightness(" +
    colorBrightness +
    ") "
  );
}

function aeCreateLayer(
  effect,
  root
) {
  const layer =
    document.createElement("div");

  layer.className =
    "ae-layer";

  layer.dataset.effectId =
    effect.effectId;

  layer.dataset.instanceId =
    effect.instanceId;

  const s =
    effect.settings;

  layer.style.opacity =
    String(
      s.opacity / 100
    );

  layer.style.transform =
    "translate(" +
    s.x +
    "%, " +
    s.y +
    "%) " +
    "scale(" +
    s.scale / 100 +
    ") " +
    "rotate(" +
    s.rotation +
    "deg)";

  // Only the parts that change something: an identity filter still makes the browser draw the whole layer
  // off screen every frame (measured: about 11 % more work for a single effect).
  layer.style.filter =
    (
      aeColorizeFilter(s) +
      (s.blur ? "blur(" + s.blur + "px) " : "") +
      (s.brightness !== 100 ? "brightness(" + s.brightness / 100 + ") " : "") +
      (s.hue ? "hue-rotate(" + s.hue + "deg)" : "")
    ).trim() || "none";

  layer.style.mixBlendMode =
    s.blendMode;

  layer.style.zIndex =
    String(
      s.zIndex
    );

  layer.style.clipPath =
    aeAreaClip(
      s.area
    );

  root.appendChild(
    layer
  );

  return layer;
}

${rendererSources}

const aeRenderers = {
  ${rendererMap}
};

function startAnimatedEffects(allowedInstanceIds) {
  const root = document.getElementById("animated-effects-root");
  if (!root) {
    console.error("Animated Effects: #animated-effects-root not found.");
    return;
  }

  const allowed = allowedInstanceIds ? new Set(allowedInstanceIds) : null;
  root.replaceChildren();
  effects.forEach(function (effect) {
    if (allowed && !allowed.has(effect.instanceId)) return;
    const renderer = aeRenderers[effect.effectId];
    if (!renderer) {
      console.warn("Animated Effects: unknown effect", effect.effectId);
      return;
    }
    renderer(effect, root);
  });
}

const aeRules = aeMultiMode ? aeRoutes : [{
  id: "legacy",
  mode: aeTrigger.mode,
  chatCommand: aeTrigger.chatCommand,
  activeDurationMs: aeTrigger.activeDurationMs,
  cooldownMs: aeTrigger.cooldownMs,
  effectInstanceIds: effects.map(function (effect) { return effect.instanceId; })
}];
let aeReady = false;
let aeStopTimer = null;
const aeLastRunAt = new Map();
const aeRecentMessageIds = new Set();
const aeRecentMessageOrder = [];

function aeMatchesRule(detail, rule) {
  if (!detail || typeof detail !== "object" || rule.mode === "always") return false;
  const listeners = {
    follower: "follower-latest",
    subscriber: "subscriber-latest",
    tip: "tip-latest",
    cheer: "cheer-latest",
    raid: "raid-latest"
  };
  if (rule.mode !== "chat-command") {
    return detail.listener === listeners[rule.mode];
  }
  if (detail.listener !== "message") return false;
  const event = detail.event || {};
  const data = event.data && typeof event.data === "object" ? event.data : event;
  if (!data || typeof data !== "object") return false;
  const message = typeof data.text === "string" ? data.text.trim().toLowerCase() : "";
  return message === rule.chatCommand || message.startsWith(rule.chatCommand + " ");
}

function aeMessageId(detail) {
  if (!detail || detail.listener !== "message") return "";
  const event = detail.event || {};
  const data = event.data && typeof event.data === "object" ? event.data : event;
  return data && data.msgId != null ? String(data.msgId) : "";
}

function aeRememberMessageId(id) {
  if (!id) return;
  aeRecentMessageIds.add(id);
  aeRecentMessageOrder.push(id);
  if (aeRecentMessageOrder.length > 128) {
    aeRecentMessageIds.delete(aeRecentMessageOrder.shift());
  }
}

function aeStartRoute(rule, now) {
  aeLastRunAt.set(rule.id, now);
  if (aeStopTimer !== null) clearTimeout(aeStopTimer);
  // One scene at a time: the most recent eligible rule replaces the active scene.
  startAnimatedEffects(rule.effectInstanceIds);
  aeStopTimer = setTimeout(function () {
    const root = document.getElementById("animated-effects-root");
    if (root) root.replaceChildren();
    aeStopTimer = null;
  }, rule.activeDurationMs);
}

window.addEventListener("onWidgetLoad", function () {
  aeReady = true;
  if (aeStopTimer !== null) clearTimeout(aeStopTimer);
  aeStopTimer = null;
  aeLastRunAt.clear();
  aeRecentMessageIds.clear();
  aeRecentMessageOrder.length = 0;
  if (!aeMultiMode && aeTrigger.mode === "always") {
    startAnimatedEffects();
  } else {
    const root = document.getElementById("animated-effects-root");
    if (root) root.replaceChildren();
  }
});

window.addEventListener("onEventReceived", function (event) {
  if (!aeReady || (!aeMultiMode && aeTrigger.mode === "always")) return;
  const detail = event && event.detail;
  const id = aeMessageId(detail);
  if (id && aeRecentMessageIds.has(id)) return;

  let matches = false;
  const now = Date.now();
  for (const rule of aeRules) {
    if (!aeMatchesRule(detail, rule)) continue;
    matches = true;
    const previous = aeLastRunAt.has(rule.id) ? aeLastRunAt.get(rule.id) : -Infinity;
    if (now - previous < rule.cooldownMs) continue;
    aeRememberMessageId(id);
    aeStartRoute(rule, now);
    return;
  }
  // Deduplicate matching messages even when cooldown prevents activation.
  if (matches) aeRememberMessageId(id);
});
`.trim();
}


function uniqueEffectIds(
  effects:
    EffectInstance[],
): string[] {
  return [
    ...new Set(
      effects.map(
        (effect) =>
          effect.effectId,
      ),
    ),
  ];
}

function estimateDomNodes(
  effects:
    EffectInstance[],
): number {
  let total = 1;

  for (
    const effect of effects
  ) {
    total += 1;

    const module =
      getEffectModule(
        effect.effectId,
      );

    if (!module) {
      continue;
    }

    total +=
      module
        .estimateDomNodes(
          effect.settings,
        );
  }

  return total;
}

function estimatePerformanceCost(
  effects:
    EffectInstance[],
): number {
  return effects.reduce(
    (
      total,
      effect,
    ) => {
      const module =
        getEffectModule(
          effect.effectId,
        );

      return (
        total +
        (
          module
            ?.definition
            .performanceCost ??
          1
        )
      );
    },
    0,
  );
}