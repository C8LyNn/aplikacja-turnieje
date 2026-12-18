// 7TV, BTTV and FFZ emote lists: parsing the public APIs, zero-width 7TV emotes stacking on the previous emote the same
// way in the preview, the OBS page and the native StreamElements widget, and the channel emotes of the configurator.
import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import React from "react";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { JSDOM } from "jsdom";
import { t } from "@/i18n";
import CameraChatOverlay from "./CameraChatOverlay";
import { CameraChatWidget } from "./CameraChatWidget";
import { ObsLab } from "./ObsLab";
import { DEFAULT_CAMERA_CHAT_CONFIG, type CameraChatConfig, cameraChatConfigToSearch, chatEmotePx } from "./camera-chat-settings";
import {
  CHAT_EMOTE_LAYERS,
  CHAT_IMAGE_RETRY_MS,
  buildChatRows,
  chatEmotesFromEvent,
  chatGiantEmotePx,
  chatMessageParts,
  chatRevealPieces,
  isBttvZeroWidthUrl,
  stripChatDuplicateMarks,
  truncateChatParts,
  type ChatEmote,
} from "./chat-message-format";
import {
  SEVENTV_FIRST_WAIT_MS,
  SEVENTV_GLOBAL_URL,
  SEVENTV_GQL_URL,
  SEVENTV_REFRESH_MS,
  SEVENTV_RETRY_MS,
  bttvEmotes,
  bttvUserUrl,
  channelLoginFromInput,
  createSevenTvCache,
  ffzEmotes,
  ffzRoomUrl,
  loadChannelEmotes,
  mergeEmotes,
  sevenTvEmotes,
  sevenTvUserUrl,
  withSevenTvEmotes,
} from "./chat-emote-sources";
import { generateStreamElementsWidget } from "./stream-elements-widget";

afterEach(cleanup);

const KAPPA_URL = "https://static-cdn.jtvnw.net/emoticons/v2/25/default/dark/2.0";
const sevenTvUrl = (id: string) => `https://cdn.7tv.app/emote/${id}/2x.webp`;
const sevenTvEntry = (name: string, id: string, zeroWidth = false) => ({
  id,
  name,
  flags: zeroWidth ? 1 : 0,
  data: { id, name, flags: zeroWidth ? 256 : 0, listed: true, host: { url: `//cdn.7tv.app/emote/${id}`, files: [{ name: "1x.webp" }, { name: "2x.webp" }] } },
});
const GLOBAL_SET = { id: "global", emotes: [sevenTvEntry("RainTime", "01RAIN", true), sevenTvEntry("Clap", "01CLAP")] };
const USER_SET = { id: "123", emote_set: { id: "set", emotes: [sevenTvEntry("catJAM", "01CAT"), sevenTvEntry("Hidden7", "01HID")] } };
const KAPPA: ChatEmote = { name: "Kappa", url: KAPPA_URL };
const RAIN: ChatEmote = { name: "RainTime", url: sevenTvUrl("01RAIN"), zeroWidth: true };

type Route = unknown | number | "throw";

/** A fetch that answers from a table: an object is a 200 JSON answer, a number a status, "throw" a network error. */
function fakeFetch(routes: Record<string, Route>) {
  const calls: string[] = [];
  const fetcher = async (url: string, init?: RequestInit): Promise<Response> => {
    calls.push(init?.method === "POST" ? `POST ${url}` : url);
    const answer = routes[url];
    if (answer === "throw") throw new TypeError("Failed to fetch");
    if (answer === undefined) return { ok: false, status: 404, json: async () => ({}) } as Response;
    if (typeof answer === "number") return { ok: answer < 400, status: answer, json: async () => ({}) } as Response;
    return { ok: true, status: 200, json: async () => answer } as Response;
  };
  return { fetcher, calls };
}

const flush = () => new Promise<void>((resolve) => setImmediate(resolve));

test("7TV, FFZ and BTTV lists: names, CDN images, zero-width flags; hidden, modifiers and foreign hosts stay out", () => {
  assert.deepEqual(sevenTvEmotes(GLOBAL_SET), [RAIN, { name: "Clap", url: sevenTvUrl("01CLAP") }]);
  assert.deepEqual(sevenTvEmotes(USER_SET).map((emote) => emote.name), ["catJAM", "Hidden7"]);
  // Only one of the two flags set still counts; a foreign host or a broken entry is dropped.
  const odd = { emotes: [
    { ...sevenTvEntry("OnlyData", "01A"), flags: 0, data: { ...sevenTvEntry("OnlyData", "01A").data, flags: 256 } },
    { ...sevenTvEntry("Evil", "01E"), data: { host: { url: "//evil.example/emote/1", files: [] } } },
    { name: "NoHost" },
    "nonsense",
  ] };
  assert.deepEqual(sevenTvEmotes(odd), [{ name: "OnlyData", url: sevenTvUrl("01A"), zeroWidth: true }]);
  assert.deepEqual(sevenTvEmotes(null), []);

  const room = { room: { twitch_id: 123 }, sets: { 9: { emoticons: [
    { name: "ffzOne", urls: { 1: "https://cdn.frankerfacez.com/emote/1/1", 2: "https://cdn.frankerfacez.com/emote/1/2" } },
    { name: "ffzOld", urls: { 1: "//cdn.frankerfacez.com/emote/2/1" } },
    { name: "ffzHidden", hidden: true, urls: { 1: "https://cdn.frankerfacez.com/emote/3/1" } },
    { name: "ffzW", modifier: true, urls: { 1: "https://cdn.frankerfacez.com/emote/4/1" } },
    { name: "ffzEvil", urls: { 1: "https://evil.example/e.png" } },
  ] } } };
  assert.deepEqual(ffzEmotes(room), [
    { name: "ffzOne", url: "https://cdn.frankerfacez.com/emote/1/2" },
    { name: "ffzOld", url: "https://cdn.frankerfacez.com/emote/2/1" },
  ]);

  const channel = { channelEmotes: [{ id: "5f1b0186cf6d2144653d2970", code: "bttvOne" }], sharedEmotes: [{ id: "54fa8f1401e468494b85b537", code: "catJAM" }, { id: "../../x", code: "Bad" }] };
  assert.deepEqual(bttvEmotes(channel), [
    { name: "bttvOne", url: "https://cdn.betterttv.net/emote/5f1b0186cf6d2144653d2970/2x", url4: "https://cdn.betterttv.net/emote/5f1b0186cf6d2144653d2970/3x" },
    { name: "catJAM", url: "https://cdn.betterttv.net/emote/54fa8f1401e468494b85b537/2x", url4: "https://cdn.betterttv.net/emote/54fa8f1401e468494b85b537/3x" },
  ]);
  assert.deepEqual(bttvEmotes([{ id: "54fa8f1401e468494b85b537", code: ":tf:" }]).map((emote) => emote.name), [":tf:"]);
  // BTTV's overlays (no API flag: known by id) stack; its modifiers in the global list are not emotes.
  const bttvGlobal = [
    { id: "5e76d399d6581c3724c0f0b8", code: "cvMask" },
    { id: "5E76D338D6581C3724C0F0B2", code: "cvHazmat" },
    { id: "6468aa5d0a7f2a6ee0e2c0f1", code: "w!", modifier: true },
    { id: "54fa8f1401e468494b85b537", code: "TopHat" },
  ];
  assert.deepEqual(bttvEmotes(bttvGlobal).map((emote) => [emote.name, emote.zeroWidth === true]), [["cvMask", true], ["cvHazmat", true], ["TopHat", false]]);

  // The large file of each list is kept for emotes drawn big; FFZ's animated files come first, as on stream.
  const bigEntry = sevenTvEntry("Big", "01BIG");
  assert.deepEqual(sevenTvEmotes({ emotes: [{ ...bigEntry, data: { ...bigEntry.data, host: { url: "//cdn.7tv.app/emote/01BIG", files: [{ name: "2x.webp" }, { name: "4x.webp" }] } } }] }), [
    { name: "Big", url: sevenTvUrl("01BIG"), url4: "https://cdn.7tv.app/emote/01BIG/4x.webp" },
  ]);
  const ffzAnimated = { sets: { 1: { emoticons: [{
    name: "ffzDance",
    urls: { 1: "https://cdn.frankerfacez.com/emote/9/1", 4: "https://cdn.frankerfacez.com/emote/9/4" },
    animated: { 1: "https://cdn.frankerfacez.com/emote/9/animated/1", 2: "https://cdn.frankerfacez.com/emote/9/animated/2", 4: "https://cdn.frankerfacez.com/emote/9/animated/4" },
  }] } } };
  assert.deepEqual(ffzEmotes(ffzAnimated), [
    { name: "ffzDance", url: "https://cdn.frankerfacez.com/emote/9/animated/2", url4: "https://cdn.frankerfacez.com/emote/9/animated/4" },
  ]);

  // StreamElements' own emote list: the "4" file is kept, BTTV overlays are marked by their address.
  assert.deepEqual(chatEmotesFromEvent([
    { type: "twitch", name: "Kappa", urls: { 1: "https://static-cdn.jtvnw.net/emoticons/v1/25/1.0", 2: "https://static-cdn.jtvnw.net/emoticons/v1/25/2.0", 4: "https://static-cdn.jtvnw.net/emoticons/v1/25/3.0" } },
    { type: "bttv", name: "cvMask", urls: { 2: "https://cdn.betterttv.net/emote/5e76d399d6581c3724c0f0b8/2x.webp" } },
    { type: "bttv", name: "fake", urls: { 2: "https://evil.example/emote/5e76d399d6581c3724c0f0b8/2x" } },
  ]), [
    { name: "Kappa", url: "https://static-cdn.jtvnw.net/emoticons/v1/25/2.0", url4: "https://static-cdn.jtvnw.net/emoticons/v1/25/3.0" },
    { name: "cvMask", url: "https://cdn.betterttv.net/emote/5e76d399d6581c3724c0f0b8/2x.webp", zeroWidth: true },
  ]);
  assert.equal(isBttvZeroWidthUrl("https://cdn.betterttv.net/emote/5e76d399d6581c3724c0f0b8"), true);
  assert.equal(isBttvZeroWidthUrl("https://cdn.betterttv.net/emote/5e76d399d6581c3724c0f0b8x/2x"), false);
  assert.equal(isBttvZeroWidthUrl("not a url"), false);

  // The first list wins a name: the channel's 7TV catJAM, not BTTV's.
  assert.deepEqual(mergeEmotes(sevenTvEmotes(USER_SET), bttvEmotes(channel)).map((emote) => emote.url), [
    sevenTvUrl("01CAT"), sevenTvUrl("01HID"), "https://cdn.betterttv.net/emote/5f1b0186cf6d2144653d2970/2x",
  ]);
});

test("a zero-width emote right after an emote sits on top of it; elsewhere it stands on its own", () => {
  const emotes = [KAPPA, RAIN];
  assert.deepEqual(chatMessageParts("Hej Kappa RainTime ok", emotes, true), [
    { kind: "text", text: "Hej " },
    { kind: "emote", name: "Kappa", url: KAPPA_URL, overlays: [{ name: "RainTime", url: RAIN.url }] },
    { kind: "text", text: " ok" },
  ]);
  assert.deepEqual(chatMessageParts("RainTime first", emotes, true), [
    { kind: "emote", name: "RainTime", url: RAIN.url },
    { kind: "text", text: " first" },
  ]);
  assert.deepEqual(chatMessageParts("Kappa x RainTime", emotes, true).map((part) => part.kind), ["emote", "text", "emote"]);
  const many = chatMessageParts(`Kappa${" RainTime".repeat(CHAT_EMOTE_LAYERS + 1)}`, emotes, true);
  assert.equal(many[0]!.kind === "emote" && many[0]!.overlays?.length, CHAT_EMOTE_LAYERS);
  assert.deepEqual(many.slice(1), [{ kind: "text", text: " " }, { kind: "emote", name: "RainTime", url: RAIN.url }]);
  assert.deepEqual(chatMessageParts("Kappa RainTime", emotes, false), [{ kind: "text", text: "Kappa RainTime" }]);
  const reveal = chatRevealPieces(chatMessageParts("a Kappa RainTime", emotes, true), "typewriter", 100);
  assert.deepEqual(reveal?.find((piece) => piece.kind === "emote"), {
    kind: "emote", name: "Kappa", url: KAPPA_URL, overlays: [{ name: "RainTime", url: RAIN.url }], animation: reveal?.find((piece) => piece.kind === "emote")?.animation,
  });
});

test("7TV knowledge: sent emotes keep their image, zero-width ones are marked, unlisted 7TV words are added", () => {
  const sevenTv = new Map(mergeEmotes(sevenTvEmotes(USER_SET), sevenTvEmotes(GLOBAL_SET)).map((emote) => [emote.name, emote]));
  const sent = [KAPPA, { name: "RainTime", url: "https://static-cdn.jtvnw.net/other.png" }];
  assert.deepEqual(withSevenTvEmotes(sent, "Kappa RainTime catJAM hello", sevenTv), [
    KAPPA,
    { name: "RainTime", url: "https://static-cdn.jtvnw.net/other.png", zeroWidth: true },
    { name: "catJAM", url: sevenTvUrl("01CAT") },
  ]);
  assert.deepEqual(withSevenTvEmotes(sent, "Kappa RainTime catJAM", null), sent);
});

test("the OBS page asks 7TV once per channel and again after a while", async () => {
  let now = 1_000;
  const { fetcher, calls } = fakeFetch({ [sevenTvUserUrl("123")]: USER_SET, [SEVENTV_GLOBAL_URL]: GLOBAL_SET });
  const cache = createSevenTvCache(fetcher, () => now);
  assert.equal(cache.get("not-a-number"), null);
  assert.equal(cache.get(""), null);
  assert.deepEqual(calls, []);
  assert.equal(cache.get("123"), null, "nothing until 7TV answers");
  await flush();
  const emotes = cache.get("123");
  assert.deepEqual([...emotes!.keys()], ["catJAM", "Hidden7", "RainTime", "Clap"]);
  assert.equal(emotes!.get("RainTime")!.zeroWidth, true);
  assert.deepEqual(calls, [sevenTvUserUrl("123"), SEVENTV_GLOBAL_URL]);
  now += SEVENTV_REFRESH_MS - 1;
  cache.get("123");
  assert.equal(calls.length, 2);
  now += 2;
  assert.ok(cache.get("123"), "the old list stays while the new one loads");
  assert.equal(calls.length, 4);
});

test("channel emotes for the preview: FFZ finds the channel, 7TV finds the rest, clear answers otherwise", async () => {
  const room = { room: { twitch_id: 123 }, sets: { 9: { emoticons: [{ name: "ffzOne", urls: { 2: "https://cdn.frankerfacez.com/emote/1/2" } }] } } };
  const bttv = { channelEmotes: [{ id: "5f1b0186cf6d2144653d2970", code: "bttvOne" }], sharedEmotes: [{ id: "54fa8f1401e468494b85b537", code: "catJAM" }] };
  const found = fakeFetch({ [ffzRoomUrl("streamer")]: room, [sevenTvUserUrl("123")]: USER_SET, [bttvUserUrl("123")]: bttv, [SEVENTV_GLOBAL_URL]: GLOBAL_SET });
  const result = await loadChannelEmotes(" @Streamer ", found.fetcher);
  assert.ok(typeof result === "object");
  assert.equal(result.login, "streamer");
  assert.equal(result.twitchId, "123");
  assert.deepEqual(result.counts, { sevenTv: 2, bttv: 2, ffz: 1 });
  assert.deepEqual(result.failed, []);
  assert.deepEqual(result.emotes.map((emote) => emote.name), ["catJAM", "Hidden7", "bttvOne", "ffzOne", "RainTime", "Clap"]);
  assert.ok(!found.calls.some((call) => call.startsWith("POST")), "no 7TV search when FFZ knows the channel");

  // A pasted channel address or "@name" is read as the channel name.
  for (const typed of ["@Streamer", "twitch.tv/streamer", "https://www.twitch.tv/Streamer?sr=a", "https://m.twitch.tv/streamer/videos", "https://www.twitch.tv/popout/streamer/chat?popout=", " streamer "]) {
    assert.equal(channelLoginFromInput(typed), "streamer", typed);
  }
  const pasted = await loadChannelEmotes("https://www.twitch.tv/Streamer", found.fetcher);
  assert.ok(typeof pasted === "object" && pasted.login === "streamer");

  // A list that does not come is named, not shown as 0 emotes.
  const bttvDown = await loadChannelEmotes("streamer", fakeFetch({ [ffzRoomUrl("streamer")]: room, [sevenTvUserUrl("123")]: USER_SET, [bttvUserUrl("123")]: "throw", [SEVENTV_GLOBAL_URL]: GLOBAL_SET }).fetcher);
  assert.ok(typeof bttvDown === "object");
  assert.deepEqual(bttvDown.failed, ["BTTV"]);
  const sevenTvDown = await loadChannelEmotes("streamer", fakeFetch({ [ffzRoomUrl("streamer")]: room, [sevenTvUserUrl("123")]: 503, [bttvUserUrl("123")]: bttv, [SEVENTV_GLOBAL_URL]: GLOBAL_SET }).fetcher);
  assert.ok(typeof sevenTvDown === "object");
  assert.deepEqual(sevenTvDown.failed, ["7TV"]);
  const noSevenTvAccount = await loadChannelEmotes("streamer", fakeFetch({ [ffzRoomUrl("streamer")]: room, [bttvUserUrl("123")]: bttv, [SEVENTV_GLOBAL_URL]: GLOBAL_SET }).fetcher);
  assert.ok(typeof noSevenTvAccount === "object");
  assert.deepEqual(noSevenTvAccount.failed, [], "404: the channel has no 7TV emotes, nothing failed");

  const search = { data: { users: { search: { items: [
    { mainConnection: { platform: "KICK", platformId: "9", platformUsername: "streamer" } },
    { mainConnection: { platform: "TWITCH", platformId: "456", platformUsername: "Streamer" } },
  ] } } } };
  const viaSevenTv = fakeFetch({ [SEVENTV_GQL_URL]: search, [sevenTvUserUrl("456")]: USER_SET, [SEVENTV_GLOBAL_URL]: GLOBAL_SET });
  const second = await loadChannelEmotes("streamer", viaSevenTv.fetcher);
  assert.ok(typeof second === "object");
  assert.equal(second.twitchId, "456");
  assert.deepEqual(second.counts, { sevenTv: 2, bttv: 0, ffz: 0 });

  const nobodyThere = { data: { users: { search: { items: [] } } } };
  assert.equal(await loadChannelEmotes("nobody", fakeFetch({ [SEVENTV_GQL_URL]: nobodyThere }).fetcher), "not-found");
  assert.equal(await loadChannelEmotes("streamer", fakeFetch({ [ffzRoomUrl("streamer")]: "throw", [SEVENTV_GQL_URL]: "throw" }).fetcher), "error");
  assert.equal(await loadChannelEmotes("streamer", fakeFetch({ [ffzRoomUrl("streamer")]: "throw", [SEVENTV_GQL_URL]: nobodyThere }).fetcher), "error", "FFZ was not asked properly");
  // FFZ does not know the channel and the 7TV search fails: that is no answer, not "no such channel".
  assert.equal(await loadChannelEmotes("small", fakeFetch({ [SEVENTV_GQL_URL]: "throw" }).fetcher), "error");
  assert.equal(await loadChannelEmotes("small", fakeFetch({ [SEVENTV_GQL_URL]: 503 }).fetcher), "error");
  assert.equal(await loadChannelEmotes("small", fakeFetch({ [SEVENTV_GQL_URL]: { errors: [{ message: "schema changed" }] } }).fetcher), "error");
  assert.equal(await loadChannelEmotes("small", fakeFetch({}).fetcher), "error", "a missing search endpoint is no answer either");
  const invalid = fakeFetch({});
  assert.equal(await loadChannelEmotes("bad name!", invalid.fetcher), "invalid");
  assert.equal(await loadChannelEmotes("https://www.youtube.com/@streamer", invalid.fetcher), "invalid");
  assert.deepEqual(invalid.calls, [], "an impossible name asks nobody");
});

// --- the three renderers -------------------------------------------------------------------------------------------

const TEXT = "Hej Kappa RainTime catJAM";
const seMessage = (msgId: string) => ({
  displayName: "Viewer", nick: "viewer", displayColor: "#1E90FF", text: TEXT, msgId, userId: "u1",
  tags: { "room-id": "123" },
  // catJAM is an unlisted 7TV emote StreamElements does not send; the 7TV list adds it.
  emotes: [{ name: "Kappa", urls: { 1: KAPPA_URL } }, { name: "RainTime", urls: { 2: RAIN.url } }],
});

type StackShape = { emotes: string[]; stacks: string[]; overlays: number };

function previewStacks(row: Element): StackShape {
  return {
    emotes: Array.from(row.querySelectorAll<HTMLImageElement>(".obs-chat-emote"), (img) => `${img.alt}@${img.src}`),
    stacks: Array.from(row.querySelectorAll(".obs-chat-emote-stack"), (stack) => Array.from(stack.querySelectorAll("img"), (img) => img.alt).join("+")),
    overlays: row.querySelectorAll(".obs-chat-emote-over").length,
  };
}

function nativeStacks(row: Element): StackShape {
  return {
    emotes: Array.from(row.querySelectorAll<HTMLImageElement>(".se-emote"), (img) => `${img.alt}@${img.src}`),
    stacks: Array.from(row.querySelectorAll(".se-emote-stack"), (stack) => Array.from(stack.querySelectorAll("img"), (img) => img.alt).join("+")),
    overlays: row.querySelectorAll(".se-emote-over").length,
  };
}

function nativeWidget(config: CameraChatConfig, fetcher: (url: string, init?: RequestInit) => Promise<Response>) {
  const snippets = generateStreamElementsWidget(config, t("obsLab.nowy"));
  const dom = new JSDOM(`<!doctype html><html><head><style>${snippets.css}</style></head><body>${snippets.html}</body></html>`, { runScripts: "outside-only" });
  (dom.window as unknown as { fetch: typeof fetcher }).fetch = fetcher;
  // Timers run only when the test says so (the 1.5 s wait for 7TV).
  const timers = new Map<number, { at: number; run: () => void }>();
  let clock = 0;
  let nextTimer = 1;
  dom.window.setTimeout = ((run: () => void, ms = 0) => { const id = nextTimer++; timers.set(id, { at: clock + ms, run }); return id; }) as unknown as typeof dom.window.setTimeout;
  dom.window.clearTimeout = ((id: number) => { timers.delete(id); }) as unknown as typeof dom.window.clearTimeout;
  const advance = (ms: number) => {
    const target = clock + ms;
    for (;;) {
      const next = [...timers].filter(([, timer]) => timer.at <= target).sort((a, b) => a[1].at - b[1].at)[0];
      if (!next) break;
      timers.delete(next[0]);
      clock = next[1].at;
      next[1].run();
    }
    clock = target;
  };
  dom.window.eval(snippets.js);
  const event = (listener: string, data: Record<string, unknown>) => dom.window.dispatchEvent(new dom.window.CustomEvent("onEventReceived", { detail: { listener, event: { data } } }));
  const send = (data: Record<string, unknown>) => event("message", data);
  const load = (detail: Record<string, unknown>) => dom.window.dispatchEvent(new dom.window.CustomEvent("onWidgetLoad", { detail }));
  const rows = () => Array.from(dom.window.document.querySelectorAll(".se-message"), nativeStacks);
  return { dom, send, event, load, advance, rows };
}

test("zero-width 7TV emotes stack the same way in the preview and in the StreamElements widget", async () => {
  const config = { ...DEFAULT_CAMERA_CHAT_CONFIG, maxMessages: 10 };
  const { fetcher, calls } = fakeFetch({ [sevenTvUserUrl("123")]: USER_SET, [SEVENTV_GLOBAL_URL]: GLOBAL_SET });
  const native = nativeWidget(config, fetcher);
  try {
    native.send(seMessage("a"));
    assert.equal(native.rows().length, 0, "the first message waits for the channel's first 7TV answer");
    await flush();
    native.send(seMessage("b"));
    const rows = native.rows();
    assert.equal(rows.length, 2);
    assert.deepEqual(rows[0], rows[1], "the first message stacks like the next ones");
    assert.deepEqual(calls, [sevenTvUserUrl("123"), SEVENTV_GLOBAL_URL]);

    const sevenTv = new Map(mergeEmotes(sevenTvEmotes(USER_SET), sevenTvEmotes(GLOBAL_SET)).map((emote) => [emote.name, emote]));
    const preview = render(<CameraChatWidget config={config} messages={[{
      id: "b", msgId: "b", name: "Viewer", nick: "viewer", color: "#1E90FF", text: TEXT, userId: "u1",
      emotes: withSevenTvEmotes([KAPPA, { name: "RainTime", url: RAIN.url }], TEXT, sevenTv),
    }]} />);
    const expected = Array.from(preview.container.querySelectorAll(".obs-chat-message"), previewStacks);
    assert.deepEqual(expected, [{
      emotes: [`Kappa@${KAPPA_URL}`, `RainTime@${RAIN.url}`, `catJAM@${sevenTvUrl("01CAT")}`],
      stacks: ["Kappa+RainTime"],
      overlays: 1,
    }]);
    assert.deepEqual(rows[1], expected[0]);
  } finally {
    native.dom.window.close();
  }
});

test("without emotes the StreamElements widget asks 7TV nothing; its only addresses are the two 7TV ones", async () => {
  const { fetcher, calls } = fakeFetch({});
  const native = nativeWidget({ ...DEFAULT_CAMERA_CHAT_CONFIG, showEmotes: false }, fetcher);
  try {
    native.send(seMessage("a"));
    await flush();
    assert.deepEqual(calls, []);
    assert.equal(native.dom.window.document.querySelectorAll(".se-emote").length, 0);
  } finally {
    native.dom.window.close();
  }
  const { html, css, js } = generateStreamElementsWidget(DEFAULT_CAMERA_CHAT_CONFIG);
  const addresses = [...new Set((html + css + js).match(/https?:\/\/[^\s"'`)]+/g) ?? [])].sort();
  assert.deepEqual(addresses, ["https://7tv.io/v3/emote-sets/global", "https://7tv.io/v3/users/twitch/"]);
});

test("StreamElements widget: 7TV is asked at load when SE gives the channel id; a hung 7TV delays messages 1.5 s at most; moderation reaches waiting messages", async () => {
  const config = { ...DEFAULT_CAMERA_CHAT_CONFIG, maxMessages: 10 };
  const atLoad = fakeFetch({ [sevenTvUserUrl("123")]: USER_SET, [SEVENTV_GLOBAL_URL]: GLOBAL_SET });
  const early = nativeWidget(config, atLoad.fetcher);
  try {
    early.load({ channel: { username: "streamer", providerId: "123" } });
    assert.deepEqual(atLoad.calls, [sevenTvUserUrl("123"), SEVENTV_GLOBAL_URL], "asked before any message");
    await flush();
    early.send(seMessage("a"));
    assert.deepEqual(early.rows().map((row) => row.stacks), [["Kappa+RainTime"]], "the first message shows at once, stacked");
    early.load({ channel: { username: "streamer", providerId: "not-a-number" } });
    assert.equal(atLoad.calls.length, 2, "a strange id asks nobody");
  } finally {
    early.dom.window.close();
  }

  let answer: (value: Response) => void = () => {};
  const hung = (url: string) => (url === SEVENTV_GLOBAL_URL ? new Promise<Response>((resolve) => { answer = resolve; }) : Promise.resolve({ ok: false, status: 404, json: async () => ({}) } as Response));
  const slow = nativeWidget(config, hung);
  try {
    slow.send(seMessage("a"));
    slow.send(seMessage("a"));
    slow.send({ ...seMessage("gone"), userId: "u9" });
    slow.event("delete-messages", { userId: "u9" });
    slow.advance(1499);
    assert.equal(slow.rows().length, 0, "still waiting for 7TV");
    slow.advance(1);
    assert.deepEqual(slow.rows().map((row) => row.stacks), [[]], "after 1.5 s the message shows without 7TV, once; the removed one never shows");
    answer({ ok: true, status: 200, json: async () => GLOBAL_SET } as Response);
    await flush();
    slow.send(seMessage("b"));
    assert.deepEqual(slow.rows().map((row) => row.stacks), [[], ["Kappa+RainTime"]], "the late answer still helps the next messages");
  } finally {
    slow.dom.window.close();
  }
});

test("the 7TV cache tells when the channel's first answer is in, or gives up after the wait", async () => {
  let release: () => void = () => {};
  const waitForTest = () => new Promise<void>((resolve) => { release = resolve; });
  const quick = createSevenTvCache(fakeFetch({ [sevenTvUserUrl("123")]: USER_SET, [SEVENTV_GLOBAL_URL]: GLOBAL_SET }).fetcher, () => 0, waitForTest);
  let done = false;
  void quick.ready("123", 1500).then(() => { done = true; });
  await flush();
  assert.equal(done, true, "resolved by the answer");
  await quick.ready("123", 1500);
  await quick.ready("abc", 1500);
  let hungDone = false;
  const hung = createSevenTvCache(() => new Promise<Response>(() => {}), () => 0, waitForTest);
  void hung.ready("123", 1500).then(() => { hungDone = true; });
  await flush();
  assert.equal(hungDone, false);
  release();
  await flush();
  assert.equal(hungDone, true, "resolved by the wait");
  assert.equal(SEVENTV_FIRST_WAIT_MS, 1500);
});

test("the OBS page stacks zero-width emotes once 7TV has answered", async () => {
  const original = window.fetch;
  const { fetcher } = fakeFetch({ [sevenTvUserUrl("123")]: USER_SET, [SEVENTV_GLOBAL_URL]: GLOBAL_SET });
  window.fetch = fetcher as typeof window.fetch;
  try {
    window.history.replaceState({}, "", "/stream/overlay/camera-chat?source=streamelements&messages=5");
    const view = render(<CameraChatOverlay />);
    const post = (msgId: string) => act(() => {
      window.dispatchEvent(new window.MessageEvent("message", {
        source: window.parent,
        data: { source: "camera-chat-se", type: "message", payload: { data: seMessage(msgId) } },
      }));
    });
    post("a");
    assert.equal(view.container.querySelectorAll(".obs-chat-message").length, 0, "the first message waits for 7TV");
    await act(async () => { await flush(); });
    post("b");
    const rows = Array.from(view.container.querySelectorAll(".obs-chat-message"), previewStacks);
    assert.equal(rows.length, 2);
    assert.deepEqual(rows.map((row) => row.stacks), [["Kappa+RainTime"], ["Kappa+RainTime"]], "the first message stacks too");
    assert.ok(rows[1]!.emotes.includes(`catJAM@${sevenTvUrl("01CAT")}`), "the unlisted 7TV emote is an image");
  } finally {
    window.fetch = original;
  }
});

// --- failures: 7TV down or slow, emote images that do not load ------------------------------------------------------

test("a failed 7TV answer never wipes the emotes it knew; it asks again after a minute; 404 means no 7TV account", async () => {
  let now = 1_000;
  const routes: Record<string, Route> = { [sevenTvUserUrl("123")]: "throw", [SEVENTV_GLOBAL_URL]: GLOBAL_SET };
  const { fetcher, calls } = fakeFetch(routes);
  const cache = createSevenTvCache(fetcher, () => now);
  const names = () => [...(cache.get("123")?.keys() ?? [])];
  cache.get("123");
  await flush();
  assert.deepEqual(names(), ["RainTime", "Clap"], "the first answer failed for the channel: global emotes only, nobody waits");
  assert.equal(calls.length, 2);
  now += SEVENTV_RETRY_MS - 1;
  cache.get("123");
  assert.equal(calls.length, 2, "asked again only after a minute");
  routes[sevenTvUserUrl("123")] = USER_SET;
  now += 1;
  cache.get("123");
  await flush();
  assert.deepEqual(names(), ["catJAM", "Hidden7", "RainTime", "Clap"]);

  routes[sevenTvUserUrl("123")] = 500;
  routes[SEVENTV_GLOBAL_URL] = "throw";
  now += SEVENTV_REFRESH_MS;
  cache.get("123");
  await flush();
  assert.deepEqual(names(), ["catJAM", "Hidden7", "RainTime", "Clap"], "a failed refresh keeps both lists");
  const asked = calls.length;
  now += SEVENTV_RETRY_MS - 1;
  cache.get("123");
  assert.equal(calls.length, asked);
  routes[sevenTvUserUrl("123")] = 404;
  routes[SEVENTV_GLOBAL_URL] = GLOBAL_SET;
  now += 1;
  cache.get("123");
  await flush();
  assert.deepEqual(names(), ["RainTime", "Clap"], "the channel no longer has a 7TV account");
  now += SEVENTV_RETRY_MS;
  cache.get("123");
  assert.equal(calls.length, asked + 2, "after a good answer the next one waits the full refresh time");

  // Every request carries a time limit (a hung request ends as failed).
  const signals: unknown[] = [];
  const limited = createSevenTvCache(async (url, init) => { signals.push(init?.signal); return fetcher(url, init); }, () => 0);
  limited.get("123");
  await flush();
  assert.equal(signals.length, 2);
  assert.ok(signals.every((signal) => signal instanceof AbortSignal));
});

test("StreamElements widget: a failed 7TV refresh keeps the emotes; a hung 7TV request gives up after 10 s", async () => {
  const config = { ...DEFAULT_CAMERA_CHAT_CONFIG, maxMessages: 20 };
  const routes: Record<string, Route> = { [sevenTvUserUrl("123")]: USER_SET, [SEVENTV_GLOBAL_URL]: GLOBAL_SET };
  const { fetcher, calls } = fakeFetch(routes);
  const native = nativeWidget(config, fetcher);
  let now = 5_000_000;
  (native.dom.window as unknown as { Date: { now: () => number } }).Date.now = () => now;
  try {
    native.send(seMessage("a"));
    await flush();
    routes[sevenTvUserUrl("123")] = 500;
    routes[SEVENTV_GLOBAL_URL] = "throw";
    now += 15 * 60 * 1000;
    native.send(seMessage("b"));
    await flush();
    native.send(seMessage("c"));
    assert.equal(calls.length, 4, "refreshed once after 15 minutes");
    assert.deepEqual(native.rows().map((row) => row.stacks), [["Kappa+RainTime"], ["Kappa+RainTime"], ["Kappa+RainTime"]], "the failed refresh changed nothing");
    now += 59_999;
    native.send(seMessage("d"));
    assert.equal(calls.length, 4);
    now += 1;
    native.send(seMessage("e"));
    assert.equal(calls.length, 6, "a failed answer is asked again after a minute");
  } finally {
    native.dom.window.close();
  }

  const hangs = (_url: string, init?: RequestInit) => new Promise<Response>((_resolve, reject) => {
    init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
  });
  const slow = nativeWidget(config, hangs);
  try {
    slow.send(seMessage("a"));
    slow.advance(1500);
    assert.equal(slow.rows().length, 1, "after 1.5 s the first message shows without 7TV");
    slow.advance(8500);
    await flush();
    slow.send(seMessage("b"));
    assert.equal(slow.rows().length, 2, "after 10 s the hung request has given up and messages no longer wait");
  } finally {
    slow.dom.window.close();
  }
});

test("an emote image that does not load shows the emote's name; a broken overlay or badge just goes; the same in both renderers", async () => {
  const dead = "https://cdn.7tv.app/emote/01DEAD/2x.webp";
  const deadOver = "https://cdn.7tv.app/emote/01DEADOVER/2x.webp";
  const deadBadge = "https://static-cdn.jtvnw.net/badges/v1/0000dead/2";
  const config = { ...DEFAULT_CAMERA_CHAT_CONFIG, maxMessages: 10, showBadges: true };
  const text = "a Kappa RainTime DeadOne b";
  const fail = (root: ParentNode) => {
    for (const img of Array.from(root.querySelectorAll("img"))) {
      if ([dead, deadOver, deadBadge].includes(img.getAttribute("src") ?? "")) img.dispatchEvent(new img.ownerDocument.defaultView!.Event("error"));
    }
  };
  type Shape = { texts: string[]; stacks: string[]; badges: number };
  const shape = (row: Element, prefix: "obs-chat" | "se"): Shape => ({
    texts: Array.from(row.querySelectorAll(`.${prefix}-emote-text`), (node) => node.textContent ?? ""),
    stacks: Array.from(row.querySelectorAll(`.${prefix}-emote-stack`), (stack) => Array.from(stack.children, (child) => child.textContent || (child as HTMLImageElement).alt).join("+")),
    badges: row.querySelectorAll(prefix === "se" ? ".se-badge" : ".obs-chat-badge").length,
  });

  const { fetcher } = fakeFetch({ [sevenTvUserUrl("123")]: USER_SET, [SEVENTV_GLOBAL_URL]: GLOBAL_SET });
  const native = nativeWidget(config, fetcher);
  let now = 1_000_000;
  (native.dom.window as unknown as { Date: { now: () => number } }).Date.now = () => now;
  const realNow = Date.now;
  try {
    const seData = (msgId: string) => ({
      ...seMessage(msgId), text,
      emotes: [{ name: "Kappa", urls: { 1: KAPPA_URL } }, { name: "RainTime", urls: { 2: deadOver } }, { name: "DeadOne", urls: { 2: dead } }],
      badges: [{ type: "vip", url: deadBadge }],
    });
    native.send(seData("a"));
    await flush();
    fail(native.dom.window.document);
    native.send(seData("b"));
    const nativeRows = () => Array.from(native.dom.window.document.querySelectorAll(".se-message"), (row) => shape(row, "se"));
    const expected: Shape = { texts: ["DeadOne"], stacks: ["Kappa"], badges: 0 };
    assert.deepEqual(nativeRows(), [expected, expected], "the next message skips the dead addresses at once");
    // A failure is not forever: after the pause a new message tries the addresses again (a CDN hiccup passes).
    const retried: Shape = { texts: [], stacks: ["Kappa+RainTime"], badges: 1 };
    now += CHAT_IMAGE_RETRY_MS - 1;
    native.send(seData("c"));
    assert.deepEqual(nativeRows()[2], expected, "still skipped just before the pause ends");
    now += 1;
    native.send(seData("d"));
    assert.deepEqual(nativeRows(), [expected, expected, expected, retried], "rows already on screen keep what they show");

    const message = {
      id: "p", msgId: "p", name: "Viewer", text, userId: "u1",
      emotes: [KAPPA, { name: "RainTime", url: deadOver, zeroWidth: true }, { name: "DeadOne", url: dead }],
      badges: [{ type: "vip", url: deadBadge }],
    };
    const previewRows = (container: HTMLElement) => Array.from(container.querySelectorAll(".obs-chat-message"), (row) => shape(row, "obs-chat"));
    const preview = render(<CameraChatWidget config={config} messages={[message]} />);
    act(() => fail(preview.container));
    assert.deepEqual(previewRows(preview.container), [expected]);
    assert.equal(preview.container.querySelectorAll("img[src*='DEAD'], img[src*='0000dead']").length, 0, "no broken image is left");
    const next = render(<CameraChatWidget config={config} messages={[{ ...message, id: "q", msgId: "q" }]} />);
    assert.deepEqual(previewRows(next.container), [expected], "the next message skips the dead addresses at once");
    Date.now = () => realNow() + CHAT_IMAGE_RETRY_MS;
    const later = render(<CameraChatWidget config={config} messages={[{ ...message, id: "r", msgId: "r" }]} />);
    assert.deepEqual(previewRows(later.container), [retried]);
    assert.deepEqual(previewRows(preview.container), [expected], "rows already on screen keep what they show");
  } finally {
    Date.now = realNow;
    native.dom.window.close();
  }
});

// --- message length, duplicate marks, Power-ups, BTTV overlays, intake filters --------------------------------------

const KEKW_URL = "https://cdn.betterttv.net/emote/5e9c6c187e090362f8b0b9e8/2x";
const CV_MASK_URL = "https://cdn.betterttv.net/emote/5e76d399d6581c3724c0f0b8/2x";
const KAPPA_BIG_URL = "https://static-cdn.jtvnw.net/emoticons/v2/25/default/dark/3.0";
const SEVENTV = new Map(mergeEmotes(sevenTvEmotes(USER_SET), sevenTvEmotes(GLOBAL_SET)).map((emote) => [emote.name, emote]));

type RowShape = { text: string; emotes: string[]; stacks: string[]; flags: string[] };

function previewRow(row: Element): RowShape {
  return {
    text: row.querySelector(".obs-chat-text")?.textContent ?? "",
    emotes: Array.from(row.querySelectorAll<HTMLImageElement>(".obs-chat-emote"), (img) => `${img.alt}@${img.src}${img.classList.contains("obs-chat-emote-giant") ? " giant" : ""}`),
    stacks: Array.from(row.querySelectorAll(".obs-chat-emote-stack"), (stack) => Array.from(stack.querySelectorAll("img"), (img) => img.alt).join("+")),
    flags: [
      row.classList.contains("obs-chat-emote-only") && "emote-only",
      row.querySelector(".chat-combo")?.textContent,
    ].filter((flag): flag is string => typeof flag === "string" && flag !== ""),
  };
}

function nativeRow(row: Element): RowShape {
  return {
    text: row.querySelector(".se-text")?.textContent ?? "",
    emotes: Array.from(row.querySelectorAll<HTMLImageElement>(".se-emote"), (img) => `${img.alt}@${img.src}${img.classList.contains("se-emote-giant") ? " giant" : ""}`),
    stacks: Array.from(row.querySelectorAll(".se-emote-stack"), (stack) => Array.from(stack.querySelectorAll("img"), (img) => img.alt).join("+")),
    flags: [
      row.classList.contains("se-emote-only") && "emote-only",
      row.querySelector(".chat-combo")?.textContent,
    ].filter((flag): flag is string => typeof flag === "string" && flag !== ""),
  };
}

/** The OBS page (StreamElements bridge) with this configuration; posts what the bridge would post. */
function obsPage(config: CameraChatConfig) {
  window.history.replaceState({}, "", `/stream/overlay/camera-chat?${cameraChatConfigToSearch(config)}&source=streamelements`);
  const view = render(<CameraChatOverlay />);
  const post = (type: string, data: Record<string, unknown>) => act(() => {
    window.dispatchEvent(new window.MessageEvent("message", {
      source: window.parent,
      data: { source: "camera-chat-se", type, payload: { data } },
    }));
  });
  const rows = () => Array.from(view.container.querySelectorAll(".obs-chat-message"), previewRow);
  return { view, post, rows };
}

test("max message length cuts after the emotes are found: an emote that fits stays an emote, the same in both renderers", async () => {
  const kekw: ChatEmote = { name: "KEKW", url: KEKW_URL };
  const wall = Array.from({ length: 30 }, () => "KEKW").join(" ");
  const cut = truncateChatParts(chatMessageParts(wall, [kekw], true), 100);
  assert.equal(cut.filter((part) => part.kind === "emote").length, 20, "20 whole emotes fit in 100 characters");
  assert.deepEqual(cut[cut.length - 1], { kind: "text", text: "…" });

  const emotes = withSevenTvEmotes([KAPPA], TEXT, SEVENTV);
  const stack = { kind: "emote", name: "Kappa", url: KAPPA_URL, overlays: [{ name: "RainTime", url: RAIN.url }] };
  const parts = chatMessageParts(TEXT, emotes, true);
  assert.deepEqual(truncateChatParts(parts, 25), parts, "the whole message fits");
  assert.deepEqual(truncateChatParts(parts, 20), [{ kind: "text", text: "Hej " }, stack, { kind: "text", text: "…" }], "catJAM does not fit whole");
  assert.deepEqual(truncateChatParts(parts, 14), [{ kind: "text", text: "Hej…" }], "the stack with its layer fits whole or not at all");
  assert.deepEqual(truncateChatParts(parts, 3), [{ kind: "text", text: "Hej…" }]);
  assert.deepEqual(truncateChatParts(chatMessageParts("Kappa RainTime", emotes, true), 10), [stack], "a message keeps at least its first emote");
  assert.deepEqual(truncateChatParts(chatMessageParts("Kappa RainTime hi", emotes, true), 10), [stack, { kind: "text", text: "…" }]);
  assert.deepEqual(truncateChatParts([{ kind: "text", text: "żółć gęślą" }], 4), [{ kind: "text", text: "żółć…" }], "plain text as before");

  const { fetcher } = fakeFetch({ [sevenTvUserUrl("123")]: USER_SET, [SEVENTV_GLOBAL_URL]: GLOBAL_SET });
  const messages = [
    { ...seMessage("w"), text: wall, emotes: [{ name: "KEKW", urls: { 2: KEKW_URL } }] },
    seMessage("t"),
  ];
  for (const maxMessageLength of [3, 14, 18, 20, 25, 100]) {
    const config = { ...DEFAULT_CAMERA_CHAT_CONFIG, maxMessages: 10, maxMessageLength };
    const native = nativeWidget(config, fetcher);
    try {
      for (const message of messages) native.send(message);
      await flush();
      const preview = render(<CameraChatWidget config={config} messages={messages.map((message) => ({
        id: message.msgId, msgId: message.msgId, name: message.displayName, color: message.displayColor, text: message.text, userId: message.userId,
        emotes: withSevenTvEmotes(chatEmotesFromEvent(message.emotes), message.text, SEVENTV),
      }))} />);
      const expected = Array.from(preview.container.querySelectorAll(".obs-chat-message"), previewRow);
      assert.equal(expected.length, 2);
      assert.deepEqual(Array.from(native.dom.window.document.querySelectorAll(".se-message"), nativeRow), expected, `max ${maxMessageLength}`);
      assert.ok(!expected.some((row) => /KEK…|KEKW…|Rain|catJ/.test(row.text)), `no emote cut into text at max ${maxMessageLength}`);
      cleanup();
    } finally {
      native.dom.window.close();
    }
  }
});

test("a repeated message's invisible mark (Chatterino, 7TV) is not text: emote-only and combos work, in both renderers", async () => {
  assert.equal(stripChatDuplicateMarks("catJAM ͏"), "catJAM");
  assert.equal(stripChatDuplicateMarks("a \u{E0000} b ͏͏"), "a b");
  assert.equal(stripChatDuplicateMarks("x͏"), "x͏", "only a mark standing on its own");
  assert.equal(stripChatDuplicateMarks("👨‍👩‍👧 ok"), "👨‍👩‍👧 ok", "emoji joiners stay");

  const config = { ...DEFAULT_CAMERA_CHAT_CONFIG, maxMessages: 10, emoteOnlyLarge: true, comboMessages: true };
  const { fetcher } = fakeFetch({ [sevenTvUserUrl("123")]: USER_SET, [SEVENTV_GLOBAL_URL]: GLOBAL_SET });
  const sent = [
    { ...seMessage("m1"), text: "catJAM", emotes: [] },
    { ...seMessage("m2"), text: "catJAM ͏", emotes: [] },
    { ...seMessage("m3"), text: "Kappa \u{E0000}", emotes: [{ name: "Kappa", urls: { 2: KAPPA_URL } }] },
  ];
  const native = nativeWidget(config, fetcher);
  try {
    for (const message of sent) native.send(message);
    await flush();
    const page = obsPage(config);
    const original = window.fetch;
    window.fetch = fetcher as typeof window.fetch;
    try {
      for (const message of sent) page.post("message", message);
      await act(async () => { await flush(); });
      const expected = page.rows();
      assert.deepEqual(expected.map((row) => row.flags), [["emote-only", "×2"], ["emote-only"]]);
      assert.deepEqual(Array.from(native.dom.window.document.querySelectorAll(".se-message"), nativeRow), expected);
    } finally {
      window.fetch = original;
    }
  } finally {
    native.dom.window.close();
  }
});

test("Power-ups and BTTV overlays: a gigantified emote is drawn big and sharp, cvMask sits on the emote; OBS page and widget agree", async () => {
  const config = { ...DEFAULT_CAMERA_CHAT_CONFIG, maxMessages: 10 };
  const kappa = { name: "Kappa", urls: { 1: "https://static-cdn.jtvnw.net/emoticons/v2/25/default/dark/1.0", 2: KAPPA_URL, 4: KAPPA_BIG_URL } };
  const sent = [
    { ...seMessage("g"), text: "Kappa hype Kappa", tags: { "room-id": "123", "msg-id": "gigantified-emote-message" }, emotes: [kappa] },
    { ...seMessage("n"), text: "Kappa hype Kappa", emotes: [kappa] },
    { ...seMessage("m"), text: "Kappa cvMask ok", emotes: [kappa, { name: "cvMask", urls: { 2: CV_MASK_URL } }] },
  ];
  const { fetcher } = fakeFetch({ [sevenTvUserUrl("123")]: USER_SET, [SEVENTV_GLOBAL_URL]: GLOBAL_SET });
  const native = nativeWidget(config, fetcher);
  const original = window.fetch;
  window.fetch = fetcher as typeof window.fetch;
  try {
    for (const message of sent) native.send(message);
    await flush();
    const page = obsPage(config);
    for (const message of sent) page.post("message", message);
    await act(async () => { await flush(); });
    const expected = page.rows();
    assert.deepEqual(expected.map((row) => row.emotes), [
      [`Kappa@${KAPPA_URL}`, `Kappa@${KAPPA_BIG_URL} giant`],
      [`Kappa@${KAPPA_URL}`, `Kappa@${KAPPA_URL}`],
      [`Kappa@${KAPPA_URL}`, `cvMask@${CV_MASK_URL}`],
    ], "only the last emote of a gigantified message is big, from the large file");
    assert.deepEqual(expected[2]!.stacks, ["Kappa+cvMask"]);
    assert.deepEqual(Array.from(native.dom.window.document.querySelectorAll(".se-message"), nativeRow), expected);

    const giant = chatGiantEmotePx(chatEmotePx(config));
    assert.equal((page.view.container.querySelector(".obs-chat-emote-giant") as HTMLElement).style.height, `${giant}px`);
    assert.match(generateStreamElementsWidget(config).css, new RegExp(`\\.se-emote-giant, \\.se-emote-only \\.se-emote-giant \\{ height: ${giant}px; \\}`));
    assert.equal(chatGiantEmotePx(20), 80);
    assert.equal(chatGiantEmotePx(40), 112, "at most Twitch's size");
    assert.equal(chatGiantEmotePx(70), 140, "never smaller than an emote-only row");
  } finally {
    window.fetch = original;
    native.dom.window.close();
  }
});

test("the OBS page drops commands and ignored users at once, so they never hold up the calm chat (as the widget does)", async () => {
  const config = { ...DEFAULT_CAMERA_CHAT_CONFIG, maxMessages: 10, hideCommands: true, ignoredUsers: "nightbot", floodLimit: 2 };
  const page = obsPage(config);
  page.post("message", { displayName: "Viewer", nick: "viewer", text: "!discord", msgId: "c1", userId: "u1" });
  page.post("message", { displayName: "Nightbot", nick: "nightbot", text: "Join the discord", msgId: "c2", userId: "bot" });
  page.post("message", { displayName: "Ala", nick: "ala", text: "hello", msgId: "c3", userId: "u2" });
  assert.deepEqual(page.rows().map((row) => row.text), ["hello"], "the first real message shows at once");

  const native = nativeWidget(config, fakeFetch({}).fetcher);
  try {
    native.send({ displayName: "Viewer", nick: "viewer", text: "!discord", msgId: "c1", userId: "u1" });
    native.send({ displayName: "Nightbot", nick: "nightbot", text: "Join the discord", msgId: "c2", userId: "bot" });
    native.send({ displayName: "Ala", nick: "ala", text: "hello", msgId: "c3", userId: "u2" });
    assert.deepEqual(Array.from(native.dom.window.document.querySelectorAll(".se-message"), (row) => row.querySelector(".se-text")?.textContent), ["hello"]);
  } finally {
    native.dom.window.close();
  }
});

test("the OBS page: moderation during the 7TV wait cancels only the removed messages", async () => {
  const original = window.fetch;
  let answer: (value: Response) => void = () => {};
  window.fetch = ((url: string) => (url === SEVENTV_GLOBAL_URL
    ? new Promise<Response>((resolve) => { answer = resolve; })
    : Promise.resolve({ ok: false, status: 404, json: async () => ({}) } as Response))) as typeof window.fetch;
  try {
    const page = obsPage({ ...DEFAULT_CAMERA_CHAT_CONFIG, maxMessages: 10 });
    page.post("message", { ...seMessage("keep"), userId: "u1" });
    page.post("message", { ...seMessage("gone"), userId: "u2" });
    page.post("message", { ...seMessage("banned"), userId: "u3" });
    page.post("delete-message", { msgId: "gone" });
    page.post("delete-messages", { userId: "u3" });
    assert.equal(page.rows().length, 0, "waiting for 7TV");
    await act(async () => {
      answer({ ok: true, status: 200, json: async () => GLOBAL_SET } as Response);
      await flush();
    });
    assert.deepEqual(page.rows().map((row) => row.stacks), [["Kappa+RainTime"]], "only the message nobody removed shows, stacked");
    page.post("message", { ...seMessage("later"), userId: "u3" });
    assert.equal(page.rows().length, 2, "a later message of the same viewer is not affected");
  } finally {
    window.fetch = original;
  }
});

test("very wide emotes shrink to the row without being squashed; zero-width stacks share one grid cell (both renderers)", () => {
  const config = { ...DEFAULT_CAMERA_CHAT_CONFIG, maxMessages: 10 };
  const preview = render(<CameraChatWidget config={config} messages={[
    { id: "w", msgId: "w", name: "Viewer", text: "Kappa RainTime catJAM", emotes: withSevenTvEmotes([KAPPA], "Kappa RainTime catJAM", SEVENTV) },
  ]} />);
  const alone = preview.container.querySelector<HTMLImageElement>(".obs-chat-text > img.obs-chat-emote")!;
  assert.equal(alone.alt, "catJAM");
  assert.equal(alone.style.maxWidth, "100%");
  assert.equal(alone.style.objectFit, "contain");
  const stack = preview.container.querySelector<HTMLElement>(".obs-chat-emote-stack")!;
  assert.equal(stack.style.display, "inline-grid");
  assert.equal(stack.style.gridTemplateColumns, "minmax(0, max-content)", "its one column may get narrower than the widest layer");
  assert.equal(stack.style.maxWidth, "100%", "a very wide stack shrinks to the row too");
  for (const layer of Array.from(stack.querySelectorAll<HTMLImageElement>("img"))) {
    assert.equal(layer.style.gridArea, "1 / 1");
    assert.equal(layer.style.maxWidth, "100%");
    assert.equal(layer.style.objectFit, "contain");
  }
  assert.ok(!preview.container.innerHTML.includes("translate(-50%"), "no layer is positioned over its neighbours");

  const { css } = generateStreamElementsWidget(config);
  assert.match(css, /\.se-emote \{[^}]*max-width: 100%; object-fit: contain;/);
  assert.match(css, /\.se-emote-stack \{ display: inline-grid; grid-template-columns: minmax\(0, max-content\); place-items: center; max-width: 100%;/);
  assert.match(css, /\.se-emote-stack > \.se-emote, \.se-emote-stack > \.se-emote-text \{ grid-area: 1 \/ 1; margin: 0; max-width: 100%; \}/);
  assert.ok(!css.includes("translate(-50%"));
});

test("StreamElements widget: 7TV is asked at load only for a Twitch channel", () => {
  const { fetcher, calls } = fakeFetch({});
  const native = nativeWidget({ ...DEFAULT_CAMERA_CHAT_CONFIG }, fetcher);
  try {
    native.load({ channel: { provider: "youtube", providerId: "123456" } });
    assert.deepEqual(calls, [], "another platform's numeric id is never sent to 7TV as a Twitch id");
    native.load({ channel: { provider: "twitch", providerId: "123" } });
    assert.deepEqual(calls, [sevenTvUserUrl("123"), SEVENTV_GLOBAL_URL]);
  } finally {
    native.dom.window.close();
  }
});

// --- after the review: combos, a combo's moderation, the repeat mark at intake, 100 emotes, the cut, the channel box,
// the global 7TV set and the larger file --------------------------------------------------------------------------

const KAPPA_EMOTE = { name: "Kappa", urls: { 1: KAPPA_URL, 2: KAPPA_URL, 4: KAPPA_BIG_URL } };
const GIANT_TAGS = { "room-id": "123", "msg-id": "gigantified-emote-message" };

type ComboRow = { name: string; text: string; emotes: string[]; combo: string | null; points: boolean };

function comboRow(row: Element, prefix: "obs-chat" | "se"): ComboRow {
  return {
    name: (row.querySelector(`.${prefix}-name`)?.textContent ?? "").replace(/:$/, ""),
    text: row.querySelector(`.${prefix}-text`)?.textContent ?? "",
    emotes: Array.from(row.querySelectorAll<HTMLImageElement>(`img.${prefix}-emote`),
      (img) => `${img.alt}@${img.getAttribute("src")}${img.classList.contains(`${prefix}-emote-giant`) ? " giant" : ""}`),
    combo: row.querySelector(".chat-combo")?.textContent ?? null,
    points: row.getAttribute("data-points") === "1",
  };
}

const pageRows = (page: ReturnType<typeof obsPage>) => Array.from(page.view.container.querySelectorAll(".obs-chat-message"), (row) => comboRow(row, "obs-chat"));
const widgetRows = (native: ReturnType<typeof nativeWidget>) => Array.from(native.dom.window.document.querySelectorAll(".se-message"), (row) => comboRow(row, "se"));

/** The same StreamElements messages through the native widget and the OBS page (with the channel's 7TV answer). */
async function bothRenderers(config: CameraChatConfig, sent: ReadonlyArray<Record<string, unknown>>) {
  const { fetcher } = fakeFetch({ [sevenTvUserUrl("123")]: USER_SET, [SEVENTV_GLOBAL_URL]: GLOBAL_SET });
  const native = nativeWidget(config, fetcher);
  const original = window.fetch;
  window.fetch = fetcher as typeof window.fetch;
  for (const message of sent) native.send(message);
  await flush();
  const page = obsPage(config);
  for (const message of sent) page.post("message", message);
  await act(async () => { await flush(); });
  const close = () => {
    window.fetch = original;
    native.dom.window.close();
  };
  return { native, page, close };
}

test("a gigantified emote and a channel-points message never join a combo; plain repeats still do (OBS page and widget)", async () => {
  const plain = `Kappa@${KAPPA_URL}`;
  const giant = `Kappa@${KAPPA_BIG_URL} giant`;
  for (const pointsHighlight of [true, false]) {
    const config = { ...DEFAULT_CAMERA_CHAT_CONFIG, maxMessages: 10, comboMessages: true, pointsHighlight };
    const sent = [
      { ...seMessage("k1"), displayName: "Ada", userId: "a", text: "Kappa", emotes: [KAPPA_EMOTE] },
      { ...seMessage("k2"), displayName: "Bob", userId: "b", text: "Kappa", emotes: [KAPPA_EMOTE], tags: GIANT_TAGS },
      { ...seMessage("k3"), displayName: "Cid", userId: "c", text: "Kappa", emotes: [KAPPA_EMOTE] },
      { ...seMessage("k4"), displayName: "Dee", userId: "d", text: "Kappa", emotes: [KAPPA_EMOTE], tags: { "room-id": "123", "msg-id": "highlighted-message" } },
      { ...seMessage("k5"), displayName: "Eve", userId: "e", text: "Kappa", emotes: [KAPPA_EMOTE] },
      { ...seMessage("k6"), displayName: "Fay", userId: "f", text: "Kappa", emotes: [KAPPA_EMOTE] },
    ];
    const { native, page, close } = await bothRenderers(config, sent);
    try {
      const shown = pageRows(page);
      assert.deepEqual(shown.map((row) => [row.name, row.emotes.join(" "), row.combo, row.points]), pointsHighlight
        ? [["Ada", plain, null, false], ["Bob", giant, null, false], ["Cid", plain, null, false], ["Dee", plain, null, true], ["Eve", plain, "×2", false]]
        : [["Ada", plain, null, false], ["Bob", giant, null, false], ["Cid", plain, "×4", false]],
      `the Power-up stays big; points highlight ${pointsHighlight}`);
      assert.deepEqual(widgetRows(native), shown);
    } finally {
      close();
      cleanup();
    }
  }
});

test("moderation of a combo's first message: the row goes on with the next repeat, in place, in both renderers", async () => {
  const config = { ...DEFAULT_CAMERA_CHAT_CONFIG, maxMessages: 10, comboMessages: true };
  const sent = [
    { ...seMessage("q0"), displayName: "Quinn", userId: "q", text: "hello", emotes: [] },
    { ...seMessage("x1"), displayName: "Xavier", userId: "x", text: "Kappa", emotes: [KAPPA_EMOTE], tags: GIANT_TAGS },
    { ...seMessage("x2"), displayName: "Xavier", userId: "x", text: "Kappa", emotes: [KAPPA_EMOTE] },
    { ...seMessage("y1"), displayName: "Yola", userId: "y", text: "Kappa", emotes: [KAPPA_EMOTE] },
    { ...seMessage("z1"), displayName: "Zed", userId: "z", text: "kappa", emotes: [] },
    { ...seMessage("r9"), displayName: "Rae", userId: "r", text: "bye", emotes: [] },
  ];
  const brief = (rows: ComboRow[]) => rows.map((row) => [row.name, row.emotes.length ? row.emotes.join(" ") : row.text.trim(), row.combo]);
  const plain = `Kappa@${KAPPA_URL}`;
  const { native, page, close } = await bothRenderers(config, sent);
  try {
    const steps: Array<[string, Record<string, unknown>, unknown[]]> = [
      ["start", {}, [["Quinn", "hello", null], ["Xavier", `Kappa@${KAPPA_BIG_URL} giant`, null], ["Xavier", plain, "×3"], ["Rae", "bye", null]]],
      // The removed first message takes its name (and its look) along; the next repeat leads the row.
      ["delete-message", { msgId: "x2" }, [["Quinn", "hello", null], ["Xavier", `Kappa@${KAPPA_BIG_URL} giant`, null], ["Yola", plain, "×2"], ["Rae", "bye", null]]],
      ["delete-messages", { userId: "y" }, [["Quinn", "hello", null], ["Xavier", `Kappa@${KAPPA_BIG_URL} giant`, null], ["Zed", "kappa", null], ["Rae", "bye", null]]],
      ["delete-messages", { userId: "x" }, [["Quinn", "hello", null], ["Zed", "kappa", null], ["Rae", "bye", null]]],
      ["delete-messages", { userId: "z" }, [["Quinn", "hello", null], ["Rae", "bye", null]]],
    ];
    for (const [type, data, expected] of steps) {
      if (type !== "start") {
        page.post(type, data);
        native.event(type, data);
      }
      assert.deepEqual(brief(pageRows(page)), expected, `OBS page after ${type} ${JSON.stringify(data)}`);
      assert.deepEqual(brief(widgetRows(native)), expected, `widget after ${type} ${JSON.stringify(data)}`);
    }
    // A later repeat starts a new row; the removed messages stay removed.
    native.send({ ...seMessage("z2"), displayName: "Zed", userId: "z", text: "kappa", emotes: [] });
    assert.deepEqual(brief(widgetRows(native)).slice(-1), [["Zed", "kappa", null]]);
  } finally {
    close();
  }
});

test("the OBS page drops a repeat's invisible mark at intake, like the widget: highlights, motion and empty messages agree", async () => {
  const config = { ...DEFAULT_CAMERA_CHAT_CONFIG, maxMessages: 10, highlightWords: "gg wp", animateMessages: true, animationStyle: "random" as const };
  const sent = [
    { displayName: "Ann", nick: "ann", text: "gg ͏ wp", msgId: "h1", userId: "a" },
    { displayName: "Ben", nick: "ben", text: " ͏", msgId: "h2", userId: "b" },
    { displayName: "Cat", nick: "cat", text: "hello 3 ͏", msgId: "", userId: "c" },
    { displayName: "Dan", nick: "dan", text: " ͏ !discord", msgId: "h4", userId: "d" },
  ];
  const look = (row: Element, prefix: "obs-chat" | "se") => ({
    name: (row.querySelector(`.${prefix}-name`)?.textContent ?? "").replace(/:$/, ""),
    text: (row.querySelector(`.${prefix}-text`)?.textContent ?? "").trim(),
    highlighted: row.getAttribute("data-highlight") === "1",
    motion: /(?:obs|se)-chat-in-([a-z]+)/.exec(row.getAttribute("style") ?? "")?.[1] ?? "",
  });
  const page = obsPage({ ...config, hideCommands: true });
  for (const message of sent) page.post("message", message);
  const shown = Array.from(page.view.container.querySelectorAll(".obs-chat-message"), (row) => look(row, "obs-chat"));
  assert.deepEqual(shown.map((row) => [row.name, row.text, row.highlighted]), [["Ann", "gg wp", true], ["Cat", "hello 3", false]],
    "the mark splits no highlight phrase; a message of only a space and the mark, or a hidden command behind it, is not shown");
  const native = nativeWidget({ ...config, hideCommands: true }, fakeFetch({}).fetcher);
  try {
    for (const message of sent) native.send(message);
    assert.deepEqual(Array.from(native.dom.window.document.querySelectorAll(".se-message"), (row) => look(row, "se")), shown,
      "the same rows, highlights and random motion in the widget");
  } finally {
    native.dom.window.close();
  }
});

test("a wall of 100 emotes still shows the 7TV emote after it, in both renderers (a repeated emote counts once)", async () => {
  const config = { ...DEFAULT_CAMERA_CHAT_CONFIG, maxMessages: 10 };
  const text = `${Array.from({ length: 100 }, () => "Kappa").join(" ")} catJAM`;
  const entries = Array.from({ length: 100 }, () => ({ name: "Kappa", urls: { 1: KAPPA_URL } }));
  assert.equal(withSevenTvEmotes(chatEmotesFromEvent(entries), text, SEVENTV).filter((emote) => emote.name === "catJAM").length, 1);
  const { native, page, close } = await bothRenderers(config, [{ ...seMessage("wall"), text, emotes: entries }]);
  try {
    const shown = pageRows(page);
    assert.equal(shown[0]!.emotes.length, 101);
    assert.equal(shown[0]!.emotes[100], `catJAM@${sevenTvUrl("01CAT")}`);
    assert.deepEqual(widgetRows(native), shown);
  } finally {
    close();
  }
});

test("spaces before a message's first emote do not cost it its place when the message is cut (both renderers)", async () => {
  assert.deepEqual(truncateChatParts(chatMessageParts(" Kappa", [KAPPA], true), 3), [{ kind: "emote", name: "Kappa", url: KAPPA_URL }]);
  assert.deepEqual(truncateChatParts(chatMessageParts("  Kappa Kappa", [KAPPA], true), 4),
    [{ kind: "emote", name: "Kappa", url: KAPPA_URL }, { kind: "text", text: "…" }]);
  assert.deepEqual(truncateChatParts(chatMessageParts("Hej Kappa", [KAPPA], true), 3), [{ kind: "text", text: "Hej…" }],
    "an emote after words is cut like any other");

  const config = { ...DEFAULT_CAMERA_CHAT_CONFIG, maxMessages: 10, maxMessageLength: 10 };
  const sent = [{ ...seMessage("ws"), text: "　Kappa RainTime ok" }, { ...seMessage("ws2"), userId: "u2", text: "  Kappa RainTime ok" }];
  const { native, page, close } = await bothRenderers(config, sent);
  try {
    const shown = page.rows();
    assert.deepEqual(shown.map((row) => [row.stacks, row.text.trim()]), [[["Kappa+RainTime"], "…"], [["Kappa+RainTime"], "…"]]);
    assert.deepEqual(Array.from(native.dom.window.document.querySelectorAll(".se-message"), nativeRow), shown);
  } finally {
    close();
  }
});

test("the channel box reads #name, chat and sub addresses; a Twitch page or an empty name is refused at once", async () => {
  for (const typed of ["#Streamer", "https://www.twitch.tv/embed/streamer/chat?parent=example.com", "https://www.twitch.tv/subs/streamer", "twitch.tv/moderator/streamer", "twitch.tv/@streamer"]) {
    assert.equal(channelLoginFromInput(typed), "streamer", typed);
  }
  for (const typed of ["twitch.tv/videos/123", "https://www.twitch.tv/directory/category/x", "https://www.twitch.tv/", "twitch.tv/", "#"]) {
    assert.equal(channelLoginFromInput(typed), "", typed);
  }
  assert.equal(channelLoginFromInput("videos"), "videos", "a name typed by hand is looked up as it is");
  const nobody = fakeFetch({});
  assert.equal(await loadChannelEmotes("https://www.twitch.tv/videos/123", nobody.fetcher), "invalid");
  assert.deepEqual(nobody.calls, []);

  // Only the global 7TV set did not come: the channel's count is known, and the box says what is missing.
  const room = { room: { twitch_id: 123 }, sets: {} };
  const routes = { [ffzRoomUrl("streamer")]: room, [sevenTvUserUrl("123")]: USER_SET, [SEVENTV_GLOBAL_URL]: 503 };
  const globalDown = await loadChannelEmotes("streamer", fakeFetch(routes).fetcher);
  assert.ok(typeof globalDown === "object");
  assert.deepEqual([globalDown.counts.sevenTv, globalDown.failed, globalDown.sevenTvGlobalFailed], [2, [], true]);
  const allThere = await loadChannelEmotes("streamer", fakeFetch({ ...routes, [SEVENTV_GLOBAL_URL]: GLOBAL_SET }).fetcher);
  assert.ok(typeof allThere === "object" && allThere.sevenTvGlobalFailed === false);

  const { fetcher, calls } = fakeFetch(routes);
  const original = window.fetch;
  window.fetch = fetcher as typeof window.fetch;
  try {
    const view = render(<ObsLab />);
    fireEvent.click(view.getByText("Camera + Chat Overlay"));
    act(() => { fireEvent.click(view.getByText(view.getByTestId("chat-setup-mode").querySelectorAll("button")[1]!.textContent!)); });
    const box = view.getByTestId("chat-channel-login") as HTMLInputElement;
    const load = async (typed: string) => {
      fireEvent.change(box, { target: { value: typed } });
      await act(async () => {
        fireEvent.click(view.getByTestId("chat-channel-load"));
        await flush();
        await flush();
      });
      return view.getByTestId("chat-channel-status").textContent ?? "";
    };
    assert.equal(await load("#Streamer"), [
      t("obsLab.emotki_kanalu_wczytane", { name: "streamer", seventv: 2, bttv: 0, ffz: 0 }),
      t("obsLab.emotki_kanalu_bez_odpowiedzi", { names: t("obsLab.emotki_kanalu_7tv_globalne") }),
    ].join(" "));
    assert.equal(box.value, "streamer");
    const asked = calls.length;
    assert.equal(await load("https://www.twitch.tv/videos/123"), t("obsLab.emotki_kanalu_zla_nazwa"));
    assert.equal(await load("twitch.tv/"), t("obsLab.emotki_kanalu_zla_nazwa"), "an address without a name says so instead of doing nothing");
    assert.equal(calls.length, asked, "neither asked anybody");
  } finally {
    window.fetch = original;
    localStorage.clear();
  }
});

test("a big emote whose larger file fails falls back to its usual file before its name, in both renderers", async () => {
  const fail = (root: ParentNode, url: string) => {
    for (const img of Array.from(root.querySelectorAll("img"))) {
      if (img.getAttribute("src") === url) img.dispatchEvent(new img.ownerDocument.defaultView!.Event("error"));
    }
  };
  const look = (root: ParentNode, rowSelector: string, prefix: "obs-chat" | "se") => Array.from(root.querySelectorAll(rowSelector), (row) => [
    ...Array.from(row.querySelectorAll<HTMLImageElement>(`img.${prefix}-emote`), (img) => img.getAttribute("src")),
    ...Array.from(row.querySelectorAll(`.${prefix}-emote-text`), (node) => `name:${node.textContent}`),
  ]);
  const config = { ...DEFAULT_CAMERA_CHAT_CONFIG, maxMessages: 10 };

  const small = "https://static-cdn.jtvnw.net/emoticons/v2/7771/default/dark/2.0";
  const big = "https://static-cdn.jtvnw.net/emoticons/v2/7771/default/dark/3.0";
  const native = nativeWidget(config, fakeFetch({}).fetcher);
  try {
    const giant = (msgId: string) => ({ displayName: "Viewer", nick: "viewer", text: "BigOne", msgId, userId: "u1",
      tags: { "msg-id": "gigantified-emote-message" }, emotes: [{ name: "BigOne", urls: { 2: small, 4: big } }] });
    const doc = native.dom.window.document;
    native.send(giant("g1"));
    assert.deepEqual(look(doc, ".se-message", "se"), [[big]], "drawn big from the larger file");
    fail(doc, big);
    assert.deepEqual(look(doc, ".se-message", "se"), [[small]], "the usual file, not the name");
    native.send(giant("g2"));
    assert.deepEqual(look(doc, ".se-message", "se"), [[small], [small]], "the next one skips the failed file at once");
    fail(doc, small);
    assert.deepEqual(look(doc, ".se-message", "se"), [["name:BigOne"], ["name:BigOne"]], "the name only when both fail");
  } finally {
    native.dom.window.close();
  }

  const smallP = "https://static-cdn.jtvnw.net/emoticons/v2/7772/default/dark/2.0";
  const bigP = "https://static-cdn.jtvnw.net/emoticons/v2/7772/default/dark/3.0";
  const message = { id: "b1", msgId: "b1", name: "Viewer", text: "BigOne", giantEmote: true, emotes: [{ name: "BigOne", url: smallP, url4: bigP }] };
  const first = render(<CameraChatWidget config={config} messages={[message]} />);
  assert.deepEqual(look(first.container, ".obs-chat-message", "obs-chat"), [[bigP]]);
  act(() => fail(first.container, bigP));
  assert.deepEqual(look(first.container, ".obs-chat-message", "obs-chat"), [[smallP]]);
  const second = render(<CameraChatWidget config={config} messages={[{ ...message, id: "b2", msgId: "b2" }]} />);
  assert.deepEqual(look(second.container, ".obs-chat-message", "obs-chat"), [[smallP]]);
  act(() => fail(first.container, smallP));
  assert.deepEqual(look(first.container, ".obs-chat-message", "obs-chat"), [["name:BigOne"]]);
});

test("widget: moderating the first message of a combo row that is already leaving takes the row away at once", () => {
  const config = { ...DEFAULT_CAMERA_CHAT_CONFIG, maxMessages: 10, comboMessages: true, messageLifetime: 5 };
  const native = nativeWidget(config, fakeFetch({}).fetcher);
  try {
    const doc = native.dom.window.document;
    native.send({ displayName: "Lea", nick: "lea", text: "hello", msgId: "l1", userId: "l" });
    native.send({ displayName: "Max", nick: "max", text: "hello", msgId: "m1", userId: "m" });
    assert.deepEqual(widgetRows(native).map((row) => [row.name, row.combo]), [["Lea", "×2"]]);
    native.advance(5000);
    assert.ok(doc.querySelector(".se-message")!.classList.contains("se-leaving"), "the row is in its exit animation");
    native.event("delete-message", { msgId: "l1" });
    assert.equal(doc.querySelectorAll(".se-message").length, 0, "it is not drawn again for the next repeat");
    native.advance(1000);
    assert.equal(doc.querySelectorAll(".se-message").length, 0);
    native.send({ displayName: "Max", nick: "max", text: "hello", msgId: "m2", userId: "m" });
    assert.deepEqual(widgetRows(native).map((row) => [row.name, row.combo]), [["Max", null]], "a later repeat starts a new row");
  } finally {
    native.dom.window.close();
  }
});

test("at most 100 different emotes per message: later names stay words, in the preview, the OBS page and the widget", async () => {
  const names = Array.from({ length: 120 }, (_, index) => `Emo${index}`);
  const text = names.join(" ");
  const set = { id: "456", emote_set: { id: "set456", emotes: names.map((name, index) => sevenTvEntry(name, `01M${index}`)) } };
  const many = new Map(sevenTvEmotes(set).map((emote) => [emote.name, emote]));
  assert.deepEqual(withSevenTvEmotes([], text, many).map((emote) => emote.name), names.slice(0, 100));
  assert.deepEqual(withSevenTvEmotes([KAPPA], `Kappa ${text}`, many).map((emote) => emote.name), ["Kappa", ...names.slice(0, 99)],
    "the emotes StreamElements sent count too");

  const config = { ...DEFAULT_CAMERA_CHAT_CONFIG, maxMessages: 10 };
  const { fetcher } = fakeFetch({ [sevenTvUserUrl("456")]: set, [SEVENTV_GLOBAL_URL]: GLOBAL_SET });
  const native = nativeWidget(config, fetcher);
  const original = window.fetch;
  window.fetch = fetcher as typeof window.fetch;
  try {
    // Another channel than the other tests: the OBS page keeps the 7TV lists it got for a while.
    const sent = { ...seMessage("many"), text, emotes: [], tags: { "room-id": "456" } };
    native.send(sent);
    await flush();
    const page = obsPage(config);
    page.post("message", sent);
    await act(async () => { await flush(); });
    const shown = pageRows(page);
    assert.equal(shown.length, 1);
    assert.equal(shown[0]!.emotes.length, 100);
    assert.equal(shown[0]!.emotes[99], `Emo99@${sevenTvUrl("01M99")}`);
    assert.match(shown[0]!.text, /Emo100 Emo101/, "the 101st name stays a word");
    assert.deepEqual(widgetRows(native), shown);
  } finally {
    window.fetch = original;
    native.dom.window.close();
  }
});

test("rows built from a repeat with the invisible mark look as without it: highlight phrase and random motion", () => {
  const config = { ...DEFAULT_CAMERA_CHAT_CONFIG, highlightWords: "gg wp", animateMessages: true, animationStyle: "random" as const };
  // No msgId: the random motion then comes from the name and the text.
  const row = (text: string) => buildChatRows([{ id: "x", name: "Ann", text }], config, 0)[0]!;
  assert.equal(row("gg ͏ wp").highlighted, true, "the mark splits no highlight phrase");
  for (let index = 0; index < 24; index++) {
    const text = `hello ${index}`;
    assert.equal(row(`${text} ͏`).motion, row(text).motion, text);
    assert.equal(row(`${text} \u{E0000}`).motion, row(text).motion, text);
  }
});

// --- after the second review: rows coming back into view, hype after moderation, the mark in events, NEW and combos,
// StreamElements' own emote list, the remembered channel --------------------------------------------------------

const MARK = String.fromCodePoint(0x34f);
const say = (msgId: string, who: string, text: string, extra: Record<string, unknown> = {}) =>
  ({ ...seMessage(msgId), displayName: who, nick: who.toLowerCase(), userId: who.toLowerCase(), text, emotes: [], ...extra });
const briefRows = (rows: ComboRow[]) => rows.map((row) => [row.name, row.text.trim(), row.combo]);

test("a combo row that comes back into view after moderation keeps its ×N, in both renderers", async () => {
  const config = { ...DEFAULT_CAMERA_CHAT_CONFIG, maxMessages: 3, comboMessages: true };
  const moderate = (both: Awaited<ReturnType<typeof bothRenderers>>, type: string, data: Record<string, unknown>) => {
    both.page.post(type, data);
    both.native.event(type, data);
  };
  const plain = await bothRenderers(config, [say("a1", "Ann", "KEKW"), say("b1", "Bob", "KEKW"), say("c1", "Cat", "one"), say("d1", "Dan", "two"), say("e1", "Eve", "three")]);
  try {
    assert.deepEqual(briefRows(pageRows(plain.page)), [["Cat", "one", null], ["Dan", "two", null], ["Eve", "three", null]]);
    assert.deepEqual(briefRows(widgetRows(plain.native)), briefRows(pageRows(plain.page)));
    moderate(plain, "delete-messages", { userId: "dan" });
    assert.deepEqual(briefRows(pageRows(plain.page)), [["Ann", "KEKW", "×2"], ["Cat", "one", null], ["Eve", "three", null]]);
    assert.deepEqual(briefRows(widgetRows(plain.native)), briefRows(pageRows(plain.page)), "the widget draws the count again too");
  } finally {
    plain.close();
    cleanup();
  }
  // Its first message removed while the row was out of view: it comes back told by the next repeat, with the count.
  const retold = await bothRenderers(config, [say("a1", "Ann", "KEKW"), say("b1", "Bob", "KEKW"), say("f1", "Fay", "KEKW"), say("c1", "Cat", "one"), say("d1", "Dan", "two"), say("e1", "Eve", "three")]);
  try {
    moderate(retold, "delete-message", { msgId: "a1" });
    moderate(retold, "delete-messages", { userId: "dan" });
    assert.deepEqual(briefRows(pageRows(retold.page)), [["Bob", "KEKW", "×2"], ["Cat", "one", null], ["Eve", "three", null]]);
    assert.deepEqual(briefRows(widgetRows(retold.native)), briefRows(pageRows(retold.page)));
  } finally {
    retold.close();
  }
});

test("moderated messages leave the hype meter, in both renderers", async () => {
  const config = { ...DEFAULT_CAMERA_CHAT_CONFIG, maxMessages: 10, hypeMeter: true, hypeTarget: 5 };
  const sent = Array.from({ length: 5 }, (_, index) => say(`h${index}`, "Spam", `go ${index}`));
  const { native, page, close } = await bothRenderers(config, sent);
  const fill = (root: ParentNode) => root.querySelector<HTMLElement>(".chat-hype-fill")?.style.width ?? "missing";
  try {
    assert.deepEqual([fill(page.view.container), fill(native.dom.window.document)], ["100%", "100%"]);
    page.post("delete-message", { msgId: "h0" });
    native.event("delete-message", { msgId: "h0" });
    assert.deepEqual([fill(page.view.container), fill(native.dom.window.document)], ["80%", "80%"]);
    page.post("delete-messages", { userId: "spam" });
    native.event("delete-messages", { userId: "spam" });
    assert.deepEqual([fill(page.view.container), fill(native.dom.window.document)], ["0%", "0%"]);
  } finally {
    close();
    cleanup();
  }
  // Repeats in a "×N" row: each one leaves the meter, also once the row is retold by the next repeat.
  const comboConfig = { ...config, comboMessages: true };
  const repeats = ["Ann", "Bob", "Cat", "Dan", "Eve"].map((who) => say(`${who[0]!.toLowerCase()}1`, who, "KEKW"));
  const combo = await bothRenderers(comboConfig, repeats);
  const state = () => [fill(combo.page.view.container), fill(combo.native.dom.window.document), briefRows(pageRows(combo.page)), briefRows(widgetRows(combo.native))];
  try {
    assert.deepEqual(state(), ["100%", "100%", [["Ann", "KEKW", "×5"]], [["Ann", "KEKW", "×5"]]]);
    const steps: Array<[string, Record<string, unknown>, string, unknown[]]> = [
      ["delete-message", { msgId: "c1" }, "80%", [["Ann", "KEKW", "×4"]]],
      ["delete-messages", { userId: "dan" }, "60%", [["Ann", "KEKW", "×3"]]],
      ["delete-message", { msgId: "a1" }, "40%", [["Bob", "KEKW", "×2"]]],
      ["delete-messages", { userId: "bob" }, "20%", [["Eve", "KEKW", null]]],
    ];
    for (const [type, data, width, rows] of steps) {
      combo.page.post(type, data);
      combo.native.event(type, data);
      assert.deepEqual(state(), [width, width, rows, rows], `${type} ${JSON.stringify(data)}`);
    }
  } finally {
    combo.close();
  }
});

test("a row that was already leaving and comes back into view after moderation goes on leaving, in both renderers", () => {
  const config = { ...DEFAULT_CAMERA_CHAT_CONFIG, maxMessages: 2, messageLifetime: 5, animationDurationMs: 600 };
  const sent = [
    { displayName: "Ann", nick: "ann", text: "first", msgId: "a1", userId: "ann" },
    { displayName: "Bob", nick: "bob", text: "second", msgId: "b1", userId: "bob" },
    { displayName: "Cid", nick: "cid", text: "third", msgId: "c1", userId: "cid" },
  ];
  const look = (root: ParentNode, prefix: "obs-chat" | "se") =>
    Array.from(root.querySelectorAll(prefix === "se" ? ".se-message" : ".obs-chat-message"),
      (row) => [comboRow(row, prefix).name, row.classList.contains(`${prefix}-leaving`)]);
  // Ann at 0 s, Bob at 1 s; Ann's exit starts at 5 s (600 ms); Cid at 5.1 s pushes Ann out of view; Cid is banned at
  // 5.15 s, so Ann comes back into view while her exit is still running.
  const realNow = Date.now;
  let now = realNow();
  Date.now = () => now;
  try {
    const page = obsPage(config);
    page.post("message", sent[0]!);
    now += 1000;
    page.post("message", sent[1]!);
    now += 4100;
    page.post("message", sent[2]!);
    assert.deepEqual(look(page.view.container, "obs-chat"), [["Bob", false], ["Cid", false]]);
    now += 50;
    page.post("delete-messages", { userId: "cid" });
    assert.deepEqual(look(page.view.container, "obs-chat"), [["Ann", true], ["Bob", false]], "the OBS page shows Ann leaving");
  } finally {
    Date.now = realNow;
    cleanup();
  }
  const native = nativeWidget(config, fakeFetch({}).fetcher);
  try {
    const doc = native.dom.window.document;
    native.send(sent[0]!);
    native.advance(1000);
    native.send(sent[1]!);
    native.advance(4100);
    native.send(sent[2]!);
    assert.deepEqual(look(doc, "se"), [["Bob", false], ["Cid", false]]);
    native.advance(50);
    native.event("delete-messages", { userId: "cid" });
    assert.deepEqual(look(doc, "se"), [["Ann", true], ["Bob", false]], "the widget draws Ann leaving too, not coming in again");
    native.advance(450);
    assert.deepEqual(look(doc, "se"), [["Bob", false]], "she goes when her exit was due");
  } finally {
    native.dom.window.close();
  }
});

test("a repeat mark in an event text: no blank line under a repeated Cheer100 and the same random motion in both renderers", () => {
  const config = { ...DEFAULT_CAMERA_CHAT_CONFIG, maxMessages: 20, streamEvents: true, animateMessages: true, animationStyle: "random" as const };
  const cheers = [
    { displayName: "Bob", name: "bob", amount: 100, message: `Cheer100 ${MARK}` },
    { displayName: "Cid", name: "cid", amount: 100, message: "Cheer100 \u{E0000}" },
    ...Array.from({ length: 12 }, (_, index) => ({ displayName: `Ada${index}`, name: `ada${index}`, amount: 100, message: `Cheer100 nice ${index} ${MARK}` })),
  ];
  const look = (row: Element) => [
    row.querySelector(".chat-event-name")?.textContent ?? "",
    row.querySelector(".chat-event-text")?.textContent ?? null,
    /(?:obs|se)-chat-in-([a-z]+)/.exec(row.getAttribute("style") ?? "")?.[1] ?? "",
  ];
  const page = obsPage(config);
  for (const cheer of cheers) {
    act(() => {
      window.dispatchEvent(new window.MessageEvent("message", {
        source: window.parent,
        data: { source: "camera-chat-se", type: "event", payload: { listener: "cheer-latest", event: cheer } },
      }));
    });
  }
  const shown = Array.from(page.view.container.querySelectorAll("[data-event]"), look);
  assert.equal(shown.length, cheers.length);
  assert.deepEqual(shown.slice(0, 2).map((row) => row.slice(0, 2)), [["Bob", null], ["Cid", null]], "only the cheermote and the mark: no text line");
  assert.deepEqual(shown.slice(2).map((row) => row[1]), Array.from({ length: 12 }, (_, index) => `nice ${index}`));
  const native = nativeWidget(config, fakeFetch({}).fetcher);
  try {
    for (const cheer of cheers) native.event("cheer-latest", cheer);
    assert.deepEqual(Array.from(native.dom.window.document.querySelectorAll("[data-event]"), look), shown,
      "the same text lines and random motions in the widget");
  } finally {
    native.dom.window.close();
  }
});

test("a viewer's first message never joins a combo while its NEW highlight is on (both renderers)", async () => {
  for (const firstTimeHighlight of [true, false]) {
    const config = { ...DEFAULT_CAMERA_CHAT_CONFIG, maxMessages: 10, comboMessages: true, firstTimeHighlight };
    const sent = [
      say("f1", "Ada", "hi"),
      say("f2", "Bea", "hi", { tags: { "room-id": "123", "first-msg": "1" } }),
      say("f3", "Cid", "hi"),
    ];
    const { native, page, close } = await bothRenderers(config, sent);
    const look = (root: ParentNode, selector: string, prefix: "obs-chat" | "se") => Array.from(root.querySelectorAll(selector), (row) => [
      comboRow(row, prefix).name, comboRow(row, prefix).combo, row.getAttribute("data-first") === "1",
    ]);
    try {
      const shown = look(page.view.container, ".obs-chat-message", "obs-chat");
      assert.deepEqual(shown, firstTimeHighlight
        ? [["Ada", null, false], ["Bea", null, true], ["Cid", null, false]]
        : [["Ada", "×3", false]], `first-time highlight ${firstTimeHighlight}`);
      assert.deepEqual(look(native.dom.window.document, ".se-message", "se"), shown);
    } finally {
      close();
      cleanup();
    }
  }
});

test("StreamElements' own emotes count once per name: an emote after a wall of 100 is still drawn (both renderers)", async () => {
  const lulUrl = "https://static-cdn.jtvnw.net/emoticons/v2/425618/default/dark/1.0";
  const entries = [...Array.from({ length: 100 }, () => ({ name: "LUL", urls: { 1: lulUrl } })), { name: "Kappa", urls: { 1: KAPPA_URL } }];
  assert.deepEqual(chatEmotesFromEvent(entries).map((emote) => emote.name), ["LUL", "Kappa"]);
  const different = Array.from({ length: 120 }, (_, index) => ({ name: `E${index}`, urls: { 1: `https://static-cdn.jtvnw.net/emoticons/v2/${1000 + index}/default/dark/1.0` } }));
  assert.deepEqual(chatEmotesFromEvent(different).map((emote) => emote.name), different.slice(0, 100).map((emote) => emote.name),
    "at most 100 different emotes");

  const config = { ...DEFAULT_CAMERA_CHAT_CONFIG, maxMessages: 10 };
  const text = `${Array.from({ length: 100 }, () => "LUL").join(" ")} Kappa`;
  const manyText = different.map((emote) => emote.name).join(" ");
  const { native, page, close } = await bothRenderers(config, [
    { ...seMessage("lul"), text, emotes: entries },
    { ...seMessage("many"), userId: "u2", text: manyText, emotes: different },
  ]);
  try {
    const shown = pageRows(page);
    assert.equal(shown[0]!.emotes.length, 101);
    assert.equal(shown[0]!.emotes[100], `Kappa@${KAPPA_URL}`);
    assert.equal(shown[1]!.emotes.length, 100, "the 101st different emote stays a word");
    assert.match(shown[1]!.text, /E100 E101/);
    assert.deepEqual(widgetRows(native), shown);
  } finally {
    close();
  }
});

test("the channel box brings back only a possible channel name, not an address an older version cut short", () => {
  try {
    for (const [stored, shown] of [["https://twitch.tv/streame", ""], ["https://www.twitch.tv/shro", ""], ["Streamer", "Streamer"], ["  streamer ", "streamer"]] as const) {
      localStorage.setItem("tm_obs_camera_chat_channel", stored);
      const view = render(<ObsLab />);
      fireEvent.click(view.getByText("Camera + Chat Overlay"));
      act(() => { fireEvent.click(view.getByText(view.getByTestId("chat-setup-mode").querySelectorAll("button")[1]!.textContent!)); });
      assert.equal((view.getByTestId("chat-channel-login") as HTMLInputElement).value, shown, stored);
      cleanup();
    }
  } finally {
    localStorage.clear();
  }
});
