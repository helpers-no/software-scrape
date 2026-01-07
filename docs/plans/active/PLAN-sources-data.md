# Implementation Plan: Sources Data Enhancement

> **Status: COMPLETE**
>
> **Branch:** `feature/sources-data-enhancement`
>
> Enhance `catalog/sources.json` with comprehensive metadata, scheduling, and runtime statistics from the scraping pipeline.
>
> **Design Reference:** `docs/plans/active/PLAN-sources-data.json` contains the target structure with examples.
>
> **Completed:** 2026-01-06

## Goal

**Unified source registry with live statistics:**

The `catalog/sources.json` file becomes the single source of truth for:
1. Source configuration (purpose, domains, trust level)
2. Schedule information (frequency, next run)
3. Operation statistics (per-step results from pipeline)
4. Domain-specific metrics (product counts, category coverage)

**Auto-updated:** The pipeline automatically updates `sources.json` after each run with fresh statistics.

---

## Problem Statement

Currently, source information is scattered and incomplete:

1. **Static metadata only** - `software-sources.json` has configuration but no runtime stats
2. **No scheduling info** - Can't see when sources run or when they'll run next
3. **Stats in separate files** - Product counts, category mappings in various report files
4. **No operation visibility** - Can't see which pipeline steps succeeded/failed per source
5. **Manual updates** - Product counts and dates updated manually (often stale)

### Current Files

| File | Content | Issue |
|------|---------|-------|
| `catalog/software-sources.json` | Source config | No runtime stats |
| `scraped/reports/{source}-latest.json` | Scrape results | Separate from source |
| `scraped/reports/build-stats.json` | Build totals | Not per-source |
| `scraped/reports/pipeline-latest.json` | Pipeline summary | Aggregate only |

---

## Existing Infrastructure

These components exist and will be modified:

| Component | Location | Purpose |
|-----------|----------|---------|
| Source registry | `catalog/software-sources.json` | Current source config |
| Source schema | `catalog/schemas/software-sources.schema.json` | Current validation |
| Pipeline | `src/catalog/pipeline.ts` | Orchestrates scraping |
| Scraper report | `src/commands/scraper-report.ts` | Generates per-source reports |
| Build catalog | `src/catalog/build-catalog.ts` | Merges sources, tracks stats |
| Build output | `src/catalog/build-output.ts` | Generates `data/software/` |

---

## Target Structure

See `docs/plans/active/PLAN-sources-data.json` for complete examples. Key sections:

### Source Classification

```json
{
  "purpose": "catalog",           // catalog | enrichment | validation
  "domains": ["software-catalog", "alternatives-mapping"],
  "audience": ["business", "sovereignty"]
}
```

### Schedule & Timing

```json
{
  "schedule": {
    "frequency": "weekly",
    "lastRunAt": "2026-01-05T21:47:20.104Z",
    "nextRunAt": "2026-01-12T21:47:20.104Z"
  }
}
```

### Operations (per-step statistics)

```json
{
  "operations": {
    "scrape": {
      "actionStatus": "success",
      "pagesFound": 1150,
      "duration": 12000
    },
    "normalize": {
      "actionStatus": "success",
      "productsValid": 1100,
      "result": "euro-stack.json"
    },
    "mapCategories": {
      "actionStatus": "success",
      "categoriesTotal": 45,
      "categoriesMapped": 40,
      "categoriesUnmapped": 5,
      "result": "euro-stack-categories.json"
    },
    "referencedProducts": {
      "actionStatus": "success",
      "extracted": 85,
      "created": 72,
      "alreadyExisted": 13,
      "consumedBy": ["wikidata.enrich"]
    }
  }
}
```

### Error Handling

```json
{
  "operations": {
    "search": {
      "actionStatus": "failed",
      "error": "API rate limit exceeded (429)",
      "lastSuccessAt": "2026-01-04T22:00:00.000Z"
    }
  }
}
```

### Domain Info (summary statistics)

```json
{
  "domainInfo": {
    "software-catalog": {
      "productCount": 1103,
      "productsWithRepository": 890,
      "platforms": { "web": 980, "linux": 720 },
      "licenses": { "MIT": 280, "Apache-2.0": 195 }
    },
    "alternatives-mapping": {
      "targetProducts": 85,
      "totalSolutions": 320
    }
  }
}
```

---

## Implementation Plan

### Phase 1: Schema Creation ✓

**Goal:** Create JSON Schema for the enhanced source structure.

**New File:** `catalog/schemas/sources.schema.json`

**Tasks:**
- [x] **1.1** Create new schema based on `PLAN-sources-data.json` structure
  - Core fields: identifier, name, description, url, image
  - Classification: purpose, domains, audience, creativeWorkStatus
  - Timing: lastFetchedAt, dateModified, license, schedule
  - Publisher object with @type, name, addressCountry, url
  - trustInfo: trustLevel, trustLabel, jurisdiction
  - technicalInfo: encodingFormat, dataAccess, descriptionUsable, folder

- [x] **1.2** Add operations schema
  - Define standard operation types: scrape, parse, normalize, mapCategories, extractAlternatives, referencedProducts, merge, query, enrich, search, fetch
  - Each operation: actionStatus (success/failed/pending/skipped), duration, error, lastSuccessAt
  - Operation-specific fields as additionalProperties
  - consumes/consumedBy for data flow tracking
  - result for output file references

- [x] **1.3** Add schedule schema
  - frequency: enum (hourly, daily, weekly, monthly)
  - lastRunAt: date-time or null
  - nextRunAt: date-time or null

- [x] **1.4** Add domainInfo schema
  - Keys match domains array values
  - software-catalog: productCount, productsWithRepository, platforms, licenses
  - alternatives-mapping: targetProducts, totalSolutions, avgSolutionsPerTarget
  - knowledge-base: fieldsAdded

- [x] **1.5** Validate schema against `PLAN-sources-data.json`

### Phase 2: Source Update Functions ✓

**Goal:** Create TypeScript functions to update sources.json from pipeline.

**New File:** `src/catalog/sources-updater.ts`

**Tasks:**
- [x] **2.1** Create `SourcesUpdater` class
  - `loadSources()`: Read sources.json
  - `saveSources()`: Write sources.json with formatting
  - `getSource(identifier)`: Get single source
  - `updateSource(identifier, updates)`: Partial update

- [x] **2.2** Create schedule update functions
  - `updateLastRunAt(identifier, timestamp)`: After scrape starts
  - `calculateNextRunAt(identifier)`: Based on frequency
  - `updateSchedule(identifier, schedule)`: Full schedule update

- [x] **2.3** Create operation update functions
  - `updateOperation(identifier, operationName, stats)`: Update single operation
  - `setOperationSuccess(identifier, op, stats)`: Mark success with stats
  - `setOperationFailed(identifier, op, error)`: Mark failed with error message
  - `setOperationSkipped(identifier, op, reason)`: Mark skipped

- [x] **2.4** Create domain info update functions
  - `updateDomainInfo(identifier, domain, stats)`: Update domain statistics
  - `updateSoftwareCatalogInfo()`: Convenience function
  - `updateAlternativesMappingInfo()`: Convenience function
  - `updateKnowledgeBaseInfo()`: Convenience function

- [x] **2.5** Add data flow tracking
  - Track consumes/consumedBy relationships in Operation type
  - `getImplementedSources()`, `getCatalogSources()`, `getEnrichmentSources()`
  - `isDueForRefresh()`, `getSourcesDueForRefresh()`

### Phase 3: Pipeline Integration ✓

**Goal:** Integrate source updates into existing pipeline.

**Modified Files:**
- `src/catalog/pipeline.ts`
- `src/commands/scraper-report.ts`
- `src/catalog/build-catalog.ts`

**Tasks:**
- [x] **3.1** Update pipeline.ts to call SourcesUpdater
  - Before scraper: `updateLastRunAt(source, now)`
  - After scraper: `setOperationSuccess/Failed(source, 'scrape', stats)`
  - After enrichment: `setOperationSuccess/Failed(source, 'enrich', stats)`
  - At end: `calculateNextRunAt(source)`, `saveSources()`

- [x] **3.2** Update scraper-report.ts
  - Added `updateSourcesFromReport()` function
  - Updates normalize, merge, referencedProducts, mapCategories operations
  - Updates domainInfo with product count

- [x] **3.3** Update build-catalog.ts
  - Added per-source merge statistics
  - Updates merge and referencedProducts operations for each source

- [x] **3.4** Update enrichment scrapers (via pipeline.ts)
  - Pipeline tracks wikidata, web-search, homepage-meta enrich operations
  - Tracks productsEnriched, consumes arrays

- [x] **3.5** Handle errors gracefully
  - `setOperationFailed()` preserves lastSuccessAt from previous runs
  - Failed operations include error message
  - Pipeline continues on scraper failures

### Phase 4: Migration ✓

**Goal:** Migrate existing software-sources.json to new structure.

**Tasks:**
- [x] **4.1** Create migration script `src/scripts/migrate-sources.ts`
  - Read existing software-sources.json
  - Transform to new structure
  - Add default values for new fields
  - Preserve all existing data

- [x] **4.2** Migrate field names
  - `status` → `creativeWorkStatus`
  - `targetPersonas` → `audience`
  - `dataFormat` → `encodingFormat` (as MIME type)
  - `trustLevel`, `trustLabel` → `trustInfo` object
  - `folder`, `descriptionUsable`, `filterStrategy` → `technicalInfo` object
  - `NonProfit` → `NGO` for schema.org compliance

- [x] **4.3** Add new fields with defaults
  - `purpose`: inferred from source type (catalog/enrichment)
  - `domains`: inferred from outputs (products/categories/alternatives)
  - `schedule`: frequency based on trust level and source type
  - `operations`: empty object (populated on next run)
  - `domainInfo`: populated with productCount where available

- [x] **4.4** Create new file
  - Created `catalog/sources.json` with 21 sources (18 catalog + 3 enrichment)
  - Validated against schema

- [ ] **4.5** Update build-output.ts (deferred)
  - Read from new `catalog/sources.json`
  - Output to `data/software/sources.json`

### Phase 5: Validation & Testing ✓

**Goal:** Ensure schema validation and add tests.

**Tasks:**
- [x] **5.1** Add schema validation npm script
  - `npm run sources:validate` validates sources.json against schema
  - Validates successfully

- [x] **5.2** Verify TypeScript compilation
  - All files compile without errors
  - SourcesUpdater class working correctly

- [x] **5.3** Basic integration test
  - SourcesUpdater loads sources.json successfully
  - getImplementedSources(), getCatalogSources(), getEnrichmentSources() working

- [ ] **5.4** Future: Unit tests (deferred)
  - Test each update function
  - Test schedule calculations
  - Test error handling

---

## CLI Commands

| Command | Purpose | Status |
|---------|---------|--------|
| `npm run pipeline` | Full pipeline (updates sources.json) | ✓ Modified |
| `npm run pipeline <source>` | Single source pipeline | ✓ Modified |
| `npm run sources:validate` | Validate sources.json against schema | ✓ Added |
| `npm run sources:stats` | Show source statistics summary | Future |

---

## File Changes Summary

### New Files

| File | Purpose |
|------|---------|
| `catalog/schemas/sources.schema.json` | JSON Schema for sources |
| `catalog/sources.json` | Enhanced source registry (replaces software-sources.json) |
| `src/catalog/sources-updater.ts` | Functions to update sources.json |

### Modified Files

| File | Changes |
|------|---------|
| `src/catalog/pipeline.ts` | Call SourcesUpdater after each step |
| `src/commands/scraper-report.ts` | Extract operation stats |
| `src/catalog/build-catalog.ts` | Track per-source stats, call updater |
| `src/catalog/build-output.ts` | Read from sources.json |
| `src/scrapers/wikidata/index.ts` | Report enrichment stats |
| `src/scrapers/web-search/index.ts` | Report enrichment stats |
| `src/scrapers/homepage-meta/index.ts` | Report enrichment stats |

### Deprecated Files

| File | Replacement |
|------|-------------|
| `catalog/software-sources.json` | `catalog/sources.json` |

---

## Verification

```bash
# After implementing:

# 1. Schema validates
npm run sources:validate
# Should pass with no errors

# 2. Migration works
npm run sources:migrate
# Should create catalog/sources.json from software-sources.json

# 3. Pipeline updates sources
npm run pipeline euro-stack
# Should update sources.json with operation stats

# 4. Stats command works
npm run sources:stats
# Should show summary of all sources

# 5. Schedule calculated correctly
cat catalog/sources.json | jq '.itemListElement[0].schedule'
# Should show frequency, lastRunAt, nextRunAt

# 6. Failed operations tracked
# (manually trigger failure, verify error field populated)

# 7. All tests pass
npm test
```

---

## Success Criteria

1. Single `catalog/sources.json` file with all source information
2. Pipeline automatically updates sources after each run
3. Each operation has status, duration, and result tracked
4. Failed operations include error messages
5. Schedule shows when each source runs next
6. domainInfo provides summary statistics per domain
7. Schema validation catches invalid updates
8. Backward compatible with existing pipeline behavior

---

## Terminology Changes

This plan also introduces terminology changes:

| Old Term | New Term | Reason |
|----------|----------|--------|
| `stub` | `referencedProduct` | Clearer - products referenced by alternatives |
| `targetProducts` | (same) | Products that alternatives aim to replace |
| `alternativeTargets` | `referencedProducts` | Consistent with new terminology |

---

## Future Enhancements

1. **Historical tracking** - Store operation history for trend analysis
2. **Alerting** - Notify when source fails or stats change significantly
3. **Dashboard** - Web UI showing source health and statistics
4. **Auto-retry** - Retry failed sources with backoff
5. **Dependency graph** - Visualize consumes/consumedBy relationships
