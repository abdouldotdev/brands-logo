// Shared helpers for the enrichment scripts.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const ENRICH = path.dirname(fileURLToPath(import.meta.url));
export const REPO = path.resolve(ENRICH, "..");
export const CACHE = path.join(ENRICH, ".cache");
fs.mkdirSync(CACHE, { recursive: true });

// Same normalisation as api/src/search.js: accents stripped, lower case,
// "&" read as "and", every other non-alphanumeric character a separator.
export function tokenize(input) {
  return String(input)
    .normalize("NFKD")
    .replace(/\p{M}+/gu, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/\+/g, " plus ")
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}
export const slugify = (s) => tokenize(s).join("-");
export const keyOf = (s) => tokenize(s).join("");

export const readJson = (f, fallback) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : fallback);
export const writeJson = (f, v) => fs.writeFileSync(f, JSON.stringify(v, null, 1));

// Colour content of an SVG: "color" (several colours, or one that is not
// black/white/grey), "mono" (black, grey, currentColor or no fill), or
// "raster" (only an embedded bitmap).
export function colourClass(svg) {
  if (/<image\b/i.test(svg) && !/<(path|circle|rect|polygon|ellipse|line|polyline)\b/i.test(svg)) return "raster";
  const colours = new Set();
  for (const m of svg.matchAll(/(?:fill|stop-color|stroke|color)\s*[:=]\s*["']?\s*(#[0-9a-f]{3,8}|rgba?\([^)]*\)|[a-z]+)/gi)) {
    const c = m[1].toLowerCase();
    if (["none", "currentcolor", "inherit", "transparent", "url"].includes(c)) continue;
    colours.add(normaliseHex(c));
  }
  const chromatic = [...colours].filter((c) => !isGrey(c));
  return chromatic.length > 0 ? "color" : "mono";
}

const NAMED = { black: "#000000", white: "#ffffff", red: "#ff0000", blue: "#0000ff", green: "#008000", gray: "#808080", grey: "#808080" };
function normaliseHex(c) {
  if (NAMED[c]) return NAMED[c];
  if (/^#[0-9a-f]{3}$/.test(c)) return "#" + [...c.slice(1)].map((x) => x + x).join("");
  return c.slice(0, 7);
}
function isGrey(c) {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/.exec(c);
  if (!m) return !/^rgb/.test(c);
  const [r, g, b] = m.slice(1).map((x) => parseInt(x, 16));
  return Math.max(r, g, b) - Math.min(r, g, b) < 16;
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
