# Plan: Canonical Product Registry (Option B)

**Branch:** `feature/canonical-product-registry`
**Status:** Planning
**Goal:** Create a single source of truth for product IDs to prevent duplicates across scrapers

---

## 1. Problem Statement

Currently, each scraper has its own `*-product-map.json` file:
- `euro-stack-product-map.json`
- `switching-software-product-map.json`
- `cloud-service-map-product-map.json`

This leads to:
- Duplicates when scrapers use different IDs for the same product
- No single place to see all known products
- Manual coordination to keep mappings consistent
- Duplicates detected only after build (reactive, not proactive)

---

## 2. Proposed Solution

### 2.1 Create Canonical Registry

**File:** `catalog/canonical-products.json`

```json
{
  "$schema": "./schemas/canonical-products.schema.json",
  "products": {
    "aws-rds": {
      "name": "Amazon RDS",
      "aliases": ["amazon-rds", "amazon-relational-database-service"]
    },
    "postgresql": {
      "name": "PostgreSQL",
      "aliases": ["postgres", "pg"]
    },
    "docker": {
      "name": "Docker",
      "aliases": ["docker-ce", "docker-engine"]
    }
  }
}
```

### 2.2 Create Lookup Utility

**File:** `src/core/canonical-lookup.ts`

```typescript
interface CanonicalProduct {
  name: string;
  aliases: string[];
}

interface CanonicalRegistry {
  products: Record<string, CanonicalProduct>;
}

class CanonicalLookup {
  private aliasMap: Map<string, string>; // alias → canonical ID

  constructor(registry: CanonicalRegistry) {
    this.aliasMap = new Map();
    for (const [canonicalId, product] of Object.entries(registry.products)) {
      this.aliasMap.set(canonicalId, canonicalId);
      for (const alias of product.aliases) {
        this.aliasMap.set(alias, canonicalId);
      }
    }
  }

  lookup(id: string): string {
    return this.aliasMap.get(id) || id;
  }

  isKnown(id: string): boolean {
    return this.aliasMap.has(id);
  }
}
```

### 2.3 Update Scrapers

Each scraper calls `canonicalLookup.lookup(id)` when creating products:

```typescript
// Before
const product = { id: 'amazon-rds', name: 'Amazon RDS', ... };

// After
const product = {
  id: canonicalLookup.lookup('amazon-rds'), // Returns 'aws-rds'
  name: 'Amazon RDS',
  ...
};
```

### 2.4 Update Build Process

1. Load canonical registry at start
2. Apply lookups during merge (for products not already mapped by scrapers)
3. Validate: warn if product ID not in registry (potential new product)

---

## 3. Migration Strategy

### Phase 1: Bootstrap Registry from Existing Data

1. Export all unique product IDs from `software-products.json`
2. Run duplicate detection to identify aliases
3. Generate initial `canonical-products.json`

```bash
# Proposed script
npm run catalog:export-canonical
```

### Phase 2: Migrate Per-Scraper Maps

Convert existing product maps to canonical registry:

| Current File | Action |
|-------------|--------|
| `euro-stack-product-map.json` | Merge into canonical-products.json |
| `switching-software-product-map.json` | Merge into canonical-products.json |
| `cloud-service-map-product-map.json` | Merge into canonical-products.json |

### Phase 3: Update Scrapers

1. Add `canonicalLookup` import to each scraper
2. Replace `mapProductId()` calls with `canonicalLookup.lookup()`
3. Remove per-scraper product-map.json files

### Phase 4: Validation

1. Rebuild catalog: `npm run catalog:build`
2. Run duplicate check: `npm run catalog:check-duplicates`
3. Validate: `npm run catalog:validate`

---

## 4. File Changes

### New Files
| File | Description |
|------|-------------|
| `catalog/canonical-products.json` | The canonical registry |
| `catalog/schemas/canonical-products.schema.json` | JSON Schema for validation |
| `src/core/canonical-lookup.ts` | Lookup utility class |
| `src/catalog/export-canonical.ts` | Bootstrap script |

### Modified Files
| File | Changes |
|------|---------|
| `src/catalog/build-catalog.ts` | Use canonical lookup instead of per-scraper maps |
| `src/scrapers/*/index.ts` | Import and use canonical lookup |
| `catalog/package.json` | Add validation for canonical-products.json |

### Removed Files (after migration)
| File | Reason |
|------|--------|
| `src/scrapers/euro-stack/euro-stack-product-map.json` | Merged into canonical registry |
| `src/scrapers/switching-software/switching-software-product-map.json` | Merged into canonical registry |
| `src/scrapers/cloud-service-map/cloud-service-map-product-map.json` | Merged into canonical registry |

---

## 5. Workflow Changes

### Adding a New Product (Before)
1. Scraper discovers new product
2. Product added with scraper's ID
3. Later: duplicate check finds conflict
4. Developer adds mapping to scraper's product-map.json
5. Rebuild catalog

### Adding a New Product (After)
1. Scraper discovers new product
2. Lookup checks canonical registry
3. If found: use canonical ID
4. If not found: use original ID + log warning
5. Developer reviews warnings, adds to canonical registry if needed

---

## 6. Implementation Phases

### Phase 1: Foundation (This PR)
- [ ] Create `canonical-products.json` schema
- [ ] Create `canonical-lookup.ts` utility
- [ ] Create `export-canonical.ts` bootstrap script
- [ ] Generate initial registry from existing products

### Phase 2: Build Integration
- [ ] Update `build-catalog.ts` to use canonical lookup
- [ ] Add validation for unknown product IDs
- [ ] Keep per-scraper maps as fallback during transition

### Phase 3: Scraper Migration
- [ ] Update euro-stack scraper
- [ ] Update switching-software scraper
- [ ] Update cncf-landscape scraper
- [ ] Update cloud-service-map scraper

### Phase 4: Cleanup
- [ ] Remove per-scraper product-map.json files
- [ ] Update documentation
- [ ] Update SCRAPER-TEMPLATE.md

---

## 7. Open Questions

1. **Who adds new products to the registry?**
   - Option A: Scrapers auto-add (risks duplicates)
   - Option B: Manual review required (slower but cleaner)
   - Option C: Auto-add + periodic review

2. **What about category mappings?**
   - Keep per-scraper category maps? (different scrapers have different categories)
   - Create canonical-categories.json too?

3. **Backwards compatibility?**
   - Keep per-scraper maps during transition?
   - How long is transition period?

---

## 8. Success Criteria

- [ ] All product IDs in catalog exist in canonical registry
- [ ] Zero duplicates from ID normalization issues
- [ ] `npm run catalog:check-duplicates` shows only intentional variants
- [ ] New scrapers can easily lookup canonical IDs
- [ ] Clear workflow for adding new products

---

## 9. Risks

| Risk | Mitigation |
|------|------------|
| Large initial registry (3000+ products) | Start with known duplicates only, expand over time |
| Breaking existing scrapers | Keep per-scraper maps as fallback |
| Merge conflicts on canonical-products.json | Split by first letter? Or by source? |
| Performance (loading large registry) | Lazy load, cache in memory |

---

## 10. Decision Needed

Before implementing, please confirm:

1. **Scope of initial registry:**
   - A) All 3282 products (complete but large)
   - B) Only products with known aliases (smaller, focused)
   - C) Start empty, add as duplicates found

2. **Category handling:**
   - A) Keep per-scraper category maps (current)
   - B) Also create canonical-categories.json

3. **Transition approach:**
   - A) Big bang (migrate all scrapers at once)
   - B) Gradual (one scraper at a time, keep fallbacks)
