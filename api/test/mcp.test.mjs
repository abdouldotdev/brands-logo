import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { BrandIndex } from "../src/search.js";
import { handleMcp } from "../src/mcp.js";

const index = new BrandIndex(JSON.parse(fs.readFileSync(new URL("../src/brands.json", import.meta.url))));
const api = {
  index,
  serialize: (b) => {
    const variants = {};
    if (b.icon) variants.icon = { url: `https://x.test/logos/${b.slug}.svg` };
    if (b.wordmark) variants.wordmark = { url: `https://x.test/logos/${b.slug}-wordmark.svg` };
    return { name: b.name, slug: b.slug, category: b.category, logo: (variants.icon ?? variants.wordmark).url, variants };
  },
  svg: async (b, v) => `<svg data-slug="${b.slug}" data-variant="${v}"/>`,
};

const post = async (body) => {
  const res = await handleMcp(new Request("https://x.test/mcp", { method: "POST", body: JSON.stringify(body) }), api, {});
  return { status: res.status, body: res.status === 202 ? null : await res.json() };
};
const call = (name, args) => post({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } });

test("initialize negotiates the protocol version", async () => {
  const { body } = await post({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "t", version: "1" } } });
  assert.equal(body.result.protocolVersion, "2025-06-18");
  assert.ok(body.result.capabilities.tools);
  const other = await post({ jsonrpc: "2.0", id: 2, method: "initialize", params: { protocolVersion: "1999-01-01" } });
  assert.equal(other.body.result.protocolVersion, "2025-11-25");
});

test("notifications get 202 and no body", async () => {
  const { status, body } = await post({ jsonrpc: "2.0", method: "notifications/initialized" });
  assert.equal(status, 202);
  assert.equal(body, null);
});

test("tools/list exposes the three tools", async () => {
  const { body } = await post({ jsonrpc: "2.0", id: 1, method: "tools/list" });
  assert.deepEqual(body.result.tools.map((t) => t.name), ["search_logos", "get_logo", "list_brands"]);
});

test("search_logos fuzzy and exact", async () => {
  const fuzzy = await call("search_logos", { query: "gogle", limit: 3 });
  assert.equal(fuzzy.body.result.structuredContent.results[0].slug, "google");
  const exact = await call("search_logos", { query: "GitHub", mode: "exact" });
  assert.equal(exact.body.result.structuredContent.result.slug, "github");
  const miss = await call("search_logos", { query: "gogle", mode: "exact" });
  assert.equal(miss.body.result.isError, true);
});

test("get_logo returns the SVG and suggestions on a miss", async () => {
  const ok = await call("get_logo", { slug: "github", variant: "wordmark" });
  assert.equal(ok.body.result.structuredContent.variant, "wordmark");
  assert.match(ok.body.result.content[1].text, /^<svg/);
  const miss = await call("get_logo", { slug: "gogle" });
  assert.equal(miss.body.result.isError, true);
  assert.match(miss.body.result.content[0].text, /google/);
});

test("list_brands paginates", async () => {
  const { body } = await call("list_brands", { page: 2, per_page: 5 });
  assert.equal(body.result.structuredContent.items.length, 5);
  assert.equal(body.result.structuredContent.page, 2);
});

test("protocol errors", async () => {
  assert.equal((await post({ jsonrpc: "2.0", id: 1, method: "nope" })).body.error.code, -32601);
  assert.equal((await call("nope", {})).body.error.code, -32602);
  const res = await handleMcp(new Request("https://x.test/mcp", { method: "POST", body: "{" }), api, {});
  assert.equal(res.status, 400);
  const get = await handleMcp(new Request("https://x.test/mcp"), api, {});
  assert.equal(get.status, 405);
});
