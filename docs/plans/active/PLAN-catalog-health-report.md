# Implementation Plan: Catalog Health Report

> **Status: ACTIVE** (2026-01-02)
>
> Create a human-readable markdown report of catalog status and health.
>
> **Depends on:** PLAN-content-type-commands.md (for consistent command naming)

## Goal

Generate a comprehensive markdown report that answers:
- What do we have in the catalog?
- Where are the gaps and issues?
- What needs attention?

**Output:** `scraped/reports/software-health.md`

**Command:** `npm run software:report` (or `npm run catalog:report` as alias)

---

## Report Sections

### 1. Executive Summary

Quick overview at the top:

```markdown
# Catalog Health Report

**Generated:** 2026-01-02 10:30:00
**Products:** 4,556 | **Vendors:** 2,969 | **Categories:** 63

| Metric | Count | % |
|--------|-------|---|
| Open source | 2,359 | 51.8% |
| With repository | 2,030 | 44.6% |
| With description | 4,102 | 90.0% |
| Needs review | 70 | 1.5% |
```

### 2. Source Distribution

Which sources contribute what:

```markdown
## Sources

| Source | Products | % of Total | Last Updated |
|--------|----------|------------|--------------|
| cncf-landscape | 1,354 | 29.7% | 2026-01-02 |
| euro-stack | 1,103 | 24.2% | 2026-01-02 |
| openalternative | 649 | 14.2% | 2025-12-30 |
| sill-france | 625 | 13.7% | 2026-01-02 |
| cloud-service-map | 582 | 12.8% | 2025-12-28 |
| switching-software | 130 | 2.9% | 2025-12-29 |

### Multi-Source Products (higher confidence)

| Sources | Products | Examples |
|---------|----------|----------|
| 7 sources | 2 | kubernetes, postgresql |
| 6 sources | 1 | nextcloud |
| 5 sources | 2 | grafana, prometheus |
| ... | ... | ... |
```

### 3. Category Distribution

Top categories and gaps:

```markdown
## Categories

### Top 20 Categories (by product count)

| Category | Products | % |
|----------|----------|---|
| database | 245 | 5.4% |
| monitoring | 189 | 4.1% |
| security | 156 | 3.4% |
| ... | ... | ... |

### Categories Needing Review

| Category | Products | Issue |
|----------|----------|-------|
| _needs-review | 70 | Uncategorized products |
| control-panels | 12 | Not in canonical list |
```

### 4. Data Quality

What's missing or incomplete:

```markdown
## Data Quality

### Products Missing Key Fields

| Field | Missing | % | Examples |
|-------|---------|---|----------|
| description | 454 | 10.0% | product-a, product-b |
| repository | 2,526 | 55.4% | product-c, product-d |
| homepage | 123 | 2.7% | product-e, product-f |
| license | 890 | 19.5% | product-g, product-h |

### Vendor Status

| Status | Count | % |
|--------|-------|---|
| Curated | 30 | 1.0% |
| Needs review | 2,939 | 99.0% |
```

### 5. Issues and Gaps

Actionable items:

```markdown
## Issues Requiring Attention

### 🔴 Critical (blocking)
- None

### 🟡 Warning (should fix)
- **70 uncategorized products** - Run auto-categorization or manually categorize
  - 57 from euro-stack (originally "other")
  - 13 from sill-france (originally "Miscellaneous")

### 🔵 Info (nice to have)
- **2,939 vendors need review** - Auto-generated, may need curation
- **454 products missing descriptions** - Consider enrichment
```

### 6. Unmapped Categories

Detail from unmapped-categories.json:

```markdown
## Unmapped Categories

Total: 403 unmapped category names across all sources

### By Source

| Source | Unmapped | Top Categories |
|--------|----------|----------------|
| openalternative | 201 | ai-image-generators (45), ai-writing (32), ... |
| cloud-service-map | 135 | analytics-services (23), ml-services (18), ... |
| switching-software | 48 | social-media (12), streaming (8), ... |
| cncf-landscape | 18 | special-projects (5), member-products (4), ... |
| euro-stack | 1 | other (57) → now mapped to _needs-review |

### High-Impact Unmapped (>10 products)

| Category | Source | Products | Suggested Mapping |
|----------|--------|----------|-------------------|
| ai-image-generators | openalternative | 45 | automation? ml-platform? |
| ai-writing | openalternative | 32 | automation? |
| ... | ... | ... | ... |
```

### 7. Recent Changes

What changed in the last build:

```markdown
## Recent Changes (last build)

- **New products:** 248
- **Merged products:** 347
- **Stubs created:** 205
- **Vendors generated:** 12

### New Products by Source

| Source | New |
|--------|-----|
| sill-france | 125 |
| openalternative | 78 |
| ... | ... |
```

---

## Implementation

### File Structure

```
src/catalog/
└── generate-health-report.ts    # Main script

scraped/reports/
├── catalog-health.md            # Human-readable report
└── catalog-health.json          # Machine-readable data
```

### Script: `generate-health-report.ts`

```typescript
interface HealthReport {
  generatedAt: string;
  summary: {
    products: number;
    vendors: number;
    categories: number;
    openSource: number;
    withRepository: number;
    needsReview: number;
  };
  sources: SourceStats[];
  categories: CategoryStats[];
  quality: QualityStats;
  issues: Issue[];
  unmapped: UnmappedStats;
  recentChanges: BuildStats;
}

async function generateHealthReport(): Promise<void> {
  // 1. Load catalog files
  const products = loadProducts();
  const vendors = loadVendors();
  const categories = loadCategories();
  const unmapped = loadUnmappedCategories();
  const buildStats = loadBuildStats();

  // 2. Calculate statistics
  const report = calculateStats(products, vendors, categories, unmapped, buildStats);

  // 3. Generate markdown
  const markdown = renderMarkdown(report);

  // 4. Save both formats
  saveJson('scraped/reports/catalog-health.json', report);
  saveMarkdown('scraped/reports/catalog-health.md', markdown);
}
```

### npm script

```json
{
  "scripts": {
    "catalog:report": "ts-node src/catalog/generate-health-report.ts"
  }
}
```

---

## Tasks

1. [ ] Create `src/catalog/generate-health-report.ts`
2. [ ] Implement statistics calculation from catalog files
3. [ ] Implement markdown rendering
4. [ ] Add `npm run catalog:report` script
5. [ ] Test with current catalog data
6. [ ] Integrate into pipeline (optional: run after build)

---

## Example Output

See `scraped/reports/catalog-health.md` after running `npm run catalog:report`.

---

## Future Enhancements

1. **Trend tracking** - Compare with previous reports
2. **Category tree view** - Show taxonomy hierarchy
3. **Product list exports** - Export products by category/source
4. **HTML version** - Styled HTML report with charts
5. **Integration with pipeline** - Auto-generate after each run
