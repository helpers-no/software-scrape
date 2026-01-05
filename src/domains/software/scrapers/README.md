# Scrapers Index

This file documents how to create and run scrapers. Source registry is in [`catalog/software-sources.json`](../../catalog/software-sources.json).

**Strategy:** Curate for sovereignty, not volume. Government-vetted catalogs first, then filtered community sources.

---

## Creating a New Scraper

**Just say:**
```
Create a new scraper for: {source name from software-sources.json}
```

**LLM INSTRUCTIONS:** When user says "create a new scraper for:", you MUST:
1. Create a feature branch: `git checkout -b feature/{source-name}-scraper`
2. Read `src/domains/software/scrapers/SCRAPER-TEMPLATE.md` and `src/domains/software/scrapers/FIELD-MAPPING-TEMPLATE.md`
3. Run `ls scraped/normalized/` to see existing output pattern
4. Create PLAN.md with output files defined (products, categories, alternatives)
5. Create FIELD-MAPPING.md documenting source → catalog field mappings
6. Stop and show user the output files section for approval before coding

See [SCRAPER-TEMPLATE.md](./SCRAPER-TEMPLATE.md) and [FIELD-MAPPING-TEMPLATE.md](./FIELD-MAPPING-TEMPLATE.md) for full checklist.

---

## Source Registry

All source metadata is in [`catalog/software-sources.json`](../../catalog/software-sources.json), including:

- **Publisher info** - Organization, country, type (government/foundation/company/community)
- **Trust levels** - 1-5 scale for filtering and description precedence
- **Status** - implemented, planned, deprecated
- **Outputs** - products, categories, alternatives

### Trust Levels

| Level | Label | Criteria | Description Priority |
|-------|-------|----------|---------------------|
| 5 | `government-vetted` | Official government catalog | Highest - use these descriptions first |
| 4 | `foundation-backed` | CNCF, Apache, Linux Foundation | High - governance structure |
| 3 | `expert-curated` | Domain experts, editorial oversight | Medium - quality curation |
| 2 | `community-curated` | Open contribution, crowd wisdom | Low - variable quality |
| 1 | `aggregator` | Volume-focused, minimal vetting | Lowest - needs heavy filtering |

### Quick Reference

**Implemented (5):**
- euro-stack, switching-software, cncf-landscape, cloud-service-map, openalternative

**P1 - Government/Sovereignty (5):**
- sill-france, opencode-de, developers-italia, eu-oss-catalogue, euroalternative

**P2 - High Quality (3):**
- awesome-selfhosted, privacyguides, cloudcomparer

**P3 - Needs Filtering (4):**
- alternativeto, prism-break, awesome-lists, flathub

**P4 - Low Priority (1):**
- npm-registry

---

## Filtering Strategy (Noise Control)

For P2/P3 sources, apply strict inclusion criteria to prevent hobbyist tools flooding the catalog.

### Category Whitelisting

For broad sources like `awesome-selfhosted`, **only** scrape:

- Business Intelligence / Analytics
- Communication (Team Chat, Video Conferencing)
- Content Management Systems (CMS)
- Customer Relationship Management (CRM)
- Enterprise Resource Planning (ERP)
- Human Resources (HRM)
- Office Suites & Document Management
- Project Management & Ticketing
- Identity Management (SSO, LDAP)
- Infrastructure (DNS, VPN, Backups)

### Quality Metrics

| Metric | Threshold | Exception |
|--------|-----------|-----------|
| **GitHub Stars** | > 500 | Unless in a P1 gov catalog |
| **Last Update** | < 24 months | Unless archived with clear successor |
| **Commercial Viability** | Has "Pricing" or "Enterprise" page | Optional heuristic |

---

## Data Fields & Copyright

When scraping, distinguish between **facts** (not copyrightable) and **creative expression** (copyrightable).

### Field Copyright Status

| Field | Type | Handling |
|-------|------|----------|
| `name`, `url`, `manufacturer` | Fact | Extract directly |
| `isOpenSource`, `repository` | Fact | Extract directly |
| `applicationCategory`, `isSimilarTo` | Fact | Extract directly |
| `description` | Creative | **Check source license** |

### Description Handling by Trust Level

| Trust Level | Source Type | Handling |
|-------------|-------------|----------|
| 5 | Government (SILL, openCode) | Usually Open Data - safe to use |
| 4 | Foundation (CNCF) | Check license (usually CC-BY) |
| 3 | Expert (switching.software) | Use with attribution if CC |
| 2-1 | Community/Aggregator | Do NOT copy - use product's own description |

When merging products from multiple sources, prefer descriptions from higher trust levels.

---

## Workflow

**IMPORTANT:** All commands must run inside the devcontainer. See [CLAUDE.md](../../../../CLAUDE.md) for details.

```bash
# Step 1: Run scraper (outputs to scraped/normalized/)
npm run scrape sill-france

# Step 2: Run tests (validates scraper output automatically)
npm test

# Step 3: Check for unmapped categories
cat scraped/normalized/unmapped-categories.json | jq '.[] | select(.source == "sill-france")'

# Step 4: Build catalog (merges to catalog/)
npm run catalog:build

# Step 5: Validate catalog against schemas
npm run catalog:validate

# Step 6: Generate Hugo/PWA output (to data/software/)
npm run catalog:output

# Step 7: Validate output data
npm run data:validate

# Step 8: Check for duplicates (add to canonical registry if found)
npm run catalog:check-duplicates
```

### Data Flow

```
Scrapers → scraped/normalized/*.json → build-catalog.ts → catalog/*.json
                                              ↑                   │
                                    canonical-products.json       │
                                    (resolves ID aliases)         │
                                                                  ↓
                                              build-output.ts → data/software/*.json
                                                                  │
                                              ├── products.json (enriched with assessments, trust levels)
                                              ├── products-lite.json (minimal for PWA filtering)
                                              ├── taxonomies.json (merged with product counts)
                                              └── vendors.json, alternatives.json, assessments.json, etc.
```

For complete architecture, see [docs/DATA-FLOW.md](../../../../docs/DATA-FLOW.md).

### Available Scripts

| Command | Purpose |
|---------|---------|
| `npm run scrape` | Run all scrapers |
| `npm run catalog:build` | Merge scraped data into catalog |
| `npm run catalog:output` | Generate enriched output to `data/software/` |
| `npm run catalog:validate` | Validate catalog against schemas |
| `npm run data:validate` | Validate output data against output schemas |
| `npm run catalog:check-duplicates` | Find potential duplicates |
| `npm run catalog:suggest-canonical` | Suggest new canonical entries |
| `npm run catalog:export-stubs` | Export stub products needing enrichment |
| `npm run catalog:generate-vendors` | Auto-generate missing vendors |
| `npm run scrape:wikidata` | Enrich stub products from Wikidata |
| `npm run scrape:homepage-meta` | Enrich stub products from homepage meta |

### Weekly Update Workflow

All scripts are **idempotent** and can be re-run safely. For weekly updates:

```bash
# 1. Run primary scrapers (fetch latest data from sources)
npm run scrape:euro-stack
npm run scrape:openalternative
# ... other scrapers

# 2. Build catalog (merges all scraped data)
npm run catalog:build

# 3. Run enrichment scrapers (only processes new/changed products)
npm run scrape:wikidata          # ~10 min, resumes from last run
npm run scrape:homepage-meta     # ~10 min, resumes from last run

# 4. Rebuild catalog with enrichments
npm run catalog:build

# 5. Generate missing vendors
npm run catalog:generate-vendors

# 6. Generate output and validate
npm run catalog:output
npm run catalog:validate
npm run data:validate
```

**Note:** Enrichment scrapers skip already-processed products, so subsequent runs are fast.

---

## Guidelines

- Each scraper folder should export a `run()` function that returns `Software[]`
- Keep raw downloads in `scraped/raw/<source>/` and normalized output in `scraped/normalized/<source>.json`
- **Use common utilities** from `src/lib/` (see below)
- **Use `CategoryResolver`** from `src/domains/software/lib/category-resolver.ts` for category mapping (multi-taxonomy output)
- **Product ID normalization** via `catalog/canonical-products.json`
- **Add scraper to test suite** in `src/domains/software/scrapers/output-validation.test.ts` SCRAPERS array
- Add a `README.md` in each scraper folder documenting selectors and pagination
- **Always verify Terms of Service** before implementing scrapers marked "verify"

---

## Common Utilities

All scrapers MUST use these utilities from `src/lib/`:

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

| Utility | Purpose | Example |
|---------|---------|---------|
| `createLogger(name)` | Prefixed logging `[name] message` | `const log = createLogger('sill-france');` |
| `ensureDir(path)` | Create directory if not exists | `ensureDir(RAW_DIR);` |
| `sleep(ms)` | Async delay for rate limiting | `await sleep(1000);` |
| `slugify(str)` | Convert to kebab-case ID | `slugify('My Product') → 'my-product'` |
| `getTimestamp()` | ISO timestamp | `'2025-01-03T12:34:56.789Z'` |
| `getDateStamp()` | YYYY-MM-DD date | `'2025-01-03'` |
| `isCacheValid(path)` | Check if file < 24h old | `if (isCacheValid(cachePath)) ...` |
| `printScraperSummary(stats)` | Print final statistics | See SCRAPER-TEMPLATE.md |

**DO NOT** create local versions of these utilities (no local `toKebabCase`, no inline `new Date().toISOString()`, etc.)

---

## Standardized Patterns

### Logging Format

All scrapers should output consistent logs:

```
[scraper-name] Starting scraper-name scraper
[scraper-name] Phase 1: Fetching source data
[scraper-name]   Using cached /full/path/to/file.json (< 24h old)
[scraper-name] Phase 2: Processing products
[scraper-name]   Normalizing 150 products...
[scraper-name]   Progress: 50/150
[scraper-name]   Progress: 100/150
[scraper-name]   Normalized 150 products
...
```

### Cache Status

Always inform users about caching with full paths:

```typescript
if (isCacheValid(cachePath)) {
  log(`  Using cached ${cachePath} (< 24h old)`);
} else {
  log(`  Fetching from ${url}...`);
}

// For multiple items
if (toFetchCount === 0) {
  log(`  All ${cachedCount} products cached, parsing...`);
} else {
  log(`  ${cachedCount} cached, ${toFetchCount} to fetch`);
}
```

### Progress Logging

Use dynamic interval based on item count:

```typescript
const progressInterval = total < 100 ? 10 : 100;

for (let i = 0; i < items.length; i++) {
  // process item
  if ((i + 1) % progressInterval === 0) {
    log(`  Progress: ${i + 1}/${total}`);
  }
}
```

See [SCRAPER-TEMPLATE.md](./SCRAPER-TEMPLATE.md) for complete code patterns.

### Category Mapping

Use `CategoryResolver` instead of per-scraper category maps:

```typescript
import { CategoryResolver } from '../../lib/category-resolver';

const resolver = new CategoryResolver();
resolver.setSource('my-scraper');

// In normalize function:
const product: Software = {
  id: 'product-id',
  name: 'Product Name',
  applicationCategory: resolver.resolve(sourceCategories, productId),
  // ...
};

// At end of scraper:
resolver.saveUnmappedReport();  // Writes to unmapped-categories.json
```

Unmapped categories are tracked in `scraped/normalized/unmapped-categories.json`. Add mappings to `catalog/canonical-categories.json`.

---

## Target Personas

Maps to `catalog/software-personas.json`:

| Persona | Description |
|---------|-------------|
| `developer` | Cloud service alternatives, frameworks, infrastructure |
| `business` | CRM, HR, finance, productivity tools |
| `technical` | Infrastructure, monitoring, security tools |
| `privacy-conscious` | No tracking, ethical alternatives |
| `self-hoster` | Docker/K8s deployable, own infrastructure |
| `sovereignty` | EU-based, GDPR compliant, data residency |
| `enterprise` | SLAs, compliance, vendor assessment |
| `cost-conscious` | Free/OSS alternatives, no vendor lock-in |
| `end-user` | Everyday apps, consumer software |
