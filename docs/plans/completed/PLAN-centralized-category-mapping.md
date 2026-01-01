# Implementation Plan: Centralized Category Mapping

> **Status: READY FOR IMPLEMENTATION** (2025-12-31)
>
> Major refactoring to centralize category mappings across all scrapers.
> All decisions made - see "Decisions" section.

## Problem Statement

Currently, each scraper has its own category mapping file:

| Scraper | Mapping File | Entries | Target Taxonomy |
|---------|--------------|---------|-----------------|
| euro-stack | `euro-stack-category-map.json` | 4 | technical |
| switching-software | `switching-software-category-map.json` | 75 | technical |
| cncf-landscape | `cncf-landscape-category-map.json` | 69 | developer |
| cloud-service-map | `cloud-service-map-category-map.json` | 31 | technical |
| openalternative | `openalternative-category-map.json` | 97 | technical |

**Total: 276 mappings across 5 files**

### Issues with Current Approach

1. **Duplication** - Same source category mapped differently across scrapers
2. **Inconsistency** - Different scrapers map to different taxonomies
3. **No multi-taxonomy support** - Each mapping targets only one taxonomy
4. **Maintenance burden** - Adding new scrapers requires creating new mapping files
5. **No publiccode handling** - No way to handle authoritative publiccode categories

---

## Requirements

### The Publiccode Authority Rule

1. **publiccode** taxonomy = authoritative (assigned by government sources ONLY)
2. Products WITH publiccode categories → ALSO map to technical/business/developer/platforms
3. Products WITHOUT publiccode categories → map to our taxonomies, but NEVER to publiccode

**Why?** publiccode.yml is an EU government standard. We cannot assign publiccode categories to software; only government sources (SILL, opencode.de, developers.italia.it) can do that.

### Data Flow

```
Government Sources (SILL, opencode.de)
    │
    │ has publiccode categories: ["content-management"]
    │
    ▼ publiccode-mappings.json
    │
    │ ALSO assigns: technical, business, developer, platforms
    ▼
Product.applicationCategory: {
  publiccode: ["content-management"],        ← preserved from source
  technical: ["content-management-system"],  ← derived via mapping
  business: ["content-management"]           ← derived via mapping
}


Non-Government Sources (euro-stack, openalternative, cncf)
    │
    │ has source category: "backend-as-a-service-baas"
    │
    ▼ canonical-categories.json
    │
    │ maps to: technical, business, developer, platforms (NEVER publiccode)
    ▼
Product.applicationCategory: {
  technical: ["baas"],
  business: ["cloud-services"]
}
// NO publiccode - not our place to assign
```

---

## Proposed Solution

### New Files

| File | Location | Purpose |
|------|----------|---------|
| `canonical-categories.json` | catalog/ | Source aliases → our taxonomies (not publiccode) |
| `publiccode-mappings.json` | catalog/ | publiccode categories → other taxonomies |
| `resolve-category.ts` | src/utils/ | Shared utility for category resolution |

### File Structures

#### 1. `catalog/canonical-categories.json`

Maps source category aliases to our taxonomies. **Never maps TO publiccode.**

```json
{
  "$schema": "./schemas/canonical-categories.schema.json",
  "$comment": "Maps source category aliases to our taxonomies. Never maps TO publiccode.",
  "categories": {
    "baas": {
      "name": "Backend as a Service",
      "mappings": {
        "technical": ["baas"],
        "business": ["cloud-services"]
      },
      "aliases": [
        "backend-as-a-service-baas",
        "backend-as-a-service",
        "baas-backend"
      ]
    },
    "cdn": {
      "name": "Content Delivery Network",
      "mappings": {
        "technical": ["cdn"],
        "business": ["infrastructure"]
      },
      "aliases": [
        "content-delivery-network",
        "content-delivery"
      ]
    },
    "cloud-storage": {
      "name": "Cloud Storage",
      "mappings": {
        "technical": ["cloud-storage"],
        "business": ["storage"]
      },
      "aliases": [
        "cloud-file-sync-share",
        "storage",
        "file-storage",
        "object-storage"
      ]
    }
  }
}
```

#### 2. `catalog/publiccode-mappings.json`

Maps publiccode categories to other taxonomies. Used when ingesting from government sources.

```json
{
  "$schema": "./schemas/publiccode-mappings.schema.json",
  "$comment": "Maps publiccode categories to other taxonomies. Used for government source ingestion.",
  "mappings": {
    "content-management": {
      "technical": ["content-management-system"],
      "business": ["content-management"],
      "developer": []
    },
    "document-management": {
      "technical": ["document-management"],
      "business": ["storage"],
      "developer": []
    },
    "collaboration": {
      "technical": ["collaboration"],
      "business": ["collaboration"],
      "developer": ["collaboration-tools"]
    },
    "it-security": {
      "technical": ["security"],
      "business": ["security"],
      "developer": ["security-tools"]
    },
    "digital-citizenship": {
      "technical": ["identity-and-access-management"],
      "business": ["government"],
      "developer": []
    }
  }
}
```

#### 3. `src/utils/resolve-category.ts`

Shared utility for all scrapers:

```typescript
interface CategoryResolution {
  technical?: string[];
  business?: string[];
  developer?: string[];
  platforms?: string[];
  publiccode?: string[];  // Only set for government sources
}

interface ResolveOptions {
  isPublicodeSource?: boolean;  // true for SILL, opencode.de
}

// Resolve a source category to our taxonomies
function resolveCategory(
  sourceCategory: string,
  options?: ResolveOptions
): CategoryResolution;

// Resolve publiccode categories to other taxonomies
function resolvePubliccodeCategories(
  publiccodeCategories: string[]
): CategoryResolution;
```

---

## Migration Plan

### Phase 1: Create Centralized Files

1. **Create `catalog/canonical-categories.json`**
   - Consolidate all 276 mappings from 5 scraper files
   - Deduplicate and normalize
   - Add multi-taxonomy mappings where appropriate

2. **Create `catalog/publiccode-mappings.json`**
   - Map all 106 publiccode categories to other taxonomies
   - Requires analysis of each publiccode category

3. **Create schemas**
   - `catalog/schemas/canonical-categories.schema.json`
   - `catalog/schemas/publiccode-mappings.schema.json`

4. **Create `src/utils/resolve-category.ts`**
   - Implement resolution logic
   - Handle alias lookup
   - Handle multi-taxonomy output

### Phase 2: Update Scrapers

Update each scraper to use the centralized utility:

| Scraper | Status | Re-scrape? | Notes |
|---------|--------|------------|-------|
| euro-stack | To update | No (raw cached) | Remove local category-map.json |
| switching-software | To update | No (raw cached) | Remove local category-map.json |
| cncf-landscape | To update | No (raw cached) | Remove local category-map.json |
| cloud-service-map | To update | No (raw cached) | Remove local category-map.json |
| openalternative | To update | No (raw cached) | Remove local category-map.json |
| alternativeto | To update | No | Not yet using categories |
| homepage-meta | **No change** | No | Metadata only, no categories |
| wikidata | **No change** | No | Enrichment only, no categories |

**Important:** Only the normalize step needs to re-run. Raw data is cached in `scraped/raw/`.
The 12+ hour wikidata scraper does NOT need to re-run - it's an enrichment scraper that doesn't use categories.

### Phase 3: Government Source Scrapers

When adding SILL, opencode.de, developers.italia.it scrapers:

1. Extract publiccode categories from source
2. Preserve in `applicationCategory.publiccode`
3. Use `publiccode-mappings.json` to derive other taxonomies

### Phase 4: Cleanup

1. Delete individual `*-category-map.json` files from scrapers
2. Update `src/scrapers/README.md`
3. Update `src/scrapers/SCRAPER-TEMPLATE.md`

---

## Detailed Tasks

### Phase 1: Foundation

- [ ] **1.1** Analyze and consolidate all 276 category mappings
- [ ] **1.2** Create `catalog/schemas/canonical-categories.schema.json`
- [ ] **1.3** Create `catalog/canonical-categories.json` with consolidated mappings
- [ ] **1.4** Create `catalog/schemas/publiccode-mappings.schema.json`
- [ ] **1.5** Create `catalog/publiccode-mappings.json` (map 106 publiccode categories)
- [ ] **1.6** Create `src/utils/resolve-category.ts` with unmapped tracking
- [ ] **1.7** Add tests for resolve-category utility
- [ ] **1.8** Update `catalog/validate.js` to validate new files
- [ ] **1.9** Add validation: check mapped categories exist in taxonomy files
- [ ] **1.10** Update `src/core/schema.ts` - change `categories` to `applicationCategory`
- [ ] **1.11** Update `catalog/schemas/software-products.schema.json` for multi-taxonomy
- [ ] **1.12** Update `data/software/schemas/products.schema.json` for multi-taxonomy

### Phase 2: Scraper Migration

- [ ] **2.1** Update `euro-stack/normalize.ts` to use centralized utility
- [ ] **2.2** Update `switching-software` scraper
- [ ] **2.3** Update `cncf-landscape` scraper
- [ ] **2.4** Update `cloud-service-map` scraper
- [ ] **2.5** Update `openalternative` scraper
- [ ] **2.6** Re-run all normalize steps (raw data cached, no re-scraping needed)
- [ ] **2.7** Review `unmapped-categories.json` and add missing mappings
- [ ] **2.8** Test all scrapers produce correct output
- [ ] **2.9** Delete old `*-category-map.json` files
- [ ] **2.10** Add `npm run catalog:unmapped` CLI helper

### Phase 3: Documentation

- [ ] **3.1** Update `src/scrapers/README.md`
- [ ] **3.2** Update `src/scrapers/SCRAPER-TEMPLATE.md`
- [ ] **3.3** Update `docs/FOLDER-STRUCTURE.md`
- [ ] **3.4** Create `catalog/README.md` section for category files

---

## Verification

```bash
# Validate new catalog files
npm run catalog:validate

# Test each scraper
npm run scrape:euro-stack
npm run scrape:switching-software
npm run scrape:cncf-landscape
npm run scrape:cloud-service-map
npm run scrape:openalternative

# Build and validate output
npm run catalog:build
npm run catalog:output
npm run data:validate
```

---

## Example: Before vs After

### Before (euro-stack/normalize.ts)

```typescript
// Local category map
const categoryMap: Record<string, string> = JSON.parse(
  fs.readFileSync(path.join(SCRAPER_DIR, 'euro-stack-category-map.json'), 'utf-8')
);

function mapCategory(euroStackCategory: string): string {
  return categoryMap[euroStackCategory] || euroStackCategory;
}

// Usage
const normalized: Software[] = solutions.map(solution => ({
  id: solution.slug,
  categories: solution.categories.map(mapCategory),  // string[]
  // ...
}));
```

### After (euro-stack/normalize.ts)

```typescript
import { resolveCategories } from '../../utils/resolve-category';

// Usage
const normalized: Software[] = solutions.map(solution => ({
  id: solution.slug,
  applicationCategory: resolveCategories(solution.categories),
  // Returns: { technical: [...], business: [...], ... }
}));
```

### After (sill/normalize.ts - future government scraper)

```typescript
import { resolveCategories, resolvePubliccodeCategories } from '../../utils/resolve-category';

// For government sources, preserve publiccode and derive others
const normalized: Software[] = solutions.map(solution => {
  const publiccodeCategories = solution.publiccode?.categories || [];
  const derived = resolvePubliccodeCategories(publiccodeCategories);

  return {
    id: solution.id,
    applicationCategory: {
      publiccode: publiccodeCategories,  // Preserved from source
      ...derived  // technical, business, developer, platforms
    }
  };
});
```

---

## Decisions Made

### Schema Change for Multi-Taxonomy applicationCategory

**Decision:** YES - update schema to support multi-taxonomy structure.

**Current schema:**
```typescript
interface Software {
  categories: string[];  // Flat array
}
```

**New schema:**
```typescript
interface Software {
  applicationCategory: {
    technical?: string[];
    business?: string[];
    developer?: string[];
    platforms?: string[];
    publiccode?: string[];  // Only for government sources
  };
}
```

**Files to update:**
- `src/core/schema.ts` - TypeScript interface
- `catalog/schemas/software-products.schema.json` - JSON Schema
- `data/software/schemas/products.schema.json` - Output schema

---

## Decisions

1. ~~**Fallback behavior?**~~ → See "Unmapped Category Discovery" below

2. **Validation strictness:** Validate at build time
   - `npm run catalog:validate` checks that mapped category IDs exist in taxonomy files
   - Catches typos early before they propagate

3. **Rollout strategy:** All at once
   - Single PR, clean cut
   - Changes are mechanical and testable
   - Avoids temporary inconsistency between scrapers

---

## Unmapped Category Discovery

**Decision:** Skip unmapped categories but collect them in a report file for review.

### Report File

**Location:** `scraped/normalized/unmapped-categories.json`

```json
{
  "generatedAt": "2025-12-31T15:30:00Z",
  "summary": {
    "totalUnmapped": 12,
    "bySource": {
      "openalternative": 8,
      "euro-stack": 2,
      "cncf-landscape": 2
    }
  },
  "unmapped": [
    {
      "category": "ai-voice-cloning",
      "source": "openalternative",
      "productCount": 15,
      "exampleProducts": ["elevenlabs", "resemble-ai", "coqui"]
    },
    {
      "category": "quantum-computing",
      "source": "cncf-landscape",
      "productCount": 3,
      "exampleProducts": ["cirq", "qiskit"]
    }
  ]
}
```

### Workflow

```
npm run scrape:openalternative
    │
    ▼
Normalize runs, encounters "ai-voice-cloning" (no mapping)
    │
    ├─► Product gets NO category for this (skipped)
    └─► Added to unmapped-categories.json

    ▼
Developer reviews unmapped-categories.json
    │
    ├─► Option A: Add alias to existing category
    │   canonical-categories.json: "automation" → aliases: ["ai-voice-cloning"]
    │
    └─► Option B: Create new category in taxonomy
        software-taxonomy-technical.json: add "voice-synthesis"
        canonical-categories.json: add "voice-synthesis" with alias
```

### CLI Helper

```bash
npm run catalog:unmapped

# Output:
# Unmapped Categories Report
# ─────────────────────────────
# openalternative (8 unmapped):
#   ai-voice-cloning (15 products) → ?
#   ai-image-generation (12 products) → ?
#
# To fix: Add aliases to catalog/canonical-categories.json
```

### Build Behavior

- Normalize: Skip unmapped, add to report
- Build: Warn if unmapped > 0, but don't fail
- Validate: Check report exists and is reviewed periodically

---

## Dependencies

- Requires `software-taxonomy-publiccode.json` (completed 2025-12-31)
- Requires dynamic taxonomy discovery (completed 2025-12-31)

---

## Risks

| Risk | Mitigation |
|------|------------|
| Category mappings have errors | Thorough review of consolidated mappings |
| Breaking existing scraped data | Run all scrapers and compare output |
| Missing publiccode mappings | Start with subset, add as government scrapers are built |

---

## Success Criteria

1. All 5 existing scrapers use centralized utility
2. No individual `*-category-map.json` files in scraper directories
3. Products have multi-taxonomy `applicationCategory` structure
4. Government source scrapers can preserve publiccode categories
5. Validation passes for all catalog and output files
