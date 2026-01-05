# Scraper Template - MANDATORY CHECKLIST

## LLM INSTRUCTIONS

When user says **"create a new scraper for: {name}"**, you MUST:

1. Create a feature branch: `git checkout -b feature/{source-name}-scraper`
2. Read this template file
3. Run `ls scraped/normalized/` to see existing output pattern
4. Create PLAN.md with output files defined (products, categories, alternatives)
5. **STOP and show user the output files section for approval before coding**

---

Copy this file to `src/domains/software/scrapers/{source-name}/PLAN.md` when creating a new scraper.

---

## PRE-PLANNING CHECKLIST (Do This First!)

Before writing any plan, complete these steps:

### 1. Examine Existing Output Files
```bash
ls -la scraped/normalized/
```

**Current output pattern (MUST follow):**
| Source | Products | Categories | Alternatives |
|--------|----------|------------|--------------|
| euro-stack | euro-stack.json | euro-stack-categories.json | euro-stack-alternatives.json |
| switching-software | switching-software.json | (none - no category data) | switching-software-alternatives.json |
| cncf-landscape | cncf-landscape.json | cncf-landscape-categories.json | (none - no alternatives) |

### 2. Determine Required Output Files

**MANDATORY:** Every scraper MUST output these files to `scraped/normalized/`:

| File | Required? | Description |
|------|-----------|-------------|
| `{source}.json` | **YES - ALWAYS** | Normalized products array |
| `{source}-categories.json` | **YES if source has categories** | Categories with product counts |
| `{source}-alternatives.json` | **YES if source has alternatives** | "Replace X with Y" mappings |

**Decision checklist:**
- [ ] Does the source organize products by category? → Output `{source}-categories.json`
- [ ] Does the source list "alternatives to X"? → Output `{source}-alternatives.json`

### 3. Examine Existing Scraper Structure
```bash
ls -la src/domains/software/scrapers/euro-stack/
ls -la src/domains/software/scrapers/switching-software/
```

**Standard scraper folder structure:**
```
src/domains/software/scrapers/{source-name}/
├── index.ts                              # Main scraper entry point
├── types.ts                              # TypeScript interfaces
├── {source-name}-category-map.json       # Category → taxonomy mapping
├── FIELD-MAPPING.md                      # Field mapping documentation (REQUIRED)
├── README.md                             # Scraper documentation
└── PLAN.md                               # This file (from template)
```

### 4. Common Utilities (REQUIRED)

All scrapers MUST use these common utilities from `src/lib/`:

```typescript
import {
  fetchWithRetry,
  printScraperSummary,
  createLogger,
  ensureDir,
  sleep,
  slugify,
  getTimestamp,
  getDateStamp,
  isCacheValid,
} from '../../../../lib';
```

| Utility | Purpose | Usage |
|---------|---------|-------|
| `createLogger(name)` | Creates logger with `[name]` prefix | `const log = createLogger('my-scraper');` |
| `ensureDir(path)` | Creates directory if not exists | `ensureDir(RAW_DIR);` |
| `sleep(ms)` | Async delay for rate limiting | `await sleep(1000);` |
| `slugify(str)` | Converts to kebab-case ID | `slugify('My Product') → 'my-product'` |
| `getTimestamp()` | ISO timestamp | `'2025-01-03T12:34:56.789Z'` |
| `getDateStamp()` | YYYY-MM-DD format | `'2025-01-03'` |
| `isCacheValid(path)` | Check if file < 24h old | `if (isCacheValid(cachePath)) ...` |
| `printScraperSummary(stats)` | Print final statistics | See example below |

**DO NOT** create local equivalents of these functions (e.g., no local `toKebabCase`, no inline `new Date().toISOString()`).

### 5. Standardized Code Patterns (REQUIRED)

#### 5.1 Cache Status Logging

Show users what is happening with caching - always show full paths:

```typescript
// Check cache first
const cachePath = path.join(RAW_DIR, 'data.json');
if (isCacheValid(cachePath)) {
  log(`  Using cached ${cachePath} (< 24h old)`);
  return JSON.parse(fs.readFileSync(cachePath, 'utf-8'));
}

// For multiple items - count cached vs to-fetch upfront
const cachedCount = items.filter(item =>
  fs.existsSync(path.join(RAW_DIR, `${item.slug}.html`))
).length;
const toFetchCount = items.length - cachedCount;

if (toFetchCount === 0) {
  log(`  All ${cachedCount} products cached, parsing...`);
} else {
  log(`  ${cachedCount} cached, ${toFetchCount} to fetch`);
}
```

#### 5.2 Progress Logging

Show progress during long operations. Use dynamic interval (every 10 for small sets, every 100 for large):

```typescript
function normalizeProducts(items: RawItem[]): NormalizedProduct[] {
  const total = items.length;
  const progressInterval = total < 100 ? 10 : 100;
  const results: NormalizedProduct[] = [];

  log(`  Normalizing ${total} products...`);

  for (let i = 0; i < items.length; i++) {
    // ... normalize item ...
    results.push(normalized);

    if ((i + 1) % progressInterval === 0) {
      log(`  Progress: ${i + 1}/${total}`);
    }
  }

  log(`  Normalized ${results.length} products`);
  return results;
}
```

#### 5.3 Phased Execution

Organize scraper into numbered phases for clear progress tracking:

```typescript
export async function run(): Promise<Software[]> {
  const startTime = Date.now();
  log('Starting my-scraper');

  // Phase 1: Fetch source data
  log('Phase 1: Fetching source data');
  const rawData = await fetchData();

  // Phase 2: Process products
  log('Phase 2: Processing products');
  const products = normalizeProducts(rawData);

  // Phase 3: Extract categories
  log('Phase 3: Extracting categories');
  const categories = extractCategories(rawData);

  // Phase 4: Extract alternatives
  log('Phase 4: Extracting alternatives');
  const alternatives = extractAlternatives(rawData);

  // Phase 5: Write output
  log('Phase 5: Writing output');
  writeOutput(products, categories, alternatives);

  // Print summary
  const duration = Date.now() - startTime;
  printScraperSummary({
    source: 'my-scraper',
    duration,
    products: products.length,
    categories: categories.length,
    alternatives: alternatives.length,
    // ... other stats
  });

  return products;
}
```

#### 5.4 printScraperSummary Usage

```typescript
printScraperSummary({
  source: 'my-scraper',
  duration,                              // milliseconds
  products: products.length,
  categories: categories.length,         // optional
  alternatives: alternatives.length,     // optional
  openSource: openSourceCount,           // optional
  selfHosted: selfHostedCount,           // optional
  platforms: { linux: 50, windows: 30 }, // optional
  unmappedCategories: [                  // optional
    { category: 'Unmapped Cat', count: 5 }
  ],
});
```

**IMPORTANT:** Copy `FIELD-MAPPING-TEMPLATE.md` to `{source-name}/FIELD-MAPPING.md` and fill in all mappings. This documents how source fields map to the catalog schema and must be kept up-to-date.

**Note:** Product ID normalization is handled globally via `catalog/canonical-products.json`, not per-scraper. See [docs/DATA-FLOW.md](../../../../docs/DATA-FLOW.md) for details.

### 6. Check Catalog Integration Requirements
```bash
# See how existing scrapers integrate
grep -A 20 "CNCF\|switching\|euro" src/catalog/build-catalog.ts | head -60
```

---

## SCRAPER PLAN

### Source Information

**Source:** {URL}
**License:** {License - MUST verify legal usage}
**Priority:** P{1-3}
**Complexity:** {Low/Medium/High}
**Status:** Planning
**Target Personas:** {developer, privacy-conscious, eu-sovereignty, general}

---

### 1. Source Overview

{Brief description of the source and why it's valuable}

#### Key Statistics (fill in after analysis)
- **Total items:** {count}
- **Categories:** {count}
- **Has alternatives:** {Yes/No}
- **Data format:** {HTML/JSON/YAML/API}

---

### 2. Output Files Specification

**MANDATORY SECTION - Define all output files before implementation**

#### 2.1 Products File: `{source}.json`
- [ ] Required: YES
- [ ] Schema: Software[] (from `src/core/schema.ts`)
- [ ] Expected count: ~{estimate}

```json
{
  "id": "example-product",
  "name": "Example Product",
  "description": "...",
  "homepage": "https://...",
  "repository": "https://github.com/...",
  "applicationCategory": {
    "technical": ["cloud-storage"],
    "developer": ["storage"],
    "business": ["file-management"]
  },
  "tags": ["open-source"],
  "sources": [{
    "sourceName": "{source-name}",
    "sourceUrl": "https://...",
    "rawId": "{original-id}",
    "fetchedAt": "ISO-8601"
  }],
  "updatedAt": "YYYY-MM-DD"
}
```

**Note:** Use `CategoryResolver` from `src/domains/software/lib/category-resolver.ts` to map source categories to the multi-taxonomy `applicationCategory` structure.

#### 2.2 Categories File: `{source}-categories.json`
- [ ] Required: {YES/NO - explain why}
- [ ] Schema: NormalizedCategory[]
- [ ] Expected count: ~{estimate}

```json
{
  "id": "category-slug",
  "name": "Category Name",
  "parentCategory": "Parent Category",
  "productCount": 42,
  "source": {
    "sourceName": "{source-name}",
    "sourceUrl": "https://...",
    "fetchedAt": "ISO-8601"
  }
}
```

#### 2.3 Alternatives File: `{source}-alternatives.json`
- [ ] Required: {YES/NO - explain why}
- [ ] Schema: NormalizedAlternative[]
- [ ] Expected count: ~{estimate}

```json
{
  "id": "proprietary-product",
  "name": "Proprietary Product Name",
  "solutions": ["alt1-id", "alt2-id"],
  "source": {
    "sourceName": "{source-name}",
    "sourceUrl": "https://...",
    "fetchedAt": "ISO-8601"
  }
}
```

---

### 3. Data Structure Analysis

{Analyze the source's data structure - URL patterns, HTML/API structure, available fields}

#### Available Fields

| Source Field | Maps To | Required |
|--------------|---------|----------|
| {field} | {schema field} | {Yes/No} |

---

### 4. Implementation Phases

#### Phase 1: Setup & Discovery
- [ ] 1.1 Create folder structure
- [ ] 1.2 Create types.ts with interfaces
- [ ] 1.3 Create category-map.json
- [ ] 1.4 Create FIELD-MAPPING.md (copy from FIELD-MAPPING-TEMPLATE.md)
- [ ] 1.5 Fetch discovery/index pages
- [ ] 1.6 Parse and cache raw data

#### Phase 2: Data Extraction
- [ ] 2.1 Extract products
- [ ] 2.2 Extract categories (if applicable)
- [ ] 2.3 Extract alternatives (if applicable)

#### Phase 3: Normalization
- [ ] 3.1 Normalize products to schema
- [ ] 3.2 Normalize categories to schema
- [ ] 3.3 Normalize alternatives to schema
- [ ] 3.4 Deduplicate by ID

#### Phase 4: Output
- [ ] 4.1 Write `{source}.json`
- [ ] 4.2 Write `{source}-categories.json` (if applicable)
- [ ] 4.3 Write `{source}-alternatives.json` (if applicable)
- [ ] 4.4 Save unmapped categories with `resolver.saveUnmapped()`
- [ ] 4.5 Print summary statistics

#### Phase 5: Testing & Integration
- [ ] 5.1 Add scraper to `src/domains/software/scrapers/output-validation.test.ts` SCRAPERS array
- [ ] 5.2 Run `npm test` - verify scraper output passes validation
- [ ] 5.3 Check unmapped categories: `cat scraped/normalized/unmapped-categories.json | jq '.[] | select(.source == "{source}")'`
- [ ] 5.4 Add missing category mappings to `catalog/canonical-categories.json`
- [ ] 5.5 Add scraper to `src/domains/software/registry.ts`
- [ ] 5.6 Update `src/catalog/build-catalog.ts`:
  - [ ] Add path constants
  - [ ] Add type interface (if needed)
  - [ ] Add transform function (must use `mapProductId()` for IDs)
  - [ ] Add loading logic
  - [ ] Add merge logic (map ALL available fields)
  - [ ] Add vendor generation
- [ ] 5.7 Update FIELD-MAPPING.md with implementation status (✅/❌/⬚)
- [ ] 5.8 Run `npm run catalog:build`
- [ ] 5.9 Run `npm run catalog:validate`
- [ ] 5.10 Verify all validations pass
- [ ] 5.11 Verify mapped fields appear in catalog output (spot check)

**IMPORTANT:** All commands must run inside the devcontainer. See [CLAUDE.md](../../../../CLAUDE.md).

#### Phase 6: Duplicate Resolution
- [ ] 6.1 Run `npm run catalog:suggest-canonical` to find new duplicates
- [ ] 6.2 Review suggestions
- [ ] 6.3 Apply with `npm run catalog:suggest-canonical -- --apply` (or manually edit)
- [ ] 6.4 Re-run `npm run catalog:build` to apply mappings
- [ ] 6.5 Verify duplicate count decreased with `npm run catalog:check-duplicates`

---

### 5. Validation Checklist

**Before marking complete, verify:**

- [ ] All output files exist in `scraped/normalized/`
- [ ] Products file has expected count
- [ ] Categories file has expected count (if applicable)
- [ ] Alternatives file has expected count (if applicable)
- [ ] Scraper added to `src/domains/software/scrapers/output-validation.test.ts` SCRAPERS array
- [ ] `npm test` passes (all tests green)
- [ ] Unmapped categories reviewed and mappings added to `canonical-categories.json`
- [ ] FIELD-MAPPING.md is complete with all status indicators (✅/❌/⬚/⏭️)
- [ ] All available source fields are mapped (no ❌ status remaining)
- [ ] `npm run catalog:build` succeeds
- [ ] `npm run catalog:validate` passes all checks
- [ ] Product counts in catalog increased as expected
- [ ] `npm run catalog:suggest-canonical` run and suggestions reviewed
- [ ] New aliases applied to `catalog/canonical-products.json`

---

### 6. Usage

**All commands run inside devcontainer.** See [CLAUDE.md](../../../../CLAUDE.md).

```bash
# Run scraper
npm run scrape {source-name}

# Run tests (validates output automatically)
npm test

# Check unmapped categories
cat scraped/normalized/unmapped-categories.json | jq '.[] | select(.source == "{source-name}")'

# Rebuild catalog (merges all sources)
npm run catalog:build

# Generate deliverable output
npm run catalog:output

# Validate
npm run catalog:validate
npm run data:validate

# Check for duplicates and suggest mappings
npm run catalog:suggest-canonical

# Apply suggestions (optional)
npm run catalog:suggest-canonical -- --apply

# Force re-fetch (delete cache)
rm -rf scraped/raw/{source-name}/
npm run scrape {source-name}
```

For the complete data flow, see [docs/DATA-FLOW.md](../../../../docs/DATA-FLOW.md).

---

### 7. Results (Fill in after implementation)

| Metric | Expected | Actual |
|--------|----------|--------|
| Products | ~{est} | {actual} |
| Categories | ~{est} | {actual} |
| Alternatives | ~{est} | {actual} |
| Catalog products before | {count} | {count} |
| Catalog products after | {count} | {count} |
| Validations passed | 10/10 | {X}/10 |
| Duplicate groups before | {count} | {count} |
| Duplicate groups after | {count} | {count} |
| Aliases added to canonical | 0 | {count} |

---

## REMINDER: Output Files Are NOT Optional

If the source has categories → output `{source}-categories.json`
If the source has alternatives → output `{source}-alternatives.json`
Products file is ALWAYS required → output `{source}.json`

Check existing scrapers output:
```bash
ls scraped/normalized/
```
