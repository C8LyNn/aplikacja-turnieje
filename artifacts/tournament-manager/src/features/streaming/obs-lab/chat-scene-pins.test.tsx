// The scenes other than the nine Christmas looks stay exactly as they are. Each one is pinned by a sha256 of its markup
// and of its rules (messages at the bottom and at the top, light and dark text), so a change to any of them, or to the
// shared scene rules, shows here even when every other test still passes.
//
// The map is regenerated only on purpose, when an old scene is meant to change: print `sceneHash(id)` for each id and
// paste the new values. The nine Christmas looks are left out on purpose: they are still being tuned.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import { CHAT_SCENE_IDS, type ChatSceneId, chatSceneHtml, getChatSceneCss } from "./chat-scenes";
import { CHAT_PRESET_CATEGORIES } from "./chat-presets";

/** The Christmas looks: the holidays group without New Year's Eve (which is pinned like the other old scenes). */
const CHRISTMAS_LOOKS = CHAT_PRESET_CATEGORIES.holidays.filter((id) => id !== "newyear") as readonly string[];

/** Markup, then the rules for messages at the bottom, at the top, and at the bottom with dark text. */
const sceneHash = (scene: ChatSceneId) => createHash("sha256").update([
  chatSceneHtml({ scene }),
  getChatSceneCss({ scene, chatAnchor: "bottom" }, ".panel", ".row"),
  getChatSceneCss({ scene, chatAnchor: "top" }, ".panel", ".row"),
  getChatSceneCss({ scene, chatAnchor: "bottom", textColor: "#1f2937" }, ".panel", ".row"),
].join("\n")).digest("hex");

const PINS: Record<string, string> = {
  ocean: "022fc8184edbc6f8630c4aa5d70481740c98ab1c4e98f59a86ad5fdcc3c94db9",
  forest: "f1742d00c5eaf131b2dba887343a2a29003539fd6bfdd40c03858d113dabe89e",
  space: "79e75d51e121dd984eeafd5cc8781d6de9d49235ef58197498900ec0a3ee91f5",
  sunset: "af60ed592ae400c290b260efc4f3d6266081d6d5963a7a7077103a9b99cdd82e",
  autumn: "8e9204092d250ffdec08c4e5335b4756d0888893c8ce6b6a0ad042514e33df63",
  newyear: "05afa3e9faa00b8ed7be43f5aa07e89ca9ba2867c4b85feee1aed34df901ff92",
  easter: "116dbaa385534cd5d538e8508e25a90893d4e50658e5338b42657adfec64b2d6",
  summer: "5d27c208308bcebbed152dfff2e651d40c5ba3492936004b3b3c01a22dcf2065",
  fantasy: "c242ffcfc600a92578c35d9e79eea8dcd300aa6d3a7f2d39d42ad90940c6d8a1",
  steampunk: "f0f772d742a269d8a930dfcda64ab60df046f35bf26fbfe187b628583d22e8d8",
  dragon: "e407b606f36a526600dd8c936ccfa87987f38b8c990a7c8d801b105bf38def49",
  aurora: "21dac722071a64d693be01f9562586abbdc002e1705980240705a73327ccc4c6",
  candy: "571744a082d811d1e5134e5728b58a00d68d5f8443dde160a1ca8646cffcc3df",
  mint: "82862bb825aa7449b36f95cef14880507cc26cf332907e9ccc87ca12bc887d45",
  coffee: "c66f2633a7ca65d07879ce889ddedea9629d1a77e5fc07800fbfcf1a06b960e1",
  cyberpunk: "ec8a18aca19468bd483f672cd896f63d7065c5aa0ed801a598011bbef124c8e9",
  racing: "545158ba8c931ccf93074f30274f51273672e3b49b29751cbff3602777f6a370",
  newspaper: "ec2e047059fc372ac7fd59fc4756f12ee526faaa2f529bb1a75d913c11dfc5ef",
  halloween: "548a4368c39c31014cf8a47c969fc11e8531939bacef3a7a33b45dcb2228cf65",
  valentine: "191671767145af34b478e843d3bdde347b28b5a60b31501b0e9fa5bd428c4216",
  spring: "11909d645cb93077f0216fe8357b12d2823df271a5dd5683fc63291b954b72e3",
  carnival: "83be91b7afb12ec6c57ebb72749518373978064df9356d9de5a73af0b4d426df",
  sakura: "5bd937109d04ca9530181ffdc8d1ada04a7e8669cad3dbd74fa7f5364329cf69",
  desert: "6457d51e257ab35baef4db4262c16b197643fea98ba089d9539815aef86ee917",
  volcano: "50e1b8a02739aab46cebda58840430f8a1f55d76706a437041eb85631ba78217",
  jungle: "48fede1abb727719243973691e5fabab37067f5659e006dd0651c30b65a5c5f4",
  pirate: "871a27d77ebf8a408394a57c1a7f93e628dc6ec5c2cb56b6099fd2680c56ab32",
  samurai: "192b9d78b99c9eb16c495d0be4b3a62f7976c4e67e0ffdf6339b507b8eeabb1f",
  horror: "0bda5b507e9f6616c5d660eac0d28f370e46b1d07a71d237262bb8879a10ed1c",
  western: "8b1f79ae1cac9d354d4fe1155317d261b9692af3fde172554490bdb9f3d7a0eb",
  gothic: "075860648c2083e378c3e870a8e2e7b9dd6784abca0ada1e80a192f5f18ec505",
  princess: "992e4a4993287d82425d715db5965f0a7f4f5f0195070c04c56d4e2f7bb6223b",
  unicorn: "692adf985c0b24a22e573910fe85e8352b7c6e45f22294a01f39d03924d8bc55",
  cottoncandy: "630fecd78d9971a2f550b4445ba0f83f851752fe8a53753188bfa6ca34e76b2a",
  lilac: "a241b97b742cd39ebf5fc4c1eea38db3ec6c2a3474e3d265b4d193feb5d06e50",
  kawaii: "88be97274d2bae58271c26406308f54255149e4f8d33051c517f88ca3f036c6a",
  bubbles: "52140450997c71c0fe781b0464a7fa2e1d94e21f7a316703648e58670f1c06a8",
  pastelgoth: "eb1e83bd27a4258ababafb6709657b7e55ad89aa28b6e6a69d088f1f20524f17",
  y2k: "1b8c13b45fbaf7512fca4bca14d366857061cf4969930c77c1e291aa558cb225",
  peach: "857bf29089261d73e31b62d96f6aba2c00e3d41cce32913289894466d3de8f27",
  synthwave: "12c83b2b972d30441f2ee03c8cac188f8d34a7c4ee6a241da6acfe40fea7b1e6",
  vaporwave: "8906c640ea4f2f84d7692bb00ff276abbf742c691c44ad0a9773c817d1a8ebef",
  neontokyo: "58115b51ddc9288718763ca8dce83b78a8b9ad38b6d074290b495d37758be8a0",
  arcade: "72a4dfc00e56b1dee7312ed969d059a5b448a44653be1adab9bf395aef2712fd",
  retro: "15c8c9d65a26d85157b306781984cd3e02160b5f9967d88073e78dc6a5e9e133",
  music: "0663eca3d962d274640a8f53cb4814ddcdb39b9e5e9d415d513020a19041b43b",
  neonwaves: "1bd77e6b291148e92eb9e51add2de7129179c1e3e023f1a6571a764c85e30adf",
  esport: "9eb87eb485e972e45b3163edf8eb00dfaebb6aa6fa4db5416abdb235f5a2d3b6",
  fps: "33d0ed123b59ec2580545e8e1985247c1d8293beb661e57b06dcd83091d03601",
  noir: "c052f4e95069b04a0ed6026dfc0428cc4d8380674b6e73430fa03375068782c8",
  hologram: "4b78ecab083a37c64622738979b5df31d5664e839dddb46bfd76025deea9e706",
  memphis: "a1fac8317211f31c39fb3e5d88e5b8124d3cbb3ecacaf1b449eeec367e8b307b",
  lavalamp: "ad7923ac5a6193c335601c5edf3cfbf81a6d07a45e44fcb3feb59a0864b66d7e",
  gold: "1f2b2957aaedaf8d7f968d0ec8cedd130b881679bd8ed5b9e727d5732f3dde2c",
  chalkboard: "ea9644d07ebcd13d32fd1cb0c97808e72aa2a02a34212f1207ee2e6ff107c064",
  blueprint: "de481c78f6731990c8f392b0735a81da1b961bf8f22843a47c5ff442d452caeb",
  comic: "27743365b457714295407437de4217b85a6613212c70808c20fe973c02749961",
  corkboard: "2110698bb135063ac8b67476b537df10f4d1c0ee393556dade84d443cb86e937",
};

test("every scene but the Christmas looks is pinned", () => {
  for (const id of CHAT_SCENE_IDS) {
    if (id === "none") continue;
    assert.ok(CHRISTMAS_LOOKS.includes(id) !== (id in PINS), `${id}: either a Christmas look or pinned, not both`);
  }
  assert.deepEqual(Object.keys(PINS).filter((id) => !(CHAT_SCENE_IDS as readonly string[]).includes(id)), [], "no pin for a scene that is gone");
  assert.equal(CHRISTMAS_LOOKS.length, 9);
});

test("the old scenes are byte for byte the same (markup and rules, both anchors)", () => {
  for (const [id, hash] of Object.entries(PINS)) assert.equal(sceneHash(id as ChatSceneId), hash, `${id} changed`);
});
