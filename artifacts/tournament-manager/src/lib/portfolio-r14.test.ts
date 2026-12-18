// Portfolio R14–R16 (public/portfolio): project pages (R16: about, my scope, how it works, how I designed it, collapsed extras), each piece of evidence shown at most once,
// media allowlist, the compact hero and the forwards from old addresses.
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";

const portfolio = path.resolve(import.meta.dirname, "../../public/portfolio");
const read = (file: string) => readFileSync(path.join(portfolio, file), "utf8");
const json = <T>(file: string) => JSON.parse(read(file)) as T;

type Localized = { pl: string; en: string };
type Image = { file: string; fileEn?: string; role: string; kind: string; title: Localized; caption: Localized; alt: Localized; source: Localized; page: number };
type Media = { chapters?: ChapterSet; type: "video" | "image"; file: string; fileEn?: string; poster?: string; w: number; h: number; kind: string; caption: Localized };
type Commentary = { duration: number; notes: Array<Localized & { at: number; moment?: number }> };
type ChapterSet = Commentary & { mobileLens?: number; lenses?: Localized[]; title: Localized; source: Localized; initial?: number; shots: Array<{ details?: Array<{ x: number; y: number; zoom: number }>; at: number; x: number; y: number; zoom: number; label: Localized; caption: Localized }> };
type Trial = { caption: Localized; head: Record<"pl" | "en", string[]>; rows: Record<"pl" | "en", string[][]>; note: Localized };
type Decision = { primaryDocument?: string; attempts?: Array<{seconds:number;finished:boolean;kind:Localized;note:Localized}>; range?: {design:number[];panel:number[]}; verification?: Localized; rule?: { items: Array<{ id: string; name: Localized; action: Localized; note: Localized }>; refs: Array<Pick<Code, "url" | "label">> }; record?: Trial; refs?: Array<{ url: string; label: Localized }>; delivery?: Localized; id: string; aliases: string[]; state: string; stateNote: Localized | null; gap: Localized | null; title: Localized; problem: Localized; change: Localized; result: Localized; media: Array<Media & { role: string }>; see: Array<{ to: string; note?: Localized }> };
type Example = { id: string; title: Localized; goal: Localized; choice: Localized; result: Localized; media: Media | null; look: Localized | null; gap: Localized | null; seeDecision: string | null };
type Code = { url: string; label: Localized; where: Localized };
type Project = {
  role: Localized;
  discipline: Localized;
  process: { id: string; label: Localized; role: Localized };
  focus: Partial<Commentary> & { repository: Pick<Code, "url" | "label">; inputs?: { frames: number; fps: number; keys: number[][] }; id: string; file?: string; map?: { rows: string[]; markers: Record<string, [number, number]> }; shots?: { at: number; label: Localized; caption: Localized }[] };
  slug: string; label: string; tilePoster?: { file: string; alt: Localized }; featuredImage: string; images: Image[]; heroClip?: Media & { look?: Localized; source?: Localized; doc?: Media & { label: Localized } };
  entry: Array<{ label: Localized; text: Localized }>; proof?: { bounds?: number[][]; title: Localized; items: Array<Media & { role: string }>; look: Localized; source: Localized; seeDecision: string };
  card: { pl: string[]; en: string[] }; about: Array<{ label: Localized; text: Localized }>; sourceSummary: Localized;
  scope: { sharedRepo?: Pick<Code, "url" | "label">; lead: Localized; items: Localized[]; teamLabel: Localized | null; team: Localized | null; code?: Code[]; codeNote?: Localized };
  how?: { tabs: Localized[]; actor: "player" | "user"; lead: Localized | null; examples: Example[] };
  decisions: Decision[]; extras: Array<{ id: string; title: Localized; lead: Localized; media: Media[] }>;
  notShown: Array<{ file: string; fileEn?: string; poster?: string; reason: string }>;
  atlas?: { groups: Array<{ balls: Array<{ icon: string; media?: Media | null; seeDecision?: string }> }> };
};
const content = json<{ intro: Record<"pl" | "en", { title: string }>; projects: Project[] }>("data/portfolio-content.json");
const release = json<{ approvedImages: string[]; approvedMedia: string[] }>("data/media-release.json");

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [path.relative(portfolio, full).split(path.sep).join("/")];
  });
}
/* Everything a project page shows, in page order: the clip at the top, How it works, the decisions, the additional material, the atlas. */
const shown = (p: Project): Media[] => [...(p.heroClip ? [p.heroClip, ...(p.heroClip.doc ? [p.heroClip.doc] : [])] : []), ...(p.proof ? p.proof.items : []), ...(p.how ? p.how.examples.flatMap((x) => (x.media ? [x.media] : [])) : []), ...p.decisions.flatMap((d) => d.media), ...p.extras.flatMap((g) => g.media),
  ...(p.atlas ? p.atlas.groups.flatMap((g) => g.balls.flatMap((b) => (b.media ? [b.media] : []))) : [])];

test("R16 has the six projects in order, each complete in PL and EN", () => {
  assert.deepEqual(content.projects.map((p) => p.slug),
    ["warehousecoop", "cuckoo-clock", "roborougelike", "core-clash", "tournament-manager", "strona-portal"]);
  for (const p of content.projects) {
    for (const lang of ["pl", "en"] as const) {
      /* The introduction is a sentence. The role is a job title. */
      assert.equal(p.card[lang].length, 2, `${p.slug} ${lang} card`);
      const [intro, title] = p.card[lang];
      assert.ok(intro.length > 20 && /[.!?]$/.test(intro), p.slug);
      assert.ok(title.trim() && title.length <= 40, p.slug);
      assert.doesNotMatch(title, /[.;:!?]/, p.slug);
      assert.ok(p.sourceSummary[lang], `${p.slug} ${lang} sources`);
    }
    /* R16: About the project (what it is, what the player or user does, the goal and who it is for) expands the card;
       My scope lists what I was responsible for, apart from the team's result. */
    assert.ok(p.about.length >= 3 && p.about.length <= 4, `${p.slug} about`);
    for (const a of p.about) assert.ok(a.label.pl && a.label.en && a.text.pl && a.text.en, `${p.slug} about entry`);
    for (const lang of ["pl", "en"] as const) {
      for (const a of p.about) assert.ok(!p.card[lang].includes(a.text[lang]), `${p.slug} ${lang}: about repeats the card`);
    }
    assert.ok(p.scope.lead.pl && p.scope.lead.en, `${p.slug} scope lead`);
    assert.ok(p.scope.items.length >= 3 && p.scope.items.length <= 6, `${p.slug} scope items`);
    for (const i of p.scope.items) assert.ok(i.pl && i.en, `${p.slug} scope item`);
    assert.ok(p.scope.team === null || (p.scope.team.pl && p.scope.team.en), `${p.slug} team`);
    /* How it works: 2–3 moments from the player's or user's side, each with one item and where to look, or the missing material named. */
    assert.ok(p.how && p.how.examples.length >= 2 && p.how.examples.length <= 3, `${p.slug} how it works`);
    const ids = new Set(p.decisions.map((d) => d.id));
    const how = new Set(p.how!.examples.map((x) => `how:${x.id}`));
    for (const x of p.how!.examples) {
      for (const field of [x.title, x.goal, x.choice, x.result]) assert.ok(field.pl && field.en, `${p.slug} how ${x.id}`);
      assert.ok(x.media ? x.look && x.look.pl && x.look.en && x.media.w > 0 && x.media.h > 0 : x.gap && x.gap.pl && x.gap.en, `${p.slug} how ${x.id}: media with where to look, or the gap`);
      assert.ok(x.seeDecision === null || ids.has(x.seeDecision), `${p.slug} how ${x.id} -> ${x.seeDecision}`);
    }
    assert.ok(p.decisions.length >= 5, `${p.slug} decisions`);
    for (const d of p.decisions) {
      for (const field of [d.title, d.problem, d.change, d.result]) assert.ok(field.pl && field.en, `${p.slug} ${d.id}`);
      assert.ok(["built", "test", "design"].includes(d.state), `${p.slug} ${d.id} state`);
      for (const key of ["status", "badge", "tag", "shows"]) assert.ok(!(key in d), `${p.slug} ${d.id} still has ${key}`);
      /* Material shown elsewhere on the page is linked, not repeated; a decision without material names the gap. */
      assert.ok(d.media.length >= 1 || d.see.length >= 1 || d.gap, `${p.slug} ${d.id} media`);
      for (const m of d.media) {
        assert.ok(["before", "pair", "plan", "after"].includes(m.role), `${p.slug} ${d.id} ${m.file} role`);
        assert.ok(m.caption.pl && m.caption.en && m.w > 0 && m.h > 0, `${p.slug} ${m.file}`);
      }
      for (const s of d.see) assert.ok(s.to === "top" || (s.to === "focus" && !!p.focus) || (s.to === "proof" && !!p.proof) || ids.has(s.to) || how.has(s.to) || (s.to.startsWith("extras:") && p.extras.some((g) => `extras:${g.id}` === s.to)), `${p.slug} ${d.id} -> ${s.to}`);
    }
    for (const i of p.images) {
      for (const field of [i.alt, i.title, i.caption, i.source]) assert.ok(field.pl && field.en, `${p.slug} ${i.file}`);
    }
    /* The R13 sections that repeated the same material are gone from the data. */
    for (const key of ["cases", "clips", "basics", "showcase", "changes", "changesLead", "caseTitle", "intro", "contribution"]) assert.ok(!(key in p), `${p.slug} still has ${key}`);
  }
  assert.equal(content.intro.pl.title, "Game Designer / Systems Designer");
  assert.equal(content.intro.en.title, "Game Designer / Systems Designer");
});

test("each piece of evidence is shown at most once on its project page; a hidden file says why", () => {
  for (const p of content.projects) {
    const files = shown(p).map((m) => m.file);
    const twice = files.filter((f, i) => files.indexOf(f) !== i);
    assert.deepEqual(twice, [], `${p.slug} shows twice: ${twice.join(", ")}`);
    /* A clip's poster is not a separate piece of evidence. */
    const posters = new Set(shown(p).flatMap((m) => (m.poster ? [m.poster] : [])));
    assert.deepEqual(files.filter((f) => posters.has(f)), [], `${p.slug}: a poster is also shown as a frame`);
    for (const h of p.notShown) {
      assert.ok(h.reason.length > 10, `${p.slug} ${h.file} has no reason`);
      assert.ok(!files.includes(h.file), `${p.slug} ${h.file} is hidden and shown`);
    }
    /* An atlas ball whose clip is at a decision links there instead. */
    for (const b of p.atlas ? p.atlas.groups.flatMap((g) => g.balls) : []) {
      if (b.seeDecision) assert.ok(p.decisions.some((d) => d.id === b.seeDecision), `${p.slug} atlas -> ${b.seeDecision}`);
    }
  }
});

test("only allowlisted files are published, each one shown or hidden with a reason; nothing private or embedded ships", () => {
  const files = walk(portfolio);
  const allShown = content.projects.flatMap(shown);
  const hidden = content.projects.flatMap((p) => p.notShown);
  const hiddenFiles = new Set(hidden.map((h) => h.file));
  /* Every approved file is accounted for: shown on a page, a card picture, an atlas icon, the English twin of a shown
     or hidden diagram, or hidden with a reason (files are not deleted, only not shown twice). */
  const english = new Map(content.projects.flatMap((p) => [...p.images, ...shown(p), ...p.notShown].flatMap((m) => (m.fileEn ? [[m.fileEn, m.file] as const] : []))));
  const icons = content.projects.flatMap((p) => (p.atlas ? p.atlas.groups.flatMap((g) => g.balls.map((b) => b.icon)) : []));
  const shownFiles = new Set(allShown.map((m) => m.file));
  const accounted = (f: string) => shownFiles.has(f) || hiddenFiles.has(f) || icons.includes(f) || content.projects.some((p) => p.featuredImage === f)
    || (english.has(f) && (shownFiles.has(english.get(f)!) || hiddenFiles.has(english.get(f)!)));
  for (const approved of release.approvedImages) {
    assert.ok(accounted(approved), `${approved} is approved but neither shown nor hidden with a reason`);
    assert.ok(existsSync(path.join(portfolio, "assets", approved)), `${approved} is approved but missing`);
  }
  for (const m of allShown) {
    assert.ok((m.type === "video" ? release.approvedMedia : release.approvedImages).includes(m.file), `${m.file} is shown but not approved`);
  }
  const publicAssets = files.filter((f) => f.startsWith("assets/") && !["assets/cv-jakub-powierski.pdf", "assets/favicon.svg"].includes(f));
  for (const asset of publicAssets) {
    assert.ok(release.approvedImages.includes(asset.slice("assets/".length)), `${asset} is public but not in media-release.json`);
  }
  const clips = new Set([...allShown.filter((m) => m.type === "video").flatMap((m) => [m.file, m.poster ?? ""]),
    ...hidden.filter((h) => h.file.endsWith(".mp4")).flatMap((h) => [h.file, h.poster ?? ""])]);
  assert.deepEqual([...release.approvedMedia].sort(), [...clips].sort());
  assert.deepEqual(files.filter((f) => f.startsWith("media/")).map((f) => f.slice("media/".length)).sort(), [...clips].sort());
  // Internship frames belong to a third party and stay out until it agrees.
  assert.ok(![...release.approvedImages, ...files].some((f) => f.includes("internship")));
  assert.deepEqual(files.filter((f) => f.endsWith(".pdf")), ["assets/cv-jakub-powierski.pdf"]);
  assert.ok(!files.some((f) => /^(sources|docs|incoming|tools)\//.test(f) || /Podglad|Jeden_Plik|__author/i.test(f)), files.join(", "));
  for (const file of ["app.js", "styles.css", "index.html", "data/portfolio-content.json"]) {
    assert.doesNotMatch(read(file), /data:image\/|;base64,/, `${file} embeds media`);
  }
});

test("the opening stays compact: H1 at most 44px, 31px on phones, no slogan hero", () => {
  const css = read("styles.css");
  const sizes = [...css.matchAll(/\.hero h1 \{[^}]*font-size: ([^;]+);/g)].map((m) => m[1]);
  assert.ok(sizes.length >= 3, sizes.join());
  for (const size of sizes) {
    const pixels = [...size.matchAll(/(\d+(?:\.\d+)?)px/g)].map((m) => Number(m[1]));
    assert.ok(pixels.length && Math.max(...pixels) <= 44, size);
  }
  assert.match(css, /\.hero h1 \{ font-size: 31px;/);
  assert.doesNotMatch(css + read("app.js"), /75px|large-number|hero-meta/);
});

test("old portfolio addresses still land on the project, or on the decision that now holds that material", () => {
  const slugs = new Set(content.projects.map((p) => p.slug));
  const stubs = walk(portfolio).filter((f) => f.endsWith(".html") && f !== "index.html");
  assert.equal(stubs.length, 18);
  for (const stub of stubs) {
    const target = /location\.replace\("\/portfolio\/#\/pl\/([a-z-]*)(?:\/([a-z0-9-]+))?"\)/.exec(read(stub));
    assert.ok(target, `${stub} has no redirect`);
    assert.ok(target[1] === "" || slugs.has(target[1]), `${stub} -> ${target[1]}`);
    if (target[2]) {
      const p = content.projects.find((x) => x.slug === target[1]);
      assert.ok(p && p.decisions.some((d) => d.id === target[2] || d.aliases.includes(target[2])), `${stub} -> ${target[1]}/${target[2]}`);
    }
  }
  /* An old id belongs to one decision only. */
  for (const p of content.projects) {
    const all = p.decisions.flatMap((d) => [d.id, ...d.aliases.filter((a) => a !== d.id)]);
    assert.deepEqual(all.filter((a, i) => all.indexOf(a) !== i), [], `${p.slug} ids used twice`);
  }
  assert.match(read("projects/animated-effects.html"), /#\/pl\/strona-portal\/change-effects"/);
  assert.match(read("projects/core-clash.html"), /#\/pl\/core-clash"/);
  assert.match(read("projects/warehouse-coop.html"), /#\/pl\/warehousecoop"/);
});

test("R17: every page opens with what it is and my part; Core Clash shows its before/after pair right under them; code links are visible under My scope", () => {
  for (const p of content.projects) {
    /* Short lines under the title: what it is and the goal, my part, and (R18) what the team or the AI tools did. */
    assert.equal(p.entry && p.entry.length, 3, `${p.slug} entry`);
    assert.ok(["Zespół", "Narzędzia AI"].includes(p.entry[2].label.pl) && ["The team", "AI tools"].includes(p.entry[2].label.en), `${p.slug} third entry line`);
    for (const x of p.entry) {
      for (const lang of ["pl", "en"] as const) {
        assert.ok(x.label[lang] && x.text[lang], `${p.slug} entry ${lang}`);
        assert.ok(x.text[lang].length <= 260, `${p.slug} entry ${lang} too long: ${x.text[lang].length}`);
        assert.ok(!p.card[lang].includes(x.text[lang]), `${p.slug} entry repeats the card`);
        assert.ok(!p.about.some((a) => a.text[lang] === x.text[lang]), `${p.slug} entry repeats About`);
      }
    }
    assert.deepEqual(p.entry[1].label, { pl: "Mój udział", en: "My part" }, `${p.slug} second entry line`);
    /* Code links: permalinks into the shared public repository, or the team repositories named by the owner. A link is not proof of
       authorship; the page says so under every list, and a team repository says whose it is. */
    const code = p.scope.code ?? [];
    assert.ok(code.length >= 1, `${p.slug} code links`);
    if (["warehousecoop", "cuckoo-clock"].includes(p.slug)) assert.ok(p.scope.codeNote && /zespo/.test(p.scope.codeNote.pl) && /team/.test(p.scope.codeNote.en), `${p.slug}: the repository is the team's`);
    for (const c of code) {
      assert.ok(c.label.pl && c.label.en && c.where.pl && c.where.en, `${p.slug} code label`);
      if (p.slug === "roborougelike") assert.equal(c.url, "https://github.com/C8LyNn/RoboRougelike");
      else assert.match(c.url, /^https:\/\/(gitlab\.com\/warehouse_coop\/warehouse_coop\/-\/tree\/Develop|gitlab\.com\/wokun\/Cuckoo-clock-unityport|github\.com\/C8LyNn\/aplikacja-turnieje\/(tree|blob)\/[0-9a-f]{40}\/[\w./-]+)$/, `${p.slug} ${c.url}`);
    }
  }
  assert.equal(content.projects.find((p) => p.slug === "warehousecoop")!.scope.code![0].url, "https://gitlab.com/warehouse_coop/warehouse_coop/-/tree/Develop");
  assert.equal(content.projects.find((p) => p.slug === "cuckoo-clock")!.scope.code![0].url, "https://gitlab.com/wokun/Cuckoo-clock-unityport");
  /* Core Clash: the phone before/after pair of the same moment, same size, one line of where to look; the decision links to it. */
  const cc = content.projects.find((p) => p.slug === "core-clash")!;
  assert.ok(cc.proof, "core-clash proof");
  assert.deepEqual(cc.proof.items.map((m) => m.role), ["before", "after"]);
  assert.equal(cc.proof.items[0].w, cc.proof.items[1].w);
  assert.equal(cc.proof.items[0].h, cc.proof.items[1].h);
  assert.ok(cc.proof.look.pl && cc.proof.look.en && cc.proof.source.pl && cc.proof.source.en);
  assert.ok(cc.decisions.some((d) => d.id === cc.proof!.seeDecision && d.see.some((s) => s.to === "proof")), "the screen decision links to the pair");
  for (const p of content.projects.filter((x) => x.slug !== "core-clash")) assert.ok(!p.proof, `${p.slug}: no forced before/after`);
  /* Bot-versus-bot numbers are labelled as simulations. */
  const balance = cc.decisions.find((d) => d.id === "balance")!;
  assert.match(balance.title.pl + balance.stateNote!.pl, /symulac/);
  assert.match(balance.title.en + balance.stateNote!.en, /simulation/);
  const app = read("app.js");
  assert.match(app, /target="_blank" rel="noopener noreferrer"/);
  assert.match(app, /Link pokazuje tylko, gdzie leży kod, a nie kto go napisał./);
  assert.match(app, /A link only shows where the code is, not who wrote it./);
  /* Recordings where a script plays against the computer say so; their scores are not matches with a player. */
  assert.match(cc.heroClip!.caption.pl, /^Symulowany mecz/);
  assert.match(cc.heroClip!.caption.en, /^A simulated match/);
});

test("R18: the tile says in one sentence what the project is, plus my role; the first material says where to look, with clip times", () => {
  for (const p of content.projects) {
    for (const lang of ["pl", "en"] as const) {
      assert.equal(p.card[lang][0].split(/[.!?](?:\s|$)/).filter(Boolean).length, 1, `${p.slug} ${lang}: the tile is one sentence`);
      assert.match(p.card[lang][1], /Designer|Projektant/, p.slug);
      assert.ok(p.entry[0].text[lang].length <= 230 && p.entry[1].text[lang].length <= 200 && p.entry[2].text[lang].length <= 120, `${p.slug} ${lang}: entry lines stay short`);
    }
    const look = p.proof ? p.proof.look : p.heroClip!.look;
    assert.ok(look && look.pl && look.en, `${p.slug}: where to look`);
    if (!p.proof) {
      assert.match(look!.pl, /\b0:\d\d\b/, `${p.slug}: where to look names a moment of the clip`);
      assert.ok(p.heroClip!.source && p.heroClip!.source.pl && p.heroClip!.source.en, `${p.slug}: where the clip comes from`);
    }
  }
  /* WarehouseCoop and Cuckoo Clock: an original team document under the first clip (GDD page, the slide with my changes). */
  assert.equal(content.projects.find((p) => p.slug === "warehousecoop")!.heroClip!.doc!.file, "wh-gdd21-gates.webp");
  assert.equal(content.projects.find((p) => p.slug === "cuckoo-clock")!.heroClip!.doc!.file, "ck-doc-contribution.webp");
});

test("R19: every shortcut has one source, a matching first decision and bilingual frame cues", () => {
  for (const p of content.projects) {
    const { focus: f } = p;
    assert.equal(p.decisions[0].id, f.id);
    if (f.file) {
      assert.equal(shown(p).filter((m) => m.file === f.file).length, 1, p.slug);
      assert.ok(f.shots && f.shots.length >= 2);
      for (const frame of f.shots) {
        assert.ok(frame.at >= 0);
        for (const lang of ["pl", "en"] as const) assert.ok(frame.label[lang] && frame.caption[lang]);
      }
    } else assert.ok(f.map || p.proof);
  }
  const level = content.projects[1].focus.map!;
  assert.equal(level.rows.length, 82);
  assert.ok(level.rows.every((row) => /^[01]{62}$/.test(row)));
  assert.equal(level.rows.join("").split("1").length - 1, 1771);
  for (const [x, y] of Object.values(level.markers)) assert.equal(level.rows[Math.floor(y)][Math.floor(x)], "0");
  assert.equal(content.projects[2].decisions[0].state, "test");
  assert.equal(content.projects[0].decisions[0].state, "design");
});

test("R20: one direct path per project to bilingual evidence, with valid chapters and paired data", () => {
  for (const p of content.projects) {
    const study = p.decisions.find((x) => x.id === p.process.id);
    assert.ok(study && study.id !== p.focus.id, p.slug);
    const clips = study.media.filter((m) => m.chapters);
    assert.ok(clips.length <= 1);
    assert.ok(study.record || clips.length || study.refs?.length);
    for (const lang of ["pl", "en"] as const) {
      assert.ok(p.process.label[lang]);
      if (study.delivery) assert.ok(study.delivery[lang]);
      for (const r of study.refs || []) assert.ok(r.label[lang] && /^https:\/\/(github|gitlab)\.com\//.test(r.url));
      if (study.record) {
        const { caption, head, rows, note } = study.record;
        assert.ok(caption[lang] && note[lang]);
        assert.equal(rows.en.length, rows.pl.length);
        for (const row of rows[lang]) assert.equal(row.length, head[lang].length);
      }
      for (const m of clips) {
        const f = m.chapters!;
        assert.ok(m.type === "video" && f.source[lang] && f.title[lang] && f.shots[f.initial ?? 0]);
        for (const [i, shot] of f.shots.entries()) {
          assert.ok(shot.label[lang] && shot.caption[lang] && shot.at > (f.shots[i-1]?.at ?? -1));
          for (const pos of [shot.x, shot.y]) assert.ok(Math.abs(50 - pos) <= 50 - 50 / shot.zoom + 0.01, m.file);
        }
      }
    }
  }
});

test("R20: default, legacy and new preferences each have a palette and an accessible picker", () => {
  const page = read("index.html"), script = read("app.js"), css = read("styles.css");
  for (const id of ["orbit", "studio", "light", "dark", "arcade", "grove"]) {
    assert.ok(page.includes("'" + id + "'"));
    assert.ok(script.includes(id + ":"));
    if (id !== "light") assert.ok(css.includes('[data-theme="' + id + '"]'));
  }
  assert.ok(page.includes('aria-controls="theme-list"') && page.includes('id="theme-list"'));
});

test("R20: playtest sources and the presentation lab stay distinct from their independent clips", () => {
  const robo = content.projects.find(p => p.slug === "roborougelike")!;
  const camera = robo.decisions.find(x => x.id === "playtest")!;
  assert.equal(camera.state, "test");
  assert.deepEqual(camera.record!.rows.pl[1].slice(1), ["42", "5"]);
  const portal = content.projects.find(p => p.slug === "strona-portal")!;
  const draws = portal.decisions.find(x => x.id === "draws")!;
  assert.deepEqual(draws.media.map(m => m.file), ["sp-lab.mp4"]);
  assert.ok(draws.see.some(s => s.to === "extras:prototypes"));
  const chapter = draws.media[0].chapters!;
  assert.equal(chapter.lenses?.length, 3);
  for (const shot of chapter.shots) {
    assert.equal(shot.details?.length, 2);
    for (const {x, y, zoom} of shot.details!) {
      for (const pos of [x, y]) assert.ok(Math.abs(50 - pos) <= 50 - 50 / zoom);
    }
  }
});

test("R21: each project leads to the right public source and states its author's contribution", () => {
  for (const p of content.projects) {
    const study = p.decisions.find(x => x.id === p.process.id)!;
    const refs = [p.focus.repository, ...(study.refs ?? []), ...(p.decisions[0].rule?.refs ?? [])];
    if (["core-clash","tournament-manager","strona-portal"].includes(p.slug)) {
      assert.equal(p.scope.sharedRepo?.url, "https://github.com/C8LyNn/aplikacja-turnieje");
    }
    for (const ref of refs) {
      const url = new URL(ref.url);
      const team = ["cuckoo-clock","warehousecoop"].includes(p.slug);
      assert.equal(url.origin, team ? "https://gitlab.com" : "https://github.com");
      const expected = p.slug === "cuckoo-clock" ? "/wokun/Cuckoo-clock-unityport/" :
        p.slug === "warehousecoop" ? "/warehouse_coop/warehouse_coop/" :
        p.slug === "roborougelike" ? "/C8LyNn/RoboRougelike" : "/C8LyNn/aplikacja-turnieje/";
      assert.ok(url.pathname.startsWith(expected));
      assert.ok(ref.label.en && ref.label.pl);
    }
    assert.ok(p.process.role.pl && p.process.role.en);
    if (["tournament-manager","strona-portal"].includes(p.slug)) {
      assert.ok(study.verification?.en && study.verification.pl);
      assert.ok(study.refs?.some(ref => ref.url.includes(".test.tsx#L")));
    }
  }
  const rule = content.projects.find(p => p.slug === "warehousecoop")!.decisions[0].rule!;
  assert.deepEqual(rule.items.map(r => r.id), ["External","Internal","UnreadableCode"]);
  for (const r of rule.items) for (const field of [r.name, r.action, r.note]) assert.ok(field.en && field.pl);
});

test("R21: trace spans the comparison, board dimensions refer to the unscaled originals", () => {
  const robo = content.projects.find(p => p.slug === "roborougelike")!;
  assert.match(robo.scope.codeNote!.pl, /lokaln/);
  assert.match(robo.scope.codeNote!.en, /local/);
  const { fps, frames, keys } = robo.focus.inputs!;
  assert.equal(fps, 50);
  assert.equal(frames / fps, 20);
  assert.deepEqual(keys[0], [0,0,0]);
  for (const [i,[start,gas,steering]] of keys.entries()) {
    assert.ok(start > (keys[i-1]?.[0] ?? -1) && start < frames);
    assert.ok(Math.max(Math.abs(gas), Math.abs(steering)) <= 1);
  }
  assert.deepEqual(keys.filter(([start]) => start <= 12 * fps).at(-1), [514,0.6,0]);
  assert.deepEqual(keys.find(([start]) => start === 601), [601,-0.85,0]);
  const proof = content.projects.find(p => p.slug === "core-clash")!.proof!;
  assert.deepEqual(proof.bounds!.map(([x,y,w,h], i) => {
    const img = proof.items[i];
    assert.ok(x >= 0 && y >= 0 && w+x <= img.w && h+y <= img.h);
    return Math.round(100 * w * h / (img.w * img.h));
  }), [39,79]);
});

test("R22: all source examples remain reachable and every study leads the decision list", () => {
  const script = read("app.js");
  assert.ok(script.includes("readingOrder(p)") && script.includes("revealScene(target)"));
  for (const p of content.projects) {
    const count = p.how!.examples.length + Number(!!p.heroClip && p.heroClip.file !== p.focus.file);
    assert.equal(p.how!.tabs.length, count, p.slug);
    assert.equal(p.decisions.filter(x => x.id === p.process.id).length, 1);
    for (const lang of ["pl","en"] as const) {
      assert.ok(p.discipline[lang] && p.how!.tabs.every(tab => tab[lang]));
      assert.equal(new Set(p.how!.tabs.map(tab => tab[lang])).size, count);
    }
  }
});

test("R22: the shift controls and completed level attempts keep independent source boundaries", () => {
  const [office,clock] = content.projects;
  const team = office.decisions.find(x => x.id === "team")!;
  assert.deepEqual(team.range?.design, [-2,5]);
  assert.deepEqual(team.range?.panel, [-2,-1,0,1,2]);
  assert.equal(team.media.filter(m => m.file === "wh-gdd28-difficulty.webp").length, 1);
  assert.ok(team.media.some(m => m.file === "wh-shift.mp4" && m.chapters));
  const attempts = clock.decisions.find(x => x.id === "tests")!.attempts!;
  assert.deepEqual(attempts.map(r => [r.seconds,r.finished]), [[720,false],[152,true],[131,true]]);
  assert.ok(attempts.every(r => r.kind.pl && r.kind.en && r.note.pl && r.note.en));
  const markers = clock.focus.map!.markers;
  assert.ok(["Door","Lever","Lever (1)","Player","Key"].every(k => !!markers[k]));
});

test("R22: comparison links open an original and all frame details are available at every stop", () => {
  const sources: string[] = [];
  for (const p of content.projects) {
    const d = p.decisions.find(x => x.id === p.process.id)!;
    if (d.primaryDocument) {
      const file = d.primaryDocument;
      assert.equal(d.media.filter(m => m.type === "image" && m.file === file).length, 1);
      sources.push(file);
    }
    for (const m of d.media) {
      const f = m.chapters;
      if (!f?.lenses) continue;
      assert.ok((f.mobileLens || 0) < f.lenses.length);
      for (const shot of f.shots) {
        assert.equal(shot.details?.length, f.lenses.length - 1);
        for (const view of shot.details!) {
          assert.ok(view.zoom > 1 && view.x >= 0 && view.y >= 0 && view.x <= 100 && view.y <= 100);
        }
      }
    }
  }
  assert.deepEqual(sources, ["wh-gdd28-difficulty.webp","ck-level1-runs.webp"]);
});

test("R22: each overview tile links only to the project introduction", () => {
  const app = read("app.js");
  const start = app.indexOf("function renderCards(");
  const cards = app.slice(start, app.indexOf("\n  function ", start + 1));
  assert.equal(cards.match(/<a\s/g)?.length, 1);
  assert.ok(cards.includes('href="${url(lang, p.slug)}"'));
  assert.doesNotMatch(cards, /p\.process|p\.decisions/);
  assert.ok(app.includes('href="${url(lang, p.slug)}/${escape(p.process.id)}"'));
});

test("R22: both team games credit game design, WarehouseCoop also credits leadership", () => {
  const [office, clock] = content.projects;
  for (const lang of ["pl","en"] as const) {
    assert.equal(office.card[lang][1], lang === "pl" ? "Game Designer i lider zespołu" : "Game Designer & Team Lead");
    assert.equal(clock.card[lang][1], "Game Designer");
    for (const project of [office, clock]) assert.equal(project.role[lang], project.card[lang][1]);
  }
});

test("R23: each guided clip has a complete, ordered bilingual commentary", () => {
  const reels = new Set<string>();
  const check = (file: string, f: Partial<Commentary>) => {
    assert.ok(!reels.has(file), file);
    reels.add(file);
    const { notes, duration } = f;
    assert.ok(notes && notes.length >= 3 && duration && duration > 0, file);
    assert.equal(notes[0].at, 0, file);
    for (const [i, note] of notes.entries()) {
      assert.ok(note.at < duration && (!i || note.at > notes[i - 1].at), file);
      const frame = note.moment ?? note.at;
      assert.ok(frame >= note.at && frame < (notes[i + 1]?.at ?? duration), file);
      assert.ok(note.pl.trim() && note.en.trim() && note.pl !== note.en, file);
    }
  };
  for (const p of content.projects) {
    if (p.focus.file) check(p.focus.file, p.focus);
    for (const x of p.decisions) for (const m of x.media) {
      if (!m.chapters) continue;
      assert.equal(x.id, p.process.id);
      check(m.file, m.chapters);
    }
  }
  assert.equal(reels.size, 7);
});

test("R23: the project picker opens introductions, the primary detail link explains the evidence", () => {
  const app = read("app.js");
  const picker = app.slice(app.indexOf("function setChrome("), app.indexOf("const navProjects ="));
  assert.ok(picker.includes('href="${url(lang, p.slug)}"'));
  assert.doesNotMatch(picker, /p\.process|p\.decisions/);
  const links = app.slice(app.indexOf('class="section-nav"'), app.indexOf('class="section-links"'));
  assert.ok(links.includes('class="focus-link case-cta" href="${url(lang, p.slug)}/${escape(f.id)}"'));
  assert.ok(links.indexOf("escape(f.id)") < links.indexOf("escape(p.process.id)"));
  const home = app.slice(app.indexOf("function renderHome("), app.indexOf("function evidenceCard("));
  assert.doesNotMatch(home, /p\.process|p\.decisions|project-menu/);
  assert.match(home, /'projects-title', 0, 4/);
  assert.match(home, /'tools-title', 4, 6/);
});

test("R23: cover frames come from the same project and retain a labelled still fallback", () => {
  for (const p of content.projects) {
    const poster = p.tilePoster;
    assert.ok(p.images.some(im => im.file === p.featuredImage && im.alt.pl && im.alt.en));
    if (!poster) continue;
    assert.ok(poster.alt.pl && poster.alt.en);
    assert.ok(shown(p).some(m => m.type === "video" && m.poster === poster.file));
    assert.ok(json<{ approvedMedia: string[] }>("data/media-release.json").approvedMedia.includes(poster.file));
  }
});
