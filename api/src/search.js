// Small in-memory search engine over the brand index.
// Everything is compared on a normalised form: accents stripped, lower case,
// "&" read as "and", and every non-alphanumeric character treated as a separator.

export function tokenize(input) {
  return String(input)
    .normalize("NFKD")
    .replace(/\p{M}+/gu, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

export const compact = (input) => tokenize(input).join("");

export function displayName(slug) {
  return slug
    .split("-")
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : w))
    .join(" ");
}

// Optimal string alignment distance (Levenshtein + adjacent transpositions)
// between `a` and the first `n` characters of `b` (all of it by default),
// abandoned as soon as it exceeds `max`. Rows live in reused typed arrays:
// this runs thousands of times per query.
const ROWS = [new Int32Array(128), new Int32Array(128), new Int32Array(128)];

export function editDistance(a, b, max, n = b.length) {
  const m = a.length;
  if (Math.abs(m - n) > max) return max + 1;
  if (n === b.length && a === b) return 0;
  if (n >= 127 || m >= 127) return max + 1;
  let [prev2, prev, cur] = ROWS;
  for (let j = 0; j <= n; j++) prev[j] = j;
  for (let i = 1; i <= m; i++) {
    cur[0] = i;
    let rowMin = i;
    const ai = a.charCodeAt(i - 1);
    for (let j = 1; j <= n; j++) {
      const bj = b.charCodeAt(j - 1);
      let v = prev[j - 1] + (ai === bj ? 0 : 1);
      if (prev[j] + 1 < v) v = prev[j] + 1;
      if (cur[j - 1] + 1 < v) v = cur[j - 1] + 1;
      if (i > 1 && j > 1 && ai === b.charCodeAt(j - 2) && a.charCodeAt(i - 2) === bj && prev2[j - 2] + 1 < v) {
        v = prev2[j - 2] + 1;
      }
      cur[j] = v;
      if (v < rowMin) rowMin = v;
    }
    if (rowMin > max) return max + 1;
    [prev2, prev, cur] = [prev, cur, prev2];
  }
  return prev[n];
}

const typoBudget = (len) => (len <= 5 ? 1 : len <= 9 ? 2 : 3);

export class BrandIndex {
  constructor(data) {
    this.source = data.source;
    this.categories = data.categories;
    this.categoryNames = new Map(data.categories.map((c) => [c.key, c.name]));
    // Rows: [slug, category, flags, meta?]. Flags: 1 icon, 2 wordmark,
    // 4 icon-dark, 8 wordmark-dark, 16/32 icon/wordmark file from extra/.
    this.brands = data.brands.map(([slug, category, flags, m]) => {
      const meta = m === undefined ? null : data.meta[m];
      const name = meta?.name ?? displayName(slug);
      const tokens = tokenize(slug);
      return {
        slug,
        name,
        category,
        icon: (flags & 1) !== 0,
        wordmark: (flags & 2) !== 0,
        "icon-dark": (flags & 4) !== 0,
        "wordmark-dark": (flags & 8) !== 0,
        extra: { icon: (flags & 16) !== 0, wordmark: (flags & 32) !== 0, "icon-dark": true, "wordmark-dark": true },
        meta,
        country: meta?.country ?? null,
        tokens,
        key: tokens.join(""),
      };
    });
    this.bySlug = new Map(this.brands.map((b) => [b.slug, b]));
    this.byKey = new Map();
    for (const b of this.brands) {
      const list = this.byKey.get(b.key);
      if (list) list.push(b);
      else this.byKey.set(b.key, [b]);
    }
  }

  // Exact mode: the normalised query must equal the normalised slug/name.
  exact(query) {
    const qTokens = tokenize(query);
    const key = qTokens.join("");
    if (!key) return null;
    const direct = this.bySlug.get(qTokens.join("-"));
    if (direct) return direct;
    const candidates = this.byKey.get(key);
    if (!candidates) return null;
    return [...candidates].sort((a, b) => a.tokens.length - b.tokens.length || a.slug.localeCompare(b.slug))[0];
  }

  // Fuzzy mode: ranked list, best first. Scores are in [0, 1].
  fuzzy(query, { limit = 10, category, country } = {}) {
    const qTokens = tokenize(query);
    const q = qTokens.join("");
    if (!q) return [];
    const budget = typoBudget(q.length);
    const results = [];

    for (const b of this.brands) {
      if (category && b.category !== category) continue;
      if (country && b.country !== country) continue;
      const hit = this.#score(b, q, qTokens, budget);
      if (hit) results.push({ brand: b, ...hit });
    }

    results.sort(
      (x, y) => y.score - x.score || x.brand.key.length - y.brand.key.length || x.brand.slug.localeCompare(y.brand.slug),
    );
    return results.slice(0, limit).map((r) => ({ ...r, score: Math.round(r.score * 1000) / 1000 }));
  }

  #score(b, q, qTokens, budget) {
    const key = b.key;
    // Extra characters the brand has beyond the query: a mild penalty, so that
    // "google" ranks above "google-cloud-run" in every tier.
    const extra = (len) => Math.min(0.08, (Math.max(0, key.length - len) / Math.max(key.length, 1)) * 0.08);

    if (key === q) return { score: 1, match: "exact" };
    if (key.startsWith(q)) return { score: 0.9 - extra(q.length), match: "prefix" };

    if (qTokens.length > 0 && qTokens.every((t) => b.tokens.some((bt) => bt.startsWith(t)))) {
      return { score: 0.8 - extra(q.length), match: "token" };
    }
    // Substring inside one word, or starting at a word boundary: a match that
    // straddles words by accident ("nope" in "japa-n-ope-n-chain") is noise.
    if (q.length >= 3 && key.includes(q)) {
      let at = 0;
      const atBoundary = b.tokens.some((t) => {
        const hit = key.startsWith(q, at);
        at += t.length;
        return hit;
      });
      if (atBoundary || b.tokens.some((t) => t.includes(q))) {
        return { score: 0.68 - extra(q.length), match: "substring" };
      }
    }

    if (q.length >= 3) {
      // Typo against the whole name...
      const d = editDistance(q, key, budget);
      if (d <= budget) return { score: 0.62 - 0.1 * d, match: "typo", distance: d };
      // The two passes below only consider names that start like the query
      // (same first letter, or first two letters swapped): they would
      // otherwise cost a few thousand distance computations per request.
      let best = budget + 1;
      const q0 = q.charCodeAt(0);
      const k0 = key.charCodeAt(0);
      if (k0 !== q0 && !(k0 === q.charCodeAt(1) && key.charCodeAt(1) === q0) && !b.tokens.some((t) => t.charCodeAt(0) === q0)) {
        return null;
      }
      // ...against the start of a longer name ("gogle" -> "google-cloud").
      for (let len = q.length - 1; len <= q.length + 1; len++) {
        if (len < 3 || len >= key.length) continue;
        best = Math.min(best, editDistance(q, key, budget, len));
      }
      // ...or against one word of the name ("micrsoft teams" -> each word).
      if (best > budget && qTokens.length === 1) {
        for (const bt of b.tokens) {
          if (bt.length < 4 || bt === key) continue;
          const tb = Math.min(budget, typoBudget(bt.length));
          const d = editDistance(q, bt, tb);
          if (d <= tb) best = Math.min(best, d);
        }
      }
      if (best <= budget) return { score: 0.5 - 0.08 * best - extra(q.length), match: "typo", distance: best };
    }
    return null;
  }
}
