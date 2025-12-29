# Software Catalog Specification

**Version:** 2.0
**Date:** 2025-12-29
**Status:** Implementation Ready (Schema.org Aligned)

---

## 1. Overview

This specification defines a software catalog system for tracking software products, vendors, categories, risk assessments, and alternatives. The catalog uses **Schema.org vocabulary** for field naming and JSON-LD structure.

Design goals:

1. **Aggregate data from multiple sources** (euro-stack, AlternativeTo, G2, manual entry)
2. **Support digital sovereignty assessments** (NDSI framework)
3. **Map non-European software to European alternatives**
4. **Enable multi-dimensional categorization** (technical, business, platform taxonomies)
5. **Schema.org alignment** for interoperability and semantic web compatibility

---

## 2. Schema.org Alignment

All data files use [Schema.org](https://schema.org) vocabulary:

| Entity | Schema.org Type | Wrapper |
|--------|-----------------|---------|
| Products | `SoftwareApplication` | `ItemList` |
| Vendors | `Organization` | `ItemList` |
| Assessments | `Review` + `Rating` | `ItemList` |
| Alternatives | - | `ItemList` |
| Taxonomies | `DefinedTerm` | `DefinedTermSet` |

### JSON-LD Wrapper Structure

**Products, Vendors, Alternatives, Assessments:**
```json
{
  "@context": "https://schema.org",
  "@type": "ItemList",
  "itemListElement": [...]
}
```

**Taxonomies:**
```json
{
  "@context": "https://schema.org",
  "@type": "DefinedTermSet",
  "hasDefinedTerm": [...]
}
```

---

## 3. Data Model

### 3.1 Entity Relationship Diagram

```
┌─────────────────────┐
│  software-vendors   │
│─────────────────────│
│  identifier (PK)    │
│  name               │
│  addressCountry     │
│  url                │
│  dateModified       │
└─────────┬───────────┘
          │ 1
          │
          │ manufacturer (FK)
          │
          │ *
┌─────────▼───────────┐       ┌─────────────────────┐
│  software-products  │       │ software-alternatives│
│─────────────────────│       │─────────────────────│
│  identifier (PK)    │◄──────│  identifier (FK)    │
│  name               │       │  isSimilarTo[]      │──┐
│  description        │       │  sources[]          │  │
│  url                │       │  dateModified       │  │
│  manufacturer (FK)  │       └─────────────────────┘  │
│  applicationCategory│                                │
│  isOpenSource       │◄───────────────────────────────┘
│  self_hostable      │       (isSimilarTo references products)
│  data_portability   │
│  repository{}       │
│  sources[]          │
│  dateModified       │
└─────────┬───────────┘
          │ 1
          │
          │ itemReviewed (FK)
          │
          │ *
┌─────────▼───────────┐       ┌─────────────────────┐
│ software-assessments│       │  software-taxonomy  │
│─────────────────────│       │─────────────────────│
│  itemReviewed (FK)  │       │  termCode (PK)      │
│  framework          │       │  name               │
│  version            │       │  description        │
│  datePublished      │       │  icon               │
│  reviewRating{}     │       │  dateModified       │
│  riskLevel          │       └─────────────────────┘
│  scores{}           │       (3 files: technical, business, platforms)
│  negativeNotes[]    │
│  suggestedActions[] │
│  citation[]         │
│  dateModified       │
└─────────────────────┘
```

### 3.2 File Structure

```
catalog/
├── software-products.json           # All products (EU and non-EU)
├── software-vendors.json            # All vendors
├── software-alternatives.json       # Product → alternatives mapping
├── software-assessments.json        # Risk/sovereignty assessments
├── software-taxonomy-technical.json # Technical categories
├── software-taxonomy-business.json  # Business function categories
├── software-taxonomy-platforms.json # Platform categories
│
└── schema/
    ├── software-products.schema.json
    ├── software-vendors.schema.json
    ├── software-alternatives.schema.json
    ├── software-assessments.schema.json
    ├── software-taxonomy.schema.json
    └── framework.schema.json

output/
└── software-products-full.json      # Enriched output with vendors merged
```

---

## 4. Schemas

### 4.1 Products Schema

Uses Schema.org `SoftwareApplication` type.

```json
{
  "@context": "https://schema.org",
  "@type": "ItemList",
  "itemListElement": [
    {
      "@type": "SoftwareApplication",
      "identifier": "nextcloud",
      "name": "Nextcloud",
      "description": "Open source file sync and collaboration platform",
      "descriptionSource": {
        "sourceName": "euro-stack",
        "sourceUrl": "https://euro-stack.com/solutions/nextcloud",
        "license": "verify",
        "fetchedAt": "2025-12-23T09:48:42.289Z"
      },
      "url": "https://nextcloud.com",
      "manufacturer": "nextcloud",
      "applicationCategory": {
        "technical": ["collaboration", "cloud-storage"],
        "business": ["collaboration"]
      },
      "isOpenSource": true,
      "self_hostable": true,
      "data_portability": "full",
      "repository": {
        "url": "https://github.com/nextcloud/server"
      },
      "sources": [
        {
          "sourceName": "euro-stack",
          "sourceUrl": "https://euro-stack.com/solutions/nextcloud",
          "fetchedAt": "2025-12-23T09:48:42.289Z"
        }
      ],
      "dateModified": "2025-12-29"
    }
  ]
}
```

**Field Reference:**

| Field | Required | Schema.org | Description |
|-------|----------|------------|-------------|
| `@type` | Yes | SoftwareApplication | Type annotation |
| `identifier` | Yes | identifier | Unique ID (kebab-case) |
| `name` | Yes | name | Product name |
| `description` | Yes | description | Short description |
| `descriptionSource` | No | - | Attribution for description (sourceName, sourceUrl, license, fetchedAt) |
| `manufacturer` | Yes | manufacturer | Reference to vendor identifier |
| `isOpenSource` | Yes | - | Boolean |
| `dateModified` | Yes | dateModified | Date (YYYY-MM-DD) |
| `url` | No | url | Official website |
| `repository` | If open source | codeRepository | Repository info |
| `applicationCategory` | No | applicationCategory | Taxonomy assignments |
| `self_hostable` | No | - | Can be self-hosted |
| `data_portability` | No | - | none/partial/full |
| `sources` | No | - | Array of catalog sources where product was found |

### 4.2 Vendors Schema

Uses Schema.org `Organization` type.

```json
{
  "@context": "https://schema.org",
  "@type": "ItemList",
  "itemListElement": [
    {
      "@type": "Organization",
      "identifier": "nextcloud",
      "name": "Nextcloud GmbH",
      "addressCountry": "DE",
      "url": "https://nextcloud.com",
      "dateModified": "2025-12-29"
    }
  ]
}
```

**Field Reference:**

| Field | Required | Schema.org | Description |
|-------|----------|------------|-------------|
| `@type` | Yes | Organization | Type annotation |
| `identifier` | Yes | identifier | Unique vendor ID |
| `name` | Yes | name | Company name |
| `addressCountry` | Yes | addressCountry | ISO 3166-1 alpha-2 code |
| `url` | Yes | url | Company website |
| `dateModified` | Yes | dateModified | Date (YYYY-MM-DD) |

### 4.3 Alternatives Schema

```json
{
  "@context": "https://schema.org",
  "@type": "ItemList",
  "itemListElement": [
    {
      "identifier": "ms-teams",
      "isSimilarTo": ["whereby", "element", "mattermost", "pexip"],
      "sources": [
        {
          "sourceName": "euro-stack",
          "sourceUrl": "https://euro-stack.com/alternatives/microsoft-teams",
          "fetchedAt": "2025-12-23T09:48:43.750Z"
        }
      ],
      "dateModified": "2025-12-29"
    }
  ]
}
```

**Field Reference:**

| Field | Required | Schema.org | Description |
|-------|----------|------------|-------------|
| `identifier` | Yes | identifier | Product identifier |
| `isSimilarTo` | Yes | isSimilarTo | Alternative product IDs |
| `dateModified` | Yes | dateModified | Date (YYYY-MM-DD) |
| `sources` | No | - | Data sources |

### 4.4 Assessments Schema

Uses Schema.org `Review` and `Rating` types.

```json
{
  "@context": "https://schema.org",
  "@type": "ItemList",
  "itemListElement": [
    {
      "@type": "Review",
      "itemReviewed": "azure",
      "framework": "ndsi",
      "version": "1.0",
      "datePublished": "2025-12-19",
      "reviewRating": {
        "@type": "Rating",
        "ratingValue": 2.08,
        "bestRating": 3,
        "worstRating": 0
      },
      "riskLevel": 2,
      "scores": {
        "strategic": { "score": 3, "rationale": "US company" },
        "legal": { "score": 3, "rationale": "Subject to CLOUD Act" },
        "data": { "score": 1, "rationale": "Norway regions available" }
      },
      "negativeNotes": [
        "Subject to US CLOUD Act",
        "Strategic dependency on US provider"
      ],
      "suggestedActions": [
        {
          "title": "Use Norway regions",
          "description": "Configure for Norway East/West regions",
          "effort": "low",
          "impact": "medium"
        }
      ],
      "citation": [
        "https://azure.microsoft.com/en-us/explore/trusted-cloud/"
      ],
      "dateModified": "2025-12-29"
    }
  ]
}
```

**Field Reference:**

| Field | Required | Schema.org | Description |
|-------|----------|------------|-------------|
| `@type` | Yes | Review | Type annotation |
| `itemReviewed` | Yes | itemReviewed | Product identifier |
| `framework` | Yes | - | Framework ID (ndsi, eu-csf) |
| `version` | Yes | - | Framework version |
| `datePublished` | Yes | datePublished | Assessment date |
| `reviewRating` | Yes | reviewRating | Rating object |
| `riskLevel` | Yes | - | Integer risk level |
| `dateModified` | Yes | dateModified | Last updated |
| `scores` | No | - | Dimension scores |
| `negativeNotes` | No | negativeNotes | Key concerns |
| `suggestedActions` | No | potentialAction | Mitigations |
| `citation` | No | citation | Source URLs |

### 4.5 Taxonomy Schema

Uses Schema.org `DefinedTermSet` and `DefinedTerm` types.

```json
{
  "@context": "https://schema.org",
  "@type": "DefinedTermSet",
  "hasDefinedTerm": [
    {
      "@type": "DefinedTerm",
      "termCode": "collaboration",
      "name": "Collaboration",
      "description": "Software for team communication and information sharing",
      "icon": "files",
      "dateModified": "2025-12-29"
    }
  ]
}
```

**Field Reference:**

| Field | Required | Schema.org | Description |
|-------|----------|------------|-------------|
| `@type` | Yes | DefinedTerm | Type annotation |
| `termCode` | Yes | termCode | Unique ID (kebab-case) |
| `name` | Yes | name | Display name |
| `description` | Yes | description | Category description |
| `dateModified` | Yes | dateModified | Date (YYYY-MM-DD) |
| `icon` | No | - | Icon identifier |

---

## 5. Taxonomy Strategy

### 5.1 Multi-dimensional Taxonomy

Products can be categorized across multiple dimensions:

| Dimension | File | Purpose | Example Values |
|-----------|------|---------|----------------|
| `technical` | software-taxonomy-technical.json | What the software does | devops, crm, monitoring |
| `business` | software-taxonomy-business.json | Business function | sales, hr, finance |
| `platform` | software-taxonomy-platforms.json | Deployment platform | online, windows, linux |

### 5.2 Category Assignment

Categories are assigned in the `applicationCategory` field:

```json
{
  "identifier": "nextcloud",
  "applicationCategory": {
    "technical": ["collaboration", "cloud-storage"],
    "business": ["collaboration", "storage"]
  }
}
```

---

## 6. Alternatives System

### 6.1 Design

Alternatives are stored in a **separate file** (`software-alternatives.json`), enabling:

- Bidirectional queries
- Multiple data sources per relationship
- Clean separation of concerns

### 6.2 Bidirectional Relationships

The enriched output (`output/software-products-full.json`) includes:

- `isSimilarTo`: Products this can replace
- `isAlternativeFor`: Products that list this as alternative

```json
{
  "identifier": "pexip",
  "isSimilarTo": ["ms-teams", "zoom"],
  "isAlternativeFor": ["ms-teams", "zoom", "google-meet"]
}
```

### 6.3 Query Examples

```javascript
// "What are alternatives to MS Teams?"
const alts = alternatives.find(a => a.identifier === 'ms-teams');
// → { isSimilarTo: ["whereby", "element", ...] }

// "What is Whereby an alternative to?"
const altTo = alternatives.filter(a => a.isSimilarTo.includes('whereby'));
// → [{ identifier: "ms-teams" }, { identifier: "zoom" }, ...]
```

---

## 7. Enriched Output

The build process generates `output/software-products-full.json` with:

1. **Vendor details merged inline** as full `Organization` objects
2. **Bidirectional alternatives** calculated from alternatives file
3. **`sourceCount`** - number of catalogs the product appears in (popularity signal)
4. **`descriptionSource`** - attribution for description text
5. **Full Schema.org JSON-LD structure**

Example:
```json
{
  "@context": "https://schema.org",
  "@type": "ItemList",
  "itemListElement": [
    {
      "@type": "SoftwareApplication",
      "identifier": "pexip",
      "name": "Pexip",
      "description": "Norwegian video conferencing solution",
      "descriptionSource": {
        "sourceName": "euro-stack",
        "sourceUrl": "https://euro-stack.com/solutions/pexip",
        "license": "verify"
      },
      "isOpenSource": false,
      "sourceCount": 2,
      "dateModified": "2025-12-29",
      "manufacturer": {
        "@type": "Organization",
        "identifier": "pexip",
        "name": "Pexip Holding ASA",
        "url": "https://pexip.com",
        "address": {
          "@type": "PostalAddress",
          "addressCountry": "NO"
        }
      },
      "isSimilarTo": ["ms-teams", "zoom"],
      "isAlternativeFor": ["ms-teams", "zoom", "google-meet"],
      "sources": [
        { "sourceName": "euro-stack" },
        { "sourceName": "switching.software" }
      ]
    }
  ]
}
```

The `sourceCount` field indicates how many different catalogs list this product. Higher counts suggest more well-known/popular software.

---

## 8. ID Conventions

### 8.1 ID Format

- **Format:** kebab-case (lowercase, hyphens)
- **Pattern:** `[a-z0-9]+(-[a-z0-9]+)*`
- **Examples:** `ms-teams`, `nextcloud`, `aws-s3`

### 8.2 ID Mapping

Different sources may use different IDs. Mappings are defined in:
- `src/scrapers/euro-stack/euro-stack-product-map.json`

```json
{
  "microsoft-teams": "ms-teams",
  "microsoft-azure": "azure",
  "amazon-web-services-aws": "aws"
}
```

---

## 9. Validation

Validate all data files against schemas:

```bash
npm run catalog:validate
```

Expected output:
```
✓ software-products.json
✓ software-vendors.json
✓ software-assessments.json
✓ software-taxonomy-business.json
✓ software-taxonomy-technical.json
✓ software-taxonomy-platforms.json
✓ software-alternatives.json

Results: 7 passed, 0 failed
```

---

## 10. Current Statistics

| Metric | Count |
|--------|-------|
| Total products | 1,277 |
| Total vendors | 879 |
| Alternative mappings | 178 |
| Total alternative relationships | 1,889 |
| Open source products | 754 (59%) |
| Technical categories | 59 |
| Business categories | 9 |
| Platform categories | 10 |

---

## 11. Field Migration Reference

Schema.org alignment changed these field names:

### Products
| Old Field | New Field (Schema.org) |
|-----------|------------------------|
| `id` | `identifier` |
| `vendor_id` | `manufacturer` |
| `open_source` | `isOpenSource` |
| `updated_at` | `dateModified` |
| `taxonomies` | `applicationCategory` |

### Vendors
| Old Field | New Field (Schema.org) |
|-----------|------------------------|
| `id` | `identifier` |
| `country` | `addressCountry` |
| `website` | `url` |
| `updated_at` | `dateModified` |
| `country_name` | (removed) |

### Alternatives
| Old Field | New Field (Schema.org) |
|-----------|------------------------|
| `product_id` | `identifier` |
| `alternative_ids` | `isSimilarTo` |
| `updated_at` | `dateModified` |

### Assessments
| Old Field | New Field (Schema.org) |
|-----------|------------------------|
| `product_id` | `itemReviewed` |
| `date` | `datePublished` |
| `score` | `reviewRating.ratingValue` |
| `key_concerns` | `negativeNotes` |
| `mitigations` | `suggestedActions` |
| `sources` | `citation` |
| `updated_at` | `dateModified` |

### Taxonomies
| Old Field | New Field (Schema.org) |
|-----------|------------------------|
| `id` | `termCode` |
| `updated_at` | `dateModified` |
| Wrapper: `categories` | Wrapper: `hasDefinedTerm` |

---

## Appendix: Glossary

| Term | Definition |
|------|------------|
| Schema.org | Vocabulary for structured data on the web |
| JSON-LD | JSON for Linking Data - structured data format |
| identifier | Unique ID for an entity (Schema.org property) |
| manufacturer | Producer/creator of software (Schema.org property) |
| isSimilarTo | Relationship indicating alternatives (Schema.org property) |
| DefinedTermSet | Collection of defined terms (Schema.org type) |
| NDSI | Nasjonal Digital Suverenitet Index - sovereignty risk framework |
