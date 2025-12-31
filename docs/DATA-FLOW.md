# Data Flow Architecture

This document explains how data flows through the software-scrape system, from source websites to the final catalog.

## Overview

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                           WEEKLY SCRAPER RUNS                                │
└─────────────────────────────────────────────────────────────────────────────┘

  ┌──────────────────┐   ┌──────────────────┐   ┌──────────────────┐   ┌──────────────────┐
  │   euro-stack     │   │ switching-software│   │  cncf-landscape  │   │ cloud-service-map│
  │     scraper      │   │     scraper       │   │     scraper      │   │     scraper      │
  └────────┬─────────┘   └────────┬──────────┘   └────────┬─────────┘   └────────┬─────────┘
           │                      │                       │                      │
           │ Fetches HTML/YAML    │ Fetches HTML          │ Fetches YAML         │ Fetches HTML
           │ from source sites    │ from source site      │ from GitHub          │ from Google
           ▼                      ▼                       ▼                      ▼
  ┌──────────────────┐   ┌──────────────────┐   ┌──────────────────┐   ┌──────────────────┐
  │ scraped/raw/     │   │ scraped/raw/     │   │ scraped/raw/     │   │ scraped/raw/     │
  │ euro-stack/      │   │ switching-soft/  │   │ cncf-landscape/  │   │ cloud-service-   │
  │ *.html           │   │ *.html           │   │ landscape.yml    │   │ map/*.html       │
  └────────┬─────────┘   └────────┬──────────┘   └────────┬─────────┘   └────────┬─────────┘
           │                      │                       │                      │
           │ Parse & normalize    │ Parse & normalize     │ Parse & normalize    │ Parse & normalize
           ▼                      ▼                       ▼                      ▼
  ┌──────────────────────────────────────────────────────────────────────────────────────────┐
  │                          scraped/normalized/                                              │
  │  ┌─────────────────┐  ┌─────────────────────┐  ┌─────────────────┐  ┌──────────────────┐ │
  │  │ euro-stack.json │  │switching-software.  │  │cncf-landscape.  │  │cloud-service-map │ │
  │  │ (1103 products) │  │json (130 products)  │  │json (1354 prods)│  │.json (575 prods) │ │
  │  │                 │  │                     │  │                 │  │                  │ │
  │  │ id: "ms-teams"  │  │ id: "signal"        │  │ id: "kubernetes"│  │ id: "amazon-s3"  │ │
  │  └─────────────────┘  └─────────────────────┘  └─────────────────┘  └──────────────────┘ │
  └──────────────────────────────────────────────────────────────────────────────────────────┘
                                            │
                                            │ npm run catalog:build
                                            ▼
┌─────────────────────────────────────────────────────────────────────────────────────────────┐
│                          build-catalog.ts                                                    │
│                                                                                              │
│  ┌─────────────────────────────────────────────────────────────────────────────────────┐    │
│  │                     canonical-products.json (single source of truth)                 │    │
│  │                                                                                      │    │
│  │  "microsoft-teams": { aliases: ["ms-teams"] }                                        │    │
│  │  "aws-s3": { aliases: ["amazon-s3"] }                                                │    │
│  │  "aws-rds": { aliases: ["amazon-rds"] }                                              │    │
│  └─────────────────────────────────────────────────────────────────────────────────────┘    │
│                                            │                                                 │
│                                            ▼                                                 │
│  ┌─────────────────────────────────────────────────────────────────────────────────────┐    │
│  │  mapProductId(id)  →  canonicalLookup.resolve(id)                                    │    │
│  │                                                                                      │    │
│  │  "ms-teams"    →  "microsoft-teams"  ✓                                               │    │
│  │  "amazon-s3"   →  "aws-s3"           ✓                                               │    │
│  │  "kubernetes"  →  "kubernetes"       (no mapping, keep as-is)                        │    │
│  └─────────────────────────────────────────────────────────────────────────────────────┘    │
│                                            │                                                 │
│                                            ▼                                                 │
│  ┌─────────────────────────────────────────────────────────────────────────────────────┐    │
│  │  MERGE LOGIC                                                                         │    │
│  │                                                                                      │    │
│  │  1. Load existing catalog products                                                   │    │
│  │  2. Apply mapProductId() to all IDs                                                  │    │
│  │  3. For each scraper output:                                                         │    │
│  │     - If product exists → merge sources                                              │    │
│  │     - If product is new → add to catalog                                             │    │
│  │  4. Deduplicate by canonical ID                                                      │    │
│  └─────────────────────────────────────────────────────────────────────────────────────┘    │
└─────────────────────────────────────────────────────────────────────────────────────────────┘
                                            │
                                            ▼
┌─────────────────────────────────────────────────────────────────────────────────────────────┐
│                                    catalog/                                                  │
│                                                                                              │
│  ┌─────────────────────┐  ┌─────────────────────┐  ┌─────────────────────┐                  │
│  │software-products.   │  │software-vendors.    │  │software-alternatives│                  │
│  │json                 │  │json                 │  │.json                │                  │
│  │                     │  │                     │  │                     │                  │
│  │ All IDs canonical:  │  │                     │  │ All IDs canonical   │                  │
│  │ "microsoft-teams"   │  │                     │  │                     │                  │
│  │ "aws-s3"            │  │                     │  │                     │                  │
│  └─────────────────────┘  └─────────────────────┘  └─────────────────────┘                  │
└─────────────────────────────────────────────────────────────────────────────────────────────┘
                                            │
                                            │ npm run catalog:output
                                            ▼
┌─────────────────────────────────────────────────────────────────────────────────────────────┐
│                               data/software/                                                 │
│                        (Deliverable output for Hugo/PWA)                                     │
│                                                                                              │
│  ┌─────────────────────────────────────────────────────────────────────────────────────┐    │
│  │ products.json           - Enriched with vendor details, risk scores, alternatives    │    │
│  │ products-lite.json      - Minimal data for PWA search/filtering                      │    │
│  │ taxonomies.json         - Merged taxonomies with product counts                      │    │
│  │ vendors.json, alternatives.json, assessments.json, tags.json, personas.json, etc.    │    │
│  └─────────────────────────────────────────────────────────────────────────────────────┘    │
└─────────────────────────────────────────────────────────────────────────────────────────────┘
```

## Directory Structure

```
software-scrape/
├── src/
│   ├── scrapers/                    # Individual scrapers
│   │   ├── euro-stack/
│   │   ├── switching-software/
│   │   ├── cncf-landscape/
│   │   └── cloud-service-map/
│   ├── catalog/                     # Catalog build scripts
│   │   ├── build-catalog.ts         # Main build script
│   │   ├── check-duplicates.ts      # Find potential duplicates
│   │   └── export-canonical.ts      # Bootstrap canonical registry
│   └── core/
│       ├── canonical-lookup.ts      # Canonical ID resolution
│       └── http.ts                  # HTTP utilities
├── scraped/
│   ├── raw/                         # Raw HTML/YAML from sources (cached)
│   └── normalized/                  # Normalized JSON per scraper
├── catalog/                         # Source of truth (internal)
│   ├── canonical-products.json      # Single source of truth for ID mappings
│   ├── software-products.json       # Product catalog
│   ├── software-vendors.json        # Vendor catalog
│   ├── software-alternatives.json   # Alternative mappings
│   └── schemas/                     # JSON schemas for validation
└── data/software/                   # Deliverable output (for Hugo/PWA)
    ├── products.json                # Enriched products with vendor details
    ├── products-lite.json           # Minimal data for PWA filtering
    ├── taxonomies.json              # Merged taxonomies with counts
    └── schemas/                     # Output validation schemas
```

## Scripts

| Script | Command | Purpose |
|--------|---------|---------|
| Scrapers | `npm run scrape` | Fetch data from all sources → `scraped/normalized/*.json` |
| Build Catalog | `npm run catalog:build` | Merge all sources → `catalog/*.json` |
| Build Output | `npm run catalog:output` | Generate deliverable → `data/software/*.json` |
| Validate Catalog | `npm run catalog:validate` | Validate catalog files against schemas |
| Validate Output | `npm run data:validate` | Validate output files against schemas |
| Check Duplicates | `npm run catalog:check-duplicates` | Find potential duplicates (read-only, prints to console) |
| Suggest Canonical | `npm run catalog:suggest-canonical` | Suggest new entries for canonical registry (see below) |
| Export Canonical | `npm run catalog:export-canonical` | Bootstrap initial canonical-products.json (refuses if file exists) |

## Canonical Product Registry

The `catalog/canonical-products.json` file is the **single source of truth** for product ID mappings. It:

1. **Prevents duplicates**: Maps aliases like `ms-teams` → `microsoft-teams`
2. **Normalizes naming**: Ensures consistent IDs across all scrapers
3. **Enables renaming**: Change product IDs without breaking references

### How it works

```json
{
  "microsoft-teams": {
    "name": "Microsoft Teams",
    "aliases": ["ms-teams"],
    "note": "Full product name preferred"
  }
}
```

When `build-catalog.ts` runs:
- All product IDs are passed through `mapProductId()`
- Aliases are resolved to canonical IDs
- Products with same canonical ID are merged (sources combined)

### When to update the canonical registry

There are two scenarios when duplicates appear:

**Scenario 1: Existing scraper finds new products**

A site you already scrape adds a new product that exists in the catalog under a different ID.

```
Weekly scrape of euro-stack.com
    ↓
Site added "Zoom" (id: "zoom")
    ↓
switching-software already has "zoom-video"
    ↓
Duplicate! Add to canonical-products.json
```

**Scenario 2: New scraper added**

A new scraper has products that overlap with existing sources.

```
New scraper for awesome-selfhosted (2000+ products)
    ↓
Many overlap: nextcloud, signal, bitwarden...
    ↓
Run check-duplicates → Many duplicates found
    ↓
Add aliases to canonical-products.json
```

### Detecting duplicates

Run the duplicate checker:
```bash
npm run catalog:check-duplicates
```

This detects potential duplicates by:
- Normalized IDs (e.g., `amazon-s3` ↔ `aws-s3`)
- Same URL
- Same normalized name

Output example:
```
1. Normalized to "ms-teams"
──────────────────────────────────────────────────
   ms-teams
      name: "MS Teams"
      source: euro-stack
   microsoft-teams
      name: "Microsoft Teams"
      source: switching-software

   → Add to catalog/canonical-products.json
```

### Adding new mappings

1. Run `npm run catalog:check-duplicates` to find potential duplicates
2. Add entries to `catalog/canonical-products.json`
3. Run `npm run catalog:build` to apply mappings
4. Run `npm run catalog:validate` to verify

### Suggesting new mappings

The `suggest-canonical` tool finds NEW duplicates not yet in the registry:

```bash
# View suggestions (read-only)
npm run catalog:suggest-canonical

# Apply suggestions to canonical-products.json
npm run catalog:suggest-canonical -- --apply
```

Output shows:
- Each suggestion with canonical ID, name, and aliases
- Reason for the suggestion (same URL, normalized ID, etc.)
- JSON block you can copy-paste manually

This is the **recommended way** to update the canonical registry incrementally.

### Bootstrap tool (first-time setup only)

To auto-generate an initial canonical registry from detected duplicates:

```bash
npm run catalog:export-canonical
```

**Warning:** This command refuses to run if `canonical-products.json` already exists.
To regenerate from scratch, you must first rename or delete the existing file.

### Renaming a product

To rename a product (e.g., `ms-teams` → `microsoft-teams`):

1. **Edit `catalog/canonical-products.json`:**
   ```json
   {
     "microsoft-teams": {
       "name": "Microsoft Teams",
       "aliases": ["ms-teams"],
       "note": "Full product name preferred"
     }
   }
   ```

2. **Rebuild the catalog:**
   ```bash
   npm run catalog:build
   ```

That's it! The build will:
- Resolve all `ms-teams` references to `microsoft-teams`
- Merge any duplicate products that now have the same ID
- Update all alternative mappings to use the canonical ID

**No need to:**
- Edit individual scraper files
- Manually update scraped data
- Re-run the scrapers

The rename takes effect immediately on rebuild because:
- Scrapers output raw IDs (e.g., `ms-teams`)
- `build-catalog.ts` resolves all IDs through the canonical registry
- The canonical ID becomes the single source of truth

## Weekly Workflow

```bash
# 1. Run all scrapers (fetches latest data)
npm run scrape

# 2. Build catalog (merges and deduplicates)
npm run catalog:build

# 3. Validate output
npm run catalog:validate

# 4. Check for new duplicates
npm run catalog:check-duplicates

# 5. If duplicates found, update canonical-products.json and rebuild
```

## Scraper Field Coverage

Different data sources provide different fields. This table shows which optional fields each scraper populates:

| Field | CNCF | cloud-service-map | euro-stack | switching.software |
|-------|:----:|:-----------------:|:----------:|:------------------:|
| `maturity` | ✓ | ✓ | - | - |
| `targetAudience` | ✓ | - | - | - |
| `tags` | ✓ | - | - | - |
| `links` | ✓ | - | - | - |
| `selfHostable` | - | - | - | ✓ |
| `repository` | ✓ | - | ✓* | ✓* |

**Maturity mapping:**
- CNCF: sandbox→1, incubating→2, graduated→3
- cloud-service-map: All products set to level 3 (GA/stable)

## Output Files

### catalog/ (source of truth)

These files are version-controlled and can be manually edited:

- `software-products.json` - All products with full metadata
- `software-vendors.json` - Vendor information (some need review)
- `software-alternatives.json` - Which products can replace which
- `software-taxonomy-*.json` - Category taxonomies
- `software-assessments.json` - Risk/sovereignty assessments
- `software-sources.json` - Data source registry

### data/software/ (deliverable)

These files are auto-generated and ready for Hugo/PWA consumption:

- `products.json` - Enriched with vendor details, risk scores, bidirectional alternatives
- `products-lite.json` - Minimal data for PWA search/filtering (~1.6 MB)
- `taxonomies.json` - Merged taxonomies with product counts per category
- `vendors.json`, `alternatives.json`, etc. - Copies for self-contained delivery

See [FOLDER-STRUCTURE.md](./FOLDER-STRUCTURE.md) for detailed documentation.
