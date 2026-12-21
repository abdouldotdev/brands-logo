# Logodex

Logodex is a public HTTP API that searches the logo collection of this repository and serves
the SVG files. It runs on Cloudflare Workers. CORS is open and no key is needed.

- Live API: https://logos.abdoul.dev
- HTML docs: https://logos.abdoul.dev/docs
- OpenAPI 3.1: https://logos.abdoul.dev/openapi.json
- MCP server (Streamable HTTP): https://logos.abdoul.dev/mcp

Logos collected by [Rakibul Ism](https://github.com/rakibulism) ([rakibulism/brands-logo](https://github.com/rakibulism/brands-logo), [rakibulism.space](https://rakibulism.space)). API by [Laforge Studio](https://laforgestudios.com).

```sh
curl 'https://logos.abdoul.dev/search?q=gogle&limit=3'
```

## Routes

| Route | Description |
| --- | --- |
| `GET /search` | Exact or fuzzy search |
| `GET /logo/{slug}` | Serves a brand's SVG, or redirects to it |
| `GET /logos/{file}.svg` | Static SVG file, cached one day |
| `GET /brands` | Alphabetical list, paginated |
| `GET /categories` | Category keys, names and brand counts |
| `GET /docs` | HTML documentation. `GET /` returns it too when the client accepts `text/html` (a browser) |
| `GET /api` | JSON summary. `GET /` returns it too for other clients (`curl`, `Accept: application/json`) |
| `GET /openapi.json` | OpenAPI 3.1 spec |
| `POST /mcp` | Remote MCP server, see [below](#mcp-server) |
| `GET /brand/{slug}` | HTML page for one brand: logo variants, copy and download |
| `GET /brands.html` | HTML index of every brand |
| `GET /robots.txt`, `/sitemap.xml`, `/llms.txt` | Crawler and LLM discovery files |
| `GET /.well-known/mcp.json` | MCP server card (same content as `server.json`) |

### `GET /search`

| Param | Default | Description |
| --- | --- | --- |
| `q` | required | Text to search, up to 100 characters |
| `mode` | `fuzzy` | `fuzzy`: ranked list with a `score` in [0, 1] and the kind of `match`. `exact`: the single brand whose normalised name equals `q`, or a 404 |
| `limit` | `10` | Fuzzy only, 1 to 50. Higher values are capped |
| `category` | none | Restrict to one key from `/categories` |

### `GET /logo/{slug}`

| Param | Default | Description |
| --- | --- | --- |
| `slug` | required | Brand slug. It is normalised, so `/logo/GitHub` works. A `-wordmark` suffix selects the wordmark. An unknown slug gets a 404 with up to 5 `suggestions` |
| `variant` | `icon` | `icon` or `wordmark`. Falls back to the wordmark when a brand has no icon |
| `redirect` | off | `1` answers 302 to `/logos/{file}.svg` instead of serving the file |

### `GET /brands`

| Param | Default | Description |
| --- | --- | --- |
| `page` | `1` | Page number, from 1 |
| `per_page` | `100` | 1 to 500. Higher values are capped |
| `category` | none | Restrict to one category key |

## Responses

Every brand has the same shape:

```json
{
  "name": "Google",
  "slug": "google",
  "category": "cloud",
  "category_name": "Cloud, Hosting & Infrastructure",
  "logo": "https://logos.abdoul.dev/logos/google.svg",
  "variants": {
    "icon": {
      "format": "svg",
      "url": "https://logos.abdoul.dev/logos/google.svg",
      "file": "logos/google.svg",
      "source": "https://cdn.jsdelivr.net/gh/rakibulism/brands-logo@<commit>/logos/google.svg"
    }
  }
}
```

- `name` is derived from the slug, because the collection has no display names.
- `variants` lists only the files that exist: `icon`, `wordmark` or both. All files are SVG. The collection has no PNG, dark or light versions.
- `logo` is the icon URL, or the wordmark URL when a brand has no icon.
- `source` is the same file on jsDelivr, pinned to the indexed commit.

Response bodies by route:

- Fuzzy search: `{"query", "mode": "fuzzy", "count", "results": [Brand + "score" + "match"]}`
- Exact search: `{"query", "mode": "exact", "result": Brand}`
- `/brands`: `{"page", "per_page", "total", "pages", "items": [Brand]}`
- `/categories`: `[{"key", "name", "brands"}]`

Errors are JSON, with the HTTP status repeated in the body:

```json
{ "error": { "status": 404, "code": "brand_not_found", "message": "No brand named exactly 'gogle'." } }
```

The error codes are:

- `missing_query`, `query_too_long`
- `invalid_mode`, `invalid_limit`, `invalid_category`, `invalid_pagination`, `invalid_variant`
- `brand_not_found` (from `/logo` it carries `suggestions`), `variant_not_found` (carries `variants`)
- `not_found`, `method_not_allowed`

## Examples

```sh
BASE=https://logos.abdoul.dev
curl "$BASE/search?q=micrsoft&limit=3"          # microsoft 0.52 typo, ...
curl "$BASE/search?q=Hugging%20Face&mode=exact"   # hugging-face
curl "$BASE/search?q=open&category=ai"
curl -o github.svg "$BASE/logo/github?variant=wordmark"
curl "$BASE/brands?page=2&per_page=50"
```

```js
const BASE = "https://logos.abdoul.dev";

const res = await fetch(`${BASE}/search?q=${encodeURIComponent("gogle")}&limit=5`);
const { results } = await res.json();
console.log(results[0].slug, results[0].score); // "google" 0.52

// Exact lookup: 404 when nothing matches.
const exact = await fetch(`${BASE}/search?mode=exact&q=GitHub`);
if (exact.ok) {
  const { result } = await exact.json();
  img.src = result.variants.wordmark?.url ?? result.logo;
}
```

```html
<img src="https://logos.abdoul.dev/logo/stripe" alt="Stripe" width="32" height="32">
```

## MCP server

The same search is exposed to AI assistants as a remote [Model Context Protocol](https://modelcontextprotocol.io)
server at `https://logos.abdoul.dev/mcp`. Transport: Streamable HTTP, stateless (each `POST` gets one JSON
response, there is no session and no SSE stream; `GET` answers 405). No key.

| Tool | Arguments | Returns |
| --- | --- | --- |
| `search_logos` | `query` (required), `mode` (`fuzzy` or `exact`), `limit` (1 to 50), `category` | Ranked brands with `score` and `match`, as `/search` |
| `get_logo` | `slug` (required), `variant` (`icon` or `wordmark`) | Metadata and URL, then the SVG markup as a second text block |
| `list_brands` | `page`, `per_page` (1 to 200), `category` | An alphabetical page of brands |

Tool results carry both a text block and `structuredContent`. Bad arguments (unknown brand, unknown category)
come back as a tool result with `isError: true`, so the model can read the message and retry.

**Claude Code**

```sh
claude mcp add --transport http logodex https://logos.abdoul.dev/mcp
```

**Claude Desktop / claude.ai**: Settings → Connectors → *Add custom connector*, URL `https://logos.abdoul.dev/mcp`.
Older Desktop builds without custom connectors can go through `mcp-remote` in `claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "logodex": { "command": "npx", "args": ["-y", "mcp-remote", "https://logos.abdoul.dev/mcp"] }
  }
}
```

**Cursor**: `~/.cursor/mcp.json` (or `.cursor/mcp.json` in a project):

```json
{
  "mcpServers": {
    "logodex": { "url": "https://logos.abdoul.dev/mcp" }
  }
}
```

**VS Code**: `code --add-mcp '{"name":"logodex","type":"http","url":"https://logos.abdoul.dev/mcp"}'`

**Test it**

```sh
npx @modelcontextprotocol/inspector --cli https://logos.abdoul.dev/mcp --transport http --method tools/list
npx @modelcontextprotocol/inspector --cli https://logos.abdoul.dev/mcp --transport http \
  --method tools/call --tool-name search_logos --tool-arg query=gogle --tool-arg limit=3
```

## How the search ranks

The query and every brand name are normalised first:

- accents are removed and everything is lower case;
- `&` is read as `and`;
- spaces, dashes and punctuation are ignored.

So `Hugging_FACE`, `hugging face` and `huggingface` are the same query.

Fuzzy results fall into tiers, best first:

| Match | Score | Example |
| --- | --- | --- |
| `exact` | 1.0 | `NÉTFLÎX` → netflix |
| `prefix` | about 0.9 | `google` → google-cloud |
| `token` | about 0.8 | `cloud google`: each word starts a word of the name |
| `substring` | about 0.68 | `flix` → netflix (inside a word, or from a word boundary) |
| `typo` | 0.62 down to 0.2 | `gogle` → google, `micrsoft` → microsoft |

How typos are scored:

- The distance is a bounded Damerau-Levenshtein distance: insertions, deletions, substitutions and swapped letters.
- The query may have 1 edit up to 5 characters, 2 up to 9, and 3 beyond.
- The distance is measured against the whole name, against its start (so `gogle` also finds google-cloud), and against each word. Each edit lowers the score.
- The passes on the start and on each word only consider names that begin with the query's first letter (or its first two letters swapped). This keeps a request around 3 ms of CPU, but a typo on the first letter is only caught when the whole name is close.

Within a tier, names with fewer extra characters rank higher, so `google` comes before `google-cloud-run`. On equal scores, the shorter name comes first, then alphabetical order.

The whole index, about 13k brands, is bundled into the Worker as JSON. There is no database and no external call.

## Rebuild the index and redeploy

```sh
cd api
npm run build        # reads ../logos and ../assets/logos.json, writes src/brands.json and public/logos/
npm test             # search engine and MCP unit tests (needs the build)
npx wrangler deploy  # or: npm run deploy (build + deploy)
```

- `src/brands.json` and `public/logos/` are generated and gitignored. Rebuild after every change to `logos/`.
- `LOGOS_REPO=/path/to/checkout npm run build` reads another checkout.
- `PUBLIC_URL` in `wrangler.jsonc` (`vars`) is the canonical URL. Every absolute link is built from it (docs, OpenAPI `servers`, logo URLs in responses, `redirect=1`), never from the `Host` header, so the API gives the same answers behind a proxy. Without it, the request's origin is used. The docs page itself only calls same-origin paths.
- Only `PUBLIC_URL` is meant to be indexed. A request is canonical when its host, its `X-Forwarded-Host` or the presence of `X-Vercel-Id` (the logos.abdoul.dev proxy) says so. Any other hostname (workers.dev) gets `X-Robots-Tag: noindex` and a `Link: rel="canonical"` header.
- `INDEXNOW_KEY` is served at `/<key>.txt` for IndexNow (Bing, Yandex). It is public by design.
- Deploying needs a Cloudflare account logged in with `npx wrangler login`. The Worker name and the static assets setup are in `wrangler.jsonc`.
- With all 15k files, local `wrangler dev` (4.71) can fail to start workerd (`spawn EBADF`). To test locally, point a copy of `wrangler.jsonc` at a subset of `public/`.

The source files are:

| File | Role |
| --- | --- |
| `src/index.js` | Routing, JSON and error responses, logo serving |
| `src/search.js` | Normalisation, edit distance, exact and fuzzy search |
| `src/docs.js` | HTML documentation page |
| `src/openapi.js` | OpenAPI 3.1 document |
| `src/seo.js` | Meta and JSON-LD tags, robots, sitemap, llms.txt, brand pages |
| `public/og.png` | Social preview image |
| `src/mcp.js` | Remote MCP server (JSON-RPC over Streamable HTTP) |
| `server.json` | Entry for the official MCP Registry |
| `scripts/build.mjs` | Index and assets builder |
| `public/_headers` | CORS, cache and CSP headers for the SVG files |

## Credits

The logo collection is the work of **Rakibul Ism**: [github.com/rakibulism](https://github.com/rakibulism),
[rakibulism.space](https://rakibulism.space), repository [rakibulism/brands-logo](https://github.com/rakibulism/brands-logo).
This API indexes it unchanged.

## Licence

The repository's code is MIT licensed. Its `LICENSE` states that the logo files are
**not** covered by that licence. Every logo is a trademark or copyrighted work of its
owner, provided for identification only. No right of use is granted and no endorsement
is implied. This API serves the logos unchanged. Check each brand's guidelines before
using a logo.

Each SVG comes from a third party, so it is served with a sandboxing
`Content-Security-Policy` that keeps any embedded script from running on the API's origin.

---

Brought to you by [Laforge Studio](https://laforgestudios.com).
