# Data Flow Architecture

This document explains how data flows through the software-scrape system, from source websites to the final catalog.

## Overview

The pipeline runs in 8 steps. Use `npm run pipeline` for full automation or `npm run pipeline -- --quick` to skip enrichment.

```
┌─────────────────────────────────────────────────────────────────────────────────────────────┐
│                              FULL PIPELINE (npm run pipeline)                                │
│                                                                                              │
│  Step 1: SCRAPE                          Step 2: BUILD CATALOG (pass 1)                      │
│  ─────────────────                       ──────────────────────────────                      │
│  ┌────────────┐ ┌────────────┐           ┌─────────────────────────────┐                    │
│  │euro-stack  │ │switching-  │           │ build-catalog.ts            │                    │
│  │cncf-land.. │ │software    │ ────────► │ • Merge all sources         │                    │
│  │openaltern..│ │sill-france │           │ • Apply canonical IDs       │                    │
│  │cloud-svc.. │ │            │           │ • Create STUBS for missing  │                    │
│  └────────────┘ └────────────┘           │   products in alternatives  │                    │
│        │                                 │ • Generate vendors          │                    │
│        ▼                                 └──────────────┬──────────────┘                    │
│  scraped/normalized/*.json                              │                                    │
│                                                         ▼                                    │
│                                          catalog/software-products.json                      │
│                                          (includes stub products)                            │
│                                                                                              │
│  Step 3: ENRICHMENT (skipped with --quick)                                                   │
│  ─────────────────────────────────────────                                                   │
│  ┌─────────────────────────────────────────────────────────────────────┐                    │
│  │ npm run catalog:export-stubs    → stub-products.json                │                    │
│  │ npm run scrape:wikidata         → wikidata-enrichment.json          │                    │
│  │ npm run scrape:wikidata:web-search → web-search-enrichment.json     │                    │
│  │ npm run scrape:homepage-meta    → homepage-meta.json                │                    │
│  └─────────────────────────────────────────────────────────────────────┘                    │
│                                                         │                                    │
│  Step 4: BUILD CATALOG (pass 2)                         │                                    │
│  ──────────────────────────────                         ▼                                    │
│  ┌─────────────────────────────────────────────────────────────────────┐                    │
│  │ Rebuild with enrichments applied to stub products                   │                    │
│  │ • Stubs now have descriptions from Wikidata (308 products)          │                    │
│  │ • Stubs now have URLs/descriptions from Web Search (38 products)    │                    │
│  │ • Stubs now have URLs from homepage scraping                        │                    │
│  └─────────────────────────────────────────────────────────────────────┘                    │
│                                                         │                                    │
│  Step 5: DUPLICATE DETECTION                            ▼                                    │
│  ───────────────────────────                                                                 │
│  ┌─────────────────────────────────────────────────────────────────────┐                    │
│  │ npm run catalog:suggest-canonical                                    │                    │
│  │ • Finds products that may be duplicates (same URL, similar name)    │                    │
│  │ • Reports suggestions for human review                               │                    │
│  │ • Use --apply to auto-add to canonical-products.json                │                    │
│  └─────────────────────────────────────────────────────────────────────┘                    │
│                                                         │                                    │
│  Step 6: GENERATE OUTPUT                                ▼                                    │
│  ───────────────────────                                                                     │
│  ┌─────────────────────────────────────────────────────────────────────┐                    │
│  │ npm run catalog:output                                               │                    │
│  │ • Generates data/software/*.json for Hugo/PWA                       │                    │
│  │ • Enriches with vendor details, risk scores                          │                    │
│  │ • Creates products-lite.json for fast PWA loading                    │                    │
│  └─────────────────────────────────────────────────────────────────────┘                    │
│                                                         │                                    │
│  Step 7: VALIDATION                                     ▼                                    │
│  ──────────────────                                                                          │
│  ┌─────────────────────────────────────────────────────────────────────┐                    │
│  │ npm run catalog:validate    → Validate catalog/ against schemas     │                    │
│  │ npm run data:validate       → Validate data/software/ against schemas│                   │
│  └─────────────────────────────────────────────────────────────────────┘                    │
│                                                         │                                    │
│  Step 8: REPORT                                         ▼                                    │
│  ─────────────                                                                               │
│  ┌─────────────────────────────────────────────────────────────────────┐                    │
│  │ scraped/reports/pipeline-latest.json                                 │                    │
│  │ • Scraper success/failure counts                                     │                    │
│  │ • Catalog statistics                                                 │                    │
│  │ • Enrichment results                                                 │                    │
│  │ • Validation status                                                  │                    │
│  │ • Gaps requiring human review                                        │                    │
│  └─────────────────────────────────────────────────────────────────────┘                    │
│                                                                                              │
│  EXIT CODE: 0 = success, 1 = has issues for human review                                     │
└─────────────────────────────────────────────────────────────────────────────────────────────┘
```

### Data Consistency Guarantees

The pipeline ensures data consistency by:

| Step | Guarantee |
|------|-----------|
| Canonical IDs | All product IDs normalized via `canonical-products.json` |
| Stub enrichment | Products referenced in alternatives have descriptions |
| Duplicate detection | New duplicates flagged for review before next run |
| Validation | All output conforms to JSON schemas |

**Quick mode (`--quick`)** skips enrichment but still runs duplicate detection and validation.

## Scraper Reports & Gap Tracking

Each scraper run generates a report in `scraped/reports/`:

```
scraped/reports/
├── euro-stack-2026-01-02T10-30-00.json    # Timestamped report
├── euro-stack-latest.json                  # Symlink to latest
├── cncf-landscape-latest.json
├── pipeline-latest.json                    # Full pipeline report
└── build-stats.json                        # Catalog build statistics
```

**Report contents:**
```json
{
  "source": "euro-stack",
  "timestamp": "2026-01-02T10:30:00Z",
  "status": "success",
  "products": {
    "scraped": 1103,
    "new": 1103,
    "merged": 0,
    "stubs": 171
  },
  "gaps": {
    "unmappedCategories": [
      { "name": "other", "productCount": 57 }
    ]
  },
  "duration": 3402
}
```

**Generated by:** `src/commands/scraper-report.ts`

---

## Stub Products & Enrichment Flow

When alternatives data references products that don't exist in scraped sources, stub products are created. These stubs are then enriched through additional scrapers:

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                         STUB CREATION & ENRICHMENT                          │
└─────────────────────────────────────────────────────────────────────────────┘

  STEP 1: Identify Stubs from Alternatives
  ─────────────────────────────────────────

  scraped/normalized/                    build-catalog.ts
  ├── euro-stack-alternatives.json   ──────────────────────►  Stubs created for
  ├── switching-software-alternatives.json                    proprietary products
  ├── openalternative-alternatives.json                       not in other sources
  └── sill-france-alternatives.json

  Example: "Dropbox" mentioned as alternative but not scraped
           → Stub created with placeholder description


  STEP 2: Export Stubs for Enrichment
  ────────────────────────────────────

  npm run catalog:export-stubs
           │
           ▼
  scraped/normalized/stub-products.json
  {
    "identifier": "dropbox",
    "name": "Dropbox",
    "currentSources": ["openalternative-alternatives"],
    "referencedBy": ["nextcloud", "owncloud", "seafile"],
    "hasUrl": false,
    "hasDescription": false
  }


  STEP 3: Enrich via Wikidata
  ───────────────────────────

  npm run scrape:wikidata
           │
           ├── Reads: stub-products.json
           ├── Queries: Wikidata SPARQL endpoint
           │
           ▼
  scraped/normalized/wikidata-enrichment.json
  {
    "identifier": "dropbox",
    "wikidataId": "Q10497",
    "url": "https://www.dropbox.com",
    "description": "File hosting service...",
    "country": "United States",
    "developer": "Dropbox, Inc."
  }


  STEP 4: Enrich via Homepage Meta
  ─────────────────────────────────

  npm run scrape:homepage-meta
           │
           ├── Reads: stub-products.json
           ├── Reads: wikidata-enrichment.json (for URLs)
           ├── Fetches: Product homepages
           │
           ▼
  scraped/normalized/homepage-meta.json
  {
    "identifier": "dropbox",
    "url": "https://www.dropbox.com",
    "title": "Dropbox - Share files easily",
    "description": "Dropbox brings your files together...",
    "ogImage": "https://..."
  }


  STEP 5: Web Search Enrichment (for products not in Wikidata)
  ────────────────────────────────────────────────────────────

  npm run scrape:wikidata:web-search
           │
           ├── Reads: wikidata-enrichment.json (finds _notFound products)
           ├── Pass 1: Search for canonical names, retry Wikidata
           ├── Pass 2: Web search for truly missing products
           │
           ▼
  scraped/normalized/web-search-enrichment.json
  {
    "identifier": "adobe-analytics",
    "name": "Adobe Analytics",
    "url": "https://business.adobe.com/products/adobe-analytics.html",
    "description": "Digital analytics solution for marketing insights",
    "source": "web-search"
  }

  This step provides 100% coverage for stub products:
  • Wikidata: 308 products (with structured data, Wikidata IDs)
  • Web Search: 38 products (URL + description fallback)


  STEP 6: Apply Enrichments
  ─────────────────────────

  npm run catalog:build
           │
           ├── Reads: wikidata-enrichment.json
           ├── Reads: homepage-meta.json
           ├── Reads: web-search-enrichment.json
           │
           ▼
  catalog/software-products.json
  {
    "identifier": "dropbox",
    "name": "Dropbox",
    "description": "File hosting service...",  ← From Wikidata
    "url": "https://www.dropbox.com",           ← From Wikidata
    "descriptionSource": { "sourceName": "wikidata" }
  }

  Enrichment priority: Wikidata > Homepage Meta > Web Search
```

**Commands:**
| Command | Purpose |
|---------|---------|
| `npm run catalog:export-stubs` | Identify stubs needing enrichment |
| `npm run scrape:wikidata` | Enrich stubs from Wikidata (308 products) |
| `npm run scrape:wikidata:web-search` | Web search fallback for products not in Wikidata (38 products) |
| `npm run scrape:wikidata:vendors` | Enrich vendors with country from Wikidata (~20% success rate) |
| `npm run scrape:homepage-meta` | Enrich stubs from homepage meta |
| `npm run catalog:build` | Apply enrichments (products + vendors with TLD fallback) |

**Vendor Enrichment:**
- Wikidata vendor enrichment can run in background (takes ~7 hours for all vendors)
- Use `--limit N` to process in batches: `npm run scrape:wikidata:vendors -- --limit 100`
- TLD inference provides fallback for country-specific domains (.de, .fr, etc.)

---

## Category Mapping

Each scraper uses `CategoryResolver` (`src/domains/software/lib/category-resolver.ts`) to map source categories to multi-taxonomy output:

```
Source category (e.g., "google-drive", "Cloud Storage")
                    ↓
        CategoryResolver.resolve()
                    ↓
applicationCategory: {
  technical: ["cloud-storage"],
  developer: ["storage"],
  business: ["file-management"]
}
```

- **Canonical mappings**: `catalog/canonical-categories.json` - maps aliases to taxonomy categories
- **Publiccode mappings**: `catalog/publiccode-mappings.json` - for government sources
- **Unmapped tracking**: `scraped/normalized/unmapped-categories.json` - categories needing mappings
- **Validation**: Run `npm test` after scraping to validate output structure

## Directory Structure

```
software-scrape/
├── src/
│   ├── domains/                       # Domain-specific code
│   │   ├── software/                  # Software catalog domain
│   │   │   ├── scrapers/              # Individual scrapers
│   │   │   │   ├── output-validation.test.ts  # Tests validating all scraper outputs
│   │   │   │   ├── euro-stack/
│   │   │   │   ├── switching-software/
│   │   │   │   ├── cncf-landscape/
│   │   │   │   ├── cloud-service-map/
│   │   │   │   ├── openalternative/
│   │   │   │   ├── sill-france/
│   │   │   │   ├── homepage-meta/
│   │   │   │   └── wikidata/
│   │   │   ├── catalog/               # Catalog building (modular)
│   │   │   │   ├── sources/           # Source transformers
│   │   │   │   │   ├── euro-stack/
│   │   │   │   │   ├── cncf-landscape/
│   │   │   │   │   ├── sill-france/
│   │   │   │   │   ├── openalternative/
│   │   │   │   │   ├── switching-software/
│   │   │   │   │   └── cloud-service-map/
│   │   │   │   ├── enrichments/       # Product enrichments
│   │   │   │   │   ├── wikidata.ts
│   │   │   │   │   ├── homepage-meta.ts
│   │   │   │   │   └── web-search.ts
│   │   │   │   ├── vendors/           # Vendor generation
│   │   │   │   ├── types.ts           # Catalog types
│   │   │   │   ├── helpers.ts         # Shared helpers
│   │   │   │   ├── output.ts          # Write catalog files
│   │   │   │   └── build.ts           # Main orchestration
│   │   │   ├── lib/                   # Domain-specific utilities
│   │   │   │   ├── category-resolver.ts       # Multi-taxonomy mapping
│   │   │   │   ├── category-resolver.test.ts
│   │   │   │   └── canonical-lookup.ts        # Canonical ID resolution
│   │   │   ├── registry.ts            # Scraper registry
│   │   │   └── index.ts               # Domain entry point
│   │   ├── datacenters/               # Future: Datacenter domain (stub)
│   │   ├── events/                    # Future: Events domain (stub)
│   │   ├── laws/                      # Future: Laws domain (stub)
│   │   └── media/                     # Future: Media domain (stub)
│   ├── lib/                           # Shared utilities (domain-agnostic)
│   │   ├── http.ts                    # HTTP utilities (fetchWithRetry)
│   │   ├── logger.ts                  # Logging utilities
│   │   ├── files.ts                   # File utilities
│   │   ├── text.ts                    # Text utilities (slugify, sanitize)
│   │   ├── dates.ts                   # Date utilities
│   │   ├── scraper-summary.ts         # Scraper summary output
│   │   └── index.ts                   # Re-exports all utilities
│   ├── types/                         # Shared type definitions
│   │   ├── common.ts                  # SourceProvenance, BaseEntity
│   │   ├── software.ts                # Software, ApplicationCategory
│   │   ├── datacenter.ts              # Future: Datacenter types (stub)
│   │   ├── event.ts                   # Future: Event types (stub)
│   │   ├── law.ts                     # Future: Law types (stub)
│   │   ├── media.ts                   # Future: Media types (stub)
│   │   └── index.ts                   # Re-exports all types
│   ├── commands/                      # CLI tools
│   │   ├── check-duplicates.ts        # Find potential duplicates
│   │   ├── suggest-canonical.ts       # Suggest canonical entries
│   │   ├── show-gaps.ts               # Show catalog gaps
│   │   ├── export-stubs.ts            # Export stub products
│   │   ├── export-canonical.ts        # Bootstrap canonical registry
│   │   ├── generate-vendors.ts        # Generate missing vendors
│   │   ├── scraper-report.ts          # Generate scraper reports
│   │   └── generate-health-report.ts  # Catalog health report
│   ├── catalog/                       # Catalog build orchestration
│   │   ├── build-catalog.ts           # Main build entry point
│   │   ├── build-output.ts            # Generate data/software/ output
│   │   └── pipeline.ts                # Full pipeline orchestration
│   ├── migrations/                    # Archived migration scripts
│   ├── core/
│   │   └── schema.ts                  # Backward compatible re-exports
│   └── index.ts                       # Main entry point (npm run scrape)
├── tests/
│   └── schema-compliance.test.ts      # Schema compliance tests
├── scraped/
│   ├── raw/                           # Raw HTML/YAML from sources (cached)
│   └── normalized/                    # Normalized JSON per scraper
│       └── unmapped-categories.json   # Categories not yet mapped
├── catalog/                           # Source of truth (internal)
│   ├── canonical-products.json        # Single source of truth for ID mappings
│   ├── canonical-categories.json      # Category alias → multi-taxonomy mappings
│   ├── publiccode-mappings.json       # Publiccode → taxonomy mappings
│   ├── software-products.json         # Product catalog
│   ├── software-vendors.json          # Vendor catalog
│   ├── software-alternatives.json     # Alternative mappings
│   └── schemas/                       # JSON schemas for validation
├── data/software/                     # Deliverable output (for Hugo/PWA)
│   ├── products.json                  # Enriched products with vendor details
│   ├── products-lite.json             # Minimal data for PWA filtering
│   ├── taxonomies.json                # Merged taxonomies with counts
│   └── schemas/                       # Output validation schemas
└── vitest.config.ts                   # Test configuration
```

## Scripts

| Script | Command | Purpose |
|--------|---------|---------|
| **Testing** | | |
| Run All Tests | `npm test` | Run all tests (unit, output validation, schema compliance) |
| Watch Tests | `npm run test:watch` | Run tests in watch mode during development |
| Unit Tests | `npm run test:unit` | Run unit tests only (`src/**/*.test.ts`) |
| Integration Tests | `npm run test:integration` | Run integration tests only (`tests/**/*.test.ts`) |
| **Scraping** | | |
| Scrapers | `npm run scrape` | Fetch data from all sources → `scraped/normalized/*.json` |
| **Catalog** | | |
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

### Automated (Recommended)

```bash
# Full pipeline - scrape, build, enrich, validate
npm run pipeline

# Quick mode - skip enrichment (faster, ~5 min vs ~30 min)
npm run pipeline -- --quick

# Review the report
cat scraped/reports/pipeline-latest.json | jq '.gaps'
```

The pipeline handles all steps automatically and reports issues for human review.

### Manual (Step-by-Step)

```bash
# 1. Run all scrapers (fetches latest data)
npm run scrape

# 2. Run tests (validates scraper outputs automatically)
npm test

# 3. Build catalog (merges and deduplicates)
npm run catalog:build

# 4. Run enrichment (optional but recommended)
npm run catalog:export-stubs
npm run scrape:wikidata
npm run scrape:homepage-meta
npm run catalog:build  # rebuild with enrichments

# 5. Check for new duplicates
npm run catalog:suggest-canonical
# Apply if appropriate: npm run catalog:suggest-canonical -- --apply

# 6. Generate output
npm run catalog:output

# 7. Validate
npm run catalog:validate
npm run data:validate

# 8. Check for unmapped categories
cat scraped/normalized/unmapped-categories.json | jq 'group_by(.source) | map({source: .[0].source, count: length})'
```

## Test Suite

The project includes automated tests that validate the data pipeline:

### Test Files

| Test File | Purpose |
|-----------|---------|
| `src/domains/software/lib/category-resolver.test.ts` | Unit tests for CategoryResolver (15 tests) |
| `src/domains/software/scrapers/output-validation.test.ts` | Validates all scraper outputs (37 tests) |
| `tests/schema-compliance.test.ts` | Schema compliance for catalog data (11 tests) |

### What Tests Validate

**Output Validation Tests:**
- All scraper output files exist and are valid JSON
- Products have required fields: `id`, `name`, `applicationCategory`, `sources`
- `applicationCategory` uses valid taxonomy keys (technical, developer, business, platforms, publiccode)
- Source provenance has correct `sourceName` matching the scraper
- Reports category coverage statistics

**Schema Compliance Tests:**
- `canonical-categories.json` conforms to its schema
- `publiccode-mappings.json` conforms to its schema
- All scraper outputs conform to Software schema

### Running Tests

```bash
# Run all tests
npm test

# Run in watch mode (during development)
npm run test:watch

# Run with coverage
npm run test:coverage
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
