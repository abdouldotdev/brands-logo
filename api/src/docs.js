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
<link rel="canonical" href="${o}/docs">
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
  @media (max-width: 700px) { table { display: block; overflow-x: auto; } td code { overflow-wrap: anywhere; } }
  th { font-weight: 600; color: var(--muted); font-size: 0.82rem; text-transform: uppercase; letter-spacing: 0.04em; }
  .links { display: flex; flex-wrap: wrap; gap: 8px 18px; margin: 0 0 8px; }
  .try { display: flex; gap: 8px; margin: 24px 0 12px; }
  .try input { flex: 1; font: inherit; padding: 10px 12px; border: 1px solid var(--line); border-radius: 8px; background: var(--bg); color: var(--fg); }
  .try select { font: inherit; padding: 0 10px; border: 1px solid var(--line); border-radius: 8px; background: var(--bg); color: var(--fg); }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(120px, 1fr)); gap: 10px; min-height: 20px; }
  .grid { grid-template-columns: repeat(auto-fill, minmax(170px, 1fr)); }
  .card { border: 1px solid var(--line); border-radius: 10px; padding: 12px 10px 10px; text-align: center; font-size: 0.85rem; color: var(--fg); display: flex; flex-direction: column; align-items: center; gap: 6px; }
  .card .brand { color: var(--fg); text-decoration: none; display: flex; flex-direction: column; align-items: center; gap: 6px; font-weight: 600; overflow-wrap: anywhere; }
  .card .brand:hover { color: var(--accent); }
  .card img { width: 44px; height: 44px; object-fit: contain; display: block; background: #fff; border-radius: 8px; padding: 4px; }
  .meta { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; justify-content: center; }
  .badge { display: inline-block; font-size: 0.7rem; font-weight: 600; padding: 1px 8px; border-radius: 999px; background: var(--soft); color: var(--muted); border: 1px solid var(--line); }
  .badge.exact { color: #137333; background: #e6f4ea; border-color: #c4e5cd; }
  .badge.prefix, .badge.token { color: #1a4fb8; background: #e8f0fe; border-color: #c9dafc; }
  .badge.substring { color: #7a4d00; background: #fef3e0; border-color: #f6dfb5; }
  .badge.typo { color: #8a3b9c; background: #f6e9f9; border-color: #e7cdee; }
  @media (prefers-color-scheme: dark) { .badge.exact, .badge.prefix, .badge.token, .badge.substring, .badge.typo { background: var(--soft); border-color: var(--line); filter: brightness(1.6); } }
  .score { font-size: 0.7rem; color: var(--muted); font-variant-numeric: tabular-nums; opacity: 0.8; }
  .actions { display: grid; grid-template-columns: 1fr 1fr; gap: 4px; margin-top: 2px; width: 100%; }
  .actions > :first-child, .actions > :nth-child(2):last-child { grid-column: 1 / -1; }
  .btn { font: inherit; font-size: 0.75rem; min-height: 32px; padding: 4px 6px; border: 1px solid var(--line); border-radius: 7px; background: var(--bg); color: var(--fg); cursor: pointer; text-decoration: none; display: inline-flex; align-items: center; justify-content: center; }
  .btn:hover { border-color: var(--accent); color: var(--accent); }
  .btn:focus-visible, .card .brand:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
  .btn.done { color: #137333; border-color: #137333; }
  @media (pointer: coarse) { .btn { min-height: 40px; padding: 6px 12px; } }
  .sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
  footer { margin-top: 56px; padding-top: 20px; border-top: 1px solid var(--line); color: var(--muted); font-size: 0.9rem; display: flex; flex-wrap: wrap; justify-content: space-between; gap: 8px 24px; }
  footer strong { color: var(--fg); }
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
  <a href="#mcp">MCP server</a>
  <a href="https://github.com/${esc(source.repo)}">Logo collection by Rakibul Ism</a>
</div>

<form class="try" id="try" onsubmit="return false">
  <input id="q" placeholder="Try a search: gogle, micrsoft, Hugging Face…" value="gogle" autocomplete="off" aria-label="Search query">
  <select id="mode" aria-label="Mode"><option value="fuzzy">fuzzy</option><option value="exact">exact</option></select>
</form>
<div class="grid" id="results"></div>
<p class="note" id="status" aria-live="polite"></p>
<p class="sr-only" id="announce" aria-live="polite"></p>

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

<h2 id="mcp">MCP server</h2>
<p>The same search is available to AI assistants as a remote <a href="https://modelcontextprotocol.io">Model Context Protocol</a> server. It uses the Streamable HTTP transport, needs no key and keeps no session.</p>
<pre><code>${o}/mcp</code></pre>
<table>
<tr><th>Tool</th><th>Arguments</th><th>Returns</th></tr>
<tr><td><code>search_logos</code></td><td><code>query</code>, <code>mode</code> (<code>fuzzy</code> | <code>exact</code>), <code>limit</code> (1 to 50), <code>category</code></td><td>Ranked brands with score and match kind, as in <code>/search</code>.</td></tr>
<tr><td><code>get_logo</code></td><td><code>slug</code>, <code>variant</code> (<code>icon</code> | <code>wordmark</code>)</td><td>The SVG markup and its public URL.</td></tr>
<tr><td><code>list_brands</code></td><td><code>page</code>, <code>per_page</code> (1 to 200), <code>category</code></td><td>Alphabetical page of brands.</td></tr>
</table>
<h3>Claude Code</h3>
<pre><code>claude mcp add --transport http brands-logo ${o}/mcp</code></pre>
<h3>Claude Desktop and claude.ai</h3>
<p>Settings → Connectors → <em>Add custom connector</em>, name <code>Brands Logo</code>, URL <code>${o}/mcp</code>. With an older Desktop build that has no custom connectors, add this to <code>claude_desktop_config.json</code>:</p>
<pre><code>{
  "mcpServers": {
    "brands-logo": { "command": "npx", "args": ["-y", "mcp-remote", "${o}/mcp"] }
  }
}</code></pre>
<h3>Cursor</h3>
<p>In <code>~/.cursor/mcp.json</code> (or <code>.cursor/mcp.json</code> in a project):</p>
<pre><code>{
  "mcpServers": {
    "brands-logo": { "url": "${o}/mcp" }
  }
}</code></pre>
<h3>VS Code</h3>
<pre><code>code --add-mcp '{"name":"brands-logo","type":"http","url":"${o}/mcp"}'</code></pre>
<h3>Raw JSON-RPC</h3>
<pre><code>curl -s ${o}/mcp -H 'Content-Type: application/json' -H 'Accept: application/json, text/event-stream' \\
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"search_logos","arguments":{"query":"gogle","limit":3}}}'</code></pre>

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

<h2>Credits</h2>
<p>The logos come from <a href="https://github.com/rakibulism/brands-logo">brands-logo</a>, the collection put together by <strong>Rakibul Ism</strong> (<a href="https://github.com/rakibulism">GitHub</a> · <a href="https://rakibulism.space">rakibulism.space</a>). This API indexes it unchanged. The API, its search and the MCP server are built by <a href="https://laforgestudios.com">Laforge Studio</a>.</p>

<h2>Licence</h2>
<p>The logo collection, <a href="https://github.com/${esc(source.repo)}">${esc(source.repo)}</a>, is MIT licensed for its code. Its licence states that the logo files are <strong>not</strong> covered: every logo is a trademark or copyrighted work of its owner, provided for identification only, with no right of use granted and no endorsement implied. This API serves them unchanged. Check each brand's guidelines before using a logo.</p>
<footer>
  <span>Brought to you by <a href="https://laforgestudios.com"><strong>Laforge Studio</strong></a> · logos by <a href="https://github.com/rakibulism">Rakibul Ism</a></span>
  <span>Indexed commit <code>${esc(source.commit.slice(0, 7))}</code> · <a href="${esc(CODE_URL)}">source code</a></span>
</footer>
</main>
<script>
(() => {
  const q = document.getElementById('q'), mode = document.getElementById('mode');
  const out = document.getElementById('results'), status = document.getElementById('status');
  const announce = document.getElementById('announce');
  // API values stay as they are; these are only display labels.
  const LABELS = { exact: 'Exact match', prefix: 'Starts with', token: 'Word match', substring: 'Contains', typo: 'Close spelling' };
  let timer, seq = 0;

  const el = (tag, props = {}, ...children) => {
    const n = Object.assign(document.createElement(tag), props);
    n.append(...children);
    return n;
  };
  const say = (text) => { announce.textContent = ''; setTimeout(() => { announce.textContent = text; }, 30); };

  const copyText = async (text) => {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
    const ta = el('textarea', { value: text });
    ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.append(ta); ta.select();
    const ok = document.execCommand('copy'); ta.remove();
    if (!ok) throw new Error('copy failed');
  };

  const copyButton = (b) => {
    const btn = el('button', { type: 'button', className: 'btn', textContent: 'Copy SVG' });
    btn.setAttribute('aria-label', 'Copy ' + b.name + ' SVG code');
    btn.addEventListener('click', async () => {
      try {
        // Safari needs the clipboard write to start inside the click: hand it a promise.
        const text = fetch(b.logo).then((r) => { if (!r.ok) throw new Error(r.status); return r.text(); });
        if (navigator.clipboard && window.ClipboardItem && window.isSecureContext) {
          await navigator.clipboard.write([new ClipboardItem({ 'text/plain': text.then((t) => new Blob([t], { type: 'text/plain' })) })]);
        } else {
          await copyText(await text);
        }
        btn.textContent = 'Copied'; btn.classList.add('done');
        say(b.name + ' SVG copied to the clipboard');
      } catch {
        btn.textContent = 'Copy failed';
        say('Could not copy the ' + b.name + ' SVG');
      }
      setTimeout(() => { btn.textContent = 'Copy SVG'; btn.classList.remove('done'); }, 1600);
    });
    return btn;
  };

  const downloadLink = (b, variant, label) => {
    const v = b.variants[variant];
    const a = el('a', { className: 'btn', href: v.url, textContent: label });
    a.download = v.file.split('/').pop();
    a.setAttribute('aria-label', 'Download ' + b.name + ' ' + variant + ' as ' + a.download);
    return a;
  };

  const card = (b) => {
    const img = el('img', { src: b.logo, alt: '', loading: 'lazy', width: 44, height: 44 });
    const brand = el('a', { className: 'brand', href: '/logo/' + b.slug }, img, el('span', { textContent: b.name }));
    const meta = el('div', { className: 'meta' });
    const kind = b.match ?? 'exact';
    meta.append(el('span', { className: 'badge ' + kind, textContent: LABELS[kind] ?? kind, title: 'match: ' + kind }));
    if (b.score !== undefined && kind !== 'exact') {
      const pct = Math.round(b.score * 100) + '%';
      meta.append(el('span', { className: 'score', textContent: pct, title: 'score ' + b.score }));
    }
    const actions = el('div', { className: 'actions' }, copyButton(b));
    const primary = b.variants.icon ? 'icon' : 'wordmark';
    actions.append(downloadLink(b, primary, 'Download'));
    if (primary === 'icon' && b.variants.wordmark) actions.append(downloadLink(b, 'wordmark', 'Wordmark'));
    return el('div', { className: 'card' }, brand, meta, actions);
  };

  const run = async () => {
    const text = q.value.trim(), id = ++seq;
    if (!text) { out.replaceChildren(); status.textContent = ''; return; }
    let res, body;
    try {
      res = await fetch('/search?limit=12&mode=' + mode.value + '&q=' + encodeURIComponent(text));
      body = await res.json();
    } catch {
      if (id === seq) status.textContent = 'Search failed, check your connection.';
      return;
    }
    if (id !== seq) return;
    const list = body.results ?? (body.result ? [body.result] : []);
    out.replaceChildren(...list.map(card));
    status.textContent = res.ok ? (list.length ? list.length + ' result' + (list.length > 1 ? 's' : '') : 'No result.') : body.error.message;
  };
  q.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(run, 150); });
  mode.addEventListener('change', run);
  run();
})();
</script>
</body>
</html>`;
}
