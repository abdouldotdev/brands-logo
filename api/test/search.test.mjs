import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { BrandIndex, editDistance, compact } from "../src/search.js";

const index = new BrandIndex(JSON.parse(fs.readFileSync(new URL("../src/brands.json", import.meta.url))));
const top = (q, o) => index.fuzzy(q, o).map((r) => r.brand.slug);

test("normalisation", () => {
  assert.equal(compact("  Mïcro-Soft & Co. "), "microsoftandco");
});

test("edit distance with transposition and cutoff", () => {
  assert.equal(editDistance("gogle", "google", 2), 1);
  assert.equal(editDistance("goolge", "google", 2), 1);
  assert.equal(editDistance("abc", "xyzabc", 1), 2);
});

test("exact mode", () => {
  assert.equal(index.exact("GitHub")?.slug, "github");
  assert.equal(index.exact("hugging face")?.slug, "hugging-face");
  assert.equal(index.exact("Hugging_Face")?.slug, "hugging-face");
  assert.equal(index.exact("1Password")?.slug, "1password");
  assert.equal(index.exact("gogle"), null);
  assert.equal(index.exact("zzzz-no-brand"), null);
});

test("fuzzy typos", () => {
  assert.equal(top("gogle")[0], "google");
  assert.equal(top("micrsoft")[0], "microsoft");
  assert.equal(top("githbu")[0], "github");
});

test("fuzzy prefix ranks the shortest first and honours limit", () => {
  const r = top("google", { limit: 5 });
  assert.equal(r.length, 5);
  assert.equal(r[0], "google");
  assert.ok(r.slice(1).every((s) => s.startsWith("google")));
  assert.equal(top("google", { limit: 50 }).length, 50);
});

test("accents and case", () => {
  assert.equal(top("NÉTFLÎX")[0], "netflix");
});

test("substring does not straddle words by accident", () => {
  assert.ok(!top("nope").includes("japan-open-chain"));
  assert.ok(top("flix").includes("netflix"));
});
