/**
 * Third-party emote lists read straight from the public APIs of 7TV, BetterTTV and FrankerFaceZ (no key; they answer
 * browser pages, the sandboxed StreamElements frame included).
 *
 * - The OBS page and the native StreamElements widget use the channel's 7TV list for two things StreamElements does not
 *   give: which emotes are "zero-width" (drawn on top of the emote before them: rain, hearts, a hat…) and unlisted 7TV
 *   emotes. Everything StreamElements does send keeps its image. stream-elements-widget.ts carries a copy of these rules.
 * - The configurator loads all three lists for a channel name, so the preview shows the streamer's own emotes.
 *
 * Images keep going through safeChatImageUrl, so only the known emote CDNs are ever used.
 */
import { BTTV_ZERO_WIDTH_IDS, type ChatEmote, safeChatImageUrl } from "./chat-message-format";

export const SEVENTV_GLOBAL_URL = "https://7tv.io/v3/emote-sets/global";
export const SEVENTV_GQL_URL = "https://7tv.io/v4/gql";
export const sevenTvUserUrl = (twitchId: string) => `https://7tv.io/v3/users/twitch/${encodeURIComponent(twitchId)}`;
export const ffzRoomUrl = (login: string) => `https://api.frankerfacez.com/v1/room/${encodeURIComponent(login)}`;
export const bttvUserUrl = (twitchId: string) => `https://api.betterttv.net/3/cached/users/twitch/${encodeURIComponent(twitchId)}`;

/** 7TV marks a zero-width emote on the set entry (flag 1) and on the emote itself (flag 256). */
export const SEVENTV_ZERO_WIDTH_ACTIVE = 1;
export const SEVENTV_ZERO_WIDTH_EMOTE = 256;
/** Upper bound of one list (a 7TV set holds at most 1000 emotes today). */
export const EMOTE_LIST_LIMIT = 2000;
/** The OBS page asks 7TV again after this long, so emotes added during a stream show up. */
export const SEVENTV_REFRESH_MS = 15 * 60 * 1000;
/** After a failed 7TV answer it asks again this soon; the emotes it already knows stay in use meanwhile. */
export const SEVENTV_RETRY_MS = 60 * 1000;
/** A request to 7TV, BTTV or FFZ that takes longer than this counts as failed. */
export const EMOTE_REQUEST_TIMEOUT_MS = 10 * 1000;

export const isTwitchId = (value: string) => /^\d{1,20}$/.test(value);
export const isTwitchLogin = (value: string) => /^[a-z0-9_]{1,25}$/i.test(value);

const record = (value: unknown): Record<string, unknown> | null =>
  value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
const text = (value: unknown, max = 100) => (typeof value === "string" ? value.slice(0, max) : "");
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
const httpsUrl = (value: unknown) => (typeof value === "string" && value.startsWith("//") ? `https:${value}` : value);

/** The usual file of a 7TV emote (64 px tall) and the large one for emotes drawn big (128 px). */
export const SEVENTV_FILES = ["2x.webp", "1x.webp", "2x.gif", "1x.gif"];
export const SEVENTV_LARGE_FILES = ["4x.webp", "4x.gif", "3x.webp", "3x.gif"];

/** Emotes of a 7TV emote set ({ emotes }) or a 7TV user ({ emote_set: { emotes } }). */
export function sevenTvEmotes(raw: unknown): ChatEmote[] {
  const root = record(raw);
  const set = record(root?.["emote_set"]) ?? root;
  return list(set?.["emotes"]).slice(0, EMOTE_LIST_LIMIT).flatMap((item): ChatEmote[] => {
    const entry = record(item);
    const data = record(entry?.["data"]);
    const host = record(data?.["host"]);
    const name = text(entry?.["name"]);
    const base = text(host?.["url"], 300);
    if (!name || !base) return [];
    const files = list(host?.["files"]).map((file) => text(record(file)?.["name"], 40));
    const file = SEVENTV_FILES.find((candidate) => files.includes(candidate)) ?? "2x.webp";
    const url = safeChatImageUrl(httpsUrl(`${base}/${file}`));
    if (!url) return [];
    const large = SEVENTV_LARGE_FILES.find((candidate) => files.includes(candidate));
    const url4 = large ? safeChatImageUrl(httpsUrl(`${base}/${large}`)) : "";
    const zeroWidth = (Number(entry?.["flags"]) & SEVENTV_ZERO_WIDTH_ACTIVE) !== 0
      || (Number(data?.["flags"]) & SEVENTV_ZERO_WIDTH_EMOTE) !== 0;
    return [{ name, url, ...(url4 ? { url4 } : {}), ...(zeroWidth ? { zeroWidth: true } : {}) }];
  });
}

/**
 * Emotes of an FFZ room or set ({ sets: { id: { emoticons } } }); the animated files when there are some (as on
 * stream); hidden emotes and effect modifiers stay out.
 */
export function ffzEmotes(raw: unknown): ChatEmote[] {
  const sets = record(record(raw)?.["sets"]);
  if (!sets) return [];
  const usual = (sizes: Record<string, unknown> | null) => safeChatImageUrl(httpsUrl(sizes?.["2"] ?? sizes?.["1"] ?? sizes?.["4"]));
  return Object.values(sets).flatMap((set) => list(record(set)?.["emoticons"])).slice(0, EMOTE_LIST_LIMIT).flatMap((item): ChatEmote[] => {
    const emote = record(item);
    if (!emote || emote["hidden"] === true || emote["modifier"] === true) return [];
    const animated = record(emote["animated"]);
    const sizes = usual(animated) ? animated : record(emote["urls"]);
    const name = text(emote["name"]);
    const url = usual(sizes);
    const url4 = safeChatImageUrl(httpsUrl(sizes?.["4"]));
    return name && url ? [{ name, url, ...(url4 && url4 !== url ? { url4 } : {}) }] : [];
  });
}

/**
 * Emotes of a BTTV channel ({ channelEmotes, sharedEmotes }) or of the global list (an array). BTTV's overlay emotes
 * are marked zero-width; its modifiers (w! h! v!… in the global list) are not emotes and stay out.
 */
export function bttvEmotes(raw: unknown): ChatEmote[] {
  const root = record(raw);
  const items = Array.isArray(raw) ? raw : [...list(root?.["channelEmotes"]), ...list(root?.["sharedEmotes"])];
  return items.slice(0, EMOTE_LIST_LIMIT).flatMap((item): ChatEmote[] => {
    const emote = record(item);
    const id = text(emote?.["id"], 40);
    const name = text(emote?.["code"]);
    if (!name || !/^[a-f0-9]{24}$/i.test(id) || emote?.["modifier"] === true) return [];
    const url = safeChatImageUrl(`https://cdn.betterttv.net/emote/${id}/2x`);
    const url4 = safeChatImageUrl(`https://cdn.betterttv.net/emote/${id}/3x`);
    if (!url) return [];
    return [{ name, url, ...(url4 ? { url4 } : {}), ...(BTTV_ZERO_WIDTH_IDS.includes(id.toLowerCase()) ? { zeroWidth: true } : {}) }];
  });
}

/** One list; the first list that has a name wins it (channel emotes before global ones). */
export function mergeEmotes(...lists: ReadonlyArray<readonly ChatEmote[]>): ChatEmote[] {
  const seen = new Set<string>();
  const merged: ChatEmote[] = [];
  for (const emotes of lists) {
    for (const emote of emotes) {
      if (seen.has(emote.name)) continue;
      seen.add(emote.name);
      merged.push(emote);
    }
  }
  return merged;
}

/**
 * The message's emotes with 7TV knowledge added: emotes 7TV draws on top of the previous one are marked, and 7TV emotes
 * StreamElements left out (unlisted ones) are added for words of this message only. Sent emotes keep their image.
 */
export function withSevenTvEmotes(
  emotes: readonly ChatEmote[],
  message: string,
  sevenTv: ReadonlyMap<string, ChatEmote> | null,
): ChatEmote[] {
  if (!sevenTv?.size) return [...emotes];
  const known = new Set<string>();
  const result = emotes.map((emote) => {
    known.add(emote.name);
    return sevenTv.get(emote.name)?.zeroWidth && !emote.zeroWidth ? { ...emote, zeroWidth: true } : emote;
  });
  // At most 100 different emotes (a repeated emote counts once), as in the widget.
  for (const word of message.split(/\s+/)) {
    if (!word || known.has(word) || known.size >= 100) continue;
    const extra = sevenTv.get(word);
    if (!extra) continue;
    known.add(word);
    result.push(extra);
  }
  return result;
}

type Fetcher = (url: string, init?: RequestInit) => Promise<Response>;

/** A signal that aborts the request after ms (AbortSignal.timeout where there is one), and how to stop its clock. */
function timeoutSignal(ms: number): { signal?: AbortSignal; done: () => void } {
  if (typeof AbortSignal !== "undefined" && typeof AbortSignal.timeout === "function") return { signal: AbortSignal.timeout(ms), done: () => {} };
  if (typeof AbortController !== "function") return { done: () => {} };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  return { signal: controller.signal, done: () => clearTimeout(timer) };
}

/** JSON of a response; null for 404 (nothing there), undefined when the request failed or took too long. */
async function fetchJson(fetcher: Fetcher, url: string, init?: RequestInit): Promise<unknown> {
  const limit = timeoutSignal(EMOTE_REQUEST_TIMEOUT_MS);
  try {
    const response = await fetcher(url, limit.signal ? { ...init, signal: limit.signal } : init);
    if (response.status === 404) return null;
    return response.ok ? await response.json() : undefined;
  } catch {
    return undefined;
  } finally {
    limit.done();
  }
}

/** How long the first messages wait for the channel's first 7TV answer, so even they show zero-width emotes on top. */
export const SEVENTV_FIRST_WAIT_MS = 1500;

export type SevenTvCache = {
  /** The channel's 7TV emotes with the global ones, by name; null until the first answer for this channel. */
  get(roomId: string): ReadonlyMap<string, ChatEmote> | null;
  /** Resolves when the channel's first 7TV answer is in (at once when it already is), or after timeoutMs at the latest. */
  ready(roomId: string, timeoutMs: number): Promise<void>;
};

/**
 * One 7TV lookup per channel (Twitch room id from the message tags), asked again after SEVENTV_REFRESH_MS. A failed
 * answer never wipes what an earlier one gave (the channel's and the global list each keep their last good version)
 * and is asked again after SEVENTV_RETRY_MS; 404 for the channel means it has no 7TV account.
 */
export function createSevenTvCache(
  fetcher: Fetcher,
  now: () => number = () => Date.now(),
  wait: (ms: number) => Promise<void> = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
): SevenTvCache {
  let room = "";
  let nextAskAt = 0;
  let loading = false;
  let channel: ChatEmote[] | null = null;
  let global: ChatEmote[] | null = null;
  let emotes: Map<string, ChatEmote> | null = null;
  let waiters: Array<() => void> = [];
  function load(roomId: string) {
    loading = true;
    room = roomId;
    void Promise.all([fetchJson(fetcher, sevenTvUserUrl(roomId)), fetchJson(fetcher, SEVENTV_GLOBAL_URL)]).then(([user, globalSet]) => {
      if (room !== roomId) return;
      if (user !== undefined) channel = sevenTvEmotes(user);
      if (globalSet !== undefined) global = sevenTvEmotes(globalSet);
      emotes = new Map(mergeEmotes(channel ?? [], global ?? []).map((emote) => [emote.name, emote]));
      nextAskAt = now() + (user === undefined || globalSet === undefined ? SEVENTV_RETRY_MS : SEVENTV_REFRESH_MS);
      loading = false;
      const done = waiters;
      waiters = [];
      for (const resolve of done) resolve();
    });
  }
  const cache: SevenTvCache = {
    get(roomId) {
      if (!isTwitchId(roomId)) return null;
      if (roomId !== room) {
        emotes = null;
        channel = null;
        load(roomId);
      } else if (!loading && now() >= nextAskAt) {
        load(roomId);
      }
      return emotes;
    },
    ready(roomId, timeoutMs) {
      if (!isTwitchId(roomId) || cache.get(roomId)) return Promise.resolve();
      return new Promise<void>((resolve) => {
        let settled = false;
        const finish = () => {
          if (settled) return;
          settled = true;
          resolve();
        };
        waiters.push(finish);
        void wait(timeoutMs).then(finish);
      });
    },
  };
  return cache;
}

export type ChannelEmotes = {
  login: string;
  twitchId: string;
  /** Channel emotes (7TV, then BTTV, then FFZ) followed by the global 7TV set. */
  emotes: ChatEmote[];
  counts: { sevenTv: number; bttv: number; ffz: number };
  /** Services whose channel list did not come (no answer, an error or too slow): their count is not known. */
  failed: Array<"7TV" | "BTTV" | "FFZ">;
  /** The global 7TV set did not come: the preview has the channel's emotes only. */
  sevenTvGlobalFailed: boolean;
};

/**
 * 7TV finds its users by name (a streamer with 7TV emotes has a 7TV account), with the Twitch id of the connection:
 * "" when 7TV knows no such Twitch channel, undefined when the search did not answer properly.
 */
async function sevenTvTwitchId(fetcher: Fetcher, login: string): Promise<string | undefined> {
  const query = "query ($q: String!) { users { search(query: $q, page: 1, perPage: 10) { items { mainConnection { platform platformId platformUsername } } } } }";
  const result = await fetchJson(fetcher, SEVENTV_GQL_URL, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ query, variables: { q: login } }),
  });
  // A GraphQL error (a changed schema, a limit) answers 200 without data: that is a failed search, not "nobody".
  const data = record(record(result)?.["data"]);
  if (!data) return undefined;
  const items = list(record(record(data["users"])?.["search"])?.["items"]);
  for (const item of items) {
    const connection = record(record(item)?.["mainConnection"]);
    if (connection?.["platform"] !== "TWITCH" || text(connection["platformUsername"]).toLowerCase() !== login) continue;
    const id = String(connection["platformId"] ?? "");
    if (isTwitchId(id)) return id;
  }
  return "";
}

/** Twitch pages that are not channels: their address names no channel (twitch.tv/videos/123, twitch.tv/directory…). */
const TWITCH_PAGES = new Set([
  "directory", "downloads", "drops", "friends", "inventory", "jobs", "login", "messages", "p", "prime", "search",
  "settings", "signup", "store", "subscriptions", "team", "turbo", "videos", "wallet",
]);

/**
 * The channel name from what was typed or pasted: "name", "@name", "#name" (IRC), "twitch.tv/name" or an address of the
 * channel, its chat (popout, embed, moderator view) or its sub page. "" for an address of a Twitch page that is not a
 * channel.
 */
export function channelLoginFromInput(raw: string): string {
  const text = raw.trim();
  const path = text.replace(/^(?:https?:\/\/)?(?:www\.|m\.)?twitch\.tv\/(?:(?:popout|moderator|embed|subs)\/)?/i, "");
  const login = (path.replace(/^[@#]/, "").split(/[/?#]/)[0] ?? "").toLowerCase();
  return path !== text && TWITCH_PAGES.has(login) ? "" : login;
}

/**
 * All emotes of a Twitch channel for the preview. FrankerFaceZ knows most channels by name and gives the Twitch id;
 * 7TV finds the rest of its users. "invalid" when the text cannot be a Twitch channel (nobody is asked), "not-found"
 * when neither knows the name, "error" when they could not be asked; a list that did not come is named in "failed".
 */
export async function loadChannelEmotes(rawLogin: string, fetcher: Fetcher): Promise<ChannelEmotes | "invalid" | "not-found" | "error"> {
  const login = channelLoginFromInput(rawLogin);
  if (!isTwitchLogin(login)) return "invalid";
  const room = await fetchJson(fetcher, ffzRoomUrl(login));
  let twitchId = String(record(record(room)?.["room"])?.["twitch_id"] ?? "");
  if (!isTwitchId(twitchId)) {
    const found = await sevenTvTwitchId(fetcher, login);
    if (found === undefined) return "error";
    twitchId = found;
  }
  if (!isTwitchId(twitchId)) return room === undefined ? "error" : "not-found";
  const [sevenTvUser, bttvUser, sevenTvGlobal] = await Promise.all([
    fetchJson(fetcher, sevenTvUserUrl(twitchId)),
    fetchJson(fetcher, bttvUserUrl(twitchId)),
    fetchJson(fetcher, SEVENTV_GLOBAL_URL),
  ]);
  const sevenTv = sevenTvEmotes(sevenTvUser);
  const bttv = bttvEmotes(bttvUser);
  const ffz = ffzEmotes(room);
  const failed: ChannelEmotes["failed"] = [];
  if (sevenTvUser === undefined) failed.push("7TV");
  if (bttvUser === undefined) failed.push("BTTV");
  if (room === undefined) failed.push("FFZ");
  return {
    login,
    twitchId,
    emotes: mergeEmotes(sevenTv, bttv, ffz, sevenTvEmotes(sevenTvGlobal)),
    counts: { sevenTv: sevenTv.length, bttv: bttv.length, ffz: ffz.length },
    failed,
    sevenTvGlobalFailed: sevenTvGlobal === undefined,
  };
}
