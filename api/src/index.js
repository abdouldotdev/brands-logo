import data from "./brands.json";
import { BrandIndex } from "./search.js";
import { docsHtml, CODE_URL } from "./docs.js";
import { openapi } from "./openapi.js";
import { handleMcp } from "./mcp.js";
import { robotsTxt, sitemapXml, llmsTxt, mcpServerCard, brandPage, brandsIndexPage, FAVICON } from "./seo.js";

const index = new BrandIndex(data);
const MAX_LIMIT = 50;
const MAX_PER_PAGE = 500;

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, HEAD, POST, OPTIONS",
  "Access-Control-Allow-Headers": "*",
  "Access-Control-Expose-Headers": "Mcp-Session-Id, Mcp-Protocol-Version",
  "Access-Control-Max-Age": "86400",
};

function json(body, status = 200, cache = "public, max-age=3600", extra = {}) {
  return new Response(JSON.stringify(body, null, 2), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": cache, ...CORS, ...extra },
  });
}

function html(body, extra = {}) {
  return new Response(body, {
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=3600", ...CORS, ...extra },
  });
}

const error = (status, code, message, extra = {}) =>
  json({ error: { status, code, message, ...extra } }, status, "public, max-age=60");

function intParam(url, name, fallback, min, max) {
  const raw = url.searchParams.get(name);
  if (raw === null || raw === "") return fallback;
  const n = Number(raw);
  if (!Number.isInteger(n)) return NaN;
  return Math.min(Math.max(n, min), max);
}

const VARIANTS = ["icon", "wordmark", "icon-dark", "wordmark-dark"];
const UPSTREAM_SOURCE = { source: "rakibulism/brands-logo", licence: null, source_url: "https://github.com/rakibulism/brands-logo" };

// icon: <slug>.svg, wordmark: <slug>-wordmark.svg, dark versions (extra
// logos only): <slug>.dark.svg and <slug>-wordmark.dark.svg.
function file(brand, variant) {
  return `${brand.slug}${variant.startsWith("wordmark") ? "-wordmark" : ""}${variant.endsWith("-dark") ? ".dark" : ""}.svg`;
}

function jsdelivr(brand, variant, f) {
  if (brand.extra[variant] && data.extra) return `https://cdn.jsdelivr.net/gh/${data.extra.repo}@${data.extra.commit}/${data.extra.path}/${f}`;
  return `https://cdn.jsdelivr.net/gh/${data.source.repo}@${data.source.commit}/logos/${f}`;
}

function serialize(brand, origin) {
  const variants = {};
  const m = brand.meta;
  for (const v of VARIANTS) {
    if (!brand[v]) continue;
    const f = file(brand, v);
    const prov = brand.extra[v] ? m?.variants?.[v] : null;
    variants[v] = {
      format: "svg",
      url: `${origin}/logos/${f}`,
      file: `logos/${f}`,
      source: jsdelivr(brand, v, f),
      ...(prov ? { provenance: prov } : {}),
    };
  }
  const lead = m?.source ? m : UPSTREAM_SOURCE;
  return {
    name: brand.name,
    slug: brand.slug,
    category: brand.category,
    category_name: index.categoryNames.get(brand.category) ?? null,
    logo: (variants.icon ?? variants.wordmark).url,
    variants,
    source: lead.source,
    source_url: lead.source_url,
    licence: lead.licence,
    ...(m?.country ? { country: m.country, sector: m.sector, domain: m.domain } : {}),
  };
}

function doc(origin) {
  return {
    name: "Logodex",
    description: "Brand logo search API: search and serve brand logos (SVG) from github.com/rakibulism/brands-logo and open logo collections.",
    source: data.source,
    credits: {
      logos: "Rakibul Ism, https://github.com/rakibulism/brands-logo (https://rakibulism.space)",
      ...(data.extra ? { extra_logos: Object.values(data.extra.sources).map((s) => (s.url ? `${s.name}, ${s.url}` : s.name)) } : {}),
      api: "Laforge Studio, https://laforgestudios.com",
    },
    brands: index.brands.length,
    docs: `${origin}/docs`,
    mcp: `${origin}/mcp`,
    openapi: `${origin}/openapi.json`,
    code: CODE_URL,
    routes: {
      "GET /search?q=<text>&mode=fuzzy|exact&limit=<1-50>&category=<key>&country=<ISO 3166 code>":
        "fuzzy (default): ranked matches with a score. exact: the one brand whose normalised name equals q, or 404.",
      "GET /logo/<slug>?variant=icon|wordmark|icon-dark|wordmark-dark&redirect=1":
        "serves the SVG (icon by default, wordmark if no icon). redirect=1 answers 302 to the static file.",
      "GET /logos/<file>.svg": "static SVG file.",
      "GET /brands?page=<n>&per_page=<1-500>&category=<key>&country=<ISO 3166 code>": "paginated list, alphabetical.",
      "GET /categories": "category keys and names.",
      "GET /docs": "HTML documentation (also GET / from a browser).",
      "GET /openapi.json": "OpenAPI 3.1 spec.",
      "GET /api": "this summary (also GET / with Accept: application/json).",
      "POST /mcp": "remote MCP server (Streamable HTTP, stateless). Tools: search_logos, get_logo, list_brands.",
    },
    examples: [`${origin}/search?q=gogle`, `${origin}/search?q=Microsoft&mode=exact`, `${origin}/logo/github?variant=wordmark`],
    notice:
      "Logos are trademarks of their respective owners and are not covered by the repository's MIT licence. Each result's source and licence fields say where the file comes from and under which terms it is distributed; neither grants trademark rights. Check each brand's guidelines before use.",
  };
}

async function serveLogo(request, env, url, base, slugParam) {
  let slug = decodeURIComponent(slugParam).replace(/\.svg$/i, "");
  let variant = url.searchParams.get("variant");
  if (variant && !VARIANTS.includes(variant)) {
    return error(400, "invalid_variant", "variant must be 'icon', 'wordmark', 'icon-dark' or 'wordmark-dark'.");
  }
  if (slug.endsWith("-wordmark") && !index.bySlug.has(slug)) {
    slug = slug.slice(0, -"-wordmark".length);
    variant ??= "wordmark";
  }
  const brand = index.bySlug.get(slug) ?? index.exact(slug);
  if (!brand) {
    const suggestions = index.fuzzy(slug, { limit: 5 }).map((r) => r.brand.slug);
    return error(404, "brand_not_found", `No brand matches '${slug}'.`, { suggestions });
  }
  variant ??= brand.icon ? "icon" : "wordmark";
  if (!brand[variant]) {
    return error(404, "variant_not_found", `'${brand.slug}' has no ${variant} logo.`, {
      variants: VARIANTS.filter((v) => brand[v]),
    });
  }
  const path = `/logos/${file(brand, variant)}`;
  if (url.searchParams.get("redirect") === "1") {
    return new Response(null, { status: 302, headers: { Location: `${base}${path}`, "Cache-Control": "public, max-age=3600", ...CORS } });
  }
  return env.ASSETS.fetch(new Request(new URL(path, url.origin), { method: request.method, headers: request.headers }));
}

function text(body, type, cache = "public, max-age=3600") {
  return new Response(body, { headers: { "Content-Type": `${type}; charset=utf-8`, "Cache-Control": cache, ...CORS } });
}

// The canonical host is PUBLIC_URL. Behind the logos.abdoul.dev proxy the
// Worker sees its workers.dev Host, so the forwarded host and the proxy's
// request id count as canonical too. Anything else is a mirror: noindex.
function isCanonical(request, url, base) {
  const host = new URL(base).host;
  if (url.host === host) return true;
  const fwd = (request.headers.get("x-forwarded-host") ?? "").split(",")[0].trim();
  return fwd === host || request.headers.has("x-vercel-id");
}


export default {
  async fetch(request, env) {
    const res = await route(request, env);
    const url = new URL(request.url);
    const base = (env.PUBLIC_URL || url.origin).replace(/\/+$/, "");
    if (isCanonical(request, url, base)) return res;
    const out = new Response(res.body, res);
    out.headers.set("X-Robots-Tag", "noindex");
    out.headers.set("Link", `<${base}${url.pathname === "/docs" ? "/" : url.pathname}>; rel="canonical"`);
    return out;
  },
};

async function route(request, env) {
  {
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
    const url = new URL(request.url);
    const origin = url.origin;
    // Canonical public URL. Every absolute link (docs, OpenAPI servers, logo
    // URLs in responses, redirects) is built from it, never from the Host
    // header, so the API answers the same behind a proxy. Falls back to the
    // request's origin when PUBLIC_URL is unset (local dev).
    const base = (env.PUBLIC_URL || origin).replace(/\/+$/, "");
    const path = url.pathname.replace(/\/+$/, "") || "/";

    if (path === "/mcp") {
      return handleMcp(
        request,
        {
          index,
          serialize: (brand) => serialize(brand, base),
          svg: async (brand, variant) => {
            const res = await env.ASSETS.fetch(new Request(new URL(`/logos/${file(brand, variant)}`, origin)));
            if (!res.ok) throw new Error(`asset ${res.status}`);
            return res.text();
          },
        },
        CORS,
      );
    }

    if (request.method !== "GET" && request.method !== "HEAD") {
      return error(405, "method_not_allowed", "Only GET, HEAD and OPTIONS are supported (POST on /mcp).");
    }

    if (path === "/" || path === "/docs") {
      const wantsHtml = (request.headers.get("Accept") ?? "").includes("text/html");
      if (path === "/docs" || wantsHtml) {
        return html(docsHtml(base, { source: data.source, brands: index.brands.length, files: data.source.files }), { Vary: "Accept", "Cache-Control": "public, max-age=60, must-revalidate" });
      }
      return json(doc(base), 200, "public, max-age=3600", { Vary: "Accept" });
    }
    if (path === "/robots.txt") return text(robotsTxt(base, isCanonical(request, url, base)), "text/plain");
    if (path === "/sitemap.xml") return text(sitemapXml(base, index, new Date().toISOString().slice(0, 10)), "application/xml");
    if (path === "/llms.txt") return text(llmsTxt(base, index.brands.length), "text/plain");
    if (path === "/favicon.svg") return text(FAVICON, "image/svg+xml", "public, max-age=86400");
    if (path === "/favicon.ico") return Response.redirect(`${base}/favicon.svg`, 301);
    if (path === "/.well-known/mcp.json" || path === "/.well-known/mcp/server-card.json") return json(mcpServerCard(base));
    if (env.INDEXNOW_KEY && path === `/${env.INDEXNOW_KEY}.txt`) return text(env.INDEXNOW_KEY, "text/plain");
    if (path === "/brands.html") return html(brandsIndexPage(base, index));
    const brandRoute = path.match(/^\/brand\/([^/]+)$/);
    if (brandRoute) {
      const brand = index.bySlug.get(decodeURIComponent(brandRoute[1]).toLowerCase());
      if (!brand) return error(404, "brand_not_found", "Unknown brand, see /brands.html.");
      const related = index.fuzzy(brand.name, { limit: 9 }).map((r) => r.brand).filter((b) => b !== brand).slice(0, 8);
      if (related.length < 8) {
        for (const b of index.brands) if (b.category === brand.category && b !== brand && !related.includes(b) && related.length < 8) related.push(b);
      }
      return html(brandPage(base, brand, { categoryName: index.categoryNames.get(brand.category), related }));
    }
    if (path === "/api") return json(doc(base));
    if (path === "/openapi.json") return json(openapi(base, data.source));

    if (path === "/search") {
      const q = (url.searchParams.get("q") ?? "").trim();
      if (!q) return error(400, "missing_query", "Parameter 'q' is required.");
      if (q.length > 100) return error(400, "query_too_long", "Parameter 'q' is limited to 100 characters.");
      const mode = url.searchParams.get("mode") ?? "fuzzy";
      if (mode === "exact") {
        const brand = index.exact(q);
        if (!brand) return error(404, "brand_not_found", `No brand named exactly '${q}'.`);
        return json({ query: q, mode, result: serialize(brand, base) });
      }
      if (mode !== "fuzzy") return error(400, "invalid_mode", "mode must be 'fuzzy' or 'exact'.");
      const limit = intParam(url, "limit", 10, 1, MAX_LIMIT);
      if (Number.isNaN(limit)) return error(400, "invalid_limit", "limit must be an integer.");
      const category = url.searchParams.get("category") || undefined;
      if (category && !index.categoryNames.has(category)) return error(400, "invalid_category", "Unknown category, see /categories.");
      const country = url.searchParams.get("country")?.toUpperCase() || undefined;
      const results = index.fuzzy(q, { limit, category, country }).map((r) => ({
        ...serialize(r.brand, base),
        score: r.score,
        match: r.match,
      }));
      return json({ query: q, mode, count: results.length, results });
    }

    if (path === "/brands") {
      const page = intParam(url, "page", 1, 1, 1e6);
      const perPage = intParam(url, "per_page", 100, 1, MAX_PER_PAGE);
      if (Number.isNaN(page) || Number.isNaN(perPage)) return error(400, "invalid_pagination", "page and per_page must be integers.");
      const category = url.searchParams.get("category") || undefined;
      if (category && !index.categoryNames.has(category)) return error(400, "invalid_category", "Unknown category, see /categories.");
      const country = url.searchParams.get("country")?.toUpperCase() || undefined;
      const all = index.brands.filter((b) => (!category || b.category === category) && (!country || b.country === country));
      const items = all.slice((page - 1) * perPage, page * perPage).map((b) => serialize(b, base));
      return json({ page, per_page: perPage, total: all.length, pages: Math.ceil(all.length / perPage), items });
    }

    if (path === "/categories") {
      const counts = new Map();
      for (const b of index.brands) counts.set(b.category, (counts.get(b.category) ?? 0) + 1);
      return json(index.categories.map((c) => ({ ...c, brands: counts.get(c.key) ?? 0 })));
    }

    const logo = path.match(/^\/logo\/([^/]+)$/);
    if (logo) return serveLogo(request, env, url, base, logo[1]);

    return error(404, "not_found", "Unknown route, see / for the list.");
  }
}
