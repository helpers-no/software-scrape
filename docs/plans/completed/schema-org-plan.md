# Schema.org Field Alignment Plan

This document outlines the plan for aligning our catalog field names with [Schema.org](https://schema.org) vocabulary.

## Architecture Overview

```
Scraping                    Normalizing                 Building                    Output
─────────────────────────────────────────────────────────────────────────────────────────────
euro-stack/index.ts    →    normalize.ts           →    build-catalog.ts       →    catalog/*.json
euro-stack/types.ts         (EuroStackProduct)          (CatalogProduct)            (JSON files)
                                                        (CatalogVendor)
                                                        (CatalogAlternative)
                                                        (EnrichedProduct)       →    output/*.json
```

**Key insight:** The JSON files are generated output. Changes must be made in:
1. Type definitions (interfaces)
2. Transformation functions
3. Field assignments in the build script

---

## Files to Modify

### Primary: `src/catalog/build-catalog.ts`

This is where catalog types are defined and JSON is generated.

**Interfaces to update:**
- `CatalogProduct` (lines ~77-103)
- `CatalogVendor` (lines ~105-114)
- `CatalogAlternative` (lines ~116-125)
- `CatalogCategory` (lines ~127-132)
- `EnrichedProduct` (lines ~134-166)

**Functions to update:**
- `transformProduct()` - writes product fields
- `generateVendor()` - writes vendor fields
- `transformAlternative()` - writes alternative fields
- `transformCategory()` - writes category fields
- Build section for enriched output

### Secondary: `src/core/schema.ts`

Shared types used by scrapers. May need alignment:
- `Software` interface
- `SourceProvenance` interface
- `SoftwareJsonSchema` validation schema

### Tertiary: `src/scrapers/euro-stack/normalize.ts`

Normalizes scraped data before catalog build. Field names here flow into build.

---

## Phase 1: Simple Renames

### CatalogProduct Interface

```typescript
// BEFORE
interface CatalogProduct {
  id: string;
  vendor_id: string;
  open_source: boolean;
  updated_at: string;
  // ...
}

// AFTER
interface CatalogProduct {
  identifier: string;        // was: id
  manufacturer: string;      // was: vendor_id
  isOpenSource: boolean;     // was: open_source
  dateModified: string;      // was: updated_at
  // ...
}
```

### CatalogVendor Interface

```typescript
// BEFORE
interface CatalogVendor {
  id: string;
  website: string;
  country: string;
  country_name: string;
  updated_at: string;
}

// AFTER
interface CatalogVendor {
  identifier: string;        // was: id
  url: string;               // was: website
  addressCountry: string;    // was: country
  // country_name: REMOVED (derive at display time)
  dateModified: string;      // was: updated_at
}
```

### CatalogAlternative Interface

```typescript
// BEFORE
interface CatalogAlternative {
  product_id: string;
  alternative_ids: string[];
  updated_at: string;
}

// AFTER
interface CatalogAlternative {
  identifier: string;        // was: product_id
  isSimilarTo: string[];     // was: alternative_ids
  dateModified: string;      // was: updated_at
}
```

### CatalogCategory Interface

```typescript
// BEFORE
interface CatalogCategory {
  id: string;
  updated_at: string;
}

// AFTER
interface CatalogCategory {
  termCode: string;          // was: id
  dateModified: string;      // was: updated_at
}
```

---

## Phase 2: Update Transformation Functions

### transformProduct() changes

```typescript
// BEFORE
function transformProduct(euroProduct: EuroStackProduct): CatalogProduct {
  return {
    id: euroProduct.id,
    vendor_id: vendorId,
    open_source: openSource,
    updated_at: TODAY,
  };
}

// AFTER
function transformProduct(euroProduct: EuroStackProduct): CatalogProduct {
  return {
    identifier: euroProduct.id,
    manufacturer: vendorId,
    isOpenSource: openSource,
    dateModified: TODAY,
  };
}
```

### generateVendor() changes

```typescript
// BEFORE
function generateVendor(product: EuroStackProduct): CatalogVendor {
  return {
    id: vendorId,
    website: generateVendorWebsite(vendorId, product.homepage),
    country: countryCode,
    country_name: COUNTRY_NAMES[countryCode],
    updated_at: TODAY,
  };
}

// AFTER
function generateVendor(product: EuroStackProduct): CatalogVendor {
  return {
    identifier: vendorId,
    url: generateVendorWebsite(vendorId, product.homepage),
    addressCountry: countryCode,
    // country_name removed
    dateModified: TODAY,
  };
}
```

### transformAlternative() changes

```typescript
// BEFORE
function transformAlternative(euroAlt: EuroStackAlternative): CatalogAlternative {
  return {
    product_id: mapProductId(euroAlt.id),
    alternative_ids: euroAlt.solutions.map(mapProductId),
    updated_at: TODAY,
  };
}

// AFTER
function transformAlternative(euroAlt: EuroStackAlternative): CatalogAlternative {
  return {
    identifier: mapProductId(euroAlt.id),
    isSimilarTo: euroAlt.solutions.map(mapProductId),
    dateModified: TODAY,
  };
}
```

---

## Phase 3: Update Map Keys and Lookups

Several places use the old field names as map keys:

```typescript
// BEFORE
productMap.set(product.id, product);
vendorMap.get(product.vendor_id);
alternativeMap.set(alt.product_id, alt);

// AFTER
productMap.set(product.identifier, product);
vendorMap.get(product.manufacturer);
alternativeMap.set(alt.identifier, alt);
```

---

## Phase 4: Update JSON Output Structure

All JSON files will use Schema.org `ItemList` wrapper:

```typescript
// BEFORE
{ "products": [...] }
{ "vendors": [...] }
{ "alternatives": [...] }
{ "categories": [...] }

// AFTER
{
  "@context": "https://schema.org",
  "@type": "ItemList",
  "itemListElement": [...]
}
```

**File-specific types:**

| File | @type for items |
|------|-----------------|
| `software-products.json` | `SoftwareApplication` |
| `software-vendors.json` | `Organization` |
| `software-alternatives.json` | _(custom, no @type)_ |
| `software-taxonomy-*.json` | `DefinedTerm` |
| `software-assessments.json` | `Review` |

**Code changes required:**

```typescript
// BEFORE - Reading
const data = JSON.parse(fs.readFileSync(file, 'utf-8'));
const products = data.products;

// AFTER - Reading
const data = JSON.parse(fs.readFileSync(file, 'utf-8'));
const products = data.itemListElement;

// BEFORE - Writing
fs.writeFileSync(file, JSON.stringify({ products: finalProducts }, null, 2));

// AFTER - Writing
fs.writeFileSync(file, JSON.stringify({
  '@context': 'https://schema.org',
  '@type': 'ItemList',
  itemListElement: finalProducts,
}, null, 2));
```

---

## Implementation Checklist

### Step 1: Update Interfaces ✅ DONE
- [x] `CatalogProduct` - rename fields
- [x] `CatalogVendor` - rename fields, remove `country_name`
- [x] `CatalogAlternative` - rename fields
- [x] `CatalogCategory` - rename fields
- [x] `EnrichedProduct` - updated `updated_at` → `dateModified`

### Step 2: Update Transformation Functions ✅ DONE
- [x] `transformProduct()` - use new field names
- [x] `generateVendor()` - use new field names
- [x] `transformAlternative()` - use new field names
- [x] `transformCategory()` - use new field names
- [x] `createNonEuProduct()` - use new field names

### Step 3: Update Build Logic ✅ DONE
- [x] Product map operations (set/get by `identifier`)
- [x] Vendor map operations (set/get by `identifier`)
- [x] Alternative map operations (set/get by `identifier`)
- [x] Category map operations (set/get by `termCode`)
- [x] Vendor lookup in enriched output (by `manufacturer`)

### Step 4: Update Merge Logic ✅ DONE
- [x] Existing product merge (uses `id` → `identifier`)
- [x] Existing vendor merge (uses `id` → `identifier`)
- [x] Existing alternative merge (uses `product_id` → `identifier`)

### Step 5: Update JSON Wrapper ✅ DONE
- [x] Read operations: `data.products` → `data.itemListElement`
- [x] Read operations: `data.vendors` → `data.itemListElement`
- [x] Read operations: `data.alternatives` → `data.itemListElement`
- [x] Read operations: `data.categories` → `data.hasDefinedTerm`
- [x] Write operations: Add `@context`, `@type`, use `itemListElement`

### Step 6: Update Console Output ✅ DONE
- [x] Summary statistics use correct field names (`isOpenSource`, `isSimilarTo`)

### Step 7: Update core/schema.ts (Optional) - SKIPPED
- [ ] `Software` interface field names (not used by build)
- [ ] `SoftwareJsonSchema` validation schema (not used by build)

### Step 8: Test ✅ DONE
- [x] Run `npm run catalog:build`
- [x] Verify JSON output has correct field names
- [x] Verify build can read new format on second run
- [ ] Verify JSON-LD structure with Schema.org validator (optional)

---

## Migration Strategy

**Option A: Big Bang**
- Change all field names at once
- Regenerate all JSON files
- Simple but requires coordinated update

**Option B: Gradual with Aliases**
- Add new field names alongside old ones
- Deprecate old names over time
- More complex but safer

**Recommendation:** Option A - the JSON files are generated, so we can regenerate them all at once. No external consumers to worry about.

---

## Field Mapping Summary

| File | Current | Schema.org |
|------|---------|------------|
| products | `id` | `identifier` |
| products | `vendor_id` | `manufacturer` |
| products | `open_source` | `isOpenSource` |
| products | `updated_at` | `dateModified` |
| vendors | `id` | `identifier` |
| vendors | `website` | `url` |
| vendors | `country` | `addressCountry` |
| vendors | `country_name` | _(remove)_ |
| vendors | `updated_at` | `dateModified` |
| alternatives | `product_id` | `identifier` |
| alternatives | `alternative_ids` | `isSimilarTo` |
| alternatives | `updated_at` | `dateModified` |
| categories | `id` | `termCode` |
| categories | `updated_at` | `dateModified` |

---

## References

- [Schema.org SoftwareApplication](https://schema.org/SoftwareApplication)
- [Schema.org Organization](https://schema.org/Organization)
- [Schema.org DefinedTerm](https://schema.org/DefinedTerm)
- [Schema.org Review](https://schema.org/Review)
- [Schema.org Rating](https://schema.org/Rating)
