// Human-readable documentation, served at GET / and GET /docs.
export const CODE_URL = "https://github.com/abdouldotdev/brands-logo/tree/master/api";

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

export function docsHtml(origin, { source, brands, files }) {
  const o = esc(origin);
  const link = (path) => `<a href="${o}${esc(path)}"><code>${esc(path)}</code></a>`;
  const exampleResult = JSON.stringify(
    {
      query: "gogle",
      mode: "fuzzy",
      count: 1,
      results: [
        {
          name: "Google",
          slug: "google",
          category: "cloud",
          category_name: "Cloud, Hosting & Infrastructure",
          logo: `${origin}/logos/google.svg`,
          variants: {
            icon: {
              format: "svg",
              url: `${origin}/logos/google.svg`,
              file: "logos/google.svg",
              source: `https://cdn.jsdelivr.net/gh/${source.repo}@${source.commit.slice(0, 7)}…/logos/google.svg`,
            },
          },
          score: 0.52,
          match: "typo",
        },
      ],
    },
    null,
    2,
  );

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Brands Logo API</title>
<meta name="description" content="Search and serve ${brands} brand logos (SVG) over a public HTTP API.">
<style>
  :root { --fg:#1d1d1f; --muted:#5f6368; --line:#e3e3e6; --bg:#fff; --soft:#f6f6f8; --accent:#3446d4; }
  @media (prefers-color-scheme: dark) { :root { --fg:#ececf1; --muted:#a0a0aa; --line:#2c2c33; --bg:#141418; --soft:#1d1d23; --accent:#8a97ff; } }
  * { box-sizing: border-box; }
  body { margin:0; font:16px/1.6 system-ui,-apple-system,"Segoe UI",sans-serif; color:var(--fg); background:var(--bg); }
  main { max-width: 860px; margin: 0 auto; padding: 48px 24px 96px; }
  h1 { font-size: 2rem; margin: 0 0 4px; letter-spacing: -0.02em; }
  h2 { font-size: 1.3rem; margin: 48px 0 12px; padding-top: 8px; border-top: 1px solid var(--line); }
  h3 { font-size: 1.05rem; margin: 28px 0 8px; }
  p, li { color: var(--fg); }
  .lead { color: var(--muted); margin: 0 0 20px; }
  a { color: var(--accent); }
  code { font: 0.88em ui-monospace,SFMono-Regular,Menlo,monospace; background: var(--soft); padding: 1px 5px; border-radius: 4px; }
  pre { background: var(--soft); border: 1px solid var(--line); border-radius: 8px; padding: 14px 16px; overflow-x: auto; font-size: 0.85rem; line-height: 1.5; }
  pre code { background: none; padding: 0; }
  table { width: 100%; border-collapse: collapse; font-size: 0.93rem; margin: 8px 0; }
  th, td { text-align: left; padding: 8px 10px; border-bottom: 1px solid var(--line); vertical-align: top; }
  th { font-weight: 600; color: var(--muted); font-size: 0.82rem; text-transform: uppercase; letter-spacing: 0.04em; }
  .links { display: flex; flex-wrap: wrap; gap: 8px 18px; margin: 0 0 8px; }
  .try { display: flex; gap: 8px; margin: 24px 0 12px; }
  .try input { flex: 1; font: inherit; padding: 10px 12px; border: 1px solid var(--line); border-radius: 8px; background: var(--bg); color: var(--fg); }
  .try select { font: inherit; padding: 0 10px; border: 1px solid var(--line); border-radius: 8px; background: var(--bg); color: var(--fg); }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(120px, 1fr)); gap: 10px; min-height: 20px; }
  .card { border: 1px solid var(--line); border-radius: 8px; padding: 12px 8px; text-align: center; font-size: 0.8rem; text-decoration: none; color: var(--fg); }
  .card img { width: 40px; height: 40px; object-fit: contain; display: block; margin: 0 auto 8px; background: #fff; border-radius: 6px; padding: 3px; }
  .card span { display: block; color: var(--muted); font-size: 0.72rem; }
  .note { color: var(--muted); font-size: 0.9rem; }
  .method { font-weight: 700; font-size: 0.78rem; color: var(--accent); margin-right: 6px; }
</style>
</head>
<body>
<main>
<h1>Brands Logo API</h1>
<p class="lead">Search ${brands.toLocaleString("en")} brands and get their SVG logos (${files.toLocaleString("en")} files, icons and wordmarks) from a public HTTP API. Open CORS, no key.</p>
<div class="links">
  <a href="${o}/openapi.json">OpenAPI 3.1 spec</a>
  <a href="${o}/api">JSON summary</a>
  <a href="${esc(CODE_URL)}">Source code</a>
  <a href="https://github.com/${esc(source.repo)}">Logo collection</a>
</div>

<form class="try" id="try" onsubmit="return false">
  <input id="q" placeholder="Try a search: gogle, micrsoft, Hugging Face…" value="gogle" autocomplete="off" aria-label="Search query">
  <select id="mode" aria-label="Mode"><option value="fuzzy">fuzzy</option><option value="exact">exact</option></select>
</form>
<div class="grid" id="results" aria-live="polite"></div>
<p class="note" id="status"></p>

<h2>Base URL</h2>
<pre><code>${o}</code></pre>

<h2>Routes</h2>
<table>
<tr><th>Route</th><th>What it does</th><th>Live example</th></tr>
<tr><td><span class="method">GET</span><code>/search</code></td><td>Exact or fuzzy search.</td><td>${link("/search?q=gogle&limit=5")}</td></tr>
<tr><td><span class="method">GET</span><code>/logo/{slug}</code></td><td>Serves a brand's SVG (or redirects to it).</td><td>${link("/logo/github?variant=wordmark")}</td></tr>
<tr><td><span class="method">GET</span><code>/logos/{file}.svg</code></td><td>Static file, cached one day.</td><td>${link("/logos/google.svg")}</td></tr>
<tr><td><span class="method">GET</span><code>/brands</code></td><td>Alphabetical list, paginated.</td><td>${link("/brands?page=1&per_page=20")}</td></tr>
<tr><td><span class="method">GET</span><code>/categories</code></td><td>Category keys, names, counts.</td><td>${link("/categories")}</td></tr>
<tr><td><span class="method">GET</span><code>/openapi.json</code></td><td>OpenAPI 3.1 spec.</td><td>${link("/openapi.json")}</td></tr>
<tr><td><span class="method">GET</span><code>/api</code></td><td>JSON summary (also <code>/</code> with <code>Accept: application/json</code>).</td><td>${link("/api")}</td></tr>
</table>

<h3>GET /search</h3>
<table>
<tr><th>Param</th><th>Default</th><th>Description</th></tr>
<tr><td><code>q</code></td><td>required</td><td>Text to search, up to 100 characters.</td></tr>
<tr><td><code>mode</code></td><td><code>fuzzy</code></td><td><code>fuzzy</code>: ranked list with a <code>score</code> in [0, 1] and the kind of <code>match</code>. <code>exact</code>: the single brand whose normalised name equals <code>q</code>, or a 404. Example: ${link("/search?q=Microsoft&mode=exact")}</td></tr>
<tr><td><code>limit</code></td><td><code>10</code></td><td>Fuzzy only, 1 to 50 (higher values are capped).</td></tr>
<tr><td><code>category</code></td><td>none</td><td>Restrict to one key from <code>/categories</code>. Example: ${link("/search?q=open&category=ai")}</td></tr>
</table>

<h3>GET /logo/{slug}</h3>
<table>
<tr><th>Param</th><th>Default</th><th>Description</th></tr>
<tr><td><code>slug</code></td><td>required</td><td>Brand slug. Normalised, so ${link("/logo/GitHub")} works. A <code>-wordmark</code> suffix selects the wordmark. Unknown slugs get a 404 with up to 5 <code>suggestions</code>.</td></tr>
<tr><td><code>variant</code></td><td><code>icon</code></td><td><code>icon</code> or <code>wordmark</code>. Falls back to the wordmark when a brand has no icon.</td></tr>
<tr><td><code>redirect</code></td><td>off</td><td><code>1</code> answers 302 to <code>/logos/{file}.svg</code> instead of serving the file. Example: ${link("/logo/github?redirect=1")}</td></tr>
</table>

<h3>GET /brands</h3>
<table>
<tr><th>Param</th><th>Default</th><th>Description</th></tr>
<tr><td><code>page</code></td><td><code>1</code></td><td>Page number, from 1.</td></tr>
<tr><td><code>per_page</code></td><td><code>100</code></td><td>1 to 500 (higher values are capped).</td></tr>
<tr><td><code>category</code></td><td>none</td><td>Restrict to one category key.</td></tr>
</table>

<h2>Responses</h2>
<p>Every brand has the same shape. <code>name</code> is derived from the slug (the collection has no display names). <code>variants</code> lists only the files that exist: <code>icon</code>, <code>wordmark</code> or both, all SVG. <code>source</code> is the same file on jsDelivr, pinned to the indexed commit.</p>
<pre><code>${esc(exampleResult)}</code></pre>
<p>Exact mode returns <code>{"query", "mode": "exact", "result": Brand}</code>. <code>/brands</code> returns <code>{"page", "per_page", "total", "pages", "items": [Brand]}</code>.</p>
<p>Errors are JSON with the HTTP status repeated in the body:</p>
<pre><code>{ "error": { "status": 404, "code": "brand_not_found", "message": "No brand named exactly 'gogle'." } }</code></pre>
<p class="note">Codes: <code>missing_query</code>, <code>query_too_long</code>, <code>invalid_mode</code>, <code>invalid_limit</code>, <code>invalid_category</code>, <code>invalid_pagination</code>, <code>invalid_variant</code>, <code>brand_not_found</code>, <code>variant_not_found</code>, <code>not_found</code>, <code>method_not_allowed</code>.</p>

<h2>Examples</h2>
<h3>curl</h3>
<pre><code>curl '${o}/search?q=micrsoft&amp;limit=3'
curl '${o}/search?q=Hugging%20Face&amp;mode=exact'
curl -o github.svg '${o}/logo/github'</code></pre>
<h3>JavaScript</h3>
<pre><code>const res = await fetch('${o}/search?q=' + encodeURIComponent('gogle') + '&amp;limit=5');
const { results } = await res.json();
console.log(results[0].slug, results[0].score);   // "google" 0.52

// Exact lookup: 404 when nothing matches.
const exact = await fetch('${o}/search?mode=exact&amp;q=GitHub');
if (exact.ok) {
  const { result } = await exact.json();
  document.querySelector('img').src = result.variants.wordmark?.url ?? result.logo;
}</code></pre>
<h3>HTML</h3>
<pre><code>&lt;img src="${o}/logo/stripe" alt="Stripe" width="32" height="32"&gt;</code></pre>

<h2>How the search ranks</h2>
<p>The query and every brand name are normalised first: accents removed, lower case, <code>&amp;</code> read as <code>and</code>, and spaces, dashes and punctuation ignored. <code>Hugging_FACE</code>, <code>hugging face</code> and <code>huggingface</code> are the same query. Fuzzy results fall into tiers, best first:</p>
<table>
<tr><th>Match</th><th>Score</th><th>Example</th></tr>
<tr><td><code>exact</code></td><td>1.0</td><td><code>NÉTFLÎX</code> → netflix</td></tr>
<tr><td><code>prefix</code></td><td>about 0.9</td><td><code>google</code> → google-cloud</td></tr>
<tr><td><code>token</code></td><td>about 0.8</td><td><code>cloud google</code>: each word starts a word of the name</td></tr>
<tr><td><code>substring</code></td><td>about 0.68</td><td><code>flix</code> → netflix (inside a word, or from a word boundary)</td></tr>
<tr><td><code>typo</code></td><td>0.62 to 0.2</td><td><code>gogle</code> → google, <code>micrsoft</code> → microsoft</td></tr>
</table>
<p>Typos use a bounded Damerau-Levenshtein distance (insertions, deletions, substitutions, swapped letters): 1 edit for queries up to 5 characters, 2 up to 9, 3 beyond. It is measured against the whole name, against its start (so <code>gogle</code> also finds google-cloud), and against each word. Each edit lowers the score. Within a tier, names with fewer extra characters rank higher, so <code>google</code> comes before <code>google-cloud-run</code>. The start and word typo passes only consider names that begin with the query's first letter, or its first two letters swapped.</p>

<h2>Licence</h2>
<p>The logo collection, <a href="https://github.com/${esc(source.repo)}">${esc(source.repo)}</a>, is MIT licensed for its code. Its licence states that the logo files are <strong>not</strong> covered: every logo is a trademark or copyrighted work of its owner, provided for identification only, with no right of use granted and no endorsement implied. This API serves them unchanged. Check each brand's guidelines before using a logo.</p>
<p class="note">Indexed commit <code>${esc(source.commit.slice(0, 7))}</code> · <a href="${esc(CODE_URL)}">source code</a></p>
</main>
<script>
(() => {
  const q = document.getElementById('q'), mode = document.getElementById('mode');
  const out = document.getElementById('results'), status = document.getElementById('status');
  let timer, seq = 0;
  const run = async () => {
    const text = q.value.trim(), id = ++seq;
    if (!text) { out.replaceChildren(); status.textContent = ''; return; }
    const res = await fetch('/search?limit=12&mode=' + mode.value + '&q=' + encodeURIComponent(text));
    const body = await res.json();
    if (id !== seq) return;
    const list = body.results ?? (body.result ? [body.result] : []);
    out.replaceChildren(...list.map((b) => {
      const a = document.createElement('a');
      a.className = 'card'; a.href = '/logo/' + b.slug;
      const img = document.createElement('img'); img.src = b.logo; img.alt = ''; img.loading = 'lazy';
      const span = document.createElement('span');
      span.textContent = b.score !== undefined ? b.match + ' ' + b.score : 'exact';
      a.append(img, b.name, span);
      return a;
    }));
    status.textContent = res.ok ? '' : body.error.message;
  };
  q.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(run, 150); });
  mode.addEventListener('change', run);
  run();
})();
</script>
</body>
</html>`;
}
