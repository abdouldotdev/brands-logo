// Merges the candidates gathered by fetch-collections.mjs and fetch-african.mjs
// into ../extra: optimised SVGs in extra/logos and their metadata in
// extra/meta.json.
//
// Rules:
// - Brands are compared on the search's normalised key (accents, case and
//   punctuation ignored): "Node.js", "nodejs" and "node-js" are one brand.
// - A brand the upstream collection (../logos) already has is never replaced.
//   Its missing variants (icon, wordmark, dark versions) can be added, and
//   the African list adds country and sector to it.
// - New brands that draw the same picture as an upstream logo with a related
//   name are dropped as duplicates (perceptual hash of the rasterised SVG).
// - Per variant, the best candidate wins: colour SVG > monochrome SVG >
//   embedded bitmap, then the source order in SOURCES.
// - Every SVG is sanitised (no script, event handler, external reference)
//   and optimised with svgo.
import fs from "node:fs";
import path from "node:path";
import { optimize } from "svgo";
import { Resvg } from "@resvg/resvg-js";
import { CACHE, REPO, colourClass, keyOf, readJson, slugify, writeJson } from "./lib.mjs";

const EXTRA = path.join(REPO, "extra");
const OUT_LOGOS = path.join(EXTRA, "logos");

export const SOURCES = {
  "official-site": { rank: 10, name: "Brand's official website", url: null },
  svgl: { rank: 9, name: "svgl", url: "https://github.com/pheralb/svgl" },
  "gilbarbara/logos": { rank: 8, name: "gilbarbara/logos (via Iconify)", url: "https://github.com/gilbarbara/logos" },
  "wikimedia-commons": { rank: 7, name: "Wikimedia Commons", url: "https://commons.wikimedia.org" },
  devicon: { rank: 6, name: "Devicon (via Iconify)", url: "https://github.com/devicons/devicon" },
  "simple-icons": { rank: 5, name: "Simple Icons", url: "https://github.com/simple-icons/simple-icons" },
  "skill-icons": { rank: 4, name: "Skill Icons (via Iconify)", url: "https://github.com/tandpfun/skill-icons" },
  "coreui-icons-brand": { rank: 3, name: "CoreUI Icons, brand set (via Iconify)", url: "https://github.com/coreui/coreui-icons" },
  "streamline-logos": { rank: 2, name: "Streamline Logos (via Iconify)", url: "https://github.com/webalys-hq/streamline-vectors" },
  "font-awesome-brands": { rank: 2, name: "Font Awesome Free, brands (via Iconify)", url: "https://github.com/FortAwesome/Font-Awesome" },
  "boxicons-logos": { rank: 1, name: "Boxicons, logos (via Iconify)", url: "https://github.com/atisawd/boxicons" },
};
// Simple Icons are one-colour paths painted in the brand colour: better than
// black, below a real multi-colour logo. Skill Icons are app tiles.
const QUALITY = { color: 3, mono: 2, raster: 1 };
const qualityOf = (c, svg) => {
  const label = colourClass(svg);
  if (c.source === "simple-icons") return { label: "brand-colour", score: 2.6 };
  if (c.source === "skill-icons") return { label, score: Math.min(QUALITY[label], 2.4) };
  return { label, score: QUALITY[label] };
};

const SECTOR_CATEGORY = {
  "mobile-money": "pay", fintech: "pay", bank: "pay", crypto: "pay", insurtech: "pay",
  ecommerce: "shop", b2b: "shop", media: "media", ai: "ai",
};
const SVGL_CATEGORY = {
  AI: "ai", Library: "fw", Framework: "fw", Language: "lang", Compiler: "lang", Devtool: "dev", Monorepo: "dev", Config: "dev",
  Design: "design", Adobe: "design", Entertainment: "media", Music: "media", Social: "social", Communications: "social", Community: "social",
  Database: "db", Hosting: "cloud", Vercel: "cloud", Crypto: "pay", Payment: "pay", CMS: "shop", Marketplace: "shop", Browser: "os",
  Platform: "os", Hardware: "os", Authentication: "sec", Cybersecurity: "sec", Privacy: "sec", Secrets: "sec", Analytics: "mkt",
  Education: "prod", Automation: "prod", Software: "prod", Microsoft: "prod", Google: "corp",
};
function categoryOf(cands) {
  for (const c of cands) if (c.sector) return SECTOR_CATEGORY[c.sector] ?? "corp";
  for (const c of cands) for (const t of c.tags ?? []) if (SVGL_CATEGORY[t]) return SVGL_CATEGORY[t];
  if (cands.some((c) => ["devicon", "skill-icons"].includes(c.source))) return "dev";
  return "corp";
}

// ---------------------------------------------------------------- SVG hygiene
function sanitise(svg) {
  let s = String(svg);
  const start = s.search(/<svg\b/i);
  if (start < 0) return null;
  s = s.slice(start);
  s = s.replace(/<!--[\s\S]*?-->/g, "");
  s = s.replace(/<(script|foreignObject|iframe|object|embed|audio|video)\b[\s\S]*?<\/\1\s*>/gi, "");
  s = s.replace(/<(script|foreignObject|iframe|object|embed)\b[^>]*\/>/gi, "");
  s = s.replace(/\s+on[a-z]+\s*=\s*("[^"]*"|'[^']*')/gi, "");
  s = s.replace(/<a\b[^>]*>/gi, "<g>").replace(/<\/a\s*>/gi, "</g>");
  s = s.replace(/@import[^;]+;/gi, "");
  // External references: only same-document (#id) and data: URIs survive.
  s = s.replace(/\s(?:xlink:)?href\s*=\s*("|')(?!#|data:image\/)[^"']*\1/gi, "");
  s = s.replace(/url\(\s*['"]?(?!#|data:image\/)[^)'"]*['"]?\s*\)/gi, "none");
  return s;
}

const SVGO = {
  multipass: true,
  floatPrecision: 3,
  plugins: [
    { name: "preset-default", params: { overrides: { cleanupIds: { minify: true }, inlineStyles: { onlyMatchedOnce: false } } } },
    "removeDimensions",
    "removeScripts",
    "removeXlink",
    { name: "removeAttrs", params: { attrs: ["data-name", "xml:space"] } },
  ],
};

function clean(svg) {
  const s = sanitise(svg);
  if (!s) return null;
  let out;
  try {
    out = optimize(s, SVGO).data;
  } catch {
    return null;
  }
  if (!/viewBox=/.test(out.slice(0, out.indexOf(">")))) return null;
  if (/<script|javascript:|\son[a-z]+=/i.test(out)) return null;
  if (/(?:href|src)=["'](?!#|data:image\/)/i.test(out)) return null;
  if (out.length > 400_000) return null;
  return out;
}

// ---------------------------------------------------------------- perceptual hash
const N = 16;
function phash(svg) {
  try {
    const probe = new Resvg(svg);
    const { width: w0, height: h0 } = probe;
    if (!w0 || !h0) return null;
    const fit = w0 >= h0 ? { mode: "width", value: 48 } : { mode: "height", value: 48 };
    const img = new Resvg(svg, { fitTo: fit, background: "rgba(255,255,255,1)" }).render();
    const { width: w, height: h, pixels: px } = img;
    // Centre on a white 48x48 square, then average down to N+1 x N.
    const S = 48;
    const gray = new Float32Array(S * S).fill(255);
    const rgb = [0, 0, 0];
    let ink = 0;
    const ox = Math.floor((S - w) / 2);
    const oy = Math.floor((S - h) / 2);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        const g = 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
        gray[(y + oy) * S + (x + ox)] = g;
        if (g < 240) {
          ink++;
          rgb[0] += px[i];
          rgb[1] += px[i + 1];
          rgb[2] += px[i + 2];
        }
      }
    const cells = new Float32Array((N + 1) * N);
    for (let cy = 0; cy < N; cy++)
      for (let cx = 0; cx <= N; cx++) {
        const x0 = Math.floor((cx * S) / (N + 1));
        const x1 = Math.floor(((cx + 1) * S) / (N + 1));
        const y0 = Math.floor((cy * S) / N);
        const y1 = Math.floor(((cy + 1) * S) / N);
        let sum = 0;
        for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) sum += gray[y * S + x];
        cells[cy * (N + 1) + cx] = sum / Math.max(1, (x1 - x0) * (y1 - y0));
      }
    let bits = "";
    for (let cy = 0; cy < N; cy++) for (let cx = 0; cx < N; cx++) bits += cells[cy * (N + 1) + cx] > cells[cy * (N + 1) + cx + 1] ? "1" : "0";
    const colour = ink ? rgb.map((v) => Math.round(v / ink)) : [255, 255, 255];
    return { bits, colour, ink: ink / (w * h), ratio: +(w0 / h0).toFixed(2) };
  } catch {
    return null;
  }
}
const colourDist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
function lev(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let diag = prev[0];
    prev[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const t = prev[j];
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1));
      diag = t;
    }
  }
  return prev[b.length];
}
const related = (a, b) => a.includes(b) || b.includes(a) || (a.length >= 4 && b.length >= 4 && a.slice(0, 4) === b.slice(0, 4)) || lev(a, b, 2) <= 2;

// ---------------------------------------------------------------- upstream
const upstreamFiles = fs.readdirSync(path.join(REPO, "logos")).filter((f) => /^[a-z0-9-]+\.svg$/.test(f));
const upstreamFileSet = new Set(upstreamFiles.map((f) => f.slice(0, -4)));
const upstream = new Map(); // key -> { slug, icon, wordmark }
for (const f of upstreamFiles) {
  const name = f.slice(0, -4);
  const word = name.endsWith("-wordmark");
  const slug = word ? name.slice(0, -9) : name;
  const key = keyOf(slug);
  const e = upstream.get(key) ?? { slug, icon: false, wordmark: false };
  if (e.slug !== slug && !word) e.slug = slug;
  e[word ? "wordmark" : "icon"] = true;
  upstream.set(key, e);
}

// Upstream hashes are cached: rasterising 15k files takes a while.
const hashFile = path.join(CACHE, "phash-upstream.json");
const upHash = readJson(hashFile, {});
let computed = 0;
for (const f of upstreamFiles) {
  if (upHash[f] !== undefined) continue;
  upHash[f] = phash(fs.readFileSync(path.join(REPO, "logos", f), "utf8"));
  if (++computed % 1000 === 0) {
    writeJson(hashFile, upHash);
    console.log(`hashed ${computed} upstream files`);
  }
}
if (computed) writeJson(hashFile, upHash);
// Hashes as 8 x 32-bit words. Two lookups keep this fast:
// - by name: upstream logos whose key shares the first 4 characters, or is a
//   substring (4+ characters) of the new key;
// - by picture: pigeonhole on the 8 words; two hashes at most 7 bits apart
//   share at least one word exactly.
const words = (bits) => Array.from({ length: 8 }, (_, i) => parseInt(bits.slice(i * 32, i * 32 + 32), 2) >>> 0);
const popcount = (x) => {
  x -= (x >>> 1) & 0x55555555;
  x = (x & 0x33333333) + ((x >>> 2) & 0x33333333);
  return (((x + (x >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24;
};
const dist = (a, b) => {
  let d = 0;
  for (let i = 0; i < 8; i++) d += popcount((a[i] ^ b[i]) >>> 0);
  return d;
};
const upEntries = [];
const byPrefix = new Map();
const byKey = new Map();
const byWord = new Map();
for (const [f, h] of Object.entries(upHash)) {
  if (!h || h.ink <= 0.005) continue;
  const key = keyOf(f.replace(/(-wordmark)?\.svg$/, ""));
  const e = { f, key, w: words(h.bits), colour: h.colour, ratio: h.ratio };
  upEntries.push(e);
  const push = (m, k) => (m.get(k) ?? m.set(k, []).get(k)).push(e);
  push(byPrefix, key.slice(0, 4));
  push(byKey, key);
  e.w.forEach((w, i) => push(byWord, `${i}:${w}`));
}

function findDuplicate(key, h) {
  if (!h) return null;
  const w = words(h.bits);
  const named = new Set(byPrefix.get(key.slice(0, 4)) ?? []);
  for (let i = 0; i < key.length; i++)
    for (let j = i + 4; j <= key.length; j++) for (const e of byKey.get(key.slice(i, j)) ?? []) named.add(e);
  const pictured = new Set(w.flatMap((x, i) => byWord.get(`${i}:${x}`) ?? []));
  let best = null;
  const consider = (e, nameRelated) => {
    if (Math.abs(e.ratio - h.ratio) > 0.15 * Math.max(e.ratio, h.ratio)) return;
    const d = dist(e.w, w);
    const cd = colourDist(e.colour, h.colour);
    // Near-identical picture with a related name, or identical picture and
    // colour whatever the name (renamed brand, alias).
    const dup = (nameRelated && d <= 20 && cd < 60 && related(key, e.key)) || (d <= 4 && cd < 25 && h.ink > 0.03);
    if (dup && (!best || d < best.d)) best = { file: e.f, d, cd: Math.round(cd) };
  };
  for (const e of named) consider(e, true);
  for (const e of pictured) if (!named.has(e)) consider(e, false);
  return best;
}

// ---------------------------------------------------------------- merge
const collections = readJson(path.join(CACHE, "collections.json"), []);
const african = readJson(path.join(CACHE, "african.json"), []);
// Wrong picks spotted by eye (african-reject.tsv): drop those variants.
{
  const reject = fs
    .readFileSync(path.join(path.dirname(new URL(import.meta.url).pathname), "african-reject.tsv"), "utf8")
    .split("\n")
    .filter((l) => l.trim() && !l.startsWith("#"))
    .map((l) => l.split("\t").map((x) => x.trim()));
  // 6th column of african-brands.tsv: name in the index, when the short name
  // is already another upstream brand (Max = HBO Max, Bamboo = Atlassian...).
  const alias = new Map(
    fs
      .readFileSync(path.join(path.dirname(new URL(import.meta.url).pathname), "african-brands.tsv"), "utf8")
      .split("\n")
      .filter((l) => l.trim() && !l.startsWith("#"))
      .map((l) => l.split("\t").map((x) => x.trim()))
      .filter((c) => c[5])
      .map((c) => [c[0], c[5]]),
  );
  for (const c of african) {
    if (alias.has(c.name)) {
      c.name = alias.get(c.name);
      c.slug = slugify(c.name);
      c.keys = [keyOf(c.name)];
    }
  }
  for (const c of african) {
    for (const [name, variant] of reject) {
      if (c.name !== name || !c.variants) continue;
      for (const v of Object.keys(c.variants)) {
        if (variant === "*" || v === variant || v === `${variant}.dark`) {
          delete c.variants[v];
          delete c.variant_meta?.[v];
        }
      }
    }
    if (c.variants && !Object.keys(c.variants).length) {
      delete c.variants;
      delete c.variant_meta;
      c.meta_only = true;
    }
  }
}
const all = [...african, ...collections];

const report = { candidates: {}, cleaned_out: {}, groups: 0, new_brands: {}, extended: {}, duplicates_by_slug: {}, duplicates_by_image: [], african: {} };
for (const c of all) report.candidates[c.source ?? "african"] = (report.candidates[c.source ?? "african"] ?? 0) + 1;

// Union-find on keys, so a candidate with two keys (Simple Icons: title and
// slug) joins every group it touches.
const parent = new Map();
const find = (k) => (parent.get(k) === k ? k : (parent.set(k, find(parent.get(k))), parent.get(k)));
for (const c of all) {
  const keys = c.keys.filter(Boolean);
  for (const k of keys) if (!parent.has(k)) parent.set(k, k);
  for (const k of keys.slice(1)) parent.set(find(k), find(keys[0]));
}
const groups = new Map();
for (const c of all) {
  const root = find(c.keys[0]);
  (groups.get(root) ?? groups.set(root, []).get(root)).push(c);
}
report.groups = groups.size;

fs.rmSync(OUT_LOGOS, { recursive: true, force: true });
fs.mkdirSync(OUT_LOGOS, { recursive: true });
const brands = [];
const usedSlugs = new Set(upstreamFileSet);
const VARIANTS = ["icon", "wordmark", "icon.dark", "wordmark.dark"];
const fileOf = (slug, v) => `${slug}${v.startsWith("wordmark") ? "-wordmark" : ""}${v.endsWith(".dark") ? ".dark" : ""}.svg`;

for (const [, cands] of groups) {
  const keys = [...new Set(cands.flatMap((c) => c.keys))];
  const up = keys.map((k) => upstream.get(k)).find(Boolean);
  const afr = cands.find((c) => c.african);

  // Best candidate per variant.
  const picked = {};
  for (const c of cands) {
    for (const v of VARIANTS) {
      const raw = c.variants?.[v];
      if (!raw) continue;
      if (up && up[v]) continue; // upstream already has this one
      const svg = clean(raw);
      if (!svg) {
        const s = c.source ?? c.variant_meta?.[v]?.source;
        report.cleaned_out[s] = (report.cleaned_out[s] ?? 0) + 1;
        continue;
      }
      const vm = c.variant_meta?.[v];
      const source = vm?.source ?? c.source;
      const q = vm ? { label: vm.quality, score: QUALITY[vm.quality] } : qualityOf(c, svg);
      const score = q.score * 100 + SOURCES[source].rank;
      if (!picked[v] || picked[v].score < score) {
        picked[v] = {
          svg,
          score,
          source,
          source_url: vm?.source_url ?? c.source_url,
          licence: vm?.licence ?? c.licence,
          quality: q.label,
        };
      }
    }
  }
  // A dark variant only makes sense next to its light one.
  if (picked["icon.dark"] && !picked.icon && !(up && up.icon)) delete picked["icon.dark"];
  if (picked["wordmark.dark"] && !picked.wordmark && !(up && up.wordmark)) delete picked["wordmark.dark"];

  const name = afr?.name ?? cands.find((c) => c.name)?.name ?? null;

  if (up) {
    for (const c of cands) if (!c.african) report.duplicates_by_slug[c.source] = (report.duplicates_by_slug[c.source] ?? 0) + 1;
    const added = Object.keys(picked);
    if (!added.length && !afr) continue;
    for (const v of added) {
      fs.writeFileSync(path.join(OUT_LOGOS, fileOf(up.slug, v)), picked[v].svg);
      report.extended[picked[v].source] = (report.extended[picked[v].source] ?? 0) + 1;
    }
    brands.push({
      slug: up.slug,
      extends: true,
      ...(afr ? { name: afr.name, country: afr.country, sector: afr.sector, domain: afr.domain } : {}),
      variants: Object.fromEntries(added.map((v) => [v, meta(picked[v], up.slug, v)])),
    });
    if (afr) report.african[afr.name] = added.length ? `extends upstream ${up.slug} (+${added.join(",")})` : `upstream ${up.slug} (tags only)`;
    continue;
  }

  if (!picked.icon && !picked.wordmark) {
    if (afr) report.african[afr.name] = "no usable logo";
    continue;
  }
  // Perceptual duplicate of an upstream logo?
  const main = picked.icon ?? picked.wordmark;
  const dup = findDuplicate(keys[0], phash(main.svg));
  if (dup) {
    report.duplicates_by_image.push({ key: keys[0], source: main.source, upstream: dup.file, distance: dup.d });
    if (afr) report.african[afr.name] = `duplicate of upstream ${dup.file}`;
    continue;
  }

  let slug = slugify(name ?? cands[0].slug) || cands[0].slug;
  if (usedSlugs.has(slug) || usedSlugs.has(`${slug}-wordmark`)) {
    let n = 2;
    while (usedSlugs.has(`${slug}-${n}`)) n++;
    slug = `${slug}-${n}`;
  }
  usedSlugs.add(slug);
  if (slug.endsWith("-wordmark")) continue; // would read as a variant
  for (const v of Object.keys(picked)) fs.writeFileSync(path.join(OUT_LOGOS, fileOf(slug, v)), picked[v].svg);
  const lead = picked.icon ?? picked.wordmark;
  brands.push({
    slug,
    name,
    category: categoryOf(cands),
    ...(afr ? { country: afr.country, sector: afr.sector, domain: afr.domain } : {}),
    source: lead.source,
    licence: lead.licence,
    variants: Object.fromEntries(Object.keys(picked).map((v) => [v, meta(picked[v], slug, v)])),
  });
  report.new_brands[lead.source] = (report.new_brands[lead.source] ?? 0) + 1;
  if (afr) report.african[afr.name] = `new (${Object.keys(picked).join(",")} from ${[...new Set(Object.values(picked).map((p) => p.source))].join("+")})`;
}

function meta(p, slug, v) {
  return { file: fileOf(slug, v), source: p.source, source_url: p.source_url, licence: p.licence, quality: p.quality };
}

brands.sort((a, b) => a.slug.localeCompare(b.slug));
const usedSources = new Set(brands.flatMap((b) => Object.values(b.variants).map((v) => v.source)));
writeJson(path.join(EXTRA, "meta.json"), {
  version: 1,
  note: "Logos added on top of the upstream collection (../logos). Each variant records where it comes from and under which licence. Logos are trademarks of their owners whatever the licence of the file.",
  sources: Object.fromEntries(Object.entries(SOURCES).filter(([k]) => usedSources.has(k)).map(([k, v]) => [k, { name: v.name, url: v.url }])),
  brands,
});
// Compact one-line-per-brand JSON is easier to diff than the default.
const txt = fs.readFileSync(path.join(EXTRA, "meta.json"), "utf8");
const obj = JSON.parse(txt);
fs.writeFileSync(
  path.join(EXTRA, "meta.json"),
  `{\n"version": 1,\n"note": ${JSON.stringify(obj.note)},\n"sources": ${JSON.stringify(obj.sources, null, 1)},\n"brands": [\n${obj.brands.map((b) => JSON.stringify(b)).join(",\n")}\n]\n}\n`,
);

report.totals = {
  upstream_files: upstreamFiles.length,
  upstream_brands: upstream.size,
  extra_brands_new: brands.filter((b) => !b.extends).length,
  extra_brands_extending_upstream: brands.filter((b) => b.extends).length,
  extra_files: fs.readdirSync(OUT_LOGOS).length,
};
report.licences = {};
for (const b of brands) for (const v of Object.values(b.variants)) report.licences[v.licence] = (report.licences[v.licence] ?? 0) + 1;
writeJson(path.join(CACHE, "merge-report.json"), report);
console.log(JSON.stringify({ ...report, african: undefined, duplicates_by_image: report.duplicates_by_image.length }, null, 1));
