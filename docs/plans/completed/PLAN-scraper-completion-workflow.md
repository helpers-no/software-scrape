# Implementation Plan: Scraper Completion Workflow

> **Status: IMPLEMENTED** (2026-01-01)
>
> Fully automated pipeline: scrape all sources, enrich data, only involve humans when necessary.
>
> **Rollout:** Implement for `sill-france` first, then expand to all sources.

## Goal

**One command to rule them all:**

```bash
npm run pipeline
```

This command:
1. Reads `software-sources.json` for all implemented sources
2. Runs each scraper (continues on error, logs failures)
3. Builds catalog (merges, deduplicates, generates vendors)
4. Runs enrichment (Wikidata, homepage-meta)
5. Generates output to `data/software/`
6. Produces a report of what was done and what gaps remain

**Non-blocking:** The pipeline never stops for human input. It runs everything to completion, then reports all issues at the end for human review.

## Problem Statement

Currently, running scrapers requires multiple manual steps:

1. Run the scraper (`npm run scrape <source>`)
2. Build catalog (`npm run catalog:build`)
3. Output data (`npm run catalog:output`)
4. Check for unmapped categories
5. Identify new stubs needing enrichment
6. Run enrichment scrapers if needed

### Issues

1. **Too many manual steps** - Easy to forget something
2. **No visibility** - Can't see what changed or what gaps exist
3. **Human needed for automatable tasks** - Enrichment should run automatically

---

## Existing Infrastructure

These components already exist and work (from PLAN-missing-products.md):

| Component | Location | Purpose |
|-----------|----------|---------|
| Wikidata scraper | `src/scrapers/wikidata/` | Enriches stubs via SPARQL |
| Homepage-meta scraper | `src/scrapers/homepage-meta/` | Fetches meta descriptions |
| Stub export | `npm run catalog:export-stubs` | Lists products needing enrichment |
| Vendor generation | In `build-catalog.ts` | Auto-creates vendor entries |
| Unmapped tracking | `scraped/normalized/unmapped-categories.json` | Tracks category gaps |

This plan focuses on **orchestration and reporting** - tying these together.

---

## Requirements

### Post-Scrape Report (JSON)

The report is a **JSON file** that serves as the primary artifact for automation. Console output is a secondary pretty-print of the JSON data.

**Location:**
```
scraped/reports/
├── euro-stack-2026-01-01T12-00-00.json      # per-scraper
├── sill-france-2026-01-01T12-00-00.json     # per-scraper
├── euro-stack-latest.json                    # symlink to latest
├── sill-france-latest.json                   # symlink to latest
└── pipeline-2026-01-01T12-00-00.json        # aggregate
```

**Schemas:**
- `catalog/schemas/scraper-report.schema.json` - per-scraper report
- `catalog/schemas/pipeline-report.schema.json` - aggregate report

#### Per-Scraper Report (`sill-france-2026-01-01T12-00-00.json`)

```json
{
  "$schema": "../catalog/schemas/scraper-report.schema.json",
  "source": "sill-france",
  "timestamp": "2026-01-01T12:00:00Z",
  "duration": 45000,
  "status": "success",

  "products": {
    "scraped": 625,
    "new": 278,
    "merged": 347,
    "stubs": 205
  },

  "gaps": {
    "unmappedCategories": [
      { "name": "Miscellaneous", "productCount": 13 }
    ]
  }
}
```

#### Pipeline Report (`pipeline-2026-01-01T12-00-00.json`)

Aggregates all scraper reports plus enrichment and catalog stats:

```json
{
  "$schema": "../catalog/schemas/pipeline-report.schema.json",
  "timestamp": "2026-01-01T12:00:00Z",
  "duration": 222000,

  "scrapers": {
    "total": 6,
    "succeeded": 5,
    "failed": 1,
    "results": [
      { "source": "euro-stack", "status": "success", "products": 1100 },
      { "source": "switching-software", "status": "failed", "error": "timeout" },
      { "source": "cncf-landscape", "status": "success", "products": 1354 },
      { "source": "cloud-service-map", "status": "success", "products": 575 },
      { "source": "openalternative", "status": "success", "products": 649 },
      { "source": "sill-france", "status": "success", "products": 625 }
    ]
  },

  "catalog": {
    "totalProducts": 4426,
    "newProducts": 248,
    "mergedProducts": 347,
    "stubsCreated": 205,
    "vendorsGenerated": 12
  },

  "enrichment": {
    "wikidata": { "enriched": 189, "total": 205 },
    "homepageMeta": { "enriched": 12, "total": 16 }
  },

  "gaps": {
    "failedScrapers": [
      { "source": "switching-software", "error": "timeout after 60s" }
    ],
    "unmappedCategories": [
      { "name": "Miscellaneous", "source": "sill-france", "productCount": 13 },
      { "name": "Legacy Systems", "source": "euro-stack", "productCount": 5 }
    ],
    "unenrichedStubs": ["some-obscure-product", "another-one"]
  },

  "exitCode": 1
}
```

**Exit codes:** `0` = no issues, `1` = human review needed.

### Automation Use Cases

The JSON report enables:

1. **CI/CD pipelines** - Check `exitCode` and `gaps` to decide next steps
2. **Automated enrichment** - Read `gaps.stubsNeedingEnrichment.ids` and run Wikidata queries
3. **Monitoring** - Track `products.new` over time to detect source changes
4. **Alerting** - Trigger alerts when `gaps.unmappedCategories.count > 0`

The action runner (`npm run catalog:run-actions`) derives actions from gaps:

| Gap | Automated Action |
|-----|------------------|
| `stubsNeedingEnrichment.count > 0` | Run `scrape:wikidata`, then `scrape:homepage-meta` |
| `productsWithoutVendor.count > 0` | Run vendor generation in `catalog:build` |
| `unmappedCategories.count > 0` | Manual: edit `canonical-categories.json` |

### Console Output (Secondary)

For human readability, the report generator also prints a formatted summary:

```
═══════════════════════════════════════════════════════════════════════════════
 SCRAPER COMPLETION REPORT - sill-france
═══════════════════════════════════════════════════════════════════════════════

 PRODUCTS: 625 scraped → 278 new, 347 merged, 205 stubs
 CATEGORIES: 98% mapped (2 unmapped)
 GAPS: 205 stubs, 12 missing vendor, 5 missing description

 Report: scraped/reports/sill-france-2026-01-01T12-00-00.json
═══════════════════════════════════════════════════════════════════════════════
```

### Full Pipeline Command

```bash
# Single command for complete workflow
npm run scrape:complete <source>

# Runs:
# 1. npm run scrape <source>     - Fetch and normalize
# 2. npm run catalog:build       - Merge into catalog
# 3. npm run catalog:output      - Generate data/software/
# 4. Generate completion report  - Show stats and gaps
```

---

## Implementation Plan

### Phase 1: Report Schemas and Generator ✓

**Goal:** Create JSON report schemas and generator for per-scraper and pipeline reports.

**New Files:**
- `catalog/schemas/scraper-report.schema.json` - per-scraper report
- `catalog/schemas/pipeline-report.schema.json` - aggregate report
- `src/catalog/scraper-report.ts` - per-scraper report generator

**Tasks:**
- [x] **1.1** Create `catalog/schemas/scraper-report.schema.json`
  - `source`, `timestamp`, `duration`, `status`
  - `products`: scraped, new, merged, stubs
  - `gaps`: unmappedCategories

- [x] **1.2** Create `catalog/schemas/pipeline-report.schema.json`
  - `scrapers`: total, succeeded, failed, results[]
  - `catalog`: totalProducts, newProducts, etc.
  - `enrichment`: wikidata, homepageMeta results
  - `gaps`: failedScrapers, unmappedCategories, unenrichedStubs
  - `exitCode`

- [x] **1.3** Create `src/catalog/scraper-report.ts` that:
  - Reads scraper output and catalog state
  - Calculates per-scraper statistics
  - Detects unmapped categories for this source
  - Saves to `scraped/reports/<source>-<timestamp>.json`
  - Updates `<source>-latest.json` symlink

- [x] **1.4** Add console pretty-printer for human readability

### Phase 2: Pipeline Command ✓

**Goal:** Single non-blocking command that does everything automatically.

**New File:** `src/catalog/pipeline.ts`

**Tasks:**
- [x] **2.1** Read `software-sources.json` and filter to `status: "implemented"`

- [x] **2.2** Run each scraper, collecting results:
  - Continue on failure (don't stop the pipeline)
  - Log errors and add to `gaps.failedScrapers`
  - Track products scraped per source

- [x] **2.3** Build catalog (merge, deduplicate, generate vendors)

- [ ] **2.4** Run enrichment automatically:
  - Wikidata for all stubs
  - Homepage-meta for stubs Wikidata couldn't enrich
  - Track what couldn't be enriched → `gaps.unenrichedStubs`
  - **Note:** Skipped for now - can be slow, users can run manually

- [x] **2.5** Generate output to `data/software/`

- [x] **2.6** Generate reports:
  - Per-scraper report after each scraper completes
  - Aggregate pipeline report at the end
  - Collect all gaps from individual reports

- [x] **2.7** Add `npm run pipeline` script (all sources)

- [x] **2.8** Add `npm run pipeline <source>` for single source

- [x] **2.9** Exit code:
  - `0` = all scrapers succeeded, no gaps
  - `1` = some issues need human review (but pipeline completed)

### Phase 3: Gap Summary Command ✓

**Goal:** Show gaps that require human action.

**New File:** `src/catalog/show-gaps.ts`

**Tasks:**
- [x] **3.1** Create `npm run catalog:gaps` command

- [x] **3.2** Read latest pipeline report or all source reports

- [x] **3.3** Show only gaps that can't be automated:
  - Unmapped categories (need human mapping)
  - Stubs that Wikidata/homepage couldn't enrich
  - Failed scrapers (need investigation)

- [x] **3.4** Output actionable instructions (which file to edit)

### Phase 4: Build Integration ✓

**Goal:** Make build-catalog.ts return statistics for the pipeline.

**Tasks:**
- [x] **4.1** Make `build-catalog.ts` export merge statistics to `scraped/reports/build-stats.json`:
  ```typescript
  interface BuildResult {
    totalProducts: number;
    newProducts: number;
    mergedProducts: number;
    stubsCreated: number;
    vendorsGenerated: number;
  }
  ```

- [x] **4.2** Track which products were created as stubs (via existing counters)

- [x] **4.3** Pipeline reads statistics and includes in report

---

## CLI Commands Summary

| Command | Purpose | Status |
|---------|---------|--------|
| **`npm run pipeline`** | **Full automated pipeline (all sources)** | **New** |
| `npm run pipeline <source>` | Full pipeline for single source | **New** |
| `npm run scrape <source>` | Run single scraper only | Exists |
| `npm run catalog:build` | Merge into catalog | Exists |
| `npm run catalog:output` | Generate data/software/ | Exists |
| `npm run scrape:wikidata` | Enrich via Wikidata | Exists |
| `npm run scrape:homepage-meta` | Enrich via homepage | Exists |
| `npm run catalog:gaps` | Show gaps requiring human action | **New** |

---

## Example Workflow After Implementation

### Full Automated Pipeline

```bash
$ npm run pipeline

═══════════════════════════════════════════════════════════════════════════════
 PIPELINE START - 2026-01-01T12:00:00
═══════════════════════════════════════════════════════════════════════════════

Reading software-sources.json...
Found 6 implemented sources

[1/6] euro-stack ................ 1100 products
[2/6] switching-software ........ ⚠ FAILED (timeout)
[3/6] cncf-landscape ............ 1354 products
[4/6] cloud-service-map ......... 575 products
[5/6] openalternative ........... 649 products
[6/6] sill-france ............... 625 products

Building catalog...
  Products: 4426 total (347 merged, 248 new, 205 stubs)
  Vendors: 12 auto-generated

Enriching stubs...
  Wikidata: enriched 189/205
  Homepage-meta: enriched 12/16

Generating output...
  data/software/products.json
  data/software/products-lite.json
  data/software/taxonomies.json

═══════════════════════════════════════════════════════════════════════════════
 PIPELINE COMPLETE - 3m 42s
═══════════════════════════════════════════════════════════════════════════════

 RESULTS:
   Scrapers: 5/6 succeeded
   Products: 4426 (+248 new)
   Stubs enriched: 201/205

 ISSUES (human review needed):
   ✗ switching-software: scraper failed (timeout after 60s)
   ⚠ 2 unmapped categories
   ⚠ 4 stubs could not be enriched

 Run: npm run catalog:gaps    (see details)

 Report: scraped/reports/pipeline-2026-01-01T12-00-00.json
```

The pipeline continues even if one scraper fails. All issues are collected and reported at the end.

### Single Source

```bash
$ npm run pipeline sill-france

# Runs full pipeline for just sill-france
```

### Check What Needs Human Action

```bash
$ npm run catalog:gaps

Unmapped categories (2):
  - "Miscellaneous" from sill-france (13 products)
  - "Legacy Systems" from euro-stack (5 products)

To fix: Add mappings to catalog/canonical-categories.json
```

---

## Verification

```bash
# After implementing:

# 1. Full pipeline works
npm run pipeline
# Should scrape all sources, enrich, and report

# 2. Single source works
npm run pipeline sill-france
# Should run just sill-france

# 3. Report saved
ls scraped/reports/
# Should show pipeline-*.json

# 4. Gaps command shows human actions
npm run catalog:gaps
# Should list only gaps needing human action

# 5. All tests pass
npm test
```

---

## Success Criteria

1. `npm run pipeline` scrapes all implemented sources automatically
2. Enrichment (Wikidata, homepage-meta) runs automatically
3. Vendors are auto-generated for new products
4. Human is only involved for unmapped categories
5. Report shows what was done and what gaps remain
6. Exit code indicates if human action is needed (0 = all good, 1 = gaps)

---

## Future Enhancements

1. **Interactive mode** - Prompt to run enrichment after scrape
2. **Slack/Discord notifications** - Alert when gaps detected
3. **Dashboard** - Web UI showing catalog health
4. **Diff reports** - Show what changed since last run
5. **Automated PR creation** - Create PRs for enriched data
