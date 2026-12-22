// Logos added from ../extra: metadata in the index, provenance in the API.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { register } from "node:module";
import { BrandIndex } from "../src/search.js";

// src/index.js imports brands.json the way the Workers bundler expects (no
// import attribute); Node needs one, so add it for .json files.
register(
  "data:text/javascript," +
    encodeURIComponent(
      'export async function load(url, ctx, next) { return next(url, url.endsWith(".json") ? { ...ctx, importAttributes: { type: "json" } } : ctx); }',
    ),
);

const data = JSON.parse(fs.readFileSync(new URL("../src/brands.json", import.meta.url)));
const index = new BrandIndex(data);
const hasExtra = Array.isArray(data.meta) && data.meta.length > 0;

test("rows without metadata keep the upstream shape", () => {
  const b = index.bySlug.get("github");
  assert.ok(b.icon);
  assert.equal(b.extra.icon, false);
});

test("extra brands carry a name, a source and a licence", { skip: !hasExtra }, () => {
  const withSource = index.brands.filter((b) => b.meta?.source);
  assert.ok(withSource.length > 0);
  for (const b of withSource) {
    assert.ok(b.meta.source, b.slug);
    assert.ok(b.meta.licence, b.slug);
    assert.ok(b.icon || b.wordmark, b.slug);
  }
});

test("country filter only returns brands of that country", { skip: !hasExtra }, () => {
  const tagged = index.brands.find((b) => b.country);
  assert.ok(tagged, "at least one brand has a country");
  const results = index.fuzzy(tagged.name, { country: tagged.country, limit: 50 });
  assert.ok(results.length > 0);
  for (const r of results) assert.equal(r.brand.country, tagged.country);
});

test("the worker exposes source, licence, country and dark variants", { skip: !hasExtra }, async () => {
  const { default: worker } = await import("../src/index.js");
  const env = {
    PUBLIC_URL: "https://x.test",
    ASSETS: { fetch: async (req) => new Response(`<svg data-path="${new URL(req.url).pathname}"/>`, { headers: { "Content-Type": "image/svg+xml" } }) },
  };
  const get = async (path) => worker.fetch(new Request(`https://x.test${path}`), env);

  const tagged = index.brands.find((b) => b.country && b.meta?.source);
  const res = await (await get(`/search?q=${encodeURIComponent(tagged.name)}&mode=exact`)).json();
  assert.equal(res.result.slug, tagged.slug);
  assert.equal(res.result.country, tagged.country);
  assert.ok(res.result.source && res.result.licence);

  const up = await (await get("/search?q=github&mode=exact")).json();
  assert.equal(up.result.source, "rakibulism/brands-logo");

  const dark = index.brands.find((b) => b["icon-dark"]);
  if (dark) {
    const r = await get(`/logo/${dark.slug}?variant=icon-dark`);
    assert.equal(r.status, 200);
    assert.match(await r.text(), new RegExp(`/logos/${dark.slug}\\.dark\\.svg`));
  }
  const bad = await get("/logo/github?variant=sepia");
  assert.equal(bad.status, 400);

  const page = await (await get(`/brands?country=${tagged.country}&per_page=500`)).json();
  assert.ok(page.total > 0);
  assert.ok(page.items.every((b) => b.country === tagged.country));
});
