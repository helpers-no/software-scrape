# OpenAlternative Scraper Plan

## Source Information

**Source:** https://openalternative.co
**License:** **VERIFY** - No explicit license found. Site is "community driven" but terms unclear.
**Priority:** P3
**Complexity:** Low
**Status:** Complete
**Target Personas:** developer, cost-conscious

---

## 1. Source Overview

OpenAlternative is a curated directory of open-source alternatives to proprietary software. Claims "over 1 million users replaced their proprietary tools." Rich data including GitHub metrics, categories, and explicit alternative mappings.

### Key Statistics
- **Total tools:** ~1,087
- **Categories:** ~10 top-level, many sub-categories
- **Has alternatives:** Yes (~567 proprietary → open source mappings)
- **Data format:** HTML (server-rendered pages)

---

## 2. Output Files Specification

### 2.1 Products File: `openalternative.json`
- [x] Required: YES
- [x] Schema: NormalizedProduct[]
- [x] Expected count: ~1,087

```json
{
  "id": "nextcloud",
  "name": "Nextcloud",
  "description": "An open-source, self-hosted file sync and share platform...",
  "homepage": "https://nextcloud.com",
  "repository": "https://github.com/nextcloud/server",
  "categories": ["cloud-file-sync-share", "collaborative-workspaces", "storage"],
  "tags": ["open-source", "self-hosted", "agpl-3.0"],
  "platforms": [],
  "sources": [{
    "sourceName": "openalternative",
    "sourceUrl": "https://openalternative.co/nextcloud",
    "license": "verify",
    "fetchedAt": "2025-12-30T..."
  }]
}
```

**Available fields from source:**
| Source Field | Maps To | Notes |
|--------------|---------|-------|
| Name | name | Direct |
| Description | description | Short description available |
| Website | homepage | Product website |
| Repository | repository | GitHub URL with stars/forks |
| License | tags[] | Add as tag (e.g., "agpl-3.0") |
| Categories | categories[] | Map to taxonomy |
| Self-hosted | tags[] | Add "self-hosted" tag if true |
| Stars | - | Could add to repository metadata |

### 2.2 Categories File: `openalternative-categories.json`
- [x] Required: YES - Source has clear category structure
- [x] Schema: NormalizedCategory[]
- [x] Expected count: ~60-80 (10 top-level + sub-categories)

```json
{
  "id": "cloud-file-sync-share",
  "name": "Cloud File Sync & Share",
  "parentCategory": "productivity-utilities",
  "productCount": 15,
  "source": {
    "sourceName": "openalternative",
    "sourceUrl": "https://openalternative.co/categories/productivity-utilities",
    "fetchedAt": "2025-12-30T..."
  }
}
```

### 2.3 Alternatives File: `openalternative-alternatives.json`
- [x] Required: YES - Explicit "alternative to X" data
- [x] Schema: NormalizedAlternative[]
- [x] Expected count: ~567

```json
{
  "id": "google-drive",
  "name": "Google Drive",
  "solutions": ["nextcloud", "puter", "spacedrive", "ente", "seafile"],
  "source": {
    "sourceName": "openalternative",
    "sourceUrl": "https://openalternative.co/alternatives/google-drive",
    "fetchedAt": "2025-12-30T..."
  }
}
```

---

## 3. Data Extraction Strategy

### URL Patterns
- Tools: `https://openalternative.co/{tool-slug}` (from sitemap)
- Categories: `https://openalternative.co/categories/{category-slug}`
- Alternatives: `https://openalternative.co/alternatives/{product-slug}`

### Approach
1. Fetch sitemap to get all tool URLs
2. Fetch each tool page for product data
3. Fetch /alternatives page for proprietary → open source mappings
4. Fetch /categories page for category structure

---

## 4. Implementation Phases

### Phase 1: Setup & Discovery
- [x] 1.1 Create folder structure
- [x] 1.2 Create types.ts with interfaces
- [x] 1.3 Create category-map.json
- [x] 1.4 Fetch sitemap for tool URLs
- [x] 1.5 Cache raw HTML pages

### Phase 2: Data Extraction
- [x] 2.1 Extract products from tool pages
- [x] 2.2 Extract categories from category pages
- [x] 2.3 Extract alternatives from alternatives pages

### Phase 3: Normalization
- [x] 3.1 Normalize products to schema
- [x] 3.2 Normalize categories to schema
- [x] 3.3 Normalize alternatives to schema
- [x] 3.4 Deduplicate by ID

### Phase 4: Output
- [x] 4.1 Write `openalternative.json`
- [x] 4.2 Write `openalternative-categories.json`
- [x] 4.3 Write `openalternative-alternatives.json`
- [x] 4.4 Print summary statistics

### Phase 5: Catalog Integration
- [x] 5.1 Add scraper to `src/core/registry.ts`
- [x] 5.2 Update `src/catalog/build-catalog.ts`
- [x] 5.3 Run `npm run catalog:build`
- [x] 5.4 Run `npm run catalog:validate`

### Phase 6: Duplicate Resolution
- [x] 6.1 Run `npm run catalog:suggest-canonical`
- [x] 6.2 Apply canonical mappings (14 valid, 26 false positives rejected)
- [x] 6.3 Verify duplicates resolved

---

## 5. Results

| Metric | Expected | Actual |
|--------|----------|--------|
| Products | ~1,087 | 649 |
| Categories | ~60-80 | 101 |
| Alternatives | ~567 | 479 |
| Catalog products after | ~4,000+ | 4,073 ✅ |
| Validations passed | 10/10 | 10/10 ✅ |
| Duplicates resolved | - | 14 merged |
| False positives rejected | - | 26 (different products at same company URL) |
