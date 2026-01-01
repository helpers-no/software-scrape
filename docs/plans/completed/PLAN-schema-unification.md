# Schema Consistency Plan: Semantic Types with Unified Metadata

**Status:** Implemented
**Created:** 2025-12-30
**Updated:** 2025-12-30
**Decision:** Keep semantic types (`DefinedTermSet` vs `ItemList`), add consistent metadata to all files

---

## Summary

Preserve schema.org semantic correctness while adding consistent metadata:
1. **Keep `DefinedTermSet`** for taxonomies, tags, personas (semantically correct)
2. **Keep `ItemList`** for products, vendors, alternatives, assessments (semantically correct)
3. **Add `name` and `description`** to all files (both types support these)
4. **Add count property** using type-appropriate naming

---

## Schema.org Semantic Types

### Why Two Types?

| Type | Schema.org Definition | Our Usage |
|------|----------------------|-----------|
| `DefinedTermSet` | "A set of defined terms, e.g. categories, classification scheme, glossary" | Taxonomies, tags, personas |
| `ItemList` | "A list of items of any sort" | Products, vendors, alternatives, assessments |

Using the correct type enables:
- Better SEO and structured data recognition
- Proper linked data semantics
- Machine-readable classification schemes

---

## Current State

| File | `@type` | Semantically Correct | Has `name` | Has `description` | Has count |
|------|---------|---------------------|------------|-------------------|-----------|
| software-products.json | ItemList | ✅ | ❌ | ❌ | ❌ |
| software-alternatives.json | ItemList | ✅ | ❌ | ❌ | ❌ |
| software-vendors.json | ItemList | ✅ | ❌ | ❌ | ❌ |
| software-assessments.json | ItemList | ✅ | ❌ | ❌ | ❌ |
| software-taxonomy-technical.json | DefinedTermSet | ✅ | ❌ | ❌ | ❌ |
| software-taxonomy-business.json | DefinedTermSet | ✅ | ❌ | ❌ | ❌ |
| software-taxonomy-platforms.json | DefinedTermSet | ✅ | ❌ | ❌ | ❌ |
| software-taxonomy-developer.json | DefinedTermSet | ✅ | ❌ | ❌ | ❌ |
| software-tags.json | DefinedTermSet | ✅ | ✅ | ✅ | ❌ |
| software-personas.json | DefinedTermSet | ✅ | ✅ | ✅ | ❌ |

---

## Proposed Changes

### Target Structure: ItemList Files

```json
{
  "@context": "https://schema.org",
  "@type": "ItemList",
  "name": "Software Products",
  "description": "Catalog of open source and privacy-focused software products",
  "numberOfItems": 1847,
  "itemListElement": [...]
}
```

### Target Structure: DefinedTermSet Files

```json
{
  "@context": "https://schema.org",
  "@type": "DefinedTermSet",
  "name": "Technical Categories",
  "description": "Technical software categories for developers and IT operations",
  "hasDefinedTerm": [...]
}
```

### Count Property Decision

| Type | Schema.org Property | Notes |
|------|---------------------|-------|
| ItemList | `numberOfItems` | ✅ Standard schema.org property |
| DefinedTermSet | (none standard) | See options below |

**Options for DefinedTermSet count:**

1. **Skip count** - Only add to ItemList files (inconsistent but pure)
2. **Use `numberOfItems`** - Not strictly correct but widely understood
3. **Use custom property** - e.g., `termCount` (clear but non-standard)

**Recommendation:** Option 1 - Skip count for DefinedTermSet. The array length is trivially computable, and semantic purity matters more than this convenience.

---

## Files Requiring Changes

### 1. ItemList Files - Add Metadata (4 files)

| File | Changes |
|------|---------|
| catalog/software-products.json | Add `name`, `description`, `numberOfItems` |
| catalog/software-alternatives.json | Add `name`, `description`, `numberOfItems` |
| catalog/software-vendors.json | Add `name`, `description`, `numberOfItems` |
| catalog/software-assessments.json | Add `name`, `description`, `numberOfItems` |

### 2. DefinedTermSet Files - Add Metadata (4 files)

| File | Changes |
|------|---------|
| catalog/software-taxonomy-technical.json | Add `name`, `description` |
| catalog/software-taxonomy-business.json | Add `name`, `description` |
| catalog/software-taxonomy-platforms.json | Add `name`, `description` |
| catalog/software-taxonomy-developer.json | Add `name`, `description` |

### 3. DefinedTermSet Files - Already Have Metadata (2 files)

| File | Changes |
|------|---------|
| catalog/software-tags.json | No changes needed |
| catalog/software-personas.json | No changes needed |

### 4. Schema Files (2 files)

| File | Changes |
|------|---------|
| catalog/schemas/software-taxonomy.schema.json | Add `name` (required), `description` (optional) |
| catalog/schemas/software-products.schema.json | Add `name`, `description`, `numberOfItems` (all optional) |

### 5. Other Schema Files (3 files)

| File | Changes |
|------|---------|
| catalog/schemas/software-vendors.schema.json | Add `name`, `description`, `numberOfItems` |
| catalog/schemas/software-alternatives.schema.json | Add `name`, `description`, `numberOfItems` |
| catalog/schemas/software-assessments.schema.json | Add `name`, `description`, `numberOfItems` |

### 6. Source Code

| File | Changes |
|------|---------|
| src/catalog/build-catalog.ts | Add `name`, `description`, `numberOfItems` to output files |

### 7. Documentation (2 files)

| File | Sections to Update |
|------|-------------------|
| catalog/README.md | Update examples to show `name`, `description`, `numberOfItems` |
| docs/software-catalog-spec.md | Document metadata requirements |

---

## Migration Steps

### Phase 1: Schema Update

1. [ ] Update `catalog/schemas/software-taxonomy.schema.json`:
   - Add `name` (required string)
   - Add `description` (optional string)

2. [ ] Update `catalog/schemas/software-products.schema.json`:
   - Add `name` (optional string)
   - Add `description` (optional string)
   - Add `numberOfItems` (optional integer)

3. [ ] Apply same updates to other ItemList schemas

### Phase 2: Data Migration

4. [ ] Update ItemList files (products, vendors, alternatives, assessments):
   - Add `name`
   - Add `description`
   - Add `numberOfItems` = array length

5. [ ] Update DefinedTermSet files (taxonomies):
   - Add `name`
   - Add `description`

6. [ ] Verify with `npm run catalog:validate`

### Phase 3: Code Update

7. [ ] Update `src/catalog/build-catalog.ts`:
   - When writing ItemList files, include `name`, `description`, `numberOfItems`
   - When writing DefinedTermSet files, include `name`, `description`

8. [ ] Run `npm run catalog:build` to verify output

### Phase 4: Documentation Update

9. [ ] Update `catalog/README.md` with new metadata fields
10. [ ] Update `docs/software-catalog-spec.md` if needed

### Phase 5: Validation

11. [ ] Run full validation suite:
    ```bash
    npm run catalog:validate
    npm run catalog:build
    npm run catalog:validate
    ```

---

## Proposed Metadata Values

### ItemList Files

| File | name | description |
|------|------|-------------|
| software-products.json | "Software Products" | "Catalog of open source and privacy-focused software products" |
| software-vendors.json | "Software Vendors" | "Organizations that develop or maintain software products" |
| software-alternatives.json | "Software Alternatives" | "Mappings between proprietary software and open source alternatives" |
| software-assessments.json | "Software Assessments" | "Risk and sovereignty assessments for software products" |

### DefinedTermSet Files

| File | name | description |
|------|------|-------------|
| software-taxonomy-technical.json | "Technical Categories" | "Technical software categories for developers and IT operations" |
| software-taxonomy-business.json | "Business Categories" | "Business software categories for end users and professionals" |
| software-taxonomy-platforms.json | "Platform Categories" | "Operating systems and deployment platforms" |
| software-taxonomy-developer.json | "Developer Categories" | "Software categories for developers and DevOps" |
| software-tags.json | (keep existing) | (keep existing) |
| software-personas.json | (keep existing) | (keep existing) |

---

## Schema.org Compliance Summary

| Property | ItemList | DefinedTermSet | Standard? |
|----------|----------|----------------|-----------|
| `@type` | ItemList | DefinedTermSet | ✅ |
| `name` | ✅ | ✅ | ✅ (inherited from Thing) |
| `description` | ✅ | ✅ | ✅ (inherited from Thing) |
| `numberOfItems` | ✅ | ❌ (not added) | ✅ (ItemList only) |
| `itemListElement` | ✅ | - | ✅ |
| `hasDefinedTerm` | - | ✅ | ✅ |

References:
- https://schema.org/ItemList
- https://schema.org/DefinedTermSet

---

## Risks and Mitigations

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| Schema validation fails | Low | Medium | Test schema changes first |
| Build script doesn't add metadata | Low | Low | Update build script |
| Consumers expect `numberOfItems` on DefinedTermSet | Low | Low | Document the difference |

---

## Rollback Strategy

1. Git revert all changes
2. Re-run `npm run catalog:build`
3. Verify with `npm run catalog:validate`

---

## Approval

- [x] User approves keeping separate types (DefinedTermSet vs ItemList)
- [x] User approves skipping `numberOfItems` for DefinedTermSet files
- [x] User approves proposed metadata values

---

## Post-Migration Checklist

- [x] All 10 catalog files have `name` property
- [x] All 10 catalog files have `description` property
- [x] All 4 ItemList files have `numberOfItems` property
- [x] All 6 DefinedTermSet files keep `hasDefinedTerm` (unchanged)
- [x] Schema validation passes (10/10)
- [x] Build succeeds without errors
- [x] Documentation updated
