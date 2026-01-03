# Implementation Plan: Extend Scraper Reports with Validation

> **Status: ACTIVE** (2026-01-02)
>
> Extend existing per-source reports in `scraped/reports/` to track more issue types.

## Problem

The existing scraper reports only track `gaps.unmappedCategories`. Other issues (missing descriptions, invalid vendors, etc.) are not captured per-source.

## Current State

Per-source reports already exist in `scraped/reports/{source}-{timestamp}.json`:

```json
{
  "source": "euro-stack",
  "timestamp": "2026-01-01T23:30:40.947Z",
  "status": "success",
  "products": {
    "scraped": 1103,
    "new": 1103,
    "merged": 0,
    "stubs": 171
  },
  "gaps": {
    "unmappedCategories": [
      { "name": "other", "productCount": 57 }
    ]
  },
  "duration": 3402
}
```

**What's tracked:** unmapped categories only.
**What's missing:** other validation issues.

---

## Goal

Extend `gaps` to track all validation issues at scrape time:

```json
{
  "gaps": {
    "unmappedCategories": [...],
    "missingDescriptions": [...],
    "missingHomepages": [...],
    "invalidUrls": [...],
    "duplicateProducts": [...]
  }
}
```

**Result:** Each scraper report shows everything that needs attention for that source.

---

## Extended Gaps Format

```json
{
  "source": "euro-stack",
  "timestamp": "2026-01-02T10:30:00Z",
  "status": "success",
  "products": {
    "scraped": 1103,
    "new": 1103,
    "merged": 0,
    "stubs": 171
  },
  "gaps": {
    "unmappedCategories": [
      { "name": "other", "productCount": 57 }
    ],
    "missingDescriptions": [
      { "product": "some-tool", "name": "Some Tool" }
    ],
    "missingHomepages": [
      { "product": "another-tool", "name": "Another Tool" }
    ],
    "summary": {
      "unmappedCategories": 10,
      "missingDescriptions": 45,
      "missingHomepages": 12
    }
  },
  "duration": 3402
}
```

---

## Gap Types to Add

| Gap Type | Description |
|----------|-------------|
| `unmappedCategories` | Already exists - source category not in canonical-categories.json |
| `missingDescriptions` | Products without description |
| `missingHomepages` | Products without homepage URL |
| `missingRepositories` | Open source products without repository URL |
| `duplicateProducts` | Same product ID appears multiple times in source |

---

## Implementation

Report generation is in `src/catalog/scraper-report.ts`:
- `generateReport(source)` - creates report from normalized data
- `saveReport(report)` - saves to `scraped/reports/{source}-{timestamp}.json`
- Schema: `catalog/schemas/scraper-report.schema.json`

### Changes Needed

**1. Update `generateReport()` in `src/catalog/scraper-report.ts`:**

Add functions to count gaps from the normalized output:
```typescript
function countMissingDescriptions(source: string): string[] {
  const products = loadProducts(source);
  return products
    .filter(p => !p.description)
    .map(p => p.id);
}
```

**2. Update schema in `catalog/schemas/scraper-report.schema.json`:**

Add new gap types to the schema.

**3. Update `printReport()` to show new gaps.**

**4. Update `docs/DATA-FLOW.md`** to document the reports system.

---

## Tasks

1. [ ] Add `countMissingDescriptions()` function
2. [ ] Add `countMissingHomepages()` function
3. [ ] Add `gaps.summary` with counts per type
4. [ ] Update `scraper-report.schema.json`
5. [ ] Update `printReport()` output
6. [ ] Test with `npm run scrape:report euro-stack`
7. [ ] Update `docs/DATA-FLOW.md` to document reports

---

## Health Report Integration

After extending scraper reports, the health report should:
1. Read from `scraped/reports/*-latest.json` files
2. Aggregate gaps across all sources
3. Show both per-source and cross-source views

```
Per-source:   "euro-stack: 57 unmapped, 45 missing descriptions"
Cross-source: "Total: 401 unmapped categories across all sources"
```

---

## Success Criteria

1. Each scraper report includes all gap types
2. Gaps summary shows counts per type
3. Health report reads from scraper reports
4. Issues discovered at scrape time, not after merge
