# Catalog

JSON Schema definitions and catalog data for the software catalog using **Schema.org vocabulary**. This is the **source of truth** that defines the canonical data structure for products, vendors, assessments, taxonomies, and frameworks.

**This folder is the output location for `npm run catalog:build`**, which merges normalized scraper data into the catalog files.

For the deliverable output consumed by Hugo/PWA, see `data/software/`. For the full folder structure explanation, see [docs/FOLDER-STRUCTURE.md](../docs/FOLDER-STRUCTURE.md).

## Structure

```
catalog/
├── schemas/                             # JSON Schema definitions
│   ├── software-products.schema.json    # Product definitions (SoftwareApplication)
│   ├── software-vendors.schema.json     # Vendor registry (Organization)
│   ├── software-assessments.schema.json # Risk/sovereignty assessments (Review)
│   ├── software-alternatives.schema.json # Alternative relationships
│   ├── software-taxonomy.schema.json    # Category taxonomies (DefinedTermSet)
│   ├── software-sources.schema.json     # Data source registry
│   ├── software-personas.schema.json    # Target personas
│   ├── canonical-products.schema.json   # ID alias mappings
│   └── framework.schema.json            # Assessment frameworks (EU-CSF, NDSI)
│
├── software-products.json               # Product catalog (~4,000 products)
├── software-vendors.json                # Vendor registry (~3,000 vendors)
├── software-assessments.json            # Risk/sovereignty assessments
├── software-alternatives.json           # Alternative relationships (~1,500 mappings)
├── software-taxonomy-business.json      # Business use categories
├── software-taxonomy-technical.json     # Technical categories
├── software-taxonomy-platforms.json     # Platform/OS categories
├── software-taxonomy-developer.json     # Developer tool categories
├── software-tags.json                   # Cross-cutting tags
├── software-personas.json               # Target personas
├── software-sources.json                # Data source registry
├── canonical-products.json              # ID alias mappings
│
├── validate.js                          # Validation script
├── package.json                         # Dependencies
└── README.md                            # This file
```

## Schema.org Alignment

All data files use [Schema.org](https://schema.org) vocabulary for field naming and JSON-LD wrapper structure.

### JSON-LD Wrapper

**Products, Vendors, Alternatives, Assessments (ItemList):**
```json
{
  "@context": "https://schema.org",
  "@type": "ItemList",
  "name": "Software Products",
  "description": "Catalog of open source and privacy-focused software products",
  "numberOfItems": 4087,
  "itemListElement": [...]
}
```

**Taxonomies, Tags, Personas (DefinedTermSet):**
```json
{
  "@context": "https://schema.org",
  "@type": "DefinedTermSet",
  "name": "Technical Categories",
  "description": "Technical software categories for developers and IT operations",
  "hasDefinedTerm": [...]
}
```

### Root Metadata Properties

All catalog files include these root-level metadata properties:

| Property | ItemList | DefinedTermSet | Description |
|----------|----------|----------------|-------------|
| `name` | Yes | Yes | Human-readable name for the collection |
| `description` | Yes | Yes | Description of what the collection contains |
| `numberOfItems` | Yes | No | Count of items (Schema.org standard for ItemList) |

## Validation

Before pushing data to the website, validate all data files against their schemas:

```bash
cd catalog
yarn install        # First time only
npm run validate
```

Expected output:
```
Validating data files against schemas...

✓ software-products.json
✓ software-vendors.json
✓ software-assessments.json
✓ software-taxonomy-business.json
✓ software-taxonomy-technical.json
✓ software-taxonomy-platforms.json
✓ software-alternatives.json

──────────────────────────────────────────────────
Results: 7 passed, 0 failed

All validations passed!
```

The script exits with code 1 on failure, making it suitable for CI/CD pipelines.

## Schema Overview

### Products (`software-products.schema.json`)

Uses Schema.org `SoftwareApplication` type.

| Field | Required | Schema.org | Description |
|-------|----------|------------|-------------|
| `@type` | Yes | SoftwareApplication | Type annotation |
| `identifier` | Yes | identifier | Unique identifier (kebab-case) |
| `name` | Yes | name | Product name |
| `description` | Yes | description | Short description |
| `descriptionSource` | No | - | Attribution for description (sourceName, sourceUrl, license, fetchedAt) |
| `manufacturer` | Yes | manufacturer | Reference to vendor identifier |
| `isOpenSource` | Yes | - | Boolean |
| `dateModified` | Yes | dateModified | Date (YYYY-MM-DD) |
| `url` | No | url | Official product website |
| `repository` | No | codeRepository | Repository info (url, stars, etc.) |
| `applicationCategory` | No | applicationCategory | Category assignments by taxonomy |
| `maturity` | No | - | Maturity level (1=experimental, 2=incubating, 3=stable) |
| `targetAudience` | No | - | Target job roles (developer, platform-engineer, etc.) |
| `tags` | No | - | Cross-cutting tags for filtering |
| `links` | No | - | Related links (blog, chat, documentation, video, statistics) |
| `selfHostable` | No | - | Can be self-hosted |
| `dataPortability` | No | - | none/partial/full |

### Vendors (`software-vendors.schema.json`)

Uses Schema.org `Organization` type.

| Field | Required | Schema.org | Description |
|-------|----------|------------|-------------|
| `@type` | Yes | Organization | Type annotation |
| `identifier` | Yes | identifier | Unique identifier |
| `name` | Yes | name | Company name |
| `addressCountry` | Yes | addressCountry | ISO country code |
| `url` | Yes | url | Company website URL |
| `dateModified` | Yes | dateModified | Date (YYYY-MM-DD) |
| `description` | No | description | Company description |

### Assessments (`software-assessments.schema.json`)

Uses Schema.org `Review` and `Rating` types.

| Field | Required | Schema.org | Description |
|-------|----------|------------|-------------|
| `@type` | Yes | Review | Type annotation |
| `itemReviewed` | Yes | itemReviewed | Reference to product identifier |
| `framework` | Yes | - | Framework ID (e.g., "ndsi", "eu-csf") |
| `version` | Yes | - | Framework version used |
| `datePublished` | Yes | datePublished | Assessment date |
| `reviewRating` | Yes | reviewRating | Rating object with ratingValue, bestRating, worstRating |
| `riskLevel` | Yes | - | Integer risk level |
| `dateModified` | Yes | dateModified | Date (YYYY-MM-DD) |
| `scores` | No | - | Individual dimension scores with rationales |
| `negativeNotes` | No | negativeNotes | Main sovereignty concerns |
| `suggestedActions` | No | potentialAction | Possible risk reduction actions |
| `citation` | No | citation | Source URLs for assessment |

### Alternatives (`software-alternatives.schema.json`)

| Field | Required | Schema.org | Description |
|-------|----------|------------|-------------|
| `identifier` | Yes | identifier | Reference to product identifier |
| `isSimilarTo` | Yes | isSimilarTo | Array of alternative product identifiers |
| `dateModified` | Yes | dateModified | Date (YYYY-MM-DD) |
| `sources` | No | - | Data sources for this relationship |

### Taxonomy (`software-taxonomy.schema.json`)

Uses Schema.org `DefinedTermSet` and `DefinedTerm` types.

| Field | Required | Schema.org | Description |
|-------|----------|------------|-------------|
| `@type` | Yes | DefinedTerm | Type annotation |
| `termCode` | Yes | termCode | Unique identifier (kebab-case) |
| `name` | Yes | name | Display name |
| `description` | Yes | description | Category description |
| `dateModified` | Yes | dateModified | Date (YYYY-MM-DD) |
| `icon` | No | - | Icon identifier |

### Framework (`framework.schema.json`)

Defines assessment frameworks with scoring scales, risk levels, and weighted dimensions.

| Field | Required | Description |
|-------|----------|-------------|
| `id` | Yes | Framework identifier |
| `name` | Yes | Full name |
| `version` | Yes | Version (e.g., "1.0", "1.2.1") |
| `description` | Yes | Framework purpose |
| `source` | Yes | Creating organization |
| `updated_at` | Yes | Date (YYYY-MM-DD) |
| `scoring` | Yes | Score scale and labels |
| `levels` | Yes | Risk level definitions |
| `dimensions` | Yes | Scored dimensions with weights |

## Enriched Output

The `npm run catalog:output` command generates `data/software/products.json` with:

- Vendor details merged inline (vendorName, vendorCountry, vendorUrl)
- Bidirectional alternatives: `isSimilarTo` (can replace) + `isAlternativeFor` (has alternatives)
- Risk assessment fields: `riskLevel`, `riskScore`, `assessmentMethod`
- Source attribution: `sourceCount`, `maxSourceTrustLevel`, `sourceAttribution[]`
- Full Schema.org JSON-LD structure

It also generates `data/software/products-lite.json` (minimal data for PWA filtering) and `data/software/taxonomies.json` (merged taxonomies with product counts).

Example enriched product:
```json
{
  "@type": "SoftwareApplication",
  "identifier": "nextcloud",
  "name": "Nextcloud",
  "description": "Open source, self-hosted file sync and collaboration platform",
  "descriptionSource": {
    "sourceName": "switching.software",
    "sourceUrl": "https://switching.software/replace/google-drive/",
    "license": "CC-BY-SA-4.0",
    "fetchedAt": "2025-01-15T10:30:00Z"
  },
  "isOpenSource": true,
  "sourceCount": 3,
  "dateModified": "2025-12-29",
  "manufacturer": {
    "@type": "Organization",
    "identifier": "nextcloud",
    "name": "Nextcloud GmbH",
    "url": "https://nextcloud.com",
    "address": {
      "@type": "PostalAddress",
      "addressCountry": "DE"
    }
  },
  "isSimilarTo": ["dropbox", "google-drive", "onedrive"],
  "isAlternativeFor": ["dropbox", "google-drive"],
  "sources": [
    { "sourceName": "euro-stack" },
    { "sourceName": "switching.software" },
    { "sourceName": "prism-break" }
  ]
}
```

## Dependencies

- [ajv](https://ajv.js.org/) - JSON Schema validator
- [ajv-formats](https://github.com/ajv-validator/ajv-formats) - Format validation (date, uri, etc.)
