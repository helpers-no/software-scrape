# Scraper Implementation Plan Template

This document serves as both the euro-stack implementation plan and a template for future scrapers.

---

## Template Instructions

When creating a new scraper, copy this file to `src/scrapers/{source-name}/{source-name}-plan.md` and customize:

1. Replace `{source-name}` with your source (e.g., `github-awesome`, `alternativeto`)
2. **Analyze the website first** (see "Website Analysis" section below)
3. Choose the appropriate scraping approach based on analysis
4. Update the site structure section with your source's URL patterns
5. Adjust phases based on what data is available
6. Add source-specific phases if needed (e.g., pagination, API calls)

---

## Website Analysis (Do This First!)

Before writing any code, analyze the target website to determine the right scraping approach.

### Analysis Checklist

1. **Check for APIs**
   - Open browser DevTools → Network tab
   - Look for XHR/Fetch requests returning JSON
   - If API exists, prefer using it over HTML scraping

2. **Check rendering method**
   - View page source (Ctrl+U) vs inspect element
   - If content differs, it's client-side rendered (needs Crawlee/Playwright)
   - If same, it's server-side rendered (simple HTTP + Cheerio works)

3. **Check for anti-bot measures**
   - Cloudflare, reCAPTCHA, rate limiting
   - If present, may need Crawlee with browser automation

4. **Check pagination**
   - Infinite scroll → needs browser automation
   - "Load more" buttons → may need browser automation
   - Standard page links → simple HTTP works

5. **Check authentication**
   - Login required → needs session handling
   - API keys → add to environment variables

### Scraping Approach Decision Tree

```
Does the site have a public API?
├── Yes → Use API directly (axios/fetch)
└── No → Continue...

Is content server-side rendered?
├── Yes → Use axios + cheerio (simple approach)
└── No (SPA/client-rendered) → Continue...

Does the site have anti-bot protection?
├── Yes → Use Crawlee with Playwright
└── No → Use Crawlee with Cheerio or Puppeteer
```

### Available Tools

| Tool | Use When | Example Sites |
|------|----------|---------------|
| **axios + cheerio** | Static HTML, server-rendered | euro-stack.com, static blogs |
| **Crawlee + CheerioCrawler** | Simple sites with pagination/queuing | Directory sites |
| **Crawlee + PlaywrightCrawler** | SPAs, JavaScript-heavy, anti-bot | Modern web apps |
| **GitHub API** | GitHub data | Awesome lists, repo metadata |
| **REST/GraphQL API** | Sites with public APIs | Many modern services |

### Euro-Stack Analysis Results

Euro-stack was analyzed and found to be a **simple static site**:
- Server-side rendered HTML (view source matches inspect)
- No JavaScript-required content
- No anti-bot protection
- Standard pagination (all items on one page per category)
- No API available

**Decision:** Use `axios + cheerio` (simplest approach)

---

## Overview

**Source:** [euro-stack.com](https://euro-stack.com/)
**Description:** Directory of European software alternatives
**Rate Limit:** 500ms between requests

### Site Structure

| Page Type | URL Pattern | Content |
|-----------|-------------|---------|
| Categories | `/categories/` | List of all categories with counts |
| Category | `/categories/{slug}` | Solutions in category |
| Solution | `/solutions/{slug}` | Solution details |
| Alternatives | `/alternatives/` | Non-European software with alternatives |
| Alternative | `/alternatives/{slug}` | European alternatives to specific software |

### Data Available Per Solution

- Name
- Description
- Country (ISO code, e.g., "DE")
- Open source status (boolean)
- European status (boolean)
- Homepage URL
- Source code URL (GitHub/GitLab)
- Categories (derived from category pages)

---

## Task Status Tracking

Task status is tracked directly in this markdown file using checkboxes. This keeps everything human-readable and in one place.

### Status Legend

- `[ ]` - Not started
- `[~]` - In progress (add notes below the task)
- `[x]` - Completed
- `[!]` - Blocked (add reason below the task)
- `[-]` - Skipped (not applicable)

### Resume Protocol

When resuming work on a scraper:

1. Read this plan file and find tasks marked `[~]` (in progress)
2. Check cached files in `scraped/raw/{source}/` to verify what's already done
3. Continue from the in-progress task
4. Update checkboxes as you complete each task

---

## Phase 1: Discovery

**Goal:** Discover all items to scrape (categories, solutions, etc.)

### Tasks

- [ ] 1.1 Fetch discovery pages
- [ ] 1.2 Parse discovery data
- [ ] 1.3 Create TypeScript types
- [ ] 1.4 Validation

#### 1.1. Fetch discovery pages
- Fetch main listing pages (categories, alternatives)
- Save raw HTML to `scraped/raw/{source}/` for caching
- Example: `scraped/raw/euro-stack/categories.html`

#### 1.2. Parse discovery data
- Extract item slugs/IDs and metadata
- Output to JSON for next phase
- Example: `scraped/raw/euro-stack/categories.json`

#### 1.3. Create TypeScript types
- Add interfaces to `types.ts`:
  - `{Source}Category` - category structure
  - `{Source}SolutionIndex` - solution reference
- Example: `EuroStackCategory`, `EuroStackSolutionIndex`

#### 1.4. Validation
- Verify expected counts
- Log summary statistics

**Deliverables:**
- Raw HTML cache files
- Parsed JSON index files
- TypeScript interfaces

---

## Phase 2: Detail Fetching

**Goal:** Fetch all individual item pages

### Tasks

- [ ] 2.1 Fetch item pages
- [ ] 2.2 Parse item details
- [ ] 2.3 Validation

#### 2.1. Fetch item pages
- Iterate through items from Phase 1
- Save each page to `scraped/raw/{source}/{type}/{slug}.html`
- Implement rate limiting
- Skip already-cached pages (resumable)

#### 2.2. Parse item details
- Extract all available fields
- Handle missing/optional data gracefully
- Output: `scraped/raw/{source}/{type}-complete.json`

#### 2.3. Validation
- Count parsed vs expected
- Log missing fields statistics
- Report errors

**Deliverables:**
- Individual HTML files (cached)
- Parsed details JSON
- Error log if applicable

---

## Phase 3: Additional Data (Source-Specific)

**Goal:** Fetch any additional data unique to this source

For euro-stack, this is alternatives data:

### Tasks

- [ ] 3.1 Fetch alternatives listing
- [ ] 3.2 Fetch alternative detail pages
- [ ] 3.3 Validation

#### 3.1. Fetch alternatives listing
- URL: `/alternatives/`
- Parse alternative names and solution counts

#### 3.2. Fetch alternative detail pages
- URL: `/alternatives/{slug}`
- Extract which solutions are alternatives to what

#### 3.3. Validation
- Verify solution references exist in main data

**Deliverables:**
- `scraped/raw/euro-stack/alternatives-complete.json`

---

## Phase 4: Normalization

**Goal:** Transform raw data to project schema

### Tasks

- [ ] 4.1 Map to Software interface
- [ ] 4.2 Create category mapping
- [ ] 4.3 Create normalized outputs
- [ ] 4.4 Validation

#### 4.1. Map to Software interface
- Transform source data to `Software` interface from `src/core/schema.ts`
- Field mapping:

| Source Field | Software Field |
|--------------|----------------|
| slug | id |
| name | name |
| description | description |
| homepage | homepage |
| category slugs | categories[] |
| country, flags | tags[] |
| source URL | sources[].sourceUrl |

#### 4.2. Create category mapping
- Map source categories to project taxonomy
- Create `{source}-category-map.json`
- Example mappings:
  - `backend-as-a-service-baas` → `baas`
  - `content-delivery-network` → `cdn`

#### 4.3. Create normalized outputs
- `scraped/normalized/{source}.json` - software records
- `scraped/normalized/{source}-categories.json` - category definitions
- `scraped/normalized/{source}-alternatives.json` - relationships (if applicable)

#### 4.4. Validation
- Validate against schema
- Verify relational integrity (category IDs exist, solution IDs exist)

**Deliverables:**
- Category mapping file
- Normalized JSON outputs with relational IDs

---

## Phase 5: Integration & Testing

**Goal:** Create production-ready scraper

### Tasks

- [ ] 5.1 Implement main scraper
- [ ] 5.2 Progress reporting
- [ ] 5.3 Error handling
- [ ] 5.4 Documentation
- [ ] 5.5 End-to-end test

#### 5.1. Implement main scraper
- Create `index.ts` with `run()` export
- Integrate all phases
- Add to scraper registry in `src/index.ts`

#### 5.2. Progress reporting
- Log phase transitions
- Show fetched/cached/error counts
- Display timing and statistics

#### 5.3. Error handling
- Retry failed requests (use `fetchWithRetry`)
- Continue on individual failures
- Log errors for review

#### 5.4. Documentation
- Create `README.md` with:
  - Usage instructions
  - Output file descriptions
  - Data structure examples
  - Development notes

#### 5.5. End-to-end test
- Run: `npm run scrape {source}`
- Verify all output files created
- Check record counts

**Deliverables:**
- Working `index.ts`
- Comprehensive `README.md`
- CLI integration

---

## Phase 6: Catalog Build Integration

**Goal:** Integrate scraper output with the unified catalog

### Tasks

- [ ] 6.1 Create product ID mapping file
- [ ] 6.2 Create category ID mapping file
- [ ] 6.3 Update catalog builder
- [ ] 6.4 Full pipeline test
- [ ] 6.5 Validation

#### 6.1. Create product ID mapping file
- Create `{source}-product-map.json` in scraper folder
- Map source product IDs to canonical IDs (e.g., `microsoft-teams` → `ms-teams`)
- Use `_skip` value to exclude products from catalog

#### 6.2. Create category ID mapping file
- Create `{source}-category-map.json` in scraper folder
- Map source category IDs to taxonomy IDs
- Use `_skip` value to exclude categories

#### 6.3. Update catalog builder
- Update `src/catalog/build-catalog.ts` to:
  - Load the new source's mapping files
  - Read normalized data from `scraped/normalized/{source}*.json`
  - Merge products, vendors, alternatives, and categories

#### 6.4. Full pipeline test
```bash
npm run scrape {source}
npm run catalog:build
npm run catalog:validate
```

#### 6.5. Validation
- Verify no duplicate IDs in output
- Check product counts before and after
- Verify all category references resolve

**Deliverables:**
- `{source}-product-map.json`
- `{source}-category-map.json`
- Updated `build-catalog.ts`
- Validated catalog files in `catalog/`

---

## Output File Structure

```
scraped/
├── raw/{source}/                    # Cached raw data (gitignored)
│   ├── {listing}.html               # Main listing pages
│   ├── {listing}.json               # Parsed listings
│   ├── {type}/                      # Individual item pages
│   │   └── {slug}.html
│   └── {type}-complete.json         # Parsed item details
│
└── normalized/                       # Final output (committed)
    ├── {source}.json                # Software records
    ├── {source}-categories.json     # Category definitions
    └── {source}-alternatives.json   # Relationships (optional)

src/scrapers/{source}/
├── index.ts                         # Main scraper
├── types.ts                         # TypeScript interfaces
├── {source}-product-map.json        # Product ID mapping (source → canonical)
├── {source}-category-map.json       # Category ID mapping (source → taxonomy)
├── {source}-plan.md                 # This plan file
└── README.md                        # Documentation
```

---

## Design Patterns

### Caching Strategy
- Save raw HTML to enable re-parsing without re-fetching
- Check file existence before fetching (resumable)
- Separate cache from normalized output

### Rate Limiting
- Default: 500ms between requests
- Respect robots.txt and site terms
- Log progress to show activity

### Error Handling
- Use `fetchWithRetry` from core/http
- Log errors but continue processing
- Track error counts in summary

### Normalization
- All output files use consistent ID references
- Include `source` provenance on all records
- Use ISO timestamps for `fetchedAt`

### Relational Structure
- Software references category IDs
- Alternatives reference software IDs
- IDs are consistent across files

---

## Euro-Stack Specific Implementation

### Statistics (December 2025)
- 1,103 software solutions
- 60 categories
- 171 alternatives
- 68.1% open source
- 41.2% European origin

### Top Countries
1. France (178)
2. Germany (103)
3. Switzerland (45)
4. Netherlands (27)
5. Belgium (15)

### Category Mappings
| Euro-stack | Taxonomy ID |
|------------|-------------|
| `backend-as-a-service-baas` | `baas` |
| `content-delivery-network` | `cdn` |
| `platform-as-a-service-paas` | `paas` |

---

## CI/CD Pipeline Integration

### Pipeline Modes

Scrapers support two execution modes for CI/CD:

| Mode | Use Case | Cache | Duration |
|------|----------|-------|----------|
| **Full scrape** | Weekly scheduled run | No cache (fresh fetch) | 10-30 min |
| **Incremental** | Daily update | Uses cache | 1-5 min |

### GitHub Actions Example

```yaml
name: Update Software Data

on:
  schedule:
    # Weekly full scrape on Sundays at 2am UTC
    - cron: '0 2 * * 0'
  workflow_dispatch:
    inputs:
      scraper:
        description: 'Scraper to run (or "all")'
        required: true
        default: 'euro-stack'
      force_fetch:
        description: 'Force re-fetch (delete cache)'
        type: boolean
        default: false

jobs:
  scrape:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - uses: actions/setup-node@v4
        with:
          node-version: '20'
          cache: 'yarn'

      - name: Install dependencies
        run: yarn install --frozen-lockfile

      # Restore cache for incremental runs
      - name: Restore scraper cache
        if: ${{ !inputs.force_fetch }}
        uses: actions/cache@v4
        with:
          path: scraped/raw/
          key: scraper-cache-${{ inputs.scraper }}-${{ github.run_id }}
          restore-keys: |
            scraper-cache-${{ inputs.scraper }}-

      # Force fresh fetch if requested
      - name: Clear cache for full scrape
        if: ${{ inputs.force_fetch }}
        run: rm -rf scraped/raw/${{ inputs.scraper }}/

      - name: Run scraper
        run: npm run scrape ${{ inputs.scraper }}
        env:
          NODE_ENV: production

      - name: Build catalog
        run: npm run catalog:build

      - name: Validate catalog
        run: npm run catalog:validate

      # Save cache for next run
      - name: Save scraper cache
        uses: actions/cache@v4
        with:
          path: scraped/raw/
          key: scraper-cache-${{ inputs.scraper }}-${{ github.run_id }}

      # Commit updated data
      - name: Commit changes
        run: |
          git config user.name "github-actions[bot]"
          git config user.email "github-actions[bot]@users.noreply.github.com"
          git add scraped/normalized/ catalog/
          git diff --staged --quiet || git commit -m "chore: update ${{ inputs.scraper }} data [skip ci]"
          git push
```

### Exit Codes

The scraper process returns appropriate exit codes for CI/CD:

| Code | Meaning | Action |
|------|---------|--------|
| 0 | Success | Continue pipeline |
| 1 | Partial failure | Review logs, data may be incomplete |
| 2 | Fatal error | Pipeline should fail |

### Environment Variables

| Variable | Purpose | Default |
|----------|---------|---------|
| `RATE_LIMIT_MS` | Delay between requests | 500 |
| `MAX_RETRIES` | Retry count for failed requests | 3 |
| `LOG_LEVEL` | Logging verbosity | info |

### Artifacts and Outputs

For pipelines that need to publish or process the data:

```yaml
      - name: Upload normalized data
        uses: actions/upload-artifact@v4
        with:
          name: normalized-data
          path: scraped/normalized/
          retention-days: 30
```

### Change Detection

To only run scrapers when source code changes:

```yaml
      - name: Check for scraper changes
        uses: dorny/paths-filter@v3
        id: changes
        with:
          filters: |
            euro-stack:
              - 'src/scrapers/euro-stack/**'
            core:
              - 'src/core/**'
```

### Scheduled Runs

Recommended schedule for different scrapers:

| Scraper | Frequency | Rationale |
|---------|-----------|-----------|
| euro-stack | Weekly | Site updates infrequently |
| github-awesome | Daily | Repos change frequently |
| alternativeto | Weekly | Stable data source |

### Monitoring

Pipeline should report:
- Records scraped vs previous run (delta)
- Errors encountered
- Duration per phase
- Cache hit rate

Example summary output:
```
## Scrape Summary
- Source: euro-stack
- Duration: 45.2s
- Software: 1,103 records (+5 new, -2 removed)
- Categories: 60 records (unchanged)
- Alternatives: 171 records (+3 new)
- Cache: 95% hit rate
- Errors: 0
```

---

## Checklist for New Scrapers

- [ ] Copy this template to `src/scrapers/{source}/{source}-plan.md`
- [ ] Create `src/scrapers/{source}/types.ts` with interfaces
- [ ] Create `src/scrapers/{source}/index.ts` with `run()` export
- [ ] Add scraper to registry in `src/index.ts`
- [ ] Create `{source}-product-map.json` for ID normalization
- [ ] Create `{source}-category-map.json` for taxonomy mapping
- [ ] Update `src/catalog/build-catalog.ts` to include the new source
- [ ] Test with `npm run scrape {source}`
- [ ] Build catalog with `npm run catalog:build`
- [ ] Validate with `npm run catalog:validate`
- [ ] Create `README.md` documentation
- [ ] Verify output files in `scraped/normalized/` and `catalog/`
- [ ] Add to CI/CD schedule if applicable
