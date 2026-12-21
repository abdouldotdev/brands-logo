// Remote MCP server, Streamable HTTP transport, stateless: every POST /mcp is
// answered with a single JSON body (no session, no SSE stream). That is a valid
// mode of the transport and keeps the Worker free of dependencies.
//
// Spec: https://modelcontextprotocol.io/specification/2025-06-18/basic/transports

const PROTOCOL_VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];
const SERVER_INFO = { name: "brands-logo", title: "Brands Logo", version: "1.1.0" };

const INSTRUCTIONS =
  "Search about 13,000 brand logos (SVG) by name with search_logos (typo-tolerant), " +
  "then fetch the SVG markup with get_logo. Every logo is a trademark of its owner: " +
  "use it to identify the brand, and check the brand's guidelines before other uses.";

const READ_ONLY = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };

export const TOOLS = [
  {
    name: "search_logos",
    title: "Search brand logos",
    description:
      "Find brands by name. mode=fuzzy (default) returns a ranked list that tolerates typos, with a score in [0, 1] " +
      "and the match kind (exact, prefix, token, substring, typo). mode=exact returns the one brand whose normalised " +
      "name equals the query (case, accents, spaces and punctuation ignored), or an error.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", minLength: 1, maxLength: 100, description: "Brand name, e.g. 'gogle' or 'Hugging Face'." },
        mode: { type: "string", enum: ["fuzzy", "exact"], default: "fuzzy" },
        limit: { type: "integer", minimum: 1, maximum: 50, default: 10, description: "Fuzzy mode only." },
        category: { type: "string", description: "Optional category key, e.g. 'ai' or 'cloud'." },
      },
      required: ["query"],
      additionalProperties: false,
    },
    annotations: { title: "Search brand logos", ...READ_ONLY },
  },
  {
    name: "get_logo",
    title: "Get a logo's SVG",
    description:
      "Return the SVG markup and public URL of one brand's logo. variant is 'icon' (default) or 'wordmark'; " +
      "a brand without an icon falls back to its wordmark. Unknown slugs get up to 5 suggestions.",
    inputSchema: {
      type: "object",
      properties: {
        slug: { type: "string", minLength: 1, maxLength: 100, description: "Brand slug from search_logos, e.g. 'github'." },
        variant: { type: "string", enum: ["icon", "wordmark"] },
      },
      required: ["slug"],
      additionalProperties: false,
    },
    annotations: { title: "Get a logo's SVG", ...READ_ONLY },
  },
  {
    name: "list_brands",
    title: "List brands",
    description: "List brands in alphabetical order, paginated, optionally restricted to one category.",
    inputSchema: {
      type: "object",
      properties: {
        page: { type: "integer", minimum: 1, default: 1 },
        per_page: { type: "integer", minimum: 1, maximum: 200, default: 50 },
        category: { type: "string", description: "Optional category key, e.g. 'ai' or 'cloud'." },
      },
      additionalProperties: false,
    },
    annotations: { title: "List brands", ...READ_ONLY },
  },
];

class ToolError extends Error {}

const rpcError = (id, code, message, data) => ({ jsonrpc: "2.0", id: id ?? null, error: { code, message, ...(data ? { data } : {}) } });

function int(value, fallback, min, max, name) {
  if (value === undefined || value === null) return fallback;
  if (!Number.isInteger(value)) throw new ToolError(`${name} must be an integer.`);
  return Math.min(Math.max(value, min), max);
}

function str(value, name, { required = false } = {}) {
  if (value === undefined || value === null || value === "") {
    if (required) throw new ToolError(`${name} is required.`);
    return undefined;
  }
  if (typeof value !== "string") throw new ToolError(`${name} must be a string.`);
  if (value.length > 100) throw new ToolError(`${name} is limited to 100 characters.`);
  return value.trim();
}

// api: { index, serialize(brand), svg(brand, variant) -> Promise<string> }
async function callTool(name, args, api) {
  const { index, serialize } = api;
  const category = str(args.category, "category");
  if (category && !index.categoryNames.has(category)) {
    throw new ToolError(`Unknown category '${category}'. Known keys: ${[...index.categoryNames.keys()].join(", ")}.`);
  }

  if (name === "search_logos") {
    const query = str(args.query, "query", { required: true });
    const mode = args.mode ?? "fuzzy";
    if (mode === "exact") {
      const brand = index.exact(query);
      if (!brand) throw new ToolError(`No brand named exactly '${query}'. Try mode=fuzzy.`);
      return { query, mode, result: serialize(brand) };
    }
    if (mode !== "fuzzy") throw new ToolError("mode must be 'fuzzy' or 'exact'.");
    const limit = int(args.limit, 10, 1, 50, "limit");
    const results = index.fuzzy(query, { limit, category }).map((r) => ({ ...serialize(r.brand), score: r.score, match: r.match }));
    return { query, mode, count: results.length, results };
  }

  if (name === "get_logo") {
    const raw = str(args.slug, "slug", { required: true }).replace(/\.svg$/i, "");
    let variant = args.variant;
    if (variant !== undefined && variant !== "icon" && variant !== "wordmark") throw new ToolError("variant must be 'icon' or 'wordmark'.");
    let slug = raw;
    if (slug.endsWith("-wordmark") && !index.bySlug.has(slug)) {
      slug = slug.slice(0, -"-wordmark".length);
      variant ??= "wordmark";
    }
    const brand = index.bySlug.get(slug) ?? index.exact(slug);
    if (!brand) {
      const suggestions = index.fuzzy(slug, { limit: 5 }).map((r) => r.brand.slug);
      throw new ToolError(`No brand matches '${raw}'.${suggestions.length ? ` Did you mean: ${suggestions.join(", ")}?` : ""}`);
    }
    variant ??= brand.icon ? "icon" : "wordmark";
    if (!brand[variant]) throw new ToolError(`'${brand.slug}' has no ${variant} logo.`);
    const info = serialize(brand);
    return { ...info, variant, url: info.variants[variant].url, svg: await api.svg(brand, variant) };
  }

  if (name === "list_brands") {
    const page = int(args.page, 1, 1, 1e6, "page");
    const perPage = int(args.per_page, 50, 1, 200, "per_page");
    const all = category ? index.brands.filter((b) => b.category === category) : index.brands;
    const items = all.slice((page - 1) * perPage, page * perPage).map((b) => {
      const s = serialize(b);
      return { name: s.name, slug: s.slug, category: s.category, logo: s.logo, variants: Object.keys(s.variants) };
    });
    return { page, per_page: perPage, total: all.length, pages: Math.ceil(all.length / perPage), items };
  }

  return null;
}

async function handleMessage(msg, api) {
  if (!msg || typeof msg !== "object" || msg.jsonrpc !== "2.0") return rpcError(msg?.id, -32600, "Invalid Request");
  const isRequest = typeof msg.method === "string" && "id" in msg;
  // Notifications (no id) and client responses get no reply.
  if (!isRequest) return null;
  const { id, method, params = {} } = msg;

  switch (method) {
    case "initialize": {
      const asked = params.protocolVersion;
      return {
        jsonrpc: "2.0",
        id,
        result: {
          protocolVersion: PROTOCOL_VERSIONS.includes(asked) ? asked : PROTOCOL_VERSIONS[0],
          capabilities: { tools: { listChanged: false } },
          serverInfo: SERVER_INFO,
          instructions: INSTRUCTIONS,
        },
      };
    }
    case "ping":
      return { jsonrpc: "2.0", id, result: {} };
    case "tools/list":
      return { jsonrpc: "2.0", id, result: { tools: TOOLS } };
    case "tools/call": {
      const name = params.name;
      if (!TOOLS.some((t) => t.name === name)) return rpcError(id, -32602, `Unknown tool: ${name}`);
      const args = params.arguments ?? {};
      if (typeof args !== "object" || Array.isArray(args)) return rpcError(id, -32602, "arguments must be an object");
      try {
        const out = await callTool(name, args, api);
        const content = [];
        if (name === "get_logo") {
          const { svg, ...meta } = out;
          content.push({ type: "text", text: JSON.stringify(meta, null, 2) }, { type: "text", text: svg });
        } else {
          content.push({ type: "text", text: JSON.stringify(out, null, 2) });
        }
        return { jsonrpc: "2.0", id, result: { content, structuredContent: out, isError: false } };
      } catch (e) {
        if (!(e instanceof ToolError)) throw e;
        return { jsonrpc: "2.0", id, result: { content: [{ type: "text", text: e.message }], isError: true } };
      }
    }
    default:
      return rpcError(id, -32601, `Method not found: ${method}`);
  }
}

export async function handleMcp(request, api, headers) {
  const reply = (body, status = 200) =>
    new Response(body === null ? null : JSON.stringify(body), {
      status,
      headers: { ...headers, ...(body === null ? {} : { "Content-Type": "application/json" }), "Cache-Control": "no-store" },
    });

  if (request.method !== "POST") {
    // No server-initiated stream and no session to delete.
    return new Response(JSON.stringify(rpcError(null, -32000, "Method not allowed: POST JSON-RPC messages to this endpoint.")), {
      status: 405,
      headers: { ...headers, Allow: "POST, OPTIONS", "Content-Type": "application/json" },
    });
  }

  let payload;
  try {
    payload = await request.json();
  } catch {
    return reply(rpcError(null, -32700, "Parse error"), 400);
  }

  if (Array.isArray(payload)) {
    if (payload.length === 0) return reply(rpcError(null, -32600, "Invalid Request"), 400);
    const out = (await Promise.all(payload.map((m) => handleMessage(m, api)))).filter(Boolean);
    return out.length ? reply(out) : reply(null, 202);
  }
  const out = await handleMessage(payload, api);
  return out ? reply(out) : reply(null, 202);
}
