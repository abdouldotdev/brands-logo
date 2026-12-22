<div align="center">

# 🎨 Logos Apps

### A free, open collection of **15,019** clean SVG logos for apps, tools & tech brands.

<p>
  <img alt="Logos" src="https://img.shields.io/badge/logos-15019-6366f1?style=for-the-badge" />
  <img alt="Format" src="https://img.shields.io/badge/format-SVG-f59e0b?style=for-the-badge" />
  <img alt="Price" src="https://img.shields.io/badge/price-free-22c55e?style=for-the-badge" />
</p>

<p>
  <a href="https://github.com/rakibulism/brands-logo/archive/refs/heads/master.zip">
    <img alt="Download all" src="https://img.shields.io/badge/⬇️_Download_all_logos-.zip-111827?style=for-the-badge" />
  </a>
  <a href="https://brandslogo.vercel.app/">
    <img alt="Browse the gallery" src="https://img.shields.io/badge/🖼️_Browse_&_download_1--click-website-3b82f6?style=for-the-badge" />
  </a>
</p>

**[🖼️ Open the interactive gallery](https://brandslogo.vercel.app/)** — search, filter by category, and download any logo in one click.

</div>

## 🔎 Logodex, the search API

<p>
  <a href="https://logos.abdoul.dev"><img alt="Logodex" src="https://img.shields.io/badge/Logodex-logos.abdoul.dev-3446d4?style=flat-square" /></a>
  <a href="https://logos.abdoul.dev/openapi.json"><img alt="OpenAPI 3.1" src="https://img.shields.io/badge/OpenAPI-3.1-6ba539?style=flat-square&logo=openapiinitiative&logoColor=white" /></a>
  <a href="https://logos.abdoul.dev/docs#mcp"><img alt="MCP server" src="https://img.shields.io/badge/MCP-Streamable_HTTP-111827?style=flat-square" /></a>
  <img alt="Cloudflare Workers" src="https://img.shields.io/badge/Cloudflare-Workers-f38020?style=flat-square&logo=cloudflare&logoColor=white" />
  <img alt="No API key" src="https://img.shields.io/badge/auth-none-22c55e?style=flat-square" />
</p>

This fork adds Logodex, a public HTTP API to search the collection and fetch any logo. It is free, needs no key, and has open CORS.

- **Live API:** https://logos.abdoul.dev
- **Docs:** https://logos.abdoul.dev/docs
- **OpenAPI 3.1:** https://logos.abdoul.dev/openapi.json
- **MCP server:** https://logos.abdoul.dev/mcp (`claude mcp add --transport http logodex https://logos.abdoul.dev/mcp`)

```sh
curl 'https://logos.abdoul.dev/search?q=gogle&limit=3'    # fuzzy, typo-tolerant
curl 'https://logos.abdoul.dev/search?q=GitHub&mode=exact'
curl 'https://logos.abdoul.dev/logo/github?variant=wordmark' # the SVG itself
```

The code, the MCP setup for Claude, Cursor and VS Code, the build of the index and the deploy steps are in [`api/`](api/README.md).

Logodex also serves logos added on top of this collection, from open sets (Simple Icons, svgl, gilbarbara/logos, Devicon...) and a curated set of African digital brands taken from their official sites or Wikimedia Commons. They live in [`extra/`](extra/meta.json), each with its source and licence; every API result has `source`, `source_url` and `licence` fields, and `country=SN` filters the African set. How they are gathered: [`enrich/`](enrich/README.md).
Logos by [Rakibul Ism](https://github.com/rakibulism); API brought to you by [Laforge Studio](https://laforgestudios.com).

---

## 🚀 Quick start

**Download everything:** [grab the full pack (.zip)](https://github.com/rakibulism/brands-logo/archive/refs/heads/master.zip) · **Clone:** `git clone https://github.com/rakibulism/brands-logo.git`

**Hotlink a single logo:**

```html
<img src="https://raw.githubusercontent.com/rakibulism/brands-logo/master/logos/github.svg" height="32" alt="GitHub" />
```

**From npm:** `npm i brands-logo`, then import any file, e.g. `brands-logo/logos/github.svg`. The package also exports the full index:

```js
import { logos, categories, url } from "brands-logo";

logos.length;    // every logo: { n: "github", c: "dev", w: false }
url("github");   // versioned jsDelivr link to logos/github.svg
```

**From the npm CDN** (pin a version so the file never changes under you):

```html
<img src="https://cdn.jsdelivr.net/npm/brands-logo@1/logos/github.svg" height="32" alt="GitHub" />
```

**Naming convention:** `brand.svg` = icon only · `brand-wordmark.svg` = logotype (icon + name).

> 💡 In the category tables, **click any icon** to open its file — then use GitHub's download button, or visit the [gallery](https://brandslogo.vercel.app/) for true 1-click downloads.

---

<a id="toc"></a>

## 📚 Browse the catalog

Every logo, organized by category — open a category to see its full table:

- [🤖 AI & Machine Learning](./categories/ai.md) — **142**
- [💻 Languages & Runtimes](./categories/lang.md) — **161**
- [⚛️ Frameworks & UI Libraries](./categories/fw.md) — **497**
- [🛠️ Dev Tools, CI/CD & Testing](./categories/dev.md) — **976**
- [☁️ Cloud, Hosting & Infrastructure](./categories/cloud.md) — **559**
- [🗄️ Databases & Data](./categories/db.md) — **276**
- [🎨 Design & Creative](./categories/design.md) — **88**
- [💬 Social & Communication](./categories/social.md) — **152**
- [💳 Payments, Fintech & Crypto](./categories/pay.md) — **2428**
- [📋 Productivity & Collaboration](./categories/prod.md) — **2943**
- [🛒 E-commerce & CMS](./categories/shop.md) — **102**
- [🎵 Media & Entertainment](./categories/media.md) — **127**
- [🖥️ OS, Platforms & Browsers](./categories/os.md) — **137**
- [📊 Analytics, Marketing & CRM](./categories/mkt.md) — **162**
- [🔐 Security & Identity](./categories/sec.md) — **199**
- [🌐 Web Standards & Protocols](./categories/web.md) — **70**
- [🏢 Companies & Services](./categories/corp.md) — **5641**
- [🏳️ Flags & Nations](./categories/flags.md) — **248**
- [🏆 Sport & Competitions](./categories/sport.md) — **65**
- [📦 Others](./categories/other.md) — **46**

> ⚠️ Categories are auto-generated — spotted a logo in the wrong place? PRs welcome!

---

## 🤝 Contributing

Missing a logo? Read the [contribution guide](./CONTRIBUTING.md) — TL;DR: add `logos/brand.svg`, declare its category in `scripts/gen.py`, run `python3 scripts/gen_site.py`, open a PR 🎉

## ⚖️ License & trademarks

The code, website and organization of this repository are released under the [MIT License](./LICENSE).

**The logos themselves are trademarks and property of their respective owners** and are **not** covered by the MIT license. They are provided for convenience only — check each brand's guidelines before use. Inclusion here does **not** grant usage rights nor imply affiliation or endorsement.

---

<div align="center">

If this saved you time, drop a ⭐!

</div>
