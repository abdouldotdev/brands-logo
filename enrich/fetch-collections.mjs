// Reads the open logo collections (npm packages installed in this folder and
// a sparse clone of svgl) and writes every candidate logo to
// .cache/collections.json. Nothing is deduplicated here: merge.mjs does that.
//
//   SVGL_DIR=/path/to/svgl node fetch-collections.mjs
//   (sparse clone: git clone --depth 1 --filter=blob:none --sparse
//    https://github.com/pheralb/svgl && git sparse-checkout set --no-cone
//    /static/library/ /src/data/ /LICENSE)
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { CACHE, keyOf, slugify, writeJson } from "./lib.mjs";

const require = createRequire(import.meta.url);
const out = [];
const counts = {};
const add = (c) => {
  out.push(c);
  counts[c.source] = (counts[c.source] ?? 0) + 1;
};

// Display names known from the collections that carry titles, by key.
const names = new Map();

// --- Simple Icons (CC0-1.0). Monochrome paths, painted with the official hex.
const siPkg = JSON.parse(fs.readFileSync(new URL("./node_modules/simple-icons/package.json", import.meta.url)));
const si = await import("simple-icons");
for (const icon of Object.values(si)) {
  if (!icon?.svg) continue;
  const svg = icon.svg.replace("<svg ", `<svg fill="#${icon.hex}" `);
  names.set(keyOf(icon.title), icon.title);
  add({
    source: "simple-icons",
    licence: "CC0-1.0",
    source_url: `https://simpleicons.org/?q=${icon.slug}`,
    upstream_url: icon.source,
    name: icon.title,
    slug: slugify(icon.title) || icon.slug,
    keys: [keyOf(icon.title), icon.slug].filter(Boolean),
    hex: `#${icon.hex}`,
    variants: { icon: svg },
    version: siPkg.version,
  });
}

// --- svgl (MIT). Light/dark and wordmark variants, official colours.
const svglDir = process.env.SVGL_DIR;
if (svglDir && fs.existsSync(path.join(svglDir, "src/data/svgs.ts"))) {
  const ts = fs.readFileSync(path.join(svglDir, "src/data/svgs.ts"), "utf8");
  const js = ts.replace(/^import .*$/gm, "").replace(/export const svgs\s*:\s*[^=]+=/, "export default ");
  const tmp = path.join(CACHE, "svgl-data.mjs");
  fs.writeFileSync(tmp, js);
  const { default: list } = await import(tmp);
  const read = (route) => {
    if (!route) return undefined;
    const f = path.join(svglDir, "static", route);
    return fs.existsSync(f) ? fs.readFileSync(f, "utf8") : undefined;
  };
  const pick = (r) => (typeof r === "string" ? { light: read(r) } : r ? { light: read(r.light), dark: read(r.dark) } : {});
  for (const e of list) {
    const icon = pick(e.route);
    const word = pick(e.wordmark);
    const variants = {};
    if (icon.light) variants.icon = icon.light;
    if (icon.dark) variants["icon.dark"] = icon.dark;
    if (word.light) variants.wordmark = word.light;
    if (word.dark) variants["wordmark.dark"] = word.dark;
    if (!variants.icon && !variants.wordmark) continue;
    const title = e.title.trim();
    names.set(keyOf(title), title);
    add({
      source: "svgl",
      licence: "MIT",
      source_url: `https://svgl.app/?search=${encodeURIComponent(title)}`,
      upstream_url: e.url,
      tags: [].concat(e.category ?? []),
      name: title,
      slug: slugify(title),
      keys: [keyOf(title)],
      variants,
    });
  }
} else {
  console.warn("SVGL_DIR not set or not a svgl checkout: svgl skipped");
}

// --- Iconify sets. Each entry: package, licence, how to read icon names.
function iconifySvg(set, name) {
  const icon = set.icons[name] ?? (set.aliases?.[name] && set.icons[set.aliases[name].parent]);
  if (!icon) return undefined;
  const w = icon.width ?? set.width ?? 16;
  const h = icon.height ?? set.height ?? 16;
  const l = icon.left ?? 0;
  const t = icon.top ?? 0;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${l} ${t} ${w} ${h}">${icon.body}</svg>`;
}

// Groups icon names into brands: returns Map(baseName -> {icon, wordmark, ...}).
const SETS = [
  {
    // gilbarbara/logos: "<name>-icon" is the symbol, "<name>" the full logo.
    prefix: "logos",
    source: "gilbarbara/logos",
    group(names) {
      const m = new Map();
      const all = new Set(names);
      for (const n of names) {
        if (n.endsWith("-icon")) {
          const base = n.slice(0, -5);
          (m.get(base) ?? m.set(base, {}).get(base)).icon = n;
        } else if (all.has(`${n}-icon`)) {
          (m.get(n) ?? m.set(n, {}).get(n)).wordmark = n;
        } else {
          (m.get(n) ?? m.set(n, {}).get(n)).icon ??= n;
        }
      }
      return m;
    },
    url: (n) => `https://github.com/gilbarbara/logos/blob/main/logos/${n}.svg`,
  },
  {
    prefix: "devicon",
    source: "devicon",
    group(names) {
      const m = new Map();
      for (const n of names) {
        const word = n.endsWith("-wordmark");
        const base = word ? n.slice(0, -9) : n;
        const e = m.get(base) ?? m.set(base, {}).get(base);
        e[word ? "wordmark" : "icon"] = n;
      }
      return m;
    },
    url: (n) => `https://devicon.dev/#${n.replace(/-wordmark$/, "")}`,
  },
  {
    // tandpfun/skill-icons: rounded tiles, "-light" for light backgrounds.
    prefix: "skill-icons",
    source: "skill-icons",
    group(names) {
      const m = new Map();
      for (const n of names) {
        const mm = /^(.*?)(?:-(light|dark))?$/.exec(n);
        const base = mm[1];
        const e = m.get(base) ?? m.set(base, {}).get(base);
        if (mm[2] === "dark") e["icon.dark"] = n;
        else e.icon = n;
      }
      return m;
    },
    url: (n) => `https://github.com/tandpfun/skill-icons/blob/main/icons/${n}.svg`,
  },
  { prefix: "cib", source: "coreui-icons-brand", url: (n) => `https://icon-sets.iconify.design/cib/${n}/` },
  {
    prefix: "streamline-logos",
    source: "streamline-logos",
    group(names) {
      const m = new Map();
      for (const n of names) {
        const mm = /^(.*?)-logo(?:-(\d+))?$/.exec(n);
        if (!mm || (mm[2] && mm[2] !== "1")) continue; // plain style, first design only
        m.set(mm[1], { icon: n });
      }
      return m;
    },
    url: (n) => `https://icon-sets.iconify.design/streamline-logos/${n}/`,
  },
  { prefix: "fa6-brands", source: "font-awesome-brands", url: (n) => `https://fontawesome.com/icons/${n}?s=brands` },
  { prefix: "bxl", source: "boxicons-logos", url: (n) => `https://icon-sets.iconify.design/bxl/${n}/` },
];

for (const s of SETS) {
  const set = require(`@iconify-json/${s.prefix}/icons.json`);
  const info = require(`@iconify-json/${s.prefix}/info.json`);
  const all = Object.keys(set.icons);
  const groups = s.group ? s.group(all) : new Map(all.map((n) => [n, { icon: n }]));
  for (const [base, parts] of groups) {
    const variants = {};
    for (const [v, n] of Object.entries(parts)) {
      const svg = iconifySvg(set, n);
      if (svg) variants[v] = svg;
    }
    if (!variants.icon && !variants.wordmark) continue;
    const key = keyOf(base);
    add({
      source: s.source,
      licence: info.license.spdx,
      source_url: s.url(parts.icon ?? parts.wordmark),
      name: names.get(key) ?? null,
      slug: slugify(base),
      keys: [key],
      variants,
      version: info.version ?? null,
    });
  }
}

writeJson(path.join(CACHE, "collections.json"), out);
console.log(counts, "total", out.length);
