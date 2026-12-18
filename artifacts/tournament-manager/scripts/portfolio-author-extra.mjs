// Portfolio R15 — adds author-only originals to the git-ignored portfolio-private/ folder for the local author preview.
//
//   node scripts/portfolio-author-extra.mjs <author-r15.json> <folder with the private crops>
//   PORTFOLIO_AUTHOR_PREVIEW=1 PORT=5173 pnpm run dev      ->  http://127.0.0.1:5173/portfolio/?podglad=autor
//
// author-r15.json: { images: { "<file>": { reviewStatus, releaseReviewed, provenance, note } },
//                    extra: { "<project slug>": [ { file, kind, title, caption, alt, source } ] } }
// The originals listed here need separate consent (e.g. internship material). They are never copied to public/,
// never listed in media-release.json and never named in the public portfolio data: only the author preview shows them,
// in a block "Tylko w podglądzie autora" under the additional material. Run after portfolio-author-preview.mjs, if used:
// existing entries in portfolio-private/review.json are kept.
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const packageRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const [manifestPath, cropsDir] = process.argv.slice(2);
if (!manifestPath || !cropsDir || !existsSync(manifestPath)) {
  console.error("Usage: node scripts/portfolio-author-extra.mjs <author-r15.json> <folder with the private crops>");
  process.exit(1);
}
const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
const target = path.join(packageRoot, "portfolio-private");
mkdirSync(path.join(target, "assets"), { recursive: true });
const reviewPath = path.join(target, "review.json");
const review = existsSync(reviewPath)
  ? JSON.parse(readFileSync(reviewPath, "utf8"))
  : { authorPreview: true, note: "Local author preview only. These frames are not cleared for publication.", images: {} };
review.images = review.images || {};
review.extra = review.extra || {};
let copied = 0;
for (const [file, meta] of Object.entries(manifest.images || {})) {
  const from = path.join(cropsDir, file);
  if (!existsSync(from)) { console.warn(`missing: ${file}`); continue; }
  copyFileSync(from, path.join(target, "assets", file));
  review.images[file] = meta;
  copied++;
}
for (const [slug, items] of Object.entries(manifest.extra || {})) {
  const known = new Set((review.extra[slug] || []).map((x) => x.file));
  review.extra[slug] = [...(review.extra[slug] || []), ...items.filter((x) => !known.has(x.file))];
}
writeFileSync(reviewPath, JSON.stringify(review, null, 1) + "\n");
console.log(`portfolio-private/: ${copied} author-only originals + review.json (author preview only, never published)`);
