// Builds the search index (src/brands.json) and the static asset tree
// (public/logos/*.svg) from the logo collection.
//
// The collection is read from the repository this folder lives in (../logos
// and ../assets/logos.json). Set LOGOS_REPO=/path/to/checkout to read
// another checkout instead.
//
// ../extra (optional) adds logos on top of it: extra/logos/*.svg and
// extra/meta.json, written by ../enrich/merge.mjs, with the source and
// licence of every file. Set EXTRA_REPO=owner/repo for the jsDelivr URLs of
// those files (they are not in the upstream repository).
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const API = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const repo = path.resolve(process.env.LOGOS_REPO ?? path.join(API, ".."));
const logosDir = path.join(repo, "logos");
const metaFile = path.join(repo, "assets", "logos.json");

if (!fs.existsSync(logosDir) || !fs.existsSync(metaFile)) {
  console.error(`No logo collection in ${repo} (expected logos/ and assets/logos.json).`);
  process.exit(1);
}

// Last commit that touched the logos: pins the jsDelivr "source" URLs to a
// revision of the upstream collection, whatever happens in this folder.
let commit = "master";
try {
  commit = execFileSync("git", ["log", "-1", "--format=%H", "--", "logos"], { cwd: repo, encoding: "utf8" }).trim() || commit;
} catch {
  console.warn("git unavailable: source URLs will point at @master");
}

const meta = JSON.parse(fs.readFileSync(metaFile, "utf8"));
const categoryOf = new Map(meta.logos.map((l) => [l.n, l.c]));
const files = fs.readdirSync(logosDir).filter((f) => /^[a-z0-9-]+\.svg$/.test(f));
const slugs = new Set(files.map((f) => f.slice(0, -4)));

// A brand is a file slug without the "-wordmark" suffix. Variants:
// icon (logos/<slug>.svg) and wordmark (logos/<slug>-wordmark.svg).
const brands = new Map();
for (const file of slugs) {
  const isWordmark = file.endsWith("-wordmark");
  const slug = isWordmark ? file.slice(0, -"-wordmark".length) : file;
  const entry = brands.get(slug) ?? { slug, category: null, flags: 0 };
  entry.flags |= isWordmark ? 2 : 1;
  if (!isWordmark || !entry.category) entry.category = categoryOf.get(file) ?? entry.category;
  brands.set(slug, entry);
}

// --- Extra logos (../extra). Flags: 1 icon, 2 wordmark, 4 icon-dark,
// 8 wordmark-dark; 16 / 32: the icon / wordmark file comes from extra.
// A brand row gets a 4th cell, an index into `meta`, when extra knows more
// about it (name, source, licence, country...).
const extraDir = path.join(repo, "extra");
const extraMetaFile = path.join(extraDir, "meta.json");
const extraFiles = [];
const metaRows = [];
let extraSource = null;
if (fs.existsSync(extraMetaFile)) {
  const extra = JSON.parse(fs.readFileSync(extraMetaFile, "utf8"));
  let extraCommit = "master";
  try {
    extraCommit = execFileSync("git", ["log", "-1", "--format=%H", "--", "extra"], { cwd: repo, encoding: "utf8" }).trim() || extraCommit;
  } catch {}
  extraSource = { repo: process.env.EXTRA_REPO ?? "abdouldotdev/brands-logo", commit: extraCommit, path: "extra/logos", sources: extra.sources };
  const BIT = { icon: 1, wordmark: 2, "icon.dark": 4, "wordmark.dark": 8 };
  const FROM_EXTRA = { icon: 16, wordmark: 32 };
  for (const b of extra.brands) {
    const entry = brands.get(b.slug) ?? { slug: b.slug, category: b.category ?? "other", flags: 0 };
    for (const [v, info] of Object.entries(b.variants ?? {})) {
      if (!fs.existsSync(path.join(extraDir, "logos", info.file))) continue;
      entry.flags |= BIT[v] | (FROM_EXTRA[v] ?? 0);
      extraFiles.push(info.file);
    }
    if (!entry.flags) continue;
    const lead = b.variants?.icon ?? b.variants?.wordmark;
    const m = {
      ...(b.name ? { name: b.name } : {}),
      ...(b.extends ? {} : { source: lead.source, licence: lead.licence, source_url: lead.source_url }),
      ...(b.country ? { country: b.country, sector: b.sector, domain: b.domain } : {}),
      variants: Object.fromEntries(Object.entries(b.variants ?? {}).map(([v, i]) => [v.replace(".", "-"), { source: i.source, licence: i.licence, source_url: i.source_url }])),
    };
    entry.meta = metaRows.push(m) - 1;
    brands.set(b.slug, entry);
  }
}

const list = [...brands.values()].sort((a, b) => a.slug.localeCompare(b.slug));
const index = {
  source: { repo: meta.repo ?? "rakibulism/brands-logo", commit, files: slugs.size + extraFiles.length },
  ...(extraSource ? { extra: extraSource } : {}),
  categories: meta.categories.map(({ key, name }) => ({ key, name })),
  brands: list.map((b) => (b.meta === undefined ? [b.slug, b.category ?? "other", b.flags] : [b.slug, b.category ?? "other", b.flags, b.meta])),
  meta: metaRows,
};
fs.writeFileSync(path.join(API, "src", "brands.json"), JSON.stringify(index));

const outDir = path.join(API, "public", "logos");
fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });
for (const f of files) fs.copyFileSync(path.join(logosDir, f), path.join(outDir, f));
for (const f of extraFiles) fs.copyFileSync(path.join(extraDir, "logos", f), path.join(outDir, f));

console.log(`${commit.slice(0, 7)}: ${files.length} upstream + ${extraFiles.length} extra files, ${list.length} brands`);
