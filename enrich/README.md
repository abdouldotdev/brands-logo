# Extra logos

Tooling that adds logos on top of the upstream collection (`../logos`, synced
from rakibulism/brands-logo). Its output lives in `../extra`, never in
`../logos`, so `scripts/sync_upstream_logos.sh` keeps working unchanged.

```
extra/
  logos/<slug>.svg                icon
  logos/<slug>-wordmark.svg       wordmark
  logos/<slug>.dark.svg           icon for dark backgrounds
  logos/<slug>-wordmark.dark.svg  wordmark for dark backgrounds
  meta.json                       one line per brand: name, category, source,
                                  licence, source_url per variant, and country,
                                  sector, domain for the African set
```

`api/scripts/build.mjs` reads `extra/` when it exists and merges it into the
index; the API then returns `source`, `source_url`, `licence` (and `country`,
`sector`, `domain`) for every brand, and accepts `country=` on `/search` and
`/brands`.

## Sources

| id | where | licence |
|---|---|---|
| `simple-icons` | npm `simple-icons` (painted with the official hex) | CC0-1.0 |
| `svgl` | github.com/pheralb/svgl, `static/library` | MIT |
| `gilbarbara/logos` | npm `@iconify-json/logos` | CC0-1.0 |
| `devicon` | npm `@iconify-json/devicon` | MIT |
| `skill-icons` | npm `@iconify-json/skill-icons` | MIT |
| `coreui-icons-brand` | npm `@iconify-json/cib` | CC0-1.0 |
| `streamline-logos` | npm `@iconify-json/streamline-logos` | CC-BY-4.0 |
| `font-awesome-brands` | npm `@iconify-json/fa6-brands` | CC-BY-4.0 |
| `boxicons-logos` | npm `@iconify-json/bxl` | MIT |
| `official-site` | the brand's own website (African set) | none: brand asset |
| `wikimedia-commons` | Commons file pages with a free licence or public domain | as stated on the file page |

The licence covers the file. Logos stay trademarks of their owners.

Not used: ticker-symbol crypto sets (`token-branded`, `cryptocurrency-color`:
no brand names to search on), and sites whose terms forbid bulk download
(worldvectorlogo, Brandfetch, logo.dev...).

## Run

```sh
cd enrich && npm install
# svgl: sparse clone, only the library and its data file
git clone --depth 1 --filter=blob:none --sparse https://github.com/pheralb/svgl /tmp/svgl
git -C /tmp/svgl sparse-checkout set --no-cone /static/library/ /src/data/ /LICENSE

SVGL_DIR=/tmp/svgl npm run collections   # -> .cache/collections.json
npm run african                          # -> .cache/african.json (resumable; --only "Wave,Djamo" to redo some)
npm run merge                            # -> ../extra, report in .cache/merge-report.json
cd ../api && npm run build && npm test
```

`african-brands.tsv` is the curated list: name, domain (`~domain` = only check
the brand is there and take the logo from Commons, for products that live on
a parent brand's site), headquarters country (ISO 3166-1), sector, and an
optional Commons search term.

The crawler asks for one page per second per host, honours robots.txt, and
sends a generic User-Agent. Per brand it tries, best first: a logo SVG named
after the brand in the page, the SVG favicon, an inline `<svg>` marked as the
logo, a Commons SVG with a free licence, then the apple-touch-icon (embedded
as a bitmap in an SVG wrapper).

## Merge rules

- Brands match on the search's normalised key (`Node.js` = `nodejs` = `node-js`).
- An upstream brand is never replaced; extra only adds the variants it lacks
  (wordmark, dark versions) and the African tags.
- A new brand whose picture matches an upstream logo (perceptual hash of the
  rasterised SVG) with a related name, or the same picture and colour under
  any name, is dropped as a duplicate.
- Per variant: colour SVG > Simple Icons (brand colour) > monochrome SVG >
  bitmap, then the source order in `merge.mjs` (`SOURCES`).
- Every file is sanitised (no script, event handler, `<foreignObject>` or
  external reference) and optimised with svgo.
