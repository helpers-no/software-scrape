# Implementation Plan: Scraper Completion Workflow

> **Status: READY FOR IMPLEMENTATION** (2026-01-01)
>
> Automate the full scraper pipeline with reporting, gap detection, and orchestration.

## Problem Statement

Running a scraper requires multiple manual steps that are easy to forget:

1. Run the scraper (`npm run scrape <source>`)
2. Build catalog (`npm run catalog:build`)
3. Output data (`npm run catalog:output`)
4. Check for unmapped categories
5. Identify new stubs needing enrichment
6. Run enrichment scrapers if needed

### Issues

1. **Easy to forget steps** - No single command for the full workflow
2. **No statistics** - Can't see how many new vs merged products
3. **Silent gaps** - New stubs and unmapped categories go unnoticed
4. **No follow-up prompts** - Don't know which actions to take next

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

### Post-Scrape Report

After any scraping operation, generate a structured report:

```
═══════════════════════════════════════════════════════════════════════════════
 SCRAPER COMPLETION REPORT - sill-france
═══════════════════════════════════════════════════════════════════════════════

 PRODUCTS
 ─────────────────────────────────────────────────────────────────────────────
 Scraped:           625 products from source
 New products:      278 added to catalog
 Merged products:   347 combined with existing
 Stubs created:     205 from alternatives

 CATEGORIES
 ─────────────────────────────────────────────────────────────────────────────
 Mapped:            98% (612/625 products)
 Unmapped:          2 source categories
   - "Miscellaneous" (13 products)

 GAPS DETECTED
 ─────────────────────────────────────────────────────────────────────────────
 ⚠ 205 stubs need enrichment
 ⚠ 2 unmapped categories
 ⚠ 12 products missing vendor

 SUGGESTED ACTIONS
 ─────────────────────────────────────────────────────────────────────────────
 → npm run scrape:wikidata           # Enrich stubs
 → npm run scrape:homepage-meta      # Fallback enrichment
 → Edit: catalog/canonical-categories.json  # Fix unmapped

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

### Phase 1: Report Generator

**Goal:** Create a report showing statistics and gaps after each scrape.

**New File:** `src/catalog/scrape-report.ts`

**Tasks:**
- [ ] **1.1** Create report generator that reads:
  - Scraper output (`scraped/normalized/<source>.json`)
  - Catalog before/after (`catalog/software-products.json`)
  - Unmapped categories (`scraped/normalized/unmapped-categories.json`)
  - Alternatives for stub detection

- [ ] **1.2** Calculate statistics:
  - Products scraped from source
  - New products added
  - Existing products merged
  - Stubs created from alternatives

- [ ] **1.3** Detect gaps:
  - Stubs needing enrichment (check for missing description/homepage)
  - Unmapped categories for this source
  - Products without vendor entries

- [ ] **1.4** Generate suggested actions based on gaps

- [ ] **1.5** Add `npm run scrape:report <source>` script

- [ ] **1.6** Save JSON report to `scraped/reports/<source>-<date>.json`

### Phase 2: Pipeline Orchestrator

**Goal:** Single command to run complete workflow.

**New File:** `src/catalog/scrape-complete.ts`

**Tasks:**
- [ ] **2.1** Create orchestrator that runs in sequence:
  1. Scraper (`npm run scrape <source>`)
  2. Catalog build (`npm run catalog:build`)
  3. Output generation (`npm run catalog:output`)
  4. Report generation

- [ ] **2.2** Add `npm run scrape:complete <source>` script

- [ ] **2.3** Add `--enrich` flag to run Wikidata + homepage-meta after

- [ ] **2.4** Add `--all` option to run all scrapers

- [ ] **2.5** Return non-zero exit code if critical gaps detected

### Phase 3: Gap Summary Command

**Goal:** Show all gaps across all sources.

**Tasks:**
- [ ] **3.1** Create `npm run catalog:gaps` command

- [ ] **3.2** Aggregate gaps from all sources:
  - Total stubs needing enrichment
  - All unmapped categories by source
  - Products missing vendors
  - Products missing descriptions

- [ ] **3.3** Output prioritized action list

### Phase 4: Build Integration

**Goal:** Integrate reporting into build-catalog.ts.

**Tasks:**
- [ ] **4.1** Make `build-catalog.ts` return merge statistics:
  ```typescript
  interface BuildResult {
    newProducts: number;
    mergedProducts: number;
    stubsCreated: number;
    productsWithoutVendor: string[];
  }
  ```

- [ ] **4.2** Track which products were created as stubs

- [ ] **4.3** Pass statistics to report generator

---

## Report Data Structure

Save reports to `scraped/reports/<source>-<date>.json`:

```json
{
  "source": "sill-france",
  "timestamp": "2026-01-01T12:00:00Z",
  "products": {
    "scraped": 625,
    "new": 278,
    "merged": 347,
    "stubs": 205
  },
  "categories": {
    "mapped": 612,
    "total": 625,
    "unmapped": [
      { "name": "Miscellaneous", "count": 13 }
    ]
  },
  "gaps": {
    "stubsNeedingEnrichment": 205,
    "unmappedCategories": 2,
    "productsWithoutVendor": 12
  },
  "suggestedActions": [
    "npm run scrape:wikidata",
    "npm run scrape:homepage-meta"
  ]
}
```

---

## CLI Commands Summary

| Command | Purpose | Status |
|---------|---------|--------|
| `npm run scrape <source>` | Run single scraper | Exists |
| `npm run catalog:build` | Merge into catalog | Exists |
| `npm run catalog:output` | Generate data/software/ | Exists |
| `npm run scrape:wikidata` | Enrich via Wikidata | Exists |
| `npm run scrape:homepage-meta` | Enrich via homepage | Exists |
| `npm run catalog:export-stubs` | List stubs | Exists |
| `npm run scrape:report <source>` | Generate report only | **New** |
| `npm run scrape:complete <source>` | Full pipeline + report | **New** |
| `npm run catalog:gaps` | Show all gaps | **New** |

---

## Example Workflow After Implementation

```bash
# Developer runs complete pipeline
$ npm run scrape:complete sill-france

Starting SILL France scraper...
Fetched 1061 items from API
Deduplicated to 625 unique products

Building catalog...
Merged 347 existing products
Added 278 new products
Created 205 proprietary stubs

Generating output...
Wrote data/software/products.json (4556 products)

═══════════════════════════════════════════════════════════════════════════════
 SCRAPER COMPLETION REPORT - sill-france
═══════════════════════════════════════════════════════════════════════════════
[... report output ...]

Report saved to: scraped/reports/sill-france-2026-01-01.json

# Later, run enrichment for all stubs
$ npm run scrape:wikidata
$ npm run scrape:homepage-meta
$ npm run catalog:build
$ npm run catalog:output
```

---

## Verification

```bash
# After implementing:

# 1. Complete pipeline works
npm run scrape:complete sill-france
# Should show report with stats

# 2. Report saved
ls scraped/reports/
# Should show sill-france-*.json

# 3. Gaps command works
npm run catalog:gaps
# Should list all gaps across sources

# 4. All tests pass
npm test
```

---

## Success Criteria

1. `npm run scrape:complete <source>` runs full pipeline and shows report
2. Report shows new/merged/stub counts accurately
3. Gaps are detected and listed with suggested actions
4. Reports are saved to `scraped/reports/` for history
5. `npm run catalog:gaps` aggregates gaps from all sources

---

## Future Enhancements

1. **Interactive mode** - Prompt to run enrichment after scrape
2. **Slack/Discord notifications** - Alert when gaps detected
3. **Dashboard** - Web UI showing catalog health
4. **Diff reports** - Show what changed since last run
5. **Automated PR creation** - Create PRs for enriched data
