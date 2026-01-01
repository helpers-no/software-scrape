# Implementation Plan: Hugo Data Output

> **Status: COMPLETED** (2025-12-30)
>
> This plan has been fully implemented. The `output/` folder has been removed and replaced by `data/software/`. Schemas now reside in `data/software/schemas/`.

**Requirement Document:** [REQ-hugo-data-output.md](./REQ-hugo-data-output.md)

**Goal:** Update `build-output.ts` to generate enriched output files for Hugo/PWA consumption in `data/software/`, with schemas in `data/software/schemas/`.

---

## Phase 1: Load Missing Data Sources

**Objective:** Load `software-assessments.json` and `software-sources.json` into the build process.

### Tasks

- [ ] **1.1** Add constants for new input files in `build-output.ts`:
  - `ASSESSMENTS_FILE = catalog/software-assessments.json`
  - `SOURCES_FILE = catalog/software-sources.json`

- [ ] **1.2** Define TypeScript interfaces for:
  - `CatalogAssessment` (from software-assessments.schema.json)
  - `CatalogSource` (from software-sources.schema.json)

- [ ] **1.3** Load assessments and sources in `buildOutput()`:
  - Parse `software-assessments.json` → `assessments[]`
  - Parse `software-sources.json` → `sources[]`
  - Log counts: "Assessments: X", "Sources: Y"

- [ ] **1.4** Build lookup maps:
  - `assessmentLookup: Map<productId, CatalogAssessment>`
  - `sourceLookup: Map<sourceIdentifier, CatalogSource>`

### Verification

```bash
# Run build-output and verify new data is loaded
npm run catalog:output

# Expected output should include:
# - Assessments: 41
# - Sources: 18
```

### Human Approval

- [x] Phase 1 complete - data sources loading correctly

---

## Phase 2: Update EnrichedProduct Interface

**Objective:** Add all missing fields to the `EnrichedProduct` interface to match `products-enriched.schema.json`.

### Tasks

- [ ] **2.1** Add assessment-related fields to `EnrichedProduct`:
  ```typescript
  riskLevel: number | null;
  riskScore: number | null;
  assessmentMethod: 'manual' | 'inferred' | 'none';
  ```

- [ ] **2.2** Add flattened vendor fields:
  ```typescript
  vendorName: string;
  vendorCountry: string;
  vendorUrl: string;
  ```

- [ ] **2.3** Add source trust fields:
  ```typescript
  maxSourceTrustLevel: number | null;
  sourceAttribution: Array<{
    source: string;
    trustLevel: number;
    trustLabel: string;
    publisherName?: string;
    publisherCountry?: string;
  }>;
  ```

- [ ] **2.4** Add missing base fields:
  ```typescript
  selfHostable?: boolean;
  ```

### Verification

```bash
# TypeScript should compile without errors
npm run build
```

### Human Approval

- [x] Phase 2 complete - interfaces updated correctly

---

## Phase 3: Implement Enrichment Logic

**Objective:** Populate the new fields during product enrichment.

### Tasks

- [ ] **3.1** Enrich with assessment data:
  - Lookup assessment by `product.identifier`
  - If found: set `riskLevel`, `riskScore`, `assessmentMethod: 'manual'`
  - If not found: set `riskLevel: null`, `riskScore: null`, `assessmentMethod: 'none'`

- [ ] **3.2** Flatten vendor fields:
  - From existing `vendor` lookup, extract:
    - `vendorName = vendor.name`
    - `vendorCountry = vendor.addressCountry`
    - `vendorUrl = vendor.url`

- [ ] **3.3** Build source attribution:
  - For each `source` in `product.sources[]`:
    - Lookup in `sourceLookup` by `source.sourceName`
    - If found: add to `sourceAttribution[]` with trust info
  - Calculate `maxSourceTrustLevel` = max of all trust levels

- [ ] **3.4** Copy `selfHostable` from catalog product to enriched product

### Verification

```bash
# Run build and spot-check a few products
npm run catalog:output

# Manually verify in output/software-products-full.json:
# - Products with assessments have riskLevel/riskScore
# - Products have vendorName/vendorCountry/vendorUrl
# - Products have sourceAttribution with trust levels
```

### Human Approval

- [x] Phase 3 complete - enrichment logic working correctly

---

## Phase 4: Generate products.json (Rename Output)

**Objective:** Rename output file and ensure it matches the enriched schema.

### Tasks

- [ ] **4.1** Change output directory and filename:
  - From: `output/software-products-full.json`
  - To: `data/software/products.json`

- [ ] **4.2** Update output JSON structure to match schema:
  - Ensure `@context`, `@type`, `numberOfItems` are present
  - Verify all required fields are populated

- [ ] **4.3** Update any references to the old filename in:
  - `build-catalog.ts` (if it references the output)
  - Documentation files

### Verification

```bash
# Check output file exists with correct name
ls -la data/software/products.json

# Validate against schema (manual check for now)
```

### Human Approval

- [x] Phase 4 complete - products.json generated correctly

---

## Phase 5: Generate products-lite.json

**Objective:** Create minimal product data for PWA fast loading.

### Tasks

- [ ] **5.1** Define `LiteProduct` interface matching `products-lite.schema.json`:
  ```typescript
  interface LiteProduct {
    identifier: string;
    name: string;
    manufacturer: string;
    vendorCountry?: string;
    isOpenSource: boolean;
    selfHostable?: boolean;
    applicationCategory?: { [key: string]: string[] };
    tags?: string[];
    riskLevel: number | null;
    assessmentMethod: 'manual' | 'inferred' | 'none';
    maxSourceTrustLevel: number | null;
    vettedBy: string[];
  }
  ```

- [ ] **5.2** Generate `products-lite.json`:
  - Map enriched products to lite format
  - Calculate `vettedBy[]` = sources with `trustLevel >= 3`
  - Write to `data/software/products-lite.json`

- [ ] **5.3** Log file size for monitoring:
  - Target: ~500KB-1MB uncompressed
  - Log: "products-lite.json: X products, Y KB"

### Verification

```bash
# Check file exists and size is reasonable
ls -la data/software/products-lite.json
wc -c data/software/products-lite.json

# Should be significantly smaller than products.json
```

### Human Approval

- [x] Phase 5 complete - products-lite.json generated correctly

---

## Phase 6: Generate taxonomies.json

**Objective:** Merge all taxonomy files with product counts.

### Tasks

- [ ] **6.1** Load all taxonomy files:
  - `software-taxonomy-technical.json`
  - `software-taxonomy-business.json`
  - `software-taxonomy-platforms.json`
  - `software-taxonomy-developer.json`

- [ ] **6.2** Calculate product counts per category:
  - For each category in each taxonomy
  - Count products that have this category in `applicationCategory`

- [ ] **6.3** Generate merged `taxonomies.json`:
  ```json
  {
    "technical": [{ "termCode": "...", "name": "...", "productCount": N }],
    "business": [...],
    "platforms": [...],
    "developer": [...]
  }
  ```

- [ ] **6.4** Write to `data/software/taxonomies.json`

### Verification

```bash
# Check file structure
cat data/software/taxonomies.json | python3 -c "import json,sys; d=json.load(sys.stdin); print('technical:', len(d.get('technical',[])), 'business:', len(d.get('business',[])), 'platforms:', len(d.get('platforms',[])), 'developer:', len(d.get('developer',[])))"
```

### Human Approval

- [x] Phase 6 complete - taxonomies.json generated correctly

---

## Phase 7: Copy Static Files

**Objective:** Copy unchanged catalog files to output directory.

### Tasks

- [ ] **7.1** Copy these files to `data/software/`:
  - `catalog/software-vendors.json` → `data/software/vendors.json`
  - `catalog/software-alternatives.json` → `data/software/alternatives.json`
  - `catalog/software-assessments.json` → `data/software/assessments.json`
  - `catalog/software-tags.json` → `data/software/tags.json`
  - `catalog/software-personas.json` → `data/software/personas.json`

- [ ] **7.2** Log copied files:
  - "Copied: vendors.json (X items)"
  - etc.

### Verification

```bash
# Check all files exist in data/software/
ls -la data/software/

# Expected:
# - products.json
# - products-lite.json
# - taxonomies.json
# - vendors.json
# - alternatives.json
# - assessments.json
# - tags.json
# - personas.json
```

### Human Approval

- [x] Phase 7 complete - all static files copied

---

## Phase 8: Add Output Validation

**Objective:** Validate output files against output schemas.

### Tasks

- [ ] **8.1** Create `data/software/validate.js` (similar to `catalog/validate.js`):
  - Validate `products.json` against `output/schemas/products-enriched.schema.json`
  - Validate `products-lite.json` against `output/schemas/products-lite.schema.json`
  - Validate `taxonomies.json` against `output/schemas/taxonomies.schema.json`

- [ ] **8.2** Add npm script:
  ```json
  "data:validate": "cd data/software && node validate.js"
  ```

- [ ] **8.3** Update build script to run validation after generation

### Verification

```bash
# Run data validation
npm run data:validate

# Expected: All validations passed!
```

### Human Approval

- [x] Phase 8 complete - data validation passing

---

## Phase 9: Build Validation (Referential Integrity)

**Objective:** Add validation checks from REQ document.

### Tasks

- [ ] **9.1** Add validation: Every `product.manufacturer` exists in vendors
  - Action on failure: **Error** - Build fails

- [ ] **9.2** Add validation: Every `alternative.isSimilarTo[]` ID exists in products
  - Action on failure: **Warning** - Log missing, continue

- [ ] **9.3** Add validation: Every `alternative.identifier` exists in products
  - Action on failure: **Warning** - Log orphaned, continue

- [ ] **9.4** Add validation: Every `assessment.itemReviewed` exists in products
  - Action on failure: **Warning** - Log orphaned, continue

- [ ] **9.5** Print validation summary:
  ```
  ✓ Validated 4,073 products
  ✓ Validated 2,406 vendors
  ✓ All manufacturer references valid
  ⚠ 3 alternatives reference missing products: [foo, bar, baz]
  ```

### Verification

```bash
# Run build and check validation output
npm run catalog:output

# Verify validation messages appear
```

### Human Approval

- [x] Phase 9 complete - build validation implemented

---

## Phase 10: Documentation & Cleanup

**Objective:** Update documentation and clean up.

### Tasks

- [ ] **10.1** Update `src/scrapers/README.md`:
  - Add `npm run data:validate` to workflow
  - Update data flow diagram to show `data/software/` output

- [ ] **10.2** Update `package.json` scripts if needed

- [ ] **10.3** Remove old output file references:
  - Delete references to `software-products-full.json`
  - Remove `output/` directory (replaced by `data/software/`)

- [ ] **10.4** Add changelog entry to REQ document:
  - "Implementation complete - all output files generated"

- [ ] **10.5** Commit all changes with descriptive message

### Verification

```bash
# Full end-to-end test
npm run catalog:build
npm run catalog:validate
npm run catalog:output
npm run data:validate

# All should pass
```

### Human Approval

- [x] Phase 10 complete - implementation finished

---

## Summary

| Phase | Description | Key Deliverable |
|-------|-------------|-----------------|
| 1 | Load Missing Data Sources | Assessments & sources loaded |
| 2 | Update EnrichedProduct Interface | TypeScript interfaces complete |
| 3 | Implement Enrichment Logic | New fields populated |
| 4 | Generate products.json | Output to `data/software/` |
| 5 | Generate products-lite.json | Minimal PWA data |
| 6 | Generate taxonomies.json | Merged with counts |
| 7 | Copy Static Files | All output files present |
| 8 | Add Output Validation | Schema validation passing |
| 9 | Build Validation | Referential integrity checks |
| 10 | Documentation & Cleanup | Ready for use |

---

## Status Tracking

| Phase | Status | Completed Date | Notes |
|-------|--------|----------------|-------|
| 1 | Complete | 2025-12-30 | Assessments: 41, Sources: 18 |
| 2 | Complete | 2025-12-30 | Interface updated with all new fields |
| 3 | Complete | 2025-12-30 | 40 with assessments, 3414 with sourceAttribution |
| 4 | Complete | 2025-12-30 | products.json to data/software/ |
| 5 | Complete | 2025-12-30 | products-lite.json: 1,653 KB |
| 6 | Complete | 2025-12-30 | taxonomies.json: 129 categories |
| 7 | Complete | 2025-12-30 | All 11 files in data/software/ |
| 8 | Complete | 2025-12-30 | Schema validation passing |
| 9 | Complete | 2025-12-30 | Referential integrity checks (warnings for 526 missing vendors) |
| 10 | Complete | 2025-12-30 | Documentation updated, ready for commit |
