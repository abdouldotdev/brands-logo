// Crawlers and discovery: shared <head> tags, JSON-LD, robots.txt, sitemap,
// llms.txt, MCP discovery documents and the per-brand HTML pages.
// Every absolute URL is built from `base` (PUBLIC_URL), never from the Host.

export const SITE = {
  name: "Logodex",
  tagline: "Brand logo search API and MCP server",
  author: { name: "Abdoul", url: "https://abdoul.dev" },
  publisher: { name: "Laforge Studio", url: "https://laforgestudios.com" },
  logos: { name: "Rakibul Ism", url: "https://github.com/rakibulism", site: "https://rakibulism.space", repo: "https://github.com/rakibulism/brands-logo" },
  code: "https://github.com/abdouldotdev/brands-logo",
};

export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
// JSON inside <script>: keep "</script>" and friends from closing the tag.
const ld = (obj) => JSON.stringify(obj).replace(/</g, "\\u003c");

export function headTags({ base, path, title, description, image, type = "website", jsonLd = [] }) {
  const url = `${base}${path}`;
  const img = image ?? `${base}/og.png`;
  return `<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${esc(url)}">
<meta property="og:type" content="${type}">
<meta property="og:site_name" content="${SITE.name}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${esc(url)}">
<meta property="og:image" content="${esc(img)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="${esc(img)}">
<link rel="icon" href="${base}/favicon.svg" type="image/svg+xml">
<link rel="sitemap" type="application/xml" href="${base}/sitemap.xml">
<link rel="alternate" type="text/plain" title="llms.txt" href="${base}/llms.txt">
${jsonLd.map((o) => `<script type="application/ld+json">${ld(o)}</script>`).join("\n")}`;
}

const person = { "@type": "Person", name: SITE.author.name, url: SITE.author.url };
const org = { "@type": "Organization", name: SITE.publisher.name, url: SITE.publisher.url };
const credit = { "@type": "Person", name: SITE.logos.name, url: SITE.logos.url, sameAs: [SITE.logos.site] };

export function siteJsonLd(base, brands) {
  const description = `Search ${brands.toLocaleString("en")} brand logos by name, with typo tolerance, and get SVG files over a free HTTP API or a remote MCP server.`;
  return [
    {
      "@context": "https://schema.org",
      "@type": "WebAPI",
      "@id": `${base}/#api`,
      name: SITE.name,
      description,
      url: `${base}/`,
      documentation: `${base}/docs`,
      termsOfService: `${base}/docs#licence`,
      provider: org,
      author: person,
      publisher: org,
      isAccessibleForFree: true,
      sameAs: [SITE.code],
      potentialAction: {
        "@type": "SearchAction",
        target: { "@type": "EntryPoint", urlTemplate: `${base}/search?q={query}` },
        "query-input": "required name=query",
      },
    },
    {
      "@context": "https://schema.org",
      "@type": "SoftwareApplication",
      name: `${SITE.name} MCP server`,
      applicationCategory: "DeveloperApplication",
      operatingSystem: "Any",
      url: `${base}/docs#mcp`,
      description: "Remote Model Context Protocol server (Streamable HTTP) with search_logos, get_logo and list_brands tools.",
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
      author: person,
      publisher: org,
      codeRepository: SITE.code,
      contributor: credit,
    },
    {
      "@context": "https://schema.org",
      "@type": "Dataset",
      name: "Brands logo collection",
      description: "Open collection of brand logos in SVG, put together by Rakibul Ism. Logos remain trademarks of their owners.",
      url: SITE.logos.repo,
      creator: credit,
      isAccessibleForFree: true,
      encodingFormat: "image/svg+xml",
    },
  ];
}

export function robotsTxt(base, canonical) {
  // The non-canonical hostname stays crawlable so crawlers can read its
  // noindex header and canonical links.
  return `# ${SITE.name}${canonical ? "" : ` (mirror: the canonical site is ${base})`}
User-agent: *
Allow: /
Disallow: /search
Disallow: /mcp

Sitemap: ${base}/sitemap.xml
`;
}

export function sitemapXml(base, index, lastmod) {
  const urls = [`${base}/`, `${base}/brands.html`, ...index.brands.map((b) => `${base}/brand/${b.slug}`)];
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `<url><loc>${esc(u)}</loc><lastmod>${lastmod}</lastmod></url>`).join("\n")}
</urlset>
`;
}

export function llmsTxt(base, brands) {
  return `# ${SITE.name}

> Free brand logo search API and remote MCP server. Search ${brands.toLocaleString("en")} brands by name (typo-tolerant) and get their SVG logos. No key, open CORS.

Logos come from the brands-logo collection by ${SITE.logos.name} (${SITE.logos.repo}). Every logo is a trademark of its owner: use it to identify the brand and check the brand's guidelines. Built by ${SITE.author.name} (${SITE.author.url}), published by ${SITE.publisher.name} (${SITE.publisher.url}).

## API

- [Documentation](${base}/docs): routes, parameters, examples, ranking rules
- [OpenAPI 3.1](${base}/openapi.json): machine-readable spec
- \`GET ${base}/search?q=<name>&limit=<1-50>\`: fuzzy search (default). Each result has name, slug, category, logo URL, variants (icon, wordmark), score and match kind. Add \`mode=exact\` for the one brand whose normalised name equals q (404 otherwise).
- \`GET ${base}/logo/<slug>?variant=icon|wordmark\`: the SVG file. Unknown slugs return 404 with suggestions.
- \`GET ${base}/brands?page=1&per_page=100&category=<key>\`: alphabetical list
- \`GET ${base}/categories\`: category keys and names

## MCP server

- Endpoint: ${base}/mcp (Streamable HTTP, stateless, no auth)
- Tools: search_logos(query, mode, limit, category), get_logo(slug, variant) returns the SVG markup and URL, list_brands(page, per_page, category)
- Claude Code: \`claude mcp add --transport http logodex ${base}/mcp\`
- Cursor: \`{"mcpServers":{"logodex":{"url":"${base}/mcp"}}}\`

## Pages

- [Brand pages](${base}/brands.html): one page per brand with its logo, SVG copy and download
- [Source code](${SITE.code})
`;
}

export function mcpServerCard(base) {
  return {
    $schema: "https://static.modelcontextprotocol.io/schemas/2025-12-11/server.schema.json",
    name: "io.github.abdouldotdev/logodex",
    title: SITE.name,
    description: "Search ~13,000 brand logos by name (typo-tolerant) and get their SVG markup and URLs.",
    version: "1.1.0",
    websiteUrl: `${base}/docs`,
    repository: { url: SITE.code, source: "github", subfolder: "api" },
    remotes: [{ type: "streamable-http", url: `${base}/mcp` }],
  };
}

const PAGE_CSS = `
  :root { --fg:#1d1d1f; --muted:#5f6368; --line:#e3e3e6; --bg:#fff; --soft:#f6f6f8; --accent:#3446d4; }
  @media (prefers-color-scheme: dark) { :root { --fg:#ececf1; --muted:#a0a0aa; --line:#2c2c33; --bg:#141418; --soft:#1d1d23; --accent:#8a97ff; } }
  * { box-sizing: border-box; }
  body { margin:0; font:16px/1.6 system-ui,-apple-system,"Segoe UI",sans-serif; color:var(--fg); background:var(--bg); }
  main { max-width: 860px; margin: 0 auto; padding: 32px 24px 80px; }
  nav { font-size: 0.9rem; margin-bottom: 24px; } nav a { color: var(--muted); }
  a { color: var(--accent); }
  h1 { font-size: 1.9rem; margin: 0 0 6px; letter-spacing: -0.02em; }
  .lead { color: var(--muted); margin: 0 0 24px; }
  .variants { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 16px; }
  .variant { border: 1px solid var(--line); border-radius: 12px; padding: 20px; display: flex; flex-direction: column; align-items: center; gap: 14px; }
  .variant h2 { font-size: 0.85rem; text-transform: uppercase; letter-spacing: 0.05em; color: var(--muted); margin: 0; }
  .variant img { height: 96px; max-width: 100%; object-fit: contain; background: #fff; border-radius: 10px; padding: 10px; }
  .actions { display: flex; gap: 8px; flex-wrap: wrap; justify-content: center; }
  .btn { font: inherit; font-size: 0.85rem; height: 36px; padding: 0 12px; border: 1px solid var(--line); border-radius: 8px; background: var(--bg); color: var(--fg); cursor: pointer; text-decoration: none; display: inline-flex; align-items: center; }
  .btn:hover { border-color: var(--accent); color: var(--accent); }
  .btn:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
  code, pre { font: 0.85em ui-monospace,SFMono-Regular,Menlo,monospace; background: var(--soft); border-radius: 6px; }
  code { padding: 1px 5px; } pre { padding: 12px 14px; overflow-x: auto; border: 1px solid var(--line); }
  h3 { margin: 32px 0 8px; font-size: 1.05rem; }
  .related { display: flex; flex-wrap: wrap; gap: 6px 14px; font-size: 0.92rem; padding: 0; list-style: none; }
  .note { color: var(--muted); font-size: 0.88rem; }
  footer { margin-top: 48px; padding-top: 16px; border-top: 1px solid var(--line); color: var(--muted); font-size: 0.88rem; }
  .sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
`;

const FOOTER = `<footer>Brought to you by <a href="${SITE.publisher.url}"><strong>${SITE.publisher.name}</strong></a> · logos collected by <a href="${SITE.logos.url}">${SITE.logos.name}</a> · every logo is a trademark of its owner, shown for identification only.</footer>`;

// Same-origin paths only, so the page works behind any proxy.
const PAGE_SCRIPT = `<script>
document.querySelectorAll('[data-copy]').forEach((btn) => btn.addEventListener('click', async () => {
  const label = btn.textContent;
  try {
    const text = await (await fetch(btn.dataset.copy)).text();
    try { await navigator.clipboard.writeText(text); }
    catch { const ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.append(ta); ta.select(); document.execCommand('copy'); ta.remove(); }
    btn.textContent = 'Copied';
    document.getElementById('announce').textContent = 'SVG copied to the clipboard';
  } catch { btn.textContent = 'Copy failed'; }
  setTimeout(() => { btn.textContent = label; }, 1500);
}));
</script>`;

export function brandPage(base, brand, { categoryName, related }) {
  const title = `${brand.name} logo SVG: download or copy | ${SITE.name}`;
  const variants = ["icon", "wordmark"].filter((v) => brand[v]);
  const fileOf = (v) => `${brand.slug}${v === "wordmark" ? "-wordmark" : ""}.svg`;
  const description =
    `Free ${brand.name} logo in SVG${variants.length === 2 ? " (icon and wordmark)" : ""}. ` +
    `Copy the SVG code or download the file, or fetch it from the ${SITE.name} API and MCP server.`;
  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "ImageObject",
      name: `${brand.name} logo`,
      contentUrl: `${base}/logos/${fileOf(variants[0])}`,
      encodingFormat: "image/svg+xml",
      url: `${base}/brand/${brand.slug}`,
      creditText: `Logo: ${brand.name} (trademark of its owner). Collection: ${SITE.logos.name}.`,
      acquireLicensePage: `${base}/docs#licence`,
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: SITE.name, item: `${base}/` },
        { "@type": "ListItem", position: 2, name: "Brands", item: `${base}/brands.html` },
        { "@type": "ListItem", position: 3, name: brand.name, item: `${base}/brand/${brand.slug}` },
      ],
    },
  ];
  const cards = variants
    .map((v) => {
      const f = fileOf(v);
      const label = v === "icon" ? "Icon" : "Logo + name";
      return `<section class="variant">
<h2>${label}</h2>
<img src="/logos/${f}" alt="${esc(brand.name)} ${v === "icon" ? "icon" : "wordmark"} logo" width="200" height="96">
<div class="actions">
  <button type="button" class="btn" data-copy="/logos/${f}" aria-label="Copy ${esc(brand.name)} ${label} SVG code">Copy SVG</button>
  <a class="btn" href="/logos/${f}" download="${f}" aria-label="Download ${esc(brand.name)} ${label} SVG">Download</a>
</div>
</section>`;
    })
    .join("\n");

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${headTags({ base, path: `/brand/${brand.slug}`, title, description, jsonLd })}
<style>${PAGE_CSS}</style>
</head>
<body>
<main>
<nav><a href="/">${SITE.name}</a> / <a href="/brands.html">Brands</a> / ${esc(brand.name)}</nav>
<h1>${esc(brand.name)} logo</h1>
<p class="lead">${esc(brand.name)} logo in SVG${categoryName ? `, category ${esc(categoryName)}` : ""}. Copy the code or download the file.</p>
<div class="variants">
${cards}
</div>
<p class="sr-only" id="announce" aria-live="polite"></p>
<h3>Use it from code</h3>
<pre><code>&lt;img src="${base}/logo/${brand.slug}" alt="${esc(brand.name)}" height="32"&gt;
curl -o ${brand.slug}.svg ${base}/logo/${brand.slug}</code></pre>
<p class="note">AI assistants can fetch it with the ${SITE.name} <a href="/docs#mcp">MCP server</a>: <code>get_logo(slug: "${brand.slug}")</code>.</p>
${related.length ? `<h3>Related brands</h3>\n<ul class="related">${related.map((r) => `<li><a href="/brand/${r.slug}">${esc(r.name)} logo</a></li>`).join("")}</ul>` : ""}
<p class="note">${esc(brand.name)} and its logo are trademarks of their owner, shown here for identification only, with no endorsement implied. Check the brand's guidelines before use.</p>
${FOOTER}
</main>
${PAGE_SCRIPT}
</body>
</html>`;
}

export function brandsIndexPage(base, index) {
  const groups = new Map();
  for (const b of index.brands) {
    const k = /[a-z]/.test(b.slug[0]) ? b.slug[0].toUpperCase() : "0-9";
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(b);
  }
  const title = `All ${index.brands.length.toLocaleString("en")} brand logos (SVG) | ${SITE.name}`;
  const description = `Browse ${index.brands.length.toLocaleString("en")} brand logos in SVG, from A to Z. Each page has the icon and wordmark to copy or download.`;
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${headTags({ base, path: "/brands.html", title, description })}
<style>${PAGE_CSS} .az { display: flex; flex-wrap: wrap; gap: 6px 10px; margin-bottom: 20px; } .letter { columns: 4 160px; font-size: 0.88rem; } .letter a { display: block; }</style>
</head>
<body>
<main>
<nav><a href="/">${SITE.name}</a> / Brands</nav>
<h1>All brand logos</h1>
<p class="lead">${index.brands.length.toLocaleString("en")} brands. Search them on the <a href="/">home page</a>.</p>
<div class="az">${[...groups.keys()].map((k) => `<a href="#l-${k}">${k}</a>`).join("")}</div>
${[...groups].map(([k, list]) => `<h3 id="l-${k}">${k}</h3>\n<div class="letter">${list.map((b) => `<a href="/brand/${b.slug}">${esc(b.name)}</a>`).join("")}</div>`).join("\n")}
${FOOTER}
</main>
</body>
</html>`;
}

export const FAVICON = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#3446d4"/><circle cx="27" cy="27" r="13" fill="none" stroke="#fff" stroke-width="6"/><path d="M37 37l12 12" stroke="#fff" stroke-width="7" stroke-linecap="round"/></svg>`;
