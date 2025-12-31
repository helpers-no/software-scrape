# Implementation Plan: Missing Products (Automated)

**Problem:** 560 products exist only as stubs (referenced in alternatives data but never scraped as full products). These lack vendor information, descriptions, URLs, and other metadata.

**Goal:** Automatically enrich stub products using external APIs and data sources.

**Constraint:** Must be automated - no manual data entry for 560 products.

---

## Automated Data Sources

| Source | Data Available | API | Cost |
|--------|---------------|-----|------|
| **Wikidata** | Company HQ (country), official URL, description, founding date | SPARQL/REST | Free |
| **Wikipedia** | Introduction paragraph (description) | REST API | Free |
| **GitHub API** | Repo info for OSS products | REST | Free (rate limited) |
| **Product Homepage** | Meta description, title | Scraping | Free |
| **AlternativeTo API** | Product details, categories | HTML scrape | Free |

### Recommended Approach

1. **Wikidata first** - Best structured data for companies
2. **Wikipedia fallback** - For descriptions
3. **Homepage scrape** - For meta descriptions and verification
4. **GitHub** - For open source products

---

## Analysis

### Current State

```
Products ONLY from alternatives sources: 560
  - openalternative-alternatives: 358
  - euro-stack-alternatives: 154
  - switching-software-alternatives: 53
```

### Impact

- 526 products reference missing vendors (validation warning)
- 85 alternatives reference missing products (orphaned references)
- Incomplete data for Hugo/PWA display

### Root Cause

When alternatives are scraped, they reference products like:
- "nextcloud is an alternative to **dropbox**"
- "libreoffice is an alternative to **microsoft-office**"

The target products (dropbox, microsoft-office) are created as stubs but lack:
- Vendor information
- Description
- URL
- isOpenSource flag (defaults to false)
- applicationCategory

---

## Phase 1: Export Stub Products

**Objective:** Create a list of all stub products that need enrichment.

### Tasks

- [x] **1.1** Create export script:
  ```typescript
  // src/catalog/export-stubs.ts
  // Identifies products that ONLY come from *-alternatives sources
  // Outputs: scraped/normalized/stub-products.json
  ```

- [x] **1.2** Run export:
  ```bash
  npm run catalog:export-stubs
  ```

- [x] **1.3** Output format:
  ```json
  {
    "itemListElement": [
      {
        "identifier": "dropbox",
        "name": "Dropbox",
        "currentSources": ["openalternative-alternatives"],
        "referencedBy": ["nextcloud", "seafile", "owncloud"]
      }
    ]
  }
  ```

### Verification

```bash
cat scraped/normalized/stub-products.json | python3 -c "import json,sys; print(len(json.load(sys.stdin)['itemListElement']))"
# Expected: ~560 products
```

### Human Approval

- [x] Phase 1 complete - stub products exported (542 products)

---

## Phase 2: Wikidata Enrichment Scraper

**Objective:** Create scraper that fetches product/company data from Wikidata.

### Tasks

- [x] **2.1** Create Wikidata scraper:
  ```
  src/scrapers/wikidata/
  ├── index.ts          # Main scraper
  ├── sparql-queries.ts # SPARQL query templates
  ├── mapper.ts         # Map Wikidata → our schema
  └── README.md
  ```

- [x] **2.2** SPARQL query to find software by name:
  ```sparql
  SELECT ?item ?itemLabel ?description ?website ?country ?countryLabel WHERE {
    ?item wdt:P31/wdt:P279* wd:Q7397.  # instance of software
    ?item rdfs:label ?name.
    FILTER(LANG(?name) = "en")
    FILTER(CONTAINS(LCASE(?name), "dropbox"))
    OPTIONAL { ?item wdt:P856 ?website. }  # official website
    OPTIONAL { ?item wdt:P17 ?country. }   # country
    OPTIONAL { ?item schema:description ?description. FILTER(LANG(?description) = "en") }
    SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
  }
  ```

- [x] **2.3** Also query for companies (manufacturers):
  ```sparql
  SELECT ?item ?itemLabel ?website ?country ?countryLabel WHERE {
    ?item wdt:P31/wdt:P279* wd:Q4830453.  # instance of business
    ?item rdfs:label ?name.
    FILTER(LANG(?name) = "en")
    FILTER(CONTAINS(LCASE(?name), "dropbox"))
    OPTIONAL { ?item wdt:P856 ?website. }
    OPTIONAL { ?item wdt:P17 ?country. }
    SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
  }
  ```

- [x] **2.4** Map Wikidata fields to our schema:
  | Wikidata | Our Schema |
  |----------|------------|
  | P856 (official website) | product.url, vendor.url |
  | P17 (country) | vendor.addressCountry |
  | description | product.description |
  | P31 (instance of) | isOpenSource (if Q341) |

- [x] **2.5** Output:
  ```
  scraped/normalized/wikidata-enrichment.json
  ```

### Verification

```bash
npm run scrape:wikidata -- --test dropbox
# Should return Wikidata info for Dropbox
```

### Human Approval

- [x] Phase 2 complete - Wikidata scraper working

---

## Phase 3: Homepage Meta Scraper

**Objective:** Scrape meta descriptions from product homepages as fallback.

### Tasks

- [x] **3.1** Create homepage scraper:
  ```
  src/scrapers/homepage-meta/
  ├── index.ts    # Fetches homepage, extracts meta
  └── README.md
  ```

- [x] **3.2** For each stub product:
  - Construct URL: `https://{identifier}.com` or from Wikidata
  - Fetch homepage
  - Extract: `<meta name="description">`, `<title>`, `og:description`

- [x] **3.3** Handle common patterns:
  | Identifier | URL Pattern |
  |------------|-------------|
  | dropbox | dropbox.com |
  | google-drive | drive.google.com |
  | microsoft-365 | microsoft.com/microsoft-365 |
  | aws-s3 | aws.amazon.com/s3 |

- [x] **3.4** Output:
  ```
  scraped/normalized/homepage-meta.json
  ```

### Verification

```bash
npm run scrape:homepage-meta -- --test dropbox
```

### Human Approval

- [x] Phase 3 complete - Homepage scraper working

---

## Phase 4: AlternativeTo Scraper Enhancement

**Objective:** AlternativeTo has detailed info on the "alternative to" targets - scrape them.

### Tasks

- [ ] **4.1** Create AlternativeTo product scraper:
  ```
  src/scrapers/alternativeto/
  ├── index.ts
  └── README.md
  ```

- [ ] **4.2** For each stub product, fetch:
  ```
  https://alternativeto.net/software/{identifier}/
  ```

- [ ] **4.3** Extract:
  - Description
  - Official URL
  - Tags/Categories
  - Platform support
  - License (proprietary/open source)

- [ ] **4.4** Note: AlternativeTo ToS - check if scraping allowed
  - May need to use their RSS/API if available
  - Rate limit respectfully

- [ ] **4.5** Output:
  ```
  scraped/normalized/alternativeto-products.json
  ```

### Verification

```bash
npm run scrape:alternativeto -- --test dropbox
```

### Human Approval

- [ ] Phase 4 complete - AlternativeTo scraper working

---

## Phase 5: Enrichment Merge Pipeline

**Objective:** Merge all enrichment sources into catalog.

### Tasks

- [ ] **5.1** Update build-catalog.ts to process enrichment sources:
  ```typescript
  // Priority order for enrichment:
  // 1. Wikidata (highest trust - structured data)
  // 2. AlternativeTo (good descriptions)
  // 3. Homepage meta (fallback)
  ```

- [ ] **5.2** Merge logic:
  - Match by identifier (exact)
  - Match by name similarity (fuzzy)
  - Create vendor if not exists
  - Update product with enriched data

- [ ] **5.3** Add to software-sources.json:
  ```json
  {
    "identifier": "wikidata",
    "name": "Wikidata",
    "trustLevel": 4,
    "trustLabel": "foundation-backed",
    "publisher": { "@type": "NonProfit", "name": "Wikimedia Foundation", "addressCountry": "US" }
  }
  ```

- [ ] **5.4** Run full pipeline:
  ```bash
  npm run scrape:wikidata
  npm run scrape:homepage-meta
  npm run scrape:alternativeto
  npm run catalog:build
  ```

### Verification

```bash
npm run catalog:output
# Check reduction in missing vendors/products
```

### Human Approval

- [ ] Phase 5 complete - enrichment pipeline working

---

## Phase 6: Automated Vendor Generation

**Objective:** Auto-generate vendors for products that couldn't be enriched.

### Tasks

- [ ] **6.1** Create vendor generation script:
  ```typescript
  // src/catalog/generate-vendors.ts
  // For products still missing vendors after enrichment:
  // - identifier = product.manufacturer
  // - name = prettify(identifier)  // "dropbox" → "Dropbox"
  // - addressCountry = "XX" (unknown)
  // - url = product.url or ""
  // - _needs_review = true
  ```

- [ ] **6.2** Run:
  ```bash
  npm run catalog:generate-vendors
  ```

- [ ] **6.3** This ensures all products have vendors (even if minimal)

### Verification

```bash
npm run catalog:output
# Should see 0 missing vendor warnings
```

### Human Approval

- [ ] Phase 6 complete - all products have vendors

---

## Phase 7: Fix Orphaned References

**Objective:** Handle alternatives referencing non-existent products.

### Tasks

- [ ] **7.1** Create orphan check script:
  ```typescript
  // src/catalog/check-orphans.ts
  // Lists alternatives where isSimilarTo contains unknown IDs
  ```

- [ ] **7.2** Options for orphans:
  - **Create stub**: If the product is relevant, create minimal entry
  - **Remove reference**: If out of scope, remove from alternatives
  - **Map to canonical**: If it's an alias, add to canonical-products.json

- [ ] **7.3** Fix ms-teams:
  ```bash
  # Add to canonical-products.json
  { "canonical": "microsoft-teams", "aliases": ["ms-teams", "teams"] }
  ```

- [ ] **7.4** Run fix:
  ```bash
  npm run catalog:fix-orphans
  ```

### Verification

```bash
npm run catalog:output
# Should see 0 orphaned references warnings
```

### Human Approval

- [ ] Phase 7 complete - no orphaned references

---

## Phase 8: Final Validation

**Objective:** Ensure all data is consistent.

### Tasks

- [ ] **8.1** Run full pipeline:
  ```bash
  npm run catalog:build
  npm run catalog:validate
  npm run catalog:output
  npm run data:validate
  ```

- [ ] **8.2** Expected results:
  - 0 missing vendor errors
  - 0 orphaned alternative warnings
  - 0 orphaned assessment warnings
  - All schema validations passing

- [ ] **8.3** Document remaining gaps (if any)

### Human Approval

- [ ] Phase 8 complete - all validations passing

---

## Summary

| Phase | Description | Key Deliverable |
|-------|-------------|-----------------|
| 1 | Export Stub Products | List of 560 products needing enrichment |
| 2 | Wikidata Scraper | Automated company/product data from Wikidata |
| 3 | Homepage Meta Scraper | Fallback descriptions from product websites |
| 4 | AlternativeTo Scraper | Detailed product info from AlternativeTo |
| 5 | Enrichment Pipeline | Merge all sources into catalog |
| 6 | Vendor Generation | Auto-create vendors for remaining gaps |
| 7 | Fix Orphans | Clean up alternative references |
| 8 | Final Validation | All validations passing |

---

## Status Tracking

| Phase | Status | Completed Date | Notes |
|-------|--------|----------------|-------|
| 1 | Complete | 2025-12-30 | 542 stub products exported |
| 2 | Complete | 2025-12-30 | Wikidata SPARQL scraper working |
| 3 | Complete | 2025-12-30 | Homepage meta scraper working |
| 4 | Skipped | 2025-12-30 | AlternativeTo blocks automated requests (403) |
| 5 | Complete | 2025-12-30 | Enrichment merge pipeline in build-catalog.ts |
| 6 | Complete | 2025-12-30 | Generated 519 vendors, 0 missing vendor warnings |
| 7 | Complete | 2025-12-30 | Fixed canonical mapping for alternatives/assessments |
| 8 | Complete | 2025-12-30 | All validations passed (11 catalog + 3 output) |

---

## Scripts to Create

| Script | Purpose |
|--------|---------|
| `npm run catalog:export-stubs` | Export stub product list |
| `npm run scrape:wikidata` | Fetch data from Wikidata SPARQL |
| `npm run scrape:homepage-meta` | Scrape meta descriptions from homepages |
| `npm run scrape:alternativeto` | Scrape product details from AlternativeTo |
| `npm run catalog:generate-vendors` | Auto-create missing vendors |
| `npm run catalog:fix-orphans` | Fix orphaned alternative references |

---

## Output Files

| File | Purpose |
|------|---------|
| `scraped/normalized/stub-products.json` | List of products needing enrichment |
| `scraped/normalized/wikidata-enrichment.json` | Wikidata results |
| `scraped/normalized/homepage-meta.json` | Homepage meta descriptions |
| `scraped/normalized/alternativeto-products.json` | AlternativeTo product data |

---

## Quick Win: Fix ms-teams Assessment

This can be done immediately by adding to `catalog/canonical-products.json`:

```json
{
  "canonical": "microsoft-teams",
  "aliases": ["ms-teams", "teams"]
}
```

Then rebuild: `npm run catalog:build && npm run catalog:output`
