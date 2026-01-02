# Implementation Plan: Auto-Categorization of Uncategorized Software

> **Status: BACKLOG** (2026-01-02)
>
> Phase 1 complete: Generic categories now map to `_needs-review` across all scrapers.

## Problem Statement

Many software products arrive from sources with poor or missing categorization:
- Euro-stack: 57 products have only "other" as category
- SILL France: 22 products have "Miscellaneous" as category

## Solution Implemented (Phase 1) ✓

### 1. Added `uncategorized` to `canonical-categories.json`:

```json
"uncategorized": {
  "name": "Uncategorized",
  "mappings": {
    "technical": ["_needs-review"]
  },
  "aliases": [
    "other",
    "misc",
    "miscellaneous",
    "uncategorized",
    "general",
    "unknown"
  ]
}
```

### 2. Fixed SILL France pre-mapping:

Changed `sill-france-category-map.json`:
```json
"Miscellaneous": "miscellaneous"  // was: null (skip)
```

### 3. Updated existing catalog entries:

Replaced `_skip` with `_needs-review` for consistency.

**Result:**
- All scrapers use CategoryResolver → canonical-categories.json
- Generic categories automatically map to `_needs-review`
- No hardcoded category filtering needed
- 70 products now marked as `_needs-review` (57 euro-stack + 13 SILL)

---

## Current State

| Source | `_needs-review` products |
|--------|-------------------------|
| euro-stack | 57 |
| sill-france | 13 |
| **Total** | **70** |

---

## Phase 2: Auto-Categorization Script (Future)

Create `src/catalog/auto-categorize.ts` that:

1. Finds all products with `_needs-review` category
2. Analyzes description to suggest proper categories
3. Outputs suggestions for human review

### Approach A: Keyword Matching

Simple, fast, no external dependencies:

```typescript
const CATEGORY_RULES = [
  { category: 'operating-system', keywords: ['linux distribution', 'operating system'] },
  { category: 'web-server', keywords: ['web server', 'http server'] },
  { category: 'geospatial', keywords: ['geospatial', 'gis', 'mapping'] },
  { category: 'database', keywords: ['database', 'sql', 'data store'] },
];
```

### Approach B: AI/LLM Classification

More accurate, handles edge cases, understands context:

```typescript
async function classifyWithLLM(product: Product): Promise<CategorySuggestion> {
  const prompt = `
You are a software categorization expert. Given the canonical categories below,
analyze this software and suggest the most appropriate categories.

Available categories:
${CANONICAL_CATEGORIES.map(c => `- ${c.id}: ${c.name}`).join('\n')}

Software to categorize:
Name: ${product.name}
Description: ${product.description}

Return JSON: { "categories": ["category-id-1", "category-id-2"], "confidence": 0.9, "reasoning": "..." }
`;
  // Call Claude API or similar
}
```

**Advantages of LLM approach:**
- Understands nuanced descriptions
- Can infer categories from context (e.g., "binary compatible with RHEL" → operating-system)
- Handles products that don't match simple keywords
- Can provide reasoning for review

**Considerations:**
- Requires API access and costs per call
- Could batch multiple products per request to reduce costs
- Should still output for human review, not auto-apply

### Hybrid Approach (Recommended)

1. First pass: keyword matching for high-confidence matches
2. Second pass: LLM for remaining unmatched products
3. Human review of all suggestions before applying

**Output Format:**

```json
{
  "generatedAt": "2026-01-02T...",
  "suggestions": [
    {
      "productId": "almalinux",
      "source": "euro-stack",
      "name": "AlmaLinux",
      "description": "AlmaLinux OS is a free, Open Source, and community-driven Enterprise Linux distribution...",
      "currentCategory": "_needs-review",
      "suggestedCategories": ["operating-system"],
      "confidence": 0.95,
      "method": "keyword",
      "matchedKeywords": ["linux distribution"]
    },
    {
      "productId": "cookiefirst",
      "source": "euro-stack",
      "name": "CookieFirst",
      "description": "CookieFirst is a user-friendly cookie consent management platform...",
      "currentCategory": "_needs-review",
      "suggestedCategories": ["security"],
      "confidence": 0.8,
      "method": "llm",
      "reasoning": "Cookie consent management relates to privacy compliance and security"
    }
  ]
}
```

---

## Phase 3: Apply Corrections

**Option A:** Add product-specific aliases to canonical categories:
```json
"operating-system": {
  "aliases": [..., "almalinux", "alpine-linux", "centos", "rocky-linux"]
}
```

**Option B:** Create `category-overrides.json` for source-specific corrections:
```json
{
  "overrides": {
    "euro-stack:almalinux": ["operating-system"],
    "euro-stack:apache-http-server": ["web-server"]
  }
}
```

---

## Next Steps

### Completed ✓
1. [x] Add `uncategorized` canonical category with aliases
2. [x] Check other scrapers for similar generic categories (found SILL "Miscellaneous")
3. [x] Fix SILL pre-mapping to pass through to CategoryResolver
4. [x] Update existing `_skip` entries to `_needs-review`

### Backlog
5. [ ] Build keyword rules based on current `_needs-review` products
6. [ ] Create auto-categorize script with hybrid approach (keywords + LLM)
7. [ ] Decide on correction approach (aliases vs overrides)
8. [ ] Review and apply suggestions to the 70 uncategorized products
