// OpenAPI 3.1 description of every route, served at GET /openapi.json.
export function openapi(origin, source) {
  const err = (description) => ({
    description,
    content: { "application/json": { schema: { $ref: "#/components/schemas/Error" } } },
  });
  const category = {
    name: "category",
    in: "query",
    required: false,
    description: "Restrict to one category key (see /categories).",
    schema: { type: "string", examples: ["ai"] },
  };
  const country = {
    name: "country",
    in: "query",
    required: false,
    description: "Restrict to brands tagged with this headquarters country (ISO 3166-1 alpha-2). Only the curated African set carries a country.",
    schema: { type: "string", examples: ["SN"] },
  };

  return {
    openapi: "3.1.0",
    info: {
      title: "Logodex",
      version: "1.0.0",
      summary: "Brand logo search API: search and serve brand logos (SVG).",
      description:
        `Exact and fuzzy search over the SVG logos of github.com/${source.repo} (commit ${source.commit.slice(0, 7)}). ` +
        "Logo collection by Rakibul Ism (https://github.com/rakibulism/brands-logo). API by Laforge Studio. " +
        "A remote MCP server with the same search is available at POST /mcp (Streamable HTTP). " +
        "Logos are trademarks of their respective owners and are not covered by the repository's MIT licence.",
      contact: { name: "Laforge Studio", url: "https://laforgestudios.com" },
      license: { name: "MIT (code only, not the logos)", identifier: "MIT" },
    },
    servers: [{ url: origin }],
    // Public API: no authentication.
    security: [],
    paths: {
      "/search": {
        get: {
          operationId: "search",
          summary: "Search brands",
          description:
            "mode=fuzzy (default) returns a ranked list with a score in [0, 1]. mode=exact returns the single brand whose normalised name equals q (accents, case, spaces, dashes and punctuation ignored), or 404.",
          parameters: [
            { name: "q", in: "query", required: true, schema: { type: "string", minLength: 1, maxLength: 100 }, examples: { typo: { value: "gogle" } } },
            { name: "mode", in: "query", required: false, schema: { type: "string", enum: ["fuzzy", "exact"], default: "fuzzy" } },
            { name: "limit", in: "query", required: false, description: "Fuzzy mode only. Values above 50 are capped.", schema: { type: "integer", minimum: 1, maximum: 50, default: 10 } },
            category,
            country,
          ],
          responses: {
            200: {
              description: "Fuzzy results, or the exact match.",
              content: {
                "application/json": {
                  schema: { oneOf: [{ $ref: "#/components/schemas/FuzzyResponse" }, { $ref: "#/components/schemas/ExactResponse" }] },
                },
              },
            },
            400: err("Missing or invalid parameter (missing_query, query_too_long, invalid_mode, invalid_limit, invalid_category)."),
            404: err("Exact mode: no brand with that name (brand_not_found)."),
          },
        },
      },
      "/logo/{slug}": {
        get: {
          operationId: "getLogo",
          summary: "Get a brand's logo file",
          description:
            "Serves the SVG. The slug is normalised, so /logo/GitHub works; a '-wordmark' suffix selects the wordmark. Unknown slugs get up to 5 suggestions.",
          parameters: [
            { name: "slug", in: "path", required: true, schema: { type: "string" }, examples: { github: { value: "github" } } },
            { name: "variant", in: "query", required: false, description: "Defaults to icon, or wordmark when the brand has no icon.", schema: { type: "string", enum: ["icon", "wordmark", "icon-dark", "wordmark-dark"] } },
            { name: "redirect", in: "query", required: false, description: "1 answers 302 to the static file instead of serving it.", schema: { type: "string", enum: ["1"] } },
          ],
          responses: {
            200: { description: "The SVG file.", content: { "image/svg+xml": { schema: { type: "string" } } } },
            302: { description: "Redirect to /logos/{file}.svg (redirect=1).", headers: { Location: { schema: { type: "string", format: "uri" } } } },
            400: err("Invalid variant (invalid_variant)."),
            404: err("Unknown brand (brand_not_found, with suggestions) or missing variant (variant_not_found)."),
          },
        },
      },
      "/logos/{file}": {
        get: {
          operationId: "getLogoFile",
          summary: "Static SVG file",
          description: "File name as listed in a result's variants (e.g. github.svg, github-wordmark.svg). Cached for one day.",
          parameters: [{ name: "file", in: "path", required: true, schema: { type: "string", pattern: "^[a-z0-9-]+\\.svg$" } }],
          responses: {
            200: { description: "The SVG file.", content: { "image/svg+xml": { schema: { type: "string" } } } },
            404: { description: "No such file." },
          },
        },
      },
      "/brands": {
        get: {
          operationId: "listBrands",
          summary: "List brands, alphabetically",
          parameters: [
            { name: "page", in: "query", required: false, schema: { type: "integer", minimum: 1, default: 1 } },
            { name: "per_page", in: "query", required: false, description: "Values above 500 are capped.", schema: { type: "integer", minimum: 1, maximum: 500, default: 100 } },
            category,
            country,
          ],
          responses: {
            200: { description: "One page of brands.", content: { "application/json": { schema: { $ref: "#/components/schemas/BrandPage" } } } },
            400: err("invalid_pagination or invalid_category."),
          },
        },
      },
      "/categories": {
        get: {
          operationId: "listCategories",
          summary: "List categories",
          responses: {
            200: {
              description: "Category keys, names and brand counts.",
              content: { "application/json": { schema: { type: "array", items: { $ref: "#/components/schemas/Category" } } } },
            },
          },
        },
      },
      "/api": {
        get: {
          operationId: "describe",
          summary: "Machine-readable summary of the API",
          description: "Also returned by GET / when the request sends Accept: application/json.",
          responses: { 200: { description: "Summary.", content: { "application/json": { schema: { type: "object" } } } } },
        },
      },
      "/docs": {
        get: { operationId: "docs", summary: "HTML documentation (also GET /)", responses: { 200: { description: "HTML page.", content: { "text/html": {} } } } },
      },
      "/openapi.json": {
        get: { operationId: "openapi", summary: "This document", responses: { 200: { description: "OpenAPI 3.1 document.", content: { "application/json": {} } } } },
      },
    },
    components: {
      schemas: {
        Variant: {
          type: "object",
          required: ["format", "url", "file", "source"],
          properties: {
            format: { type: "string", const: "svg" },
            url: { type: "string", format: "uri", description: "Served by this API." },
            file: { type: "string", examples: ["logos/github.svg"] },
            source: { type: "string", format: "uri", description: "Same file on jsDelivr, pinned to the indexed commit." },
            provenance: { $ref: "#/components/schemas/Provenance" },
          },
        },
        Brand: {
          type: "object",
          required: ["name", "slug", "category", "logo", "variants"],
          properties: {
            name: { type: "string", description: "Brand name, or derived from the slug.", examples: ["Hugging Face"] },
            slug: { type: "string", examples: ["hugging-face"] },
            category: { type: "string", examples: ["ai"] },
            category_name: { type: ["string", "null"], examples: ["AI & Machine Learning"] },
            logo: { type: "string", format: "uri", description: "Icon URL, or wordmark when there is no icon." },
            variants: {
              type: "object",
              properties: {
                icon: { $ref: "#/components/schemas/Variant" },
                wordmark: { $ref: "#/components/schemas/Variant" },
                "icon-dark": { $ref: "#/components/schemas/Variant" },
                "wordmark-dark": { $ref: "#/components/schemas/Variant" },
              },
            },
            source: { type: "string", description: "Where the logo comes from (collection id, 'official-site' or 'wikimedia-commons').", examples: ["simple-icons"] },
            source_url: { type: ["string", "null"], format: "uri" },
            licence: { type: ["string", "null"], description: "Licence of the file (SPDX id when there is one). null: not stated per logo upstream. Never a trademark grant.", examples: ["CC0-1.0"] },
            country: { type: "string", description: "Headquarters country, ISO 3166-1 alpha-2 (African set only).", examples: ["SN"] },
            sector: { type: "string", examples: ["mobile-money"] },
            domain: { type: "string", examples: ["wave.com"] },
          },
        },
        Provenance: {
          type: "object",
          description: "Present on variants added on top of the upstream collection.",
          properties: { source: { type: "string" }, licence: { type: ["string", "null"] }, source_url: { type: ["string", "null"], format: "uri" } },
        },
        ScoredBrand: {
          allOf: [
            { $ref: "#/components/schemas/Brand" },
            {
              type: "object",
              required: ["score", "match"],
              properties: {
                score: { type: "number", minimum: 0, maximum: 1 },
                match: { type: "string", enum: ["exact", "prefix", "token", "substring", "typo"] },
              },
            },
          ],
        },
        FuzzyResponse: {
          type: "object",
          required: ["query", "mode", "count", "results"],
          properties: {
            query: { type: "string" },
            mode: { type: "string", const: "fuzzy" },
            count: { type: "integer" },
            results: { type: "array", items: { $ref: "#/components/schemas/ScoredBrand" } },
          },
        },
        ExactResponse: {
          type: "object",
          required: ["query", "mode", "result"],
          properties: { query: { type: "string" }, mode: { type: "string", const: "exact" }, result: { $ref: "#/components/schemas/Brand" } },
        },
        BrandPage: {
          type: "object",
          required: ["page", "per_page", "total", "pages", "items"],
          properties: {
            page: { type: "integer" },
            per_page: { type: "integer" },
            total: { type: "integer" },
            pages: { type: "integer" },
            items: { type: "array", items: { $ref: "#/components/schemas/Brand" } },
          },
        },
        Category: {
          type: "object",
          required: ["key", "name", "brands"],
          properties: { key: { type: "string" }, name: { type: "string" }, brands: { type: "integer" } },
        },
        Error: {
          type: "object",
          required: ["error"],
          properties: {
            error: {
              type: "object",
              required: ["status", "code", "message"],
              properties: {
                status: { type: "integer" },
                code: { type: "string" },
                message: { type: "string" },
                suggestions: { type: "array", items: { type: "string" } },
                variants: { type: "array", items: { type: "string" } },
              },
            },
          },
        },
      },
    },
  };
}
