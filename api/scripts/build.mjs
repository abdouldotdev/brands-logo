// Builds the search index (src/brands.json) and the static asset tree
// (public/logos/*.svg) from the logo collection.
//
// The collection is read from the repository this folder lives in (../logos
// and ../assets/logos.json). Set LOGOS_REPO=/path/to/checkout to read
// another checkout instead.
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

const list = [...brands.values()].sort((a, b) => a.slug.localeCompare(b.slug));
const index = {
  source: { repo: meta.repo ?? "rakibulism/brands-logo", commit, files: slugs.size },
  categories: meta.categories.map(({ key, name }) => ({ key, name })),
  brands: list.map((b) => [b.slug, b.category ?? "other", b.flags]),
};
fs.writeFileSync(path.join(API, "src", "brands.json"), JSON.stringify(index));

const outDir = path.join(API, "public", "logos");
fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });
for (const f of files) fs.copyFileSync(path.join(logosDir, f), path.join(outDir, f));

console.log(`${commit.slice(0, 7)}: ${files.length} files, ${list.length} brands`);
