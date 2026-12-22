// Fetches the official logo of every brand in african-brands.tsv.
//
// For each brand: the brand's own site first (SVG favicon, logo SVG in the
// page or inline <svg> marked as a logo, then apple-touch-icon), and
// Wikimedia Commons when the file page states a free licence or public
// domain. Polite crawling: one request per second per host, robots.txt
// honoured, a plain generic User-Agent. Output: .cache/african.json (logo
// candidates) and .cache/african-log.json (what was found or why not).
//
//   node fetch-african.mjs [--only "Name,Name"]
import fs from "node:fs";
import path from "node:path";
import { Resvg } from "@resvg/resvg-js";
import { CACHE, ENRICH, colourClass, keyOf, readJson, slugify, sleep, tokenize, writeJson } from "./lib.mjs";

const UA = "Mozilla/5.0 (compatible; logo-collector/1.0)";
const HOST_GAP_MS = 1100;
const MAX_BYTES = 3_000_000;
const WORKERS = Number(process.env.WORKERS ?? 2);

const rows = fs
  .readFileSync(path.join(ENRICH, "african-brands.tsv"), "utf8")
  .split("\n")
  .filter((l) => l.trim() && !l.startsWith("#"))
  .map((l) => {
    const [name, domain, country, sector, commons] = l.split("\t").map((s) => s?.trim());
    return { name, domain, country, sector, commons: commons || null };
  });
const only = process.argv.includes("--only") ? new Set(process.argv[process.argv.indexOf("--only") + 1].split(",")) : null;

// ---------------------------------------------------------------- fetching
const lastHit = new Map();
async function gate(host) {
  for (;;) {
    const wait = (lastHit.get(host) ?? 0) + HOST_GAP_MS - Date.now();
    if (wait <= 0) break;
    await sleep(wait);
  }
  lastHit.set(host, Date.now());
}

const robotsCache = new Map();
async function robotsAllows(u) {
  const url = new URL(u);
  if (!robotsCache.has(url.origin)) {
    let rules = [];
    try {
      const res = await rawGet(`${url.origin}/robots.txt`, 200_000);
      if (res.ok && /text\/plain|octet-stream/.test(res.type ?? "text/plain")) rules = parseRobots(res.body.toString("utf8"));
    } catch {}
    robotsCache.set(url.origin, rules);
  }
  const rules = robotsCache.get(url.origin);
  const p = url.pathname + url.search;
  let best = null;
  for (const r of rules) {
    if (r.path && matchRobots(r.path, p) && (!best || r.path.length > best.path.length)) best = r;
  }
  return !best || best.allow;
}
function parseRobots(txt) {
  // Rules of the "*" group (this crawler has no named entry).
  const groups = [];
  let cur = null;
  let lastWasAgent = false;
  for (const raw of txt.split(/\r?\n/)) {
    const line = raw.replace(/#.*/, "").trim();
    const m = /^([a-z-]+)\s*:\s*(.*)$/i.exec(line);
    if (!m) continue;
    const k = m[1].toLowerCase();
    if (k === "user-agent") {
      if (!lastWasAgent) groups.push((cur = { agents: [], rules: [] }));
      cur.agents.push(m[2].toLowerCase());
      lastWasAgent = true;
    } else {
      lastWasAgent = false;
      if (cur && (k === "disallow" || k === "allow")) cur.rules.push({ allow: k === "allow", path: m[2] });
    }
  }
  return groups.filter((g) => g.agents.includes("*")).flatMap((g) => g.rules);
}
function matchRobots(rule, p) {
  const re = new RegExp("^" + rule.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\\\$$/, "$"));
  return re.test(p);
}

async function rawGet(u, max = MAX_BYTES, retry = 1) {
  try {
    return await rawGetOnce(u, max);
  } catch (e) {
    if (retry > 0 && (e.name === "TimeoutError" || /SOCKET|ECONNRESET/.test(e.cause?.code ?? ""))) return rawGet(u, max, retry - 1);
    throw e;
  }
}

async function rawGetOnce(u, max) {
  const host = new URL(u).host;
  await gate(host);
  const res = await fetch(u, {
    headers: { "User-Agent": UA, Accept: "text/html,application/xhtml+xml,image/svg+xml,image/*;q=0.8,*/*;q=0.5" },
    redirect: "follow",
    signal: AbortSignal.timeout(60_000),
  });
  const chunks = [];
  let size = 0;
  for await (const c of res.body ?? []) {
    size += c.length;
    if (size > max) break;
    chunks.push(c);
  }
  return { ok: res.ok, status: res.status, url: res.url, type: res.headers.get("content-type"), body: Buffer.concat(chunks) };
}

async function get(u, max) {
  if (!(await robotsAllows(u))) return { ok: false, status: "robots", url: u };
  return rawGet(u, max);
}

// ---------------------------------------------------------------- images
// Rasterises an SVG and returns its size and how much of it is visible.
function inspect(svg) {
  try {
    const r = new Resvg(svg, { fitTo: { mode: "width", value: 96 }, background: "rgba(255,255,255,1)" });
    const img = r.render();
    const px = img.pixels;
    let ink = 0;
    for (let i = 0; i < px.length; i += 4) if (px[i] < 235 || px[i + 1] < 235 || px[i + 2] < 235) ink++;
    return { w: r.width, h: r.height, ink: ink / (px.length / 4) };
  } catch (e) {
    return null;
  }
}

function svgFromRaster(buf, mime) {
  const dim = rasterSize(buf);
  if (!dim) return null;
  const b64 = buf.toString("base64");
  return {
    svg: `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${dim.w} ${dim.h}"><image width="${dim.w}" height="${dim.h}" xlink:href="data:${mime};base64,${b64}"/></svg>`,
    ...dim,
  };
}
function rasterSize(b) {
  if (b.length > 24 && b.readUInt32BE(0) === 0x89504e47) return { w: b.readUInt32BE(16), h: b.readUInt32BE(20), mime: "image/png" };
  if (b[0] === 0xff && b[1] === 0xd8) {
    let i = 2;
    while (i < b.length - 9) {
      if (b[i] !== 0xff) return null;
      const marker = b[i + 1];
      const len = b.readUInt16BE(i + 2);
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
        return { h: b.readUInt16BE(i + 5), w: b.readUInt16BE(i + 7), mime: "image/jpeg" };
      }
      i += 2 + len;
    }
  }
  return null;
}

// Wide images are wordmarks, square-ish ones icons.
const variantOf = (w, h) => (w / h > 1.6 ? "wordmark" : "icon");

// ---------------------------------------------------------------- HTML
const attr = (tag, name) => {
  const m = new RegExp(`\\b${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, "i").exec(tag);
  return m ? (m[2] ?? m[3] ?? m[4]).replace(/&amp;/g, "&") : null;
};

function candidatesFromHtml(html, base, brandKey) {
  const out = [];
  const abs = (h) => {
    try {
      return new URL(h, base).href;
    } catch {
      return null;
    }
  };
  for (const tag of html.match(/<link\b[^>]*>/gi) ?? []) {
    const rel = (attr(tag, "rel") ?? "").toLowerCase();
    const href = attr(tag, "href");
    if (!href) continue;
    if (/\bicon\b/.test(rel) && (/svg/.test(attr(tag, "type") ?? "") || /\.svg(\?|$)/i.test(href))) out.push({ kind: "favicon-svg", url: abs(href), rank: 5 });
    else if (/apple-touch-icon/.test(rel)) out.push({ kind: "apple-touch-icon", url: abs(href), rank: 2 });
    else if (/\bicon\b/.test(rel) && /\.png(\?|$)/i.test(href) && /(192|180|256|512)/.test(attr(tag, "sizes") ?? href)) out.push({ kind: "icon-png", url: abs(href), rank: 1 });
  }
  for (const tag of html.match(/<img\b[^>]*>/gi) ?? []) {
    let src = attr(tag, "src") ?? attr(tag, "data-src");
    if (!src) continue;
    // Next.js image optimiser: /_next/image?url=%2Flogo.svg&w=...
    const nx = /[?&]url=([^&]+)/.exec(src);
    if (/_next\/image|_vercel\/image/.test(src) && nx) src = decodeURIComponent(nx[1]);
    if (!/\.svg(\?|#|$)/i.test(src)) {
      // A bitmap whose alt text is the brand name: weak fallback.
      const alt = keyOf(attr(tag, "alt") ?? "");
      if (alt && (alt === brandKey || alt === `${brandKey}logo`) && /\.(png|webp|jpe?g)(\?|$)/i.test(src)) out.push({ kind: "img-logo-raster", url: abs(src), rank: 1.5 });
      continue;
    }
    const hint = `${src} ${attr(tag, "alt") ?? ""} ${attr(tag, "class") ?? ""} ${attr(tag, "id") ?? ""}`.toLowerCase();
    // Pages also show partner and press logos: keep an image only when it
    // names the brand, or when its file is a bare "logo.svg"-like name.
    const file = src.split(/[?#]/)[0].split("/").pop().toLowerCase();
    const named = brandKey.length >= 3 && keyOf(hint).includes(brandKey);
    const generic = /^(site-?|main-?|header-?)?logo([-_.]?(dark|light|white|black|colou?r|full|primary|main|default|new|header|nav|blue|green|orange|horizontal|\d+x?))*\.svg$/.test(file);
    if ((named || generic) && /logo|brand/.test(hint) && !/partner|client|footer|payment|store|google-play|app-store|visa|mastercard|press|featured/.test(hint)) {
      out.push({ kind: "img-logo-svg", url: abs(src), rank: named ? 6 : 5.5 });
    }
  }
  // Inline <svg> inside an element flagged as the logo, early in the page.
  const head = html.slice(0, 400_000);
  const re = /<(a|div|span|header|figure)\b[^>]*(?:class|id|aria-label|title)\s*=\s*["'][^"']*\blogo[^"']*["'][^>]*>\s*(?:<[^>]+>\s*){0,3}(<svg\b[\s\S]*?<\/svg>)/gi;
  let m;
  let n = 0;
  while ((m = re.exec(head)) && n < 3) {
    out.push({ kind: "inline-svg", svg: m[2], rank: 4 });
    n++;
  }
  if (brandKey.length >= 3) {
    const re2 = /<svg\b[^>]*>[\s\S]*?<\/svg>/gi;
    let k = 0;
    while ((m = re2.exec(head)) && k < 2) {
      const open = m[0].slice(0, m[0].indexOf(">") + 1);
      const title = /<title>([^<]*)<\/title>/i.exec(m[0].slice(0, 400))?.[1] ?? "";
      const label = keyOf(`${attr(open, "aria-label") ?? ""} ${title}`);
      if (label && (label === brandKey || label === `${brandKey}logo` || label === `logo${brandKey}`)) {
        out.push({ kind: "inline-svg-named", svg: m[0], rank: 5 });
        k++;
      }
    }
  }
  for (const tag of html.match(/<meta\b[^>]*>/gi) ?? []) {
    if (/og:image"|og:image'|og:image\b/.test(attr(tag, "property") ?? "") && attr(tag, "content")) out.push({ kind: "og-image", url: abs(attr(tag, "content")), rank: 0 });
  }
  return out;
}

// ---------------------------------------------------------------- commons
const FREE = /public domain|^pd|cc0|cc[ -]by|gfdl|attribution|free art/i;
async function commons(term, brandKey) {
  const api = new URL("https://commons.wikimedia.org/w/api.php");
  Object.entries({
    action: "query",
    format: "json",
    generator: "search",
    gsrnamespace: "6",
    gsrsearch: `${term} filemime:image/svg+xml`,
    gsrlimit: "8",
    prop: "imageinfo",
    iiprop: "url|extmetadata|mime|size",
  }).forEach(([k, v]) => api.searchParams.set(k, v));
  const res = await rawGet(api.href, 2_000_000);
  if (process.env.DEBUG) console.error("commons", term, res.status, res.body.subarray(0, 300).toString());
  if (!res.ok) return [];
  const pages = Object.values(JSON.parse(res.body.toString("utf8")).query?.pages ?? {}).sort((a, b) => a.index - b.index);
  const out = [];
  for (const p of pages) {
    const ii = p.imageinfo?.[0];
    if (!ii || ii.mime !== "image/svg+xml") continue;
    const titleKey = keyOf(p.title.replace(/^File:/, "").replace(/\.svg$/i, ""));
    if (!titleKey.startsWith(brandKey)) continue;
    const lic = ii.extmetadata?.LicenseShortName?.value ?? "";
    if (!FREE.test(lic)) continue;
    out.push({ kind: "commons", url: ii.url, page: ii.descriptionurl, licence: lic.replace(/<[^>]+>/g, "").trim(), rank: 3 });
  }
  return out.slice(0, 2);
}

// ---------------------------------------------------------------- main
async function resolveCandidate(c) {
  if (c.svg) return { ...c, data: c.svg };
  if (!c.url || !/^https:/.test(c.url)) return null;
  try {
    const res = await get(c.url, 1_500_000);
    if (!res.ok) return null;
    const isSvg = /svg/.test(res.type ?? "") || /\.svg(\?|$)/i.test(c.url) || res.body.subarray(0, 300).toString().includes("<svg");
    if (isSvg) return { ...c, data: res.body.toString("utf8") };
    const r = svgFromRaster(res.body, rasterSize(res.body)?.mime);
    if (!r || Math.min(r.w, r.h) < 96) return null;
    if (c.kind === "og-image" && (r.w / r.h > 1.3 || r.h / r.w > 1.3)) return null; // banners are not logos
    return { ...c, data: r.svg, raster: true };
  } catch {
    return null;
  }
}

async function processBrand(b) {
  const log = { name: b.name, domain: b.domain, tried: [], picked: {} };
  const verifyOnly = b.domain.startsWith("~");
  const site = `https://${b.domain.replace(/^~/, "")}`;
  const key = keyOf(b.name);
  let cands = [];
  try {
    const res = await get(site.includes("/", 8) ? site : `${site}/`, MAX_BYTES);
    log.status = res.status;
    log.final_url = res.url;
    if (res.ok && !verifyOnly) cands = candidatesFromHtml(res.body.toString("utf8"), res.url, key);
  } catch (e) {
    log.status = `error: ${e.cause?.code ?? e.name}`;
  }
  log.exists = log.status === 200 || (typeof log.status === "number" && log.status < 500 && log.status !== 404);
  try {
    cands.push(...(await commons(b.commons ?? `${b.name} logo`, key)));
  } catch (e) {
    log.commons_error = String(e.cause?.code ?? e.name);
  }

  const best = {};
  for (const c of cands.sort((a, b) => b.rank - a.rank)) {
    const r = await resolveCandidate(c);
    log.tried.push({ kind: c.kind, url: c.url ?? "(inline)", ok: !!r });
    if (!r) continue;
    let data = r.data;
    if (!/<svg\b/i.test(data)) continue;
    data = data.slice(data.search(/<svg\b/i));
    if (!/xmlns=/.test(data.slice(0, 500))) data = data.replace(/<svg\b/i, '<svg xmlns="http://www.w3.org/2000/svg"');
    const info = inspect(data);
    if (!info || info.ink < 0.01 || info.ink > 0.97) continue; // invisible or a solid block
    const variant = variantOf(info.w, info.h);
    const quality = r.raster ? 1 : colourClass(data) === "color" ? 3 : 2;
    const score = quality * 10 + r.rank;
    if (!best[variant] || best[variant].score < score) {
      best[variant] = {
        svg: data,
        score,
        quality: r.raster ? "raster" : colourClass(data),
        kind: r.kind,
        source: r.kind === "commons" ? "wikimedia-commons" : "official-site",
        source_url: r.kind === "commons" ? r.page : r.url ?? log.final_url ?? site,
        licence: r.kind === "commons" ? r.licence : "brand asset (trademark of its owner, no licence granted)",
      };
    }
    if (best.icon?.score >= 33 && best.wordmark?.score >= 33) break;
  }
  for (const [v, x] of Object.entries(best)) log.picked[v] = { kind: x.kind, quality: x.quality, url: x.source_url };
  const cand = Object.keys(best).length
    ? {
        african: true,
        name: b.name,
        slug: slugify(b.name),
        keys: [key],
        country: b.country,
        sector: b.sector,
        domain: b.domain.replace(/^~/, "").split("/")[0],
        variants: Object.fromEntries(Object.entries(best).map(([v, x]) => [v, x.svg])),
        variant_meta: Object.fromEntries(Object.entries(best).map(([v, x]) => [v, { source: x.source, source_url: x.source_url, licence: x.licence, quality: x.quality }])),
      }
    : { african: true, meta_only: true, name: b.name, slug: slugify(b.name), keys: [key], country: b.country, sector: b.sector, domain: b.domain.replace(/^~/, "").split("/")[0] };
  return { cand, log };
}

const prev = readJson(path.join(CACHE, "african.json"), []);
const prevLog = readJson(path.join(CACHE, "african-log.json"), []);
const results = new Map(prev.map((c) => [c.name, { cand: c, log: prevLog.find((l) => l.name === c.name) }]));
// Resumable: brands already in the cache are skipped unless named in --only.
const todo = rows.filter((r) => (only ? only.has(r.name) : !results.has(r.name)));
function save() {
  const ordered = rows.map((r) => results.get(r.name)).filter(Boolean);
  writeJson(path.join(CACHE, "african.json"), ordered.map((r) => r.cand));
  writeJson(path.join(CACHE, "african-log.json"), ordered.map((r) => r.log));
  return ordered;
}
let i = 0;
async function worker() {
  while (i < todo.length) {
    const b = todo[i++];
    const r = await processBrand(b);
    results.set(b.name, r);
    save();
    console.log(`${b.name}: ${r.log.status} ${Object.entries(r.log.picked).map(([v, x]) => `${v}=${x.kind}/${x.quality}`).join(" ") || "none"}`);
  }
}
// AbortSignal.timeout() timers do not hold the event loop open: without this
// interval a stalled socket would let the process exit with work pending.
const keepAlive = setInterval(() => {}, 1000);
await Promise.all(Array.from({ length: WORKERS }, worker));
clearInterval(keepAlive);
const ordered = save();
console.log(`done: ${ordered.filter((r) => !r.cand.meta_only).length}/${ordered.length} with a logo`);
