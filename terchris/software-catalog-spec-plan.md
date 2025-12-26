# Software Catalog Implementation Plan

**Version:** 1.0
**Date:** 2025-12-26
**Status:** Implementation Ready

---

## Overview

**Goal:** Complete the software catalog implementation by transforming euro-stack scraped data to the catalog schema, enriching with vendor/repository data, and implementing the NDSI assessment framework.

**Scope:** Complete the "Remaining Work" defined in the specification:
1. Vendor cleanup and creation
2. Migrate euro-stack data to catalog schema
3. Validate referential integrity
4. Repository enrichment for open source products
5. NDSI assessment framework implementation

**Data Sources:** Euro-stack only (with hooks for future sources)

**Output Format:** JSON files in `catalog/` directory

---

## Current State Analysis

### Existing Data

| Location | Content | Role | Status |
|----------|---------|------|--------|
| `data/normalized/euro-stack.json` | 1,103 EU products | **SOURCE** | Old schema (flat categories) |
| `data/normalized/euro-stack-categories.json` | 60 categories | **SOURCE** | Ready |
| `data/normalized/euro-stack-alternatives.json` | 171 alternatives | **SOURCE** | Ready |
| `data-schema/products.json` | **41 rich products** | **SOURCE (legacy)** | Migrate FROM this |
| `data-schema/software-products.json` | 1 product (ms-teams) | **TARGET** | Migrate TO this schema |
| `data-schema/software-vendors.json` | ~30 curated vendors | **TARGET** | High quality, manual |
| `data-schema/software-assessments.json` | 1 assessment | **TARGET** | NDSI framework example |
| `data-schema/software-taxonomy-*.json` | 3 taxonomy files | **TARGET** | Ready |
| `data-schema/schema/*.schema.json` | JSON schemas | **TARGET** | Ready |

### Migration Flow

```
SOURCE FILES                           TARGET FILES (catalog/)
─────────────────────────────────────────────────────────────────
data-schema/products.json         ──┬──► software-products.json
  (41 legacy products)              │      (normalized products)
                                    │
data/normalized/euro-stack.json  ───┤
  (1,103 EU products)               │
                                    │
                                    ├──► software-assessments.json
                                    │      (extracted from products.json)
                                    │
euro-stack-alternatives.json     ───┼──► software-alternatives.json
products.json alternatives          │      (merged from both sources)
                                    │
data-schema/software-vendors.json ──┴──► software-vendors.json
  (curated + auto-generated)             (complete vendor registry)
```

### Legacy Products File (`products.json`) - SOURCE

**Important:** `products.json` is the **OLD legacy file** we are migrating FROM.
The **NEW target file** is `software-products.json` (normalized schema).

The `data-schema/products.json` file contains 41 products in a rich legacy format with:
- Embedded NDSI assessments with dimension scores and rationales
- Hosting information (self_hosted, data_residency, jurisdiction_exposure)
- Key concerns and mitigations
- Embedded alternatives arrays
- Use areas (legacy taxonomy)

**Example structure:**
```json
{
  "id": "ms-teams",
  "name": "Microsoft Teams",
  "vendor_id": "microsoft",
  "use_areas": ["communication", "collaboration"],
  "risk_level": "elevated",
  "assessments": {
    "ndsi": {
      "version": "1.0",
      "score": 2.24,
      "scores": { "strategic": {...}, "legal": {...}, ... }
    }
  },
  "key_concerns": [...],
  "mitigations": [...],
  "alternatives": ["pexip", "whereby", "element"],
  "hosting": { "self_hosted": false, ... },
  "open_source": false,
  "data_portability": "partial"
}
```

These 41 products need to be:
1. **Transformed** to normalized schema (products → `software-products.json`)
2. **Assessments extracted** to `software-assessments.json`
3. **Alternatives extracted** to `software-alternatives.json`
4. **Merged** with euro-stack data (avoiding duplicates)

### Schema Gap Analysis

Current `data/normalized/euro-stack.json` uses:
```typescript
interface Software {
  id: string;
  name: string;
  description?: string;
  homepage?: string;
  categories: string[];    // Flat array
  tags?: string[];         // Includes country:XX, open-source
  sources: SourceProvenance[];
}
```

Target `catalog/software-products.json` requires:
```typescript
interface Product {
  id: string;
  name: string;
  description: string;
  url?: string;
  vendor_id: string;       // NEW: FK to vendors
  taxonomies: {            // NEW: Multi-dimensional
    technical?: string[];
    business?: string[];
    platform?: string[];
  };
  open_source: boolean;    // NEW: Explicit field
  self_hostable?: boolean; // NEW
  data_portability?: "none" | "partial" | "full";  // NEW
  repository?: {           // NEW: For open source
    url: string;
    stars?: number;
    created_at?: string;
    updated_at?: string;
  };
  sources: SourceProvenance[];
  source_categories?: Record<string, string[]>;  // NEW
  updated_at: string;
}
```

---

## Task Status Tracking

### Status Legend

- `[ ]` - Not started
- `[~]` - In progress (add notes below the task)
- `[x]` - Completed
- `[!]` - Blocked (add reason below the task)
- `[-]` - Skipped (not applicable)

### Resume Protocol

When resuming work:
1. Read this plan file and find tasks marked `[~]` (in progress)
2. Check output files in `catalog/` to verify what's already done
3. Continue from the in-progress task
4. Update checkboxes as you complete each task

---

## Phase 1: Schema Validation & Directory Setup

**Goal:** Ensure all schemas are valid and create the target directory structure

### Tasks

- [ ] 1.1 Validate existing schemas
- [ ] 1.2 Create catalog directory structure
- [ ] 1.3 Copy/move schema files to catalog
- [ ] 1.4 Create software-alternatives schema

#### 1.1. Validate existing schemas
- Verify all `data-schema/schema/*.schema.json` are valid JSON Schema draft-07
- Check that example data validates against schemas
- Run: `npx ajv validate -s schema/software-products.schema.json -d software-products.json`

#### 1.2. Create catalog directory structure
```
catalog/
├── software-products.json
├── software-vendors.json
├── software-alternatives.json
├── software-assessments.json
├── software-taxonomy-technical.json
├── software-taxonomy-business.json
├── software-taxonomy-platforms.json
└── schema/
    ├── software-products.schema.json
    ├── software-vendors.schema.json
    ├── software-alternatives.schema.json
    ├── software-assessments.schema.json
    ├── software-taxonomy.schema.json
    └── framework.schema.json
```

#### 1.3. Copy/move schema files to catalog
- Move `data-schema/schema/*.schema.json` to `catalog/schema/`
- Move `data-schema/software-taxonomy-*.json` to `catalog/`

#### 1.4. Create software-alternatives schema
- Create `catalog/schema/software-alternatives.schema.json` per spec section 3.3

**Deliverables:**
- `catalog/` directory with all schema files
- Validated schemas

---

## Phase 2: Vendor Creation

**Goal:** Create vendor records for all euro-stack products

### Tasks

- [ ] 2.1 Extract unique vendors from euro-stack data
- [ ] 2.2 Merge with existing curated vendors
- [ ] 2.3 Generate vendor records
- [ ] 2.4 Flag vendors needing review
- [ ] 2.5 Validation

#### 2.1. Extract unique vendors from euro-stack data
- Parse homepage URLs to extract domain names
- Extract country from `tags` (e.g., `country:DE`)
- Group products by vendor domain

Transformation rules:
| Homepage | Vendor ID | Derivation |
|----------|-----------|------------|
| `https://nextcloud.com/hub/` | `nextcloud` | Domain minus TLD |
| `https://www.6wind.com/product` | `6wind` | Domain minus www |
| `https://github.com/user/repo` | `user` | GitHub org/user |

#### 2.2. Merge with existing curated vendors
- Load `data-schema/software-vendors.json` (high-quality manual entries)
- These take precedence over auto-generated
- Keep existing vendor data intact

#### 2.3. Generate vendor records
For each unique vendor not in existing:
```json
{
  "id": "vendor-id",
  "name": "Vendor Id",  // Title case from domain
  "country": "XX",      // From product tags or "XX" if unknown
  "country_name": "Country Name",
  "website": "https://domain.com",
  "_needs_review": true,
  "updated_at": "2025-12-26"
}
```

#### 2.4. Flag vendors needing review
- Add `_needs_review: true` to auto-generated vendors
- Log count of vendors needing review
- Create `catalog/vendor-review.json` with list for manual review

#### 2.5. Validation
- Verify all vendor IDs are kebab-case
- Check country codes are valid ISO 3166-1 alpha-2
- Ensure no duplicate vendor IDs

**Deliverables:**
- `catalog/software-vendors.json` with all vendors
- `catalog/vendor-review.json` listing vendors needing manual review
- Statistics log (total vendors, curated vs auto-generated)

---

## Phase 3: Product Migration

**Goal:** Transform euro-stack products AND rich products to catalog schema

### Tasks

- [ ] 3.1 Migrate rich products from products.json
- [ ] 3.2 Extract assessments from rich products
- [ ] 3.3 Create euro-stack transformation script
- [ ] 3.4 Apply ID mappings
- [ ] 3.5 Map categories to taxonomies
- [ ] 3.6 Extract product attributes
- [ ] 3.7 Merge all product sources
- [ ] 3.8 Validation

#### 3.1. Migrate rich products from products.json
Transform `data-schema/products.json` (41 products) to normalized schema:

| Legacy Field | Target Field | Transformation |
|--------------|--------------|----------------|
| `id` | `id` | Direct |
| `name` | `name` | Direct |
| `description` | `description` | Direct |
| `vendor_id` | `vendor_id` | Direct |
| `use_areas[]` | `taxonomies.business` | Map to business taxonomy |
| `open_source` | `open_source` | Direct |
| `data_portability` | `data_portability` | Direct |
| `hosting.self_hosted` | `self_hostable` | Direct |
| `meta.sources[]` | `sources` | Transform to SourceProvenance |

Fields to **exclude** (moved to separate files):
- `assessments` → `software-assessments.json`
- `alternatives` → `software-alternatives.json`
- `key_concerns`, `mitigations` → Part of assessments
- `risk_level` → Derived from assessment

#### 3.2. Extract assessments from rich products
For each product with `assessments.ndsi`:
```json
{
  "product_id": "ms-teams",
  "framework": "ndsi",
  "version": "1.0",
  "date": "2025-12-01",
  "score": 2.24,
  "risk_level": 2,
  "scores": { ... },
  "key_concerns": [...],
  "mitigations": [...],
  "sources": [...],
  "updated_at": "2025-12-26"
}
```

Risk level mapping:
- "low" → 1
- "elevated" → 2
- "significant" → 3
- "critical" → 4

#### 3.3. Create euro-stack transformation script
- Create `src/catalog/transform-euro-stack.ts`
- Read from `data/normalized/euro-stack.json`
- Transform to catalog schema
- Output to `catalog/software-products.json`

#### 3.4. Apply ID mappings
Use the ID mapping from spec section 10.1:
```javascript
const PRODUCT_ID_MAP = {
  'microsoft-teams': 'ms-teams',
  'amazon-web-services-aws': 'aws',
  'google-cloud-platform-gcp': 'gcp',
  // ... etc
};
```

#### 3.5. Map categories to taxonomies
- Load `data/normalized/euro-stack-categories.json`
- Map to `taxonomies.technical` using category map from spec section 10.3
- Preserve original categories in `source_categories.euro_stack`

Example transformation:
```javascript
// Input
{ categories: ['backend-as-a-service-baas'] }
// Output
{
  taxonomies: { technical: ['baas'] },
  source_categories: { euro_stack: ['backend-as-a-service-baas'] }
}
```

#### 3.6. Extract product attributes
From `tags` array, extract:
- `open_source`: `tags.includes('open-source')`
- `country`: Parse `country:XX` tag (for vendor assignment)
- `european`: `tags.includes('european')` (keep as tag)

#### 3.7. Merge all product sources
Priority order (higher = takes precedence):
1. Rich products from `products.json` (41 products) - most detailed
2. Existing normalized `software-products.json` (1 product)
3. Euro-stack products (1,103 products)

Merge strategy:
- If product exists in higher priority source, use that version
- For products only in euro-stack, transform and add
- Log duplicates found

#### 3.8. Validation
- All products have required fields: `id`, `name`, `description`, `vendor_id`, `open_source`, `updated_at`
- All `vendor_id` references exist in vendors file
- All `taxonomies.*` values exist in taxonomy files
- Open source products should have `repository` (or flag for enrichment)

**Deliverables:**
- `catalog/software-products.json` with all products
- `src/catalog/transform-euro-stack.ts` script
- Transformation log with statistics

---

## Phase 4: Alternatives Migration

**Goal:** Transform alternatives from euro-stack AND rich products to catalog schema

### Tasks

- [ ] 4.1 Transform euro-stack alternatives
- [ ] 4.2 Extract alternatives from rich products
- [ ] 4.3 Apply ID mappings
- [ ] 4.4 Merge alternatives sources
- [ ] 4.5 Add non-EU products
- [ ] 4.6 Validation

#### 4.1. Transform euro-stack alternatives
- Read `data/normalized/euro-stack-alternatives.json`
- Transform to catalog schema per spec section 6.2

Input format:
```json
{
  "id": "microsoft-teams",
  "name": "Microsoft Teams",
  "alternativeSlugs": ["whereby", "element", "mattermost"],
  "sources": [...]
}
```

Output format:
```json
{
  "product_id": "ms-teams",
  "alternative_ids": ["whereby", "element", "mattermost"],
  "sources": [...],
  "updated_at": "2025-12-26"
}
```

#### 4.2. Extract alternatives from rich products
The `products.json` file has embedded alternatives arrays:
```json
{
  "id": "ms-teams",
  "alternatives": ["pexip", "whereby", "element"]
}
```

Extract these and merge with euro-stack alternatives.

#### 4.3. Apply ID mappings
- Apply `PRODUCT_ID_MAP` to both `product_id` and `alternative_ids`
- Handle cases where alternative IDs don't exist in products yet

#### 4.4. Merge alternatives sources
For products with alternatives from multiple sources:
- Union the `alternative_ids` arrays
- Add multiple entries to `sources` array
- Deduplicate alternative IDs

#### 4.5. Add non-EU products
For each product in alternatives that doesn't exist in products:
- Create basic product record
- Set `open_source: false` (conservative default)
- Flag for manual enrichment

Non-EU products to add (from alternatives list):
- MS Teams, Slack, Zoom, Dropbox, etc.
- These are the products that euro-stack provides alternatives FOR

#### 4.6. Validation
- All `product_id` values must exist in products
- All `alternative_ids` values must exist in products
- No duplicate alternative mappings

**Deliverables:**
- `catalog/software-alternatives.json`
- Updated `catalog/software-products.json` with non-EU products
- Validation report

---

## Phase 5: Repository Enrichment

**Goal:** Fetch GitHub/GitLab metadata for open source products

### Tasks

- [ ] 5.1 Identify open source products
- [ ] 5.2 Extract repository URLs
- [ ] 5.3 Fetch GitHub metadata
- [ ] 5.4 Update products with repository data
- [ ] 5.5 Handle rate limits and errors

#### 5.1. Identify open source products
- Filter products where `open_source: true`
- Count: ~751 products (68% of euro-stack)

#### 5.2. Extract repository URLs
From product data:
- Check `homepage` for github.com/gitlab.com URLs
- Check euro-stack raw data for explicit repository URLs
- Some products may not have repository URLs (flag for manual review)

#### 5.3. Fetch GitHub metadata
For each GitHub repository:
```javascript
// Use GitHub API
const response = await fetch(`https://api.github.com/repos/${owner}/${repo}`);
const data = await response.json();
return {
  url: data.html_url,
  stars: data.stargazers_count,
  created_at: data.created_at,
  updated_at: data.updated_at
};
```

Rate limiting:
- GitHub API: 60 requests/hour unauthenticated, 5000/hour with token
- Use `GITHUB_TOKEN` environment variable if available
- Cache results in `data/raw/github-metadata.json`

#### 5.4. Update products with repository data
```json
{
  "id": "nextcloud-hub",
  "open_source": true,
  "repository": {
    "url": "https://github.com/nextcloud/server",
    "stars": 24500,
    "created_at": "2016-03-09T12:00:00Z",
    "updated_at": "2025-12-25T10:30:00Z",
    "last_checked": "2025-12-26T09:00:00Z"
  }
}
```

#### 5.5. Handle rate limits and errors
- Implement exponential backoff
- Skip products on 404 (repository not found)
- Log errors for manual review
- Make script resumable (check `last_checked`)

**Deliverables:**
- Updated `catalog/software-products.json` with repository data
- `data/raw/github-metadata.json` cache file
- `catalog/repository-missing.json` list of products needing manual repository URL

---

## Phase 6: NDSI Assessment Framework

**Goal:** Implement the assessment framework for digital sovereignty scoring

### Tasks

- [ ] 6.1 Create framework schema
- [ ] 6.2 Migrate existing assessment
- [ ] 6.3 Create assessment template
- [ ] 6.4 Document scoring methodology
- [ ] 6.5 Validation

#### 6.1. Create framework schema
Create `catalog/schema/framework.schema.json`:
```json
{
  "$schema": "http://json-schema.org/draft-07/schema#",
  "title": "Assessment Framework",
  "type": "object",
  "properties": {
    "id": { "type": "string" },
    "name": { "type": "string" },
    "version": { "type": "string" },
    "description": { "type": "string" },
    "dimensions": {
      "type": "array",
      "items": {
        "type": "object",
        "properties": {
          "id": { "type": "string" },
          "name": { "type": "string" },
          "weight": { "type": "number" },
          "description": { "type": "string" }
        }
      }
    },
    "risk_levels": {
      "type": "array",
      "items": {
        "type": "object",
        "properties": {
          "level": { "type": "integer" },
          "name": { "type": "string" },
          "description": { "type": "string" },
          "score_range": {
            "type": "object",
            "properties": {
              "min": { "type": "number" },
              "max": { "type": "number" }
            }
          }
        }
      }
    }
  }
}
```

#### 6.2. Migrate existing assessment
- Copy `data-schema/software-assessments.json` to `catalog/`
- Verify it conforms to `software-assessments.schema.json`

#### 6.3. Create assessment template
Create `catalog/ndsi-framework.json`:
```json
{
  "id": "ndsi",
  "name": "Nasjonal Digital Suverenitet Index",
  "version": "1.0",
  "description": "Framework for assessing digital sovereignty risk of software products",
  "dimensions": [
    { "id": "strategic", "name": "Strategic Risk", "weight": 1.0, "description": "..." },
    { "id": "legal", "name": "Legal/Jurisdictional", "weight": 1.0, "description": "..." },
    { "id": "data", "name": "Data Control", "weight": 1.0, "description": "..." },
    { "id": "operational", "name": "Operational Risk", "weight": 1.0, "description": "..." },
    { "id": "supply_chain", "name": "Supply Chain", "weight": 1.0, "description": "..." },
    { "id": "technology", "name": "Technology Lock-in", "weight": 1.0, "description": "..." },
    { "id": "security", "name": "Security", "weight": 1.0, "description": "..." },
    { "id": "environment", "name": "Environmental", "weight": 0.5, "description": "..." },
    { "id": "national_security", "name": "National Security", "weight": 1.0, "description": "..." },
    { "id": "local_presence", "name": "Local Presence", "weight": 0.5, "description": "..." }
  ],
  "risk_levels": [
    { "level": 1, "name": "Low", "score_range": { "min": 1.0, "max": 1.5 } },
    { "level": 2, "name": "Medium", "score_range": { "min": 1.5, "max": 2.5 } },
    { "level": 3, "name": "High", "score_range": { "min": 2.5, "max": 3.0 } }
  ]
}
```

#### 6.4. Document scoring methodology
Create section in README or separate doc:
- How to calculate weighted score
- What each dimension measures
- How to determine risk level
- Guidelines for adding new assessments

#### 6.5. Validation
- Validate `software-assessments.json` against schema
- Verify all `product_id` references exist in products
- Check score calculations are correct

**Deliverables:**
- `catalog/schema/framework.schema.json`
- `catalog/ndsi-framework.json`
- `catalog/software-assessments.json`
- Documentation for assessment methodology

---

## Phase 7: Referential Integrity & Final Validation

**Goal:** Ensure all references are valid across the catalog

### Tasks

- [ ] 7.1 Create validation script
- [ ] 7.2 Validate product → vendor references
- [ ] 7.3 Validate product → taxonomy references
- [ ] 7.4 Validate alternative references
- [ ] 7.5 Validate assessment references
- [ ] 7.6 Generate integrity report

#### 7.1. Create validation script
Create `src/catalog/validate-catalog.ts`:
```typescript
interface ValidationResult {
  valid: boolean;
  errors: ValidationError[];
  warnings: ValidationWarning[];
  statistics: CatalogStatistics;
}
```

#### 7.2. Validate product → vendor references
```javascript
products.forEach(p => {
  if (!vendors.some(v => v.id === p.vendor_id)) {
    errors.push({ type: 'missing_vendor', product_id: p.id, vendor_id: p.vendor_id });
  }
});
```

#### 7.3. Validate product → taxonomy references
```javascript
products.forEach(p => {
  Object.entries(p.taxonomies || {}).forEach(([dim, cats]) => {
    const taxonomy = loadTaxonomy(dim);
    cats.forEach(cat => {
      if (!taxonomy.categories.some(c => c.id === cat)) {
        errors.push({ type: 'invalid_taxonomy', product_id: p.id, dimension: dim, category: cat });
      }
    });
  });
});
```

#### 7.4. Validate alternative references
```javascript
alternatives.forEach(a => {
  if (!products.some(p => p.id === a.product_id)) {
    errors.push({ type: 'missing_product', alternative_product_id: a.product_id });
  }
  a.alternative_ids.forEach(altId => {
    if (!products.some(p => p.id === altId)) {
      errors.push({ type: 'missing_alternative', product_id: a.product_id, alternative_id: altId });
    }
  });
});
```

#### 7.5. Validate assessment references
```javascript
assessments.forEach(a => {
  if (!products.some(p => p.id === a.product_id)) {
    errors.push({ type: 'missing_assessed_product', product_id: a.product_id });
  }
});
```

#### 7.6. Generate integrity report
Output format:
```
## Catalog Validation Report

### Summary
- Products: 1,236
- Vendors: 886
- Alternatives: 171
- Assessments: 1

### Integrity Status: PASS/FAIL

### Errors (0)
(none)

### Warnings (15)
- 15 vendors flagged for review
- 42 open source products missing repository URL

### Statistics
- EU products: 1,100 (89%)
- Open source: 751 (61%)
- With repository data: 650 (87% of OSS)
```

**Deliverables:**
- `src/catalog/validate-catalog.ts`
- Validation report (console output + optional JSON)
- All referential integrity errors fixed

---

## Phase 8: Integration & Documentation

**Goal:** Create CLI integration and comprehensive documentation

### Tasks

- [ ] 8.1 Create catalog CLI commands
- [ ] 8.2 Add to npm scripts
- [ ] 8.3 Create catalog README
- [ ] 8.4 End-to-end test
- [ ] 8.5 Clean up temporary files

#### 8.1. Create catalog CLI commands
Add to `src/index.ts` or create `src/catalog/index.ts`:
```bash
npm run catalog:transform    # Transform euro-stack to catalog schema
npm run catalog:enrich       # Fetch repository metadata
npm run catalog:validate     # Run integrity validation
npm run catalog:build        # Run all of the above
```

#### 8.2. Add to npm scripts
Update `package.json`:
```json
{
  "scripts": {
    "catalog:transform": "ts-node src/catalog/transform-euro-stack.ts",
    "catalog:enrich": "ts-node src/catalog/enrich-repositories.ts",
    "catalog:validate": "ts-node src/catalog/validate-catalog.ts",
    "catalog:build": "npm run catalog:transform && npm run catalog:enrich && npm run catalog:validate"
  }
}
```

#### 8.3. Create catalog README
Create `catalog/README.md`:
- File descriptions
- Schema documentation
- Usage examples (querying the catalog)
- Data update process
- Adding new sources

#### 8.4. End-to-end test
Run full pipeline:
```bash
npm run catalog:build
```

Verify:
- All output files created
- No validation errors
- Record counts match expected

#### 8.5. Clean up temporary files
- Remove any intermediate files
- Ensure `catalog/` contains only final outputs
- Update `.gitignore` if needed

**Deliverables:**
- Working CLI commands
- `catalog/README.md`
- Clean `catalog/` directory with all final files

---

## Output File Structure

```
catalog/
├── software-products.json           # All products (1,236 records)
├── software-vendors.json            # All vendors (886 records)
├── software-alternatives.json       # Alternatives (171 records)
├── software-assessments.json        # NDSI assessments
├── software-taxonomy-technical.json # Technical categories
├── software-taxonomy-business.json  # Business function categories
├── software-taxonomy-platforms.json # Platform categories
├── ndsi-framework.json              # NDSI scoring framework
├── vendor-review.json               # Vendors needing manual review
├── repository-missing.json          # Products missing repo URLs
├── README.md                        # Documentation
└── schema/
    ├── software-products.schema.json
    ├── software-vendors.schema.json
    ├── software-alternatives.schema.json
    ├── software-assessments.schema.json
    ├── software-taxonomy.schema.json
    └── framework.schema.json

src/catalog/
├── transform-euro-stack.ts          # Transform script
├── enrich-repositories.ts           # GitHub enrichment
├── validate-catalog.ts              # Validation script
└── constants.ts                     # ID maps, category maps
```

---

## Configuration Constants

### Product ID Mapping

Store in `src/catalog/constants.ts`:
```typescript
export const PRODUCT_ID_MAP: Record<string, string> = {
  'microsoft-teams': 'ms-teams',
  'amazon-web-services-aws': 'aws',
  'google-cloud-platform-gcp': 'gcp',
  // ... (full list from spec section 10.1)
};
```

### Category Mapping

```typescript
export const CATEGORY_MAP: Record<string, string> = {
  'backend-as-a-service-baas': 'baas',
  'content-delivery-network': 'cdn',
  'platform-as-a-service-paas': 'paas',
  // ... (full list from spec section 10.3)
};
```

### Country Codes

```typescript
export const COUNTRY_NAMES: Record<string, string> = {
  'AT': 'Austria',
  'BE': 'Belgium',
  // ... (full list from spec section 10.2)
};
```

---

## CI/CD Integration

### GitHub Actions Workflow

Create `.github/workflows/catalog-build.yml`:
```yaml
name: Build Software Catalog

on:
  schedule:
    - cron: '0 2 * * 0'  # Weekly on Sunday at 2am
  workflow_dispatch:

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '20'

      - name: Install dependencies
        run: yarn install

      - name: Run scraper
        run: npm run scrape euro-stack

      - name: Build catalog
        run: npm run catalog:build
        env:
          GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}

      - name: Commit changes
        run: |
          git config user.name "github-actions[bot]"
          git add catalog/
          git diff --staged --quiet || git commit -m "chore: update catalog data"
          git push
```

---

## Summary Statistics (Target)

After complete implementation:

| Metric | Count |
|--------|-------|
| Total products | ~1,140 (after deduplication) |
| EU products (euro-stack) | ~1,100 |
| Non-EU products | ~40 (from alternatives list) |
| Rich products (from products.json) | 41 |
| Vendors | ~900 |
| Curated vendors | ~30 |
| Auto-generated vendors | ~870 |
| Alternative mappings | 171 |
| Open source products | ~751 |
| Products with repository data | ~650+ |
| NDSI assessments | 41 (from rich products) |

**Note:** Some products overlap between euro-stack and products.json (e.g., EU products that are also assessed). Final count will be ~1,140 unique products after deduplication.

---

## Checklist Summary

### Phase 1: Schema & Setup
- [ ] Validate schemas
- [ ] Create catalog directory
- [ ] Move schema files

### Phase 2: Vendors
- [ ] Extract vendors from euro-stack
- [ ] Merge with curated vendors
- [ ] Generate vendor records

### Phase 3: Products
- [x] Migrate rich products from products.json (41 products) ✓ 2025-12-26
- [x] Extract assessments from rich products ✓ 2025-12-26
- [ ] Create euro-stack transform script
- [ ] Apply ID mappings
- [ ] Map categories to taxonomies
- [ ] Merge all product sources

### Phase 4: Alternatives
- [ ] Transform alternatives from euro-stack
- [x] Extract alternatives from rich products ✓ 2025-12-26
- [ ] Add non-EU products

### Phase 5: Repository Enrichment
- [ ] Fetch GitHub metadata
- [ ] Update products

### Phase 6: Assessments
- [ ] Create framework schema
- [x] Migrate assessments from rich products (41 assessments) ✓ 2025-12-26
- [ ] Document NDSI methodology

### Phase 7: Validation
- [ ] Create validation script
- [ ] Fix all integrity errors

### Phase 8: Integration
- [ ] Create CLI commands
- [ ] End-to-end test
- [ ] Documentation
