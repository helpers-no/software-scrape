# Full System Test Plan

This document defines a comprehensive test plan for validating all components of the software-scrape system. All phases must pass before deployment.

**Prerequisites:** All commands run inside the devcontainer.

---

## Phase 1: Environment & Compilation

Verify the development environment is correctly configured.

| Task | Command | Expected Result | Status |
|------|---------|-----------------|--------|
| 1.1 Check Node version | `node --version` | v18+ or v20+ | ⬜ |
| 1.2 Check npm packages | `npm ls --depth=0 2>&1 \| grep -c "UNMET"` | 0 | ⬜ |
| 1.3 TypeScript compiles | `npx tsc --noEmit` | No errors | ⬜ |

**Phase 1 Verification:** All tasks show ⬜ → ✅

---

## Phase 2: Unit Tests

Run all unit tests to verify core functionality.

| Task | Command | Expected Result | Status |
|------|---------|-----------------|--------|
| 2.1 Run all tests | `npm test` | All tests pass | ⬜ |
| 2.2 Check test count | `npm test 2>&1 \| grep "tests pass"` | 135+ tests pass | ⬜ |

**Phase 2 Verification:** All tests green, no failures

---

## Phase 3: Individual Scrapers

Test each scraper independently to verify they produce valid output.

| Task | Command | Expected Result | Status |
|------|---------|-----------------|--------|
| 3.1 euro-stack | `npm run scrape euro-stack` | 1100+ products | ⬜ |
| 3.2 switching-software | `npm run scrape switching-software` | 130+ products | ⬜ |
| 3.3 cncf-landscape | `npm run scrape cncf-landscape` | 1300+ products | ⬜ |
| 3.4 cloud-service-map | `npm run scrape cloud-service-map` | 500+ products | ⬜ |
| 3.5 openalternative | `npm run scrape openalternative` | 400+ products | ⬜ |
| 3.6 sill-france | `npm run scrape sill-france` | 400+ products | ⬜ |

**Phase 3 Verification:**
```bash
# Verify all output files exist and have content
ls -la scraped/normalized/*.json | wc -l  # Should be 15+ files
cat scraped/normalized/euro-stack.json | jq 'length'  # Should be 1100+
```

---

## Phase 4: Catalog Build

Test the catalog build process (merging, deduplication, vendor generation).

| Task | Command | Expected Result | Status |
|------|---------|-----------------|--------|
| 4.1 Build catalog | `npm run catalog:build` | Completes without error | ⬜ |
| 4.2 Check product count | `cat catalog/software-products.json \| jq '.itemListElement \| length'` | 4600+ products | ⬜ |
| 4.3 Check vendors | `cat catalog/software-vendors.json \| jq '.itemListElement \| length'` | 2000+ vendors | ⬜ |
| 4.4 Check alternatives | `cat catalog/software-alternatives.json \| jq '.itemListElement \| length'` | 500+ alternatives | ⬜ |
| 4.5 Check stubs created | `cat scraped/reports/build-stats.json \| jq '.stubsCreated'` | Number shown | ⬜ |

**Phase 4 Verification:**
```bash
# Verify build stats
cat scraped/reports/build-stats.json | jq '.'
```

---

## Phase 5: Enrichment

Test stub export and enrichment scrapers. These are **incremental** - they skip already-processed products and only enrich new ones.

| Task | Command | Expected Result | Status |
|------|---------|-----------------|--------|
| 5.1 Export stubs | `npm run catalog:export-stubs` | stub-products.json created | ⬜ |
| 5.2 Check stub count | `cat scraped/normalized/stub-products.json \| jq 'length'` | 100+ stubs | ⬜ |
| 5.3 Check existing Wikidata cache | `cat scraped/normalized/wikidata-enrichment.json \| jq 'length'` | Shows cached count | ⬜ |
| 5.4 Wikidata enrichment | `npm run scrape:wikidata` | Enriches NEW stubs only | ⬜ |
| 5.5 Check existing homepage cache | `cat scraped/normalized/homepage-meta.json \| jq 'length'` | Shows cached count | ⬜ |
| 5.6 Homepage meta enrichment | `npm run scrape:homepage-meta` | Enriches NEW stubs only | ⬜ |
| 5.7 Rebuild with enrichments | `npm run catalog:build` | Completes | ⬜ |

**Phase 5 Verification:**
```bash
# Check enrichment files exist and have content
cat scraped/normalized/wikidata-enrichment.json | jq 'length'
cat scraped/normalized/homepage-meta.json | jq 'length'

# Verify enrichment was applied (spot check a stub product)
cat catalog/software-products.json | jq '.itemListElement[] | select(.identifier == "dropbox") | {id: .identifier, hasDescription: (.description != null), hasUrl: (.url != null)}'
```

**Timing Notes:**
- First run with empty cache: Wikidata ~10-12 hours (rate limited), Homepage ~30 min
- Incremental run (cache exists): Only new stubs processed, typically 1-5 min
- Enrichment files are cached in `scraped/normalized/` and persist across runs

---

## Phase 6: Duplicate Detection

Test the duplicate detection and canonical suggestion system.

| Task | Command | Expected Result | Status |
|------|---------|-----------------|--------|
| 6.1 Check duplicates | `npm run catalog:check-duplicates` | Shows potential duplicates | ⬜ |
| 6.2 Suggest canonical | `npm run catalog:suggest-canonical` | Shows suggestions | ⬜ |
| 6.3 Count suggestions | `npm run catalog:suggest-canonical 2>&1 \| grep -E "Found [0-9]+ new"` | Number shown | ⬜ |

**Phase 6 Verification:** Review suggestions are reasonable (same product, different IDs)

---

## Phase 7: Output Generation

Test the deliverable output generation (data/software/).

| Task | Command | Expected Result | Status |
|------|---------|-----------------|--------|
| 7.1 Generate output | `npm run catalog:output` | Completes without error | ⬜ |
| 7.2 Check products.json | `cat data/software/products.json \| jq '.numberOfItems'` | 4600+ | ⬜ |
| 7.3 Check products-lite.json | `cat data/software/products-lite.json \| jq '.numberOfItems'` | 4600+ | ⬜ |
| 7.4 Check taxonomies.json | `cat data/software/taxonomies.json \| jq 'keys'` | Has technical, developer, business | ⬜ |
| 7.5 Check vendors.json | `cat data/software/vendors.json \| jq '.numberOfItems'` | 2000+ | ⬜ |
| 7.6 Check alternatives.json | `cat data/software/alternatives.json \| jq '.numberOfItems'` | 500+ | ⬜ |

**Phase 7 Verification:**
```bash
# Verify all output files exist
ls -la data/software/*.json | wc -l  # Should be 10+ files
```

---

## Phase 8: Validation

Run all validators to ensure data conforms to schemas.

| Task | Command | Expected Result | Status |
|------|---------|-----------------|--------|
| 8.1 Validate catalog | `npm run catalog:validate` | All validations pass | ⬜ |
| 8.2 Validate data output | `npm run data:validate` | All validations pass | ⬜ |
| 8.3 Run test suite | `npm test` | All 135+ tests pass | ⬜ |

**Phase 8 Verification:** Zero validation errors

---

## Phase 9: Full Pipeline

Test the complete automated pipeline (with enrichment).

| Task | Command | Expected Result | Status |
|------|---------|-----------------|--------|
| 9.1 Run full pipeline | `npm run pipeline` | Completes with report | ⬜ |
| 9.2 Check mode | `cat scraped/reports/pipeline-latest.json \| jq '.mode'` | "full" | ⬜ |
| 9.3 Check enrichment ran | `cat scraped/reports/pipeline-latest.json \| jq '.enrichment.skipped'` | false | ⬜ |
| 9.4 Check validation | `cat scraped/reports/pipeline-latest.json \| jq '.validation'` | Both valid | ⬜ |
| 9.5 Check exit code | `cat scraped/reports/pipeline-latest.json \| jq '.exitCode'` | 0 or 1 (1 = issues to review) | ⬜ |

**Phase 9 Verification:**
```bash
cat scraped/reports/pipeline-latest.json | jq '{
  mode: .mode,
  scrapers: "\(.scrapers.succeeded)/\(.scrapers.total)",
  enrichment: .enrichment,
  validation: .validation,
  duplicates: .duplicates.suggestionsFound,
  exitCode: .exitCode
}'
```

**Expected output:**
- `mode`: "full"
- `enrichment.skipped`: false
- `validation.catalogValid`: true
- `validation.dataValid`: true

---

## Phase 10: Data Integrity Checks

Verify the output data is consistent and makes sense.

| Task | Command | Expected Result | Status |
|------|---------|-----------------|--------|
| 10.1 Products have IDs | `cat data/software/products.json \| jq '[.itemListElement[] \| select(.identifier == null)] \| length'` | 0 | ⬜ |
| 10.2 Products have names | `cat data/software/products.json \| jq '[.itemListElement[] \| select(.name == null)] \| length'` | 0 | ⬜ |
| 10.3 No duplicate IDs | `cat data/software/products.json \| jq '[.itemListElement[].identifier] \| group_by(.) \| map(select(length > 1)) \| length'` | 0 | ⬜ |
| 10.4 Alternatives reference valid products | `npm run catalog:validate 2>&1 \| grep -i "invalid.*alternative"` | No matches | ⬜ |
| 10.5 Category counts match | `cat data/software/taxonomies.json \| jq '.technical.totalProducts'` | ~4600 | ⬜ |

**Phase 10 Verification:** All integrity checks pass

---

## Summary Checklist

| Phase | Description | Status |
|-------|-------------|--------|
| 1 | Environment & Compilation | ⬜ |
| 2 | Unit Tests | ⬜ |
| 3 | Individual Scrapers | ⬜ |
| 4 | Catalog Build | ⬜ |
| 5 | Enrichment | ⬜ |
| 6 | Duplicate Detection | ⬜ |
| 7 | Output Generation | ⬜ |
| 8 | Validation | ⬜ |
| 9 | Full Pipeline | ⬜ |
| 10 | Data Integrity | ⬜ |

**All phases must pass (✅) before commit/deployment.**

---

## Quick Validation (CI/Pre-commit)

For CI pipelines or pre-commit hooks where enrichment cache already exists:

```bash
# 1. Compile check
npx tsc --noEmit

# 2. Unit tests
npm test

# 3. Full pipeline (uses cached enrichment, only processes new stubs)
npm run pipeline

# 4. Check validation passed
cat scraped/reports/pipeline-latest.json | jq '.validation'
```

**Note:** Always run the full pipeline (not `--quick`) to ensure enrichment is applied. With existing cache, enrichment is fast (1-5 min).

---

## Troubleshooting

### Common Issues

| Issue | Cause | Solution |
|-------|-------|----------|
| TypeScript errors | Missing imports after restructure | Check import paths in error message |
| Scraper timeout | Source website slow/unavailable | Use cached data, skip scraper |
| Validation fails | Schema mismatch | Check error message, fix data or schema |
| Enrichment slow | Wikidata rate limiting | Use `timeout`, run in background |
| Duplicate count high | New scraper added | Run `suggest-canonical --apply` |

### Reset to Clean State

```bash
# Clear all cached data (force fresh scrape)
rm -rf scraped/raw/*/

# Clear normalized output
rm -rf scraped/normalized/*.json

# Re-run everything
npm run pipeline
```
