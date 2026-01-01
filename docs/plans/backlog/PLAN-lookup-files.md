# Implementation Plan: Lookup Files for Hugo

> **Status: IN PROGRESS** (2025-12-31)
>
> Phase 1 decision made: Added publiccode.yml as 5th taxonomy with dynamic discovery.

## Discovery

### What Already Exists

| File | Location | Purpose | Format |
|------|----------|---------|--------|
| `software-sources.json` | catalog/ → data/software/sources.json | Data sources with trustLevel (1-5), trustLabel | ItemList |
| `software-personas.json` | catalog/ → data/software/personas.json | User personas with filterCriteria | DefinedTermSet |
| `software-tags.json` | catalog/ → data/software/tags.json | 34 tags grouped by inDefinedTermSet | DefinedTermSet |
| `software-taxonomy-*.json` (4) | catalog/ → data/software/taxonomies.json | 129 categories across 4 taxonomies | DefinedTermSet (merged) |

### Trust Levels (Currently Embedded in sources.json)

```
5: government-vetted  (SILL, OpenCode.de, developers-italia)
4: foundation-backed  (CNCF, Linux Foundation projects)
3: expert-curated     (Euro Stack, switching.software, Privacy Guides)
2: community-curated  (awesome-selfhosted)
1: aggregator         (minimal curation)
```

These values are **used** in sources.json but **not defined** as a standalone lookup.

### Tags Already Cover Some Lookups

The `tags.json` file already defines:
- **Compliance**: gdpr-compliant, hipaa-compliant, soc2, iso27001
- **Sovereignty**: eu-based, eu-hosted, data-residency
- **Deployment**: self-hosted, saas, docker, kubernetes, helm
- **Maturity**: cncf-graduated, cncf-incubating, cncf-sandbox

### Product Schema Fields

```json
{
  "maturity": { "level": 1|2|3, "source": {...} },
  "dataPortability": "none" | "partial" | "full",
  "selfHostable": boolean,
  "isOpenSource": boolean
}
```

### What's Missing

| Proposed Lookup | Status | Gap Analysis |
|-----------------|--------|--------------|
| `trust-levels.json` | NEEDED | Values exist but no standalone definition with descriptions, colors, icons |
| `vendor-lockin-levels.json` | NEW | Not in current schema - would need schema change to use |
| `data-residency.json` | PARTIAL | Tags cover "eu-hosted", "data-residency" but no formal options |
| `compliance-standards.json` | PARTIAL | Tags exist but lack URLs, details, relevantFor |
| `development-status.json` | NEW | We have maturity (1-3) but not publiccode.yml aligned |
| `maintenance-types.json` | NEW | Not in current schema |
| `software-types.json` | NEW | Not in current schema |
| `categories.json` | EXISTS | Already have taxonomies.json with 129 categories |

---

## Recommendation

### Phase 1: Essential Lookups (Immediate Value)

Create lookups for values **already in use** but lacking formal definitions:

1. **trust-levels.json** - Define the 1-5 scale with descriptions, colors, icons
2. **data-portability-levels.json** - Define none/partial/full (already in schema)
3. **maturity-levels.json** - Define 1/2/3 with labels (already in schema)

### Phase 2: Enhanced Metadata (Future)

Expand existing tags into richer lookups:

4. **compliance-standards.json** - Expand tags with URLs, official names, relevantFor

### Phase 3: New Concepts (Requires Schema Changes)

These would require adding new fields to software-products.schema.json:

5. **vendor-lockin-levels.json** - New field: vendorLockinLevel
6. **development-status.json** - Replace maturity.level with publiccode.yml values
7. **maintenance-types.json** - New field: maintenanceType
8. **software-types.json** - New field: softwareType

---

## Architecture Decision

### Where Should Lookups Live?

Following established FOLDER-STRUCTURE.md pattern:

```
catalog/                          # Source of truth (editable)
├── software-trust-levels.json    # NEW: trust level definitions
├── software-portability.json     # NEW: data portability levels
├── software-maturity.json        # NEW: maturity level definitions
└── ...existing files...

data/software/                    # Deliverable (auto-generated)
├── trust-levels.json             # Copy of above
├── portability.json              # Copy of above
├── maturity.json                 # Copy of above
└── ...existing files...
```

**Why not data/software/lookups/?**
- Consistent with existing pattern (tags.json, personas.json, sources.json)
- No nested folders in delivery
- Simpler for Hugo to consume

**Alternative: Use existing files**
- Trust levels could be extracted from sources.json by Hugo
- But standalone lookup is cleaner for validation and display

---

## Proposed Implementation

### Files to Create (Phase 1)

| Catalog File | Output File | Purpose |
|--------------|-------------|---------|
| `catalog/software-trust-levels.json` | `data/software/trust-levels.json` | Source trust 1-5 |
| `catalog/software-portability.json` | `data/software/portability.json` | Data portability levels |
| `catalog/software-maturity.json` | `data/software/maturity.json` | Project maturity levels |

### Files Already Adequate

| Existing File | Coverage |
|---------------|----------|
| `tags.json` | Compliance tags (gdpr, soc2, etc.) |
| `taxonomies.json` | Software categories (129 categories) |
| `personas.json` | User personas |
| `sources.json` | Data sources |

---

## Questions for Approval

1. **Scope**: Start with Phase 1 (3 essential lookups) or include Phase 2?

2. **Location**: Flat in `data/software/` (recommended) or nested in `data/software/lookups/`?

3. **Naming**: `software-trust-levels.json` in catalog, `trust-levels.json` in output?

4. **Schema Changes**: Should we add new fields (vendorLockinLevel, etc.) to product schema?

---

## Phase 1 Implementation

**Status:** Awaiting Approval

### Tasks

- [ ] **1.1** Create `catalog/software-trust-levels.json` with DefinedTermSet pattern
- [ ] **1.2** Create `catalog/software-portability.json` for none/partial/full
- [ ] **1.3** Create `catalog/software-maturity.json` for 1/2/3 levels
- [ ] **1.4** Add schema files for new lookups in `catalog/schemas/`
- [ ] **1.5** Update `build-output.ts` to copy new files to `data/software/`
- [ ] **1.6** Update validation scripts
- [ ] **1.7** Document in FOLDER-STRUCTURE.md

### Verification

```bash
npm run catalog:validate   # All schemas pass
npm run catalog:output     # Files copied to data/software/
npm run data:validate      # Output validates
```

---

## File Structure After Phase 1

```
catalog/
├── software-trust-levels.json     # NEW
├── software-portability.json      # NEW
├── software-maturity.json         # NEW
├── software-tags.json             # existing
├── software-personas.json         # existing
├── software-sources.json          # existing
└── ...

data/software/
├── trust-levels.json              # NEW (copied)
├── portability.json               # NEW (copied)
├── maturity.json                  # NEW (copied)
├── tags.json                      # existing
├── personas.json                  # existing
├── sources.json                   # existing
└── ...
```

---

## Implemented: publiccode.yml Taxonomy (2025-12-31)

### Decision

Added publiccode.yml as a 5th taxonomy with dynamic taxonomy discovery, enabling future taxonomies to be added without code changes.

### Why publiccode.yml?

- EU government catalogues (SILL, opencode.de, developers.italia.it) use publiccode.yml
- Enables ingestion of government-vetted software with their original categories
- 106 categories covering government software use cases
- Interoperability with EU ecosystem

### Changes Made

1. **Created `catalog/software-taxonomy-publiccode.json`**
   - 106 categories from publiccode.yml v0.5.0 standard
   - Includes government-specific: procurement, digital-citizenship, whistleblowing, etc.

2. **Dynamic Taxonomy Discovery in `build-output.ts`**
   ```typescript
   function discoverTaxonomyFiles(): Record<string, string> {
     const files = fs.readdirSync(CATALOG_DIR);
     return files
       .filter(f => f.match(/^software-taxonomy-(.+)\.json$/))
       .reduce((acc, f) => {
         const name = f.match(/^software-taxonomy-(.+)\.json$/)[1];
         acc[name] = path.join(CATALOG_DIR, f);
         return acc;
       }, {});
   }
   ```

3. **Dynamic Validation in `catalog/validate.js`**
   - Discovers all `software-taxonomy-*.json` files automatically
   - New taxonomies validated without code changes

### Verification

```bash
npm run catalog:validate
# Results: 12 passed (was 11), includes publiccode taxonomy

npm run catalog:output
# Discovered 5 taxonomies: business, developer, platforms, publiccode, technical
# publiccode: 106 categories
```

### Adding New Taxonomies

To add a new taxonomy in the future:

1. Create `catalog/software-taxonomy-{name}.json` following DefinedTermSet schema
2. Run `npm run catalog:validate` - automatically validated
3. Run `npm run catalog:output` - automatically included in `taxonomies.json`

No code changes required.

### Category Comparison Analysis

See detailed analysis: `terchris/analysis/category-comparison.md`

| Taxonomy | Categories | Purpose |
|----------|------------|---------|
| technical | 59 | Cloud, DevOps, infrastructure |
| developer | 51 | Granular dev tool categories with hierarchy |
| business | 9 | High-level business functions |
| platforms | 10 | Operating systems and deployment targets |
| publiccode | 106 | Government software categories (EU standard) |

---

## Next Steps

1. Create lookup files for existing product fields:
   - `software-trust-levels.json` - Define 1-5 scale
   - `software-portability.json` - Define none/partial/full
   - `software-maturity.json` - Define 1/2/3 levels

2. When adding government scrapers (SILL, opencode.de):
   - Map their categories to `publiccode` taxonomy
   - Products will have `applicationCategory.publiccode: ["content-management", ...]`
