# Software Catalog Specification

**Version:** 1.0  
**Date:** 2025-12-25  
**Status:** Implementation Ready

---

## 1. Overview

This specification defines a software catalog system for tracking software products, vendors, categories, risk assessments, and alternatives. The catalog is designed to:

1. **Aggregate data from multiple sources** (euro-stack, AlternativeTo, G2, manual entry)
2. **Support digital sovereignty assessments** (NDSI framework)
3. **Map non-European software to European alternatives**
4. **Enable multi-dimensional categorization** (technical, business, platform taxonomies)

---

## 2. Data Model

### 2.1 Entity Relationship Diagram

```
┌─────────────────────┐
│  software-vendors   │
│─────────────────────│
│  id (PK)            │
│  name               │
│  country            │
│  country_name       │
│  website            │
│  updated_at         │
└─────────┬───────────┘
          │ 1
          │
          │ vendor_id (FK)
          │
          │ *
┌─────────▼───────────┐       ┌─────────────────────┐
│  software-products  │       │ software-alternatives│
│─────────────────────│       │─────────────────────│
│  id (PK)            │◄──────│  product_id (FK)    │
│  name               │       │  alternative_ids[]  │──┐
│  description        │       │  sources[]          │  │
│  url                │       │  updated_at         │  │
│  vendor_id (FK)     │       └─────────────────────┘  │
│  taxonomies{}       │                                │
│  open_source        │◄───────────────────────────────┘
│  self_hostable      │       (alternative_ids reference products)
│  data_portability   │
│  repository{}       │
│  sources[]          │
│  source_categories{}│
│  updated_at         │
└─────────┬───────────┘
          │ 1
          │
          │ product_id (FK)
          │
          │ *
┌─────────▼───────────┐       ┌─────────────────────┐
│ software-assessments│       │  software-taxonomy  │
│─────────────────────│       │─────────────────────│
│  product_id (FK)    │       │  id (PK)            │
│  framework          │       │  name               │
│  version            │       │  description        │
│  date               │       │  icon               │
│  score              │       │  updated_at         │
│  risk_level         │       └─────────────────────┘
│  scores{}           │       (3 files: technical, business, platforms)
│  key_concerns[]     │
│  mitigations[]      │
│  sources[]          │
│  updated_at         │
└─────────────────────┘
```

### 2.2 File Structure

```
catalog/
├── software-products.json           # All products (EU and non-EU)
├── software-products_schema.json
├── software-vendors.json            # All vendors
├── software-vendors_schema.json
├── software-alternatives.json       # Product → alternatives mapping
├── software-alternatives_schema.json
├── software-assessments.json        # Risk/sovereignty assessments
├── software-assessments_schema.json
├── software-taxonomy-technical.json # Technical categories
├── software-taxonomy-business.json  # Business function categories
├── software-taxonomy-platforms.json # Deployment model categories
├── software-taxonomy_schema.json
└── framework_schema.json            # Assessment framework definitions
```

---

## 3. Schemas

### 3.1 software-products_schema.json

```json
{
  "$schema": "http://json-schema.org/draft-07/schema#",
  "title": "Software Products",
  "description": "Schema for software product definitions",
  "type": "object",
  "properties": {
    "products": {
      "type": "array",
      "items": {
        "type": "object",
        "properties": {
          "id": {
            "type": "string",
            "description": "Unique identifier (kebab-case)"
          },
          "name": {
            "type": "string",
            "description": "Product name"
          },
          "description": {
            "type": "string",
            "description": "Short product description"
          },
          "url": {
            "type": "string",
            "format": "uri",
            "description": "Official product website URL"
          },
          "repository": {
            "type": "object",
            "properties": {
              "url": {
                "type": "string",
                "format": "uri",
                "description": "Repository web URL"
              },
              "stars": {
                "type": "integer",
                "minimum": 0
              },
              "created_at": {
                "type": "string",
                "format": "date-time"
              },
              "updated_at": {
                "type": "string",
                "format": "date-time"
              },
              "last_checked": {
                "type": "string",
                "format": "date-time"
              }
            },
            "required": ["url"]
          },
          "vendor_id": {
            "type": "string",
            "description": "Reference to vendor ID"
          },
          "taxonomies": {
            "type": "object",
            "additionalProperties": {
              "type": "array",
              "items": { "type": "string" }
            },
            "description": "Taxonomy assignments by dimension (technical, business, platform)"
          },
          "open_source": {
            "type": "boolean",
            "description": "Whether the product is open source"
          },
          "data_portability": {
            "type": "string",
            "enum": ["none", "partial", "full"],
            "description": "Level of data portability supported"
          },
          "self_hostable": {
            "type": "boolean",
            "description": "Whether the product can be self-hosted"
          },
          "sources": {
            "type": "array",
            "items": {
              "type": "object",
              "properties": {
                "sourceName": {
                  "type": "string",
                  "description": "Data source name (euro-stack, alternativeto, g2, manual)"
                },
                "sourceUrl": {
                  "type": "string",
                  "format": "uri"
                },
                "rawId": {
                  "type": "string",
                  "description": "Original ID in the source system"
                },
                "fetchedAt": {
                  "type": "string",
                  "format": "date-time"
                }
              },
              "required": ["sourceName"]
            },
            "description": "External data sources for this product"
          },
          "source_categories": {
            "type": "object",
            "additionalProperties": {
              "type": "array",
              "items": { "type": "string" }
            },
            "description": "Original categories from each source (for reference)"
          },
          "updated_at": {
            "type": "string",
            "format": "date",
            "description": "Date when this record was last updated (YYYY-MM-DD)"
          }
        },
        "required": ["id", "name", "description", "vendor_id", "open_source", "updated_at"],
        "if": {
          "properties": { "open_source": { "const": true } }
        },
        "then": {
          "required": ["repository"]
        }
      }
    }
  },
  "required": ["products"]
}
```

### 3.2 software-vendors_schema.json

```json
{
  "$schema": "http://json-schema.org/draft-07/schema#",
  "title": "Software Vendors",
  "description": "Schema for software vendor definitions",
  "type": "object",
  "properties": {
    "vendors": {
      "type": "array",
      "items": {
        "type": "object",
        "properties": {
          "id": {
            "type": "string",
            "description": "Unique vendor ID (kebab-case)"
          },
          "name": {
            "type": "string",
            "description": "Vendor legal name"
          },
          "country": {
            "type": "string",
            "description": "ISO 3166-1 alpha-2 country code"
          },
          "country_name": {
            "type": "string",
            "description": "Full country name"
          },
          "website": {
            "type": "string",
            "format": "uri",
            "description": "Vendor website URL"
          },
          "description": {
            "type": "string",
            "description": "Short vendor description"
          },
          "updated_at": {
            "type": "string",
            "format": "date",
            "description": "Date when this record was last updated (YYYY-MM-DD)"
          }
        },
        "required": ["id", "name", "country", "country_name", "website", "updated_at"]
      }
    }
  },
  "required": ["vendors"]
}
```

### 3.3 software-alternatives_schema.json

```json
{
  "$schema": "http://json-schema.org/draft-07/schema#",
  "title": "Software Alternatives",
  "description": "Maps software products to their alternatives. Enables bidirectional queries.",
  "type": "object",
  "properties": {
    "alternatives": {
      "type": "array",
      "items": {
        "type": "object",
        "properties": {
          "product_id": {
            "type": "string",
            "description": "ID of the product (reference to software-products)"
          },
          "alternative_ids": {
            "type": "array",
            "items": { "type": "string" },
            "description": "IDs of alternative products (references to software-products)"
          },
          "sources": {
            "type": "array",
            "items": {
              "type": "object",
              "properties": {
                "sourceName": {
                  "type": "string",
                  "description": "Data source name (euro-stack, alternativeto, g2)"
                },
                "sourceUrl": {
                  "type": "string",
                  "format": "uri"
                },
                "fetchedAt": {
                  "type": "string",
                  "format": "date-time"
                }
              },
              "required": ["sourceName"]
            }
          },
          "updated_at": {
            "type": "string",
            "format": "date",
            "description": "Date when this record was last updated (YYYY-MM-DD)"
          }
        },
        "required": ["product_id", "alternative_ids", "updated_at"]
      }
    }
  },
  "required": ["alternatives"]
}
```

### 3.4 software-taxonomy_schema.json

```json
{
  "$schema": "http://json-schema.org/draft-07/schema#",
  "title": "Software Taxonomy",
  "description": "Schema for software taxonomy classification systems",
  "type": "object",
  "properties": {
    "categories": {
      "type": "array",
      "items": {
        "type": "object",
        "properties": {
          "id": {
            "type": "string",
            "description": "Unique identifier (kebab-case)"
          },
          "name": {
            "type": "string",
            "description": "Human-readable name"
          },
          "description": {
            "type": "string",
            "description": "Detailed description of the category"
          },
          "icon": {
            "type": "string",
            "description": "Icon identifier"
          },
          "updated_at": {
            "type": "string",
            "format": "date"
          }
        },
        "required": ["id", "name", "description", "updated_at"],
        "additionalProperties": false
      },
      "minItems": 1
    }
  },
  "required": ["categories"]
}
```

---

## 4. Taxonomy Strategy

### 4.1 Multi-dimensional Taxonomy

Products can be categorized across multiple dimensions:

| Dimension | File | Purpose | Example Values |
|-----------|------|---------|----------------|
| `technical` | software-taxonomy-technical.json | What the software does | devops, crm, monitoring |
| `business` | software-taxonomy-business.json | Business function | sales, hr, finance |
| `platform` | software-taxonomy-platforms.json | Deployment model | saas, self-hosted, hybrid |

### 4.2 Canonical vs Source Categories

**Canonical taxonomy** (authoritative):
- Defined in `software-taxonomy-*.json` files
- Used in `product.taxonomies.technical`, etc.
- Consistent vocabulary for querying/filtering

**Source categories** (preserved for reference):
- Stored in `product.source_categories`
- Original categories from each data source
- Useful for debugging and data lineage

Example:
```json
{
  "id": "nextcloud-hub",
  "taxonomies": {
    "technical": ["collaboration", "cloud-storage"],
    "business": ["productivity"]
  },
  "source_categories": {
    "euro_stack": ["collaboration", "file-sharing"],
    "g2": ["Cloud Content Collaboration"]
  }
}
```

### 4.3 Category Mapping

When importing from external sources, map their categories to your canonical taxonomy.

**Mapping file:** `euro-stack-category-map.json`

```json
{
  "backend-as-a-service-baas": "baas",
  "content-delivery-network": "cdn",
  "platform-as-a-service-paas": "paas",
  "infrastructure-as-a-service-iaas": "infrastructure-as-a-service-iaas",
  "software-development-tool": "software-development-tool"
}
```

**For new sources**, create similar mapping files:
- `alternativeto-category-map.json`
- `g2-category-map.json`

---

## 5. Product ID Conventions

### 5.1 ID Format

- **Format:** kebab-case (lowercase, hyphens)
- **Pattern:** `[a-z0-9]+(-[a-z0-9]+)*`
- **Examples:** `ms-teams`, `nextcloud-hub`, `aws-s3`

### 5.2 ID Mapping Between Sources

Different sources may use different IDs for the same product.

**Mapping file:** `product-id-map.json`

```json
{
  "microsoft-teams": "ms-teams",
  "microsoft-azure": "azure",
  "amazon-web-services-aws": "aws",
  "google-cloud-platform-gcp": "gcp",
  "monday-com": "monday"
}
```

**When importing:**
1. Check if source ID exists in mapping
2. If yes, use mapped ID
3. If no, use source ID as-is (normalized to kebab-case)

### 5.3 Vendor ID Derivation

When vendor is unknown, derive from product homepage:

```
https://nextcloud.com/hub/ → vendor_id: "nextcloud"
https://www.6wind.com/product → vendor_id: "6wind"
https://github.com/user/repo → vendor_id: "user"
```

---

## 6. Alternatives System

### 6.1 Design Decision

Alternatives are stored in a **separate file** (`software-alternatives.json`), not embedded in products.

**Rationale:**
- Enables bidirectional queries
- Supports multiple data sources per relationship
- Products don't need to exist to have alternatives defined
- Cleaner separation of concerns

### 6.2 Structure

```json
{
  "alternatives": [
    {
      "product_id": "ms-teams",
      "alternative_ids": ["whereby", "element", "mattermost", "pexip"],
      "sources": [
        {
          "sourceName": "euro-stack",
          "sourceUrl": "https://euro-stack.com/alternatives/microsoft-teams",
          "fetchedAt": "2025-12-23T09:48:43.750Z"
        }
      ],
      "updated_at": "2025-12-25"
    }
  ]
}
```

### 6.3 Query Examples

```javascript
// "What are alternatives to MS Teams?"
const alts = alternatives.find(a => a.product_id === 'ms-teams');
// → { alternative_ids: ["whereby", "element", ...] }

// "What is Whereby an alternative to?"
const altTo = alternatives.filter(a => a.alternative_ids.includes('whereby'));
// → [{ product_id: "ms-teams" }, { product_id: "zoom" }, ...]
```

### 6.4 Merging Multiple Sources

When multiple sources provide alternatives for the same product:

```javascript
// Example: ms-teams from euro-stack and alternativeto
{
  "product_id": "ms-teams",
  "alternative_ids": ["whereby", "element", "jitsi", "bigbluebutton"],  // Union of both
  "sources": [
    { "sourceName": "euro-stack", ... },
    { "sourceName": "alternativeto", ... }
  ]
}
```

---

## 7. Data Import Pipeline

### 7.1 Euro-Stack Import

**Source files:**
- `euro-stack.json` - 1,103 EU products
- `euro-stack-alternatives.json` - 171 non-EU products with alternatives
- `euro-stack-categories.json` - 60 categories

**Import steps:**

1. **Import EU products** from `euro-stack.json`
   - Map categories → `taxonomies.technical`
   - Extract vendor from homepage domain
   - Extract country from tags (`country:XX`)
   - Set `open_source` from tags
   - Preserve source info

2. **Import non-EU products** from `euro-stack-alternatives.json`
   - These are the products that have alternatives (MS Teams, Slack, etc.)
   - Create basic product record
   - Vendor info must be enriched manually

3. **Import alternatives** from `euro-stack-alternatives.json`
   - Create `software-alternatives.json`
   - Apply ID mapping
   - Preserve source info

### 7.2 Import Scripts

**Script 1: `import-euro-stack-complete.js`**

Imports products and vendors:

```bash
node import-euro-stack-complete.js
# Outputs:
#   software-products-complete.json (1,236 products)
#   software-vendors-complete.json (886 vendors)
```

**Script 2: `generate-alternatives.js`**

Generates alternatives file:

```bash
node generate-alternatives.js
# Outputs:
#   software-alternatives.json (171 records, 1,872 relationships)
```

### 7.3 Transformation Rules

**Euro-stack product → software-products:**

| Euro-stack Field | Target Field | Transformation |
|------------------|--------------|----------------|
| `id` | `id` | Direct (apply ID map if needed) |
| `name` | `name` | Direct |
| `description` | `description` | Direct |
| `homepage` | `url` | Direct |
| `homepage` | `vendor_id` | Extract domain |
| `categories[0]` | `taxonomies.technical` | Apply category map |
| `tags` contains `open-source` | `open_source` | Boolean |
| `tags` contains `country:XX` | (vendor country) | Extract |
| `sources` | `sources` | Direct |
| `categories` | `source_categories.euro_stack` | Preserve original |

---

## 8. Current State

### 8.1 Files Generated

| File | Records | Status |
|------|---------|--------|
| `software-products-complete.json` | 1,236 | Generated (1,100 EU + 136 non-EU) |
| `software-vendors-complete.json` | 886 | Generated (32 existing + 854 new) |
| `software-alternatives.json` | 171 | Generated |
| `software-alternatives_schema.json` | - | Created |

### 8.2 Remaining Work

1. **Vendor cleanup**
   - 854 vendors have `_needs_review: true`
   - Names are auto-generated from domains
   - Need manual review for proper company names

2. **Migrate existing rich products**
   - `products.json` has 41 products in rich format
   - Convert to normalized `software-products` format
   - Preserve assessment data in `software-assessments.json`

3. **Validate referential integrity**
   - All `product.vendor_id` must exist in vendors
   - All `alternative_ids` must exist in products
   - All `taxonomies.*` values must exist in taxonomy files

4. **Repository enrichment**
   - For `open_source: true` products
   - Fetch GitHub/GitLab stars, dates
   - Populate `repository` field

5. **Data portability/self-hostable**
   - Needs manual assessment or LLM classification
   - Most EU products are likely self-hostable

---

## 9. Scripts Reference

### 9.1 import-euro-stack-complete.js

**Purpose:** Import EU products, non-EU products, and vendors from euro-stack data.

**Input:**
- `/mnt/project/euro-stack.json`
- `/mnt/project/euro-stack-alternatives.json`
- `/mnt/project/products.json` (existing)
- `/mnt/project/software-vendors.json` (existing)

**Output:**
- `software-products-complete.json`
- `software-vendors-complete.json`

**Key features:**
- Applies ID mapping (`PRODUCT_ID_MAP`)
- Applies category mapping (`CATEGORY_MAP`)
- Extracts vendors from homepage domains
- Skips duplicates (keeps existing)
- Flags new vendors with `_needs_review: true`

### 9.2 generate-alternatives.js

**Purpose:** Generate software-alternatives.json from euro-stack-alternatives.json

**Input:**
- `/mnt/project/euro-stack-alternatives.json`

**Output:**
- `software-alternatives.json`

**Key features:**
- Applies ID mapping for product_id and alternative_ids
- Preserves source information
- Sorts alphabetically by product_id

### 9.3 merge-euro-stack.js

**Purpose:** Merge imported data with existing catalog (alternative approach)

**Input:**
- Existing vendors and products
- Imported vendors and products

**Output:**
- Merged files with duplicates handled

---

## 10. Configuration Constants

### 10.1 Product ID Mapping

```javascript
const PRODUCT_ID_MAP = {
  // Microsoft
  'microsoft-teams': 'ms-teams',
  'microsoft-azure': 'azure',
  'microsoft-365': 'microsoft-365',
  'microsoft-onedrive': 'onedrive',
  'microsoft-dynamics-365': 'dynamics-365',
  'microsoft-azure-active-directory': 'entra-id',
  
  // Amazon
  'amazon-web-services-aws': 'aws',
  'amazon-s3': 'aws-s3',
  'amazon-rds': 'aws-rds',
  'amazon-route-53': 'aws-route53',
  'amazon-cloudfront': 'aws-cloudfront',
  
  // Google
  'google-cloud-platform-gcp': 'gcp',
  'google-workspace': 'google-workspace',
  'google-drive': 'google-drive',
  'google-meet': 'google-meet',
  'google-analytics': 'google-analytics',
  'google-cloud-storage': 'gcp-storage',
  'google-cloud-sql': 'gcp-sql',
  'google-cloud-dns': 'gcp-dns',
  'google-cloud-functions': 'gcp-functions',
  'google-cloud-identity': 'google-cloud-identity',
  'google-cloud-platform': 'gcp',
  'google-forms': 'google-forms',
  'google-chat': 'google-chat',
  'google-maps-platform': 'google-maps',
  'google-translate': 'google-translate',
  'google-recaptcha': 'google-recaptcha',
  'google-domains': 'google-domains',
  
  // Azure
  'azure-active-directory': 'entra-id',
  'azure-blob-storage': 'azure-blob-storage',
  'azure-devops': 'azure-devops',
  'azure-app-service': 'azure-app-service',
  
  // AWS
  'aws-elastic-beanstalk': 'aws-elastic-beanstalk',
  'aws-cognito': 'aws-cognito',
  
  // Others
  'monday-com': 'monday',
  'gitlab-ci': 'gitlab-ci'
};
```

### 10.2 Country Codes

```javascript
const COUNTRY_NAMES = {
  'AT': 'Austria',
  'BE': 'Belgium',
  'BG': 'Bulgaria',
  'CA': 'Canada',
  'CH': 'Switzerland',
  'CZ': 'Czech Republic',
  'DE': 'Germany',
  'DK': 'Denmark',
  'EE': 'Estonia',
  'ES': 'Spain',
  'FI': 'Finland',
  'FR': 'France',
  'GB': 'United Kingdom',
  'GR': 'Greece',
  'HR': 'Croatia',
  'HU': 'Hungary',
  'IE': 'Ireland',
  'IL': 'Israel',
  'IT': 'Italy',
  'LT': 'Lithuania',
  'LU': 'Luxembourg',
  'LV': 'Latvia',
  'NL': 'Netherlands',
  'NO': 'Norway',
  'PL': 'Poland',
  'PT': 'Portugal',
  'RO': 'Romania',
  'SE': 'Sweden',
  'SI': 'Slovenia',
  'SK': 'Slovakia',
  'UA': 'Ukraine',
  'US': 'USA',
  'XX': 'Unknown'
};
```

### 10.3 Category Mapping (Euro-stack → Canonical)

```javascript
const CATEGORY_MAP = {
  // Direct mappings (1:1)
  'software-development-tool': 'software-development-tool',
  'devops': 'devops',
  'network-management': 'network-management',
  'collaboration': 'collaboration',
  'monitoring': 'monitoring',
  'project-management': 'project-management',
  'content-management-system': 'content-management-system',
  'infrastructure-as-a-service-iaas': 'infrastructure-as-a-service-iaas',
  'email-server': 'email-server',
  'web-analytics': 'web-analytics',
  'identity-and-access-management': 'identity-and-access-management',
  'network-security': 'network-security',
  'security': 'security',
  'data-management-platform': 'data-management-platform',
  'customer-relationship-management': 'customer-relationship-management',
  'business-application': 'business-application',
  'video-conferencing': 'video-conferencing',
  'database': 'database',
  'networking': 'networking',
  'messaging': 'messaging',
  'cloud-storage': 'cloud-storage',
  'database-management': 'database-management',
  'container-management': 'container-management',
  'remote-device-management': 'remote-device-management',
  'marketing-automation': 'marketing-automation',
  'document-management': 'document-management',
  'e-commerce': 'e-commerce',
  'business-intelligence': 'business-intelligence',
  'data-analytics': 'data-analytics',
  'time-tracking': 'time-tracking',
  'file-sharing': 'file-sharing',
  'server-control-panel': 'server-control-panel',
  'e-signature': 'e-signature',
  'low-code-platform': 'low-code-platform',
  'accounting-and-erp': 'accounting-and-erp',
  'workflow-automation': 'workflow-automation',
  'api-gateway': 'api-gateway',
  'backup': 'backup',
  'file-management': 'file-management',
  'network-testing': 'network-testing',
  'automation': 'automation',
  'social-networking': 'social-networking',
  'media-server': 'media-server',
  'wiki-software': 'wiki-software',
  'knowledge-management': 'knowledge-management',
  'finance': 'finance',
  'network-monitoring': 'network-monitoring',
  'url-shortening': 'url-shortening',
  'cloud-database': 'cloud-database',
  'media-management': 'media-management',
  'static-site-generator': 'static-site-generator',
  'edge-computing': 'edge-computing',
  'social-media-management': 'social-media-management',
  'object-storage': 'object-storage',
  'office-suite': 'office-suite',
  'live-video-streaming': 'live-video-streaming',
  
  // Renamed mappings
  'backend-as-a-service-baas': 'baas',
  'content-delivery-network': 'cdn',
  'platform-as-a-service-paas': 'paas',
  
  // Identity mappings (for already-mapped values)
  'paas': 'paas',
  'baas': 'baas',
  'cdn': 'cdn',
  
  // Catch-all
  'other': 'other'
};
```

---

## 11. Example Records

### 11.1 EU Product (Nextcloud)

```json
{
  "id": "nextcloud-hub",
  "name": "Nextcloud Hub",
  "description": "Nextcloud Hub is a secure, integrated collaboration platform that combines file sharing, communication, and office tools for enhanced productivity and data control.",
  "url": "https://nextcloud.com/hub/",
  "vendor_id": "nextcloud",
  "taxonomies": {
    "technical": ["collaboration"]
  },
  "open_source": true,
  "updated_at": "2025-12-25",
  "sources": [
    {
      "sourceName": "euro-stack",
      "sourceUrl": "https://euro-stack.com/solutions/nextcloud-hub",
      "fetchedAt": "2025-12-23T09:48:42.289Z"
    }
  ],
  "source_categories": {
    "euro_stack": ["collaboration"]
  }
}
```

### 11.2 Non-EU Product (Datadog)

```json
{
  "id": "datadog",
  "name": "Datadog",
  "description": "Cloud monitoring and security platform for infrastructure, applications, and logs.",
  "vendor_id": "datadog",
  "taxonomies": {
    "technical": ["monitoring"]
  },
  "open_source": false,
  "updated_at": "2025-12-25",
  "sources": [
    {
      "sourceName": "euro-stack-alternatives",
      "sourceUrl": "https://euro-stack.com/alternatives/datadog",
      "fetchedAt": "2025-12-23T09:48:43.750Z"
    }
  ]
}
```

### 11.3 Vendor

```json
{
  "id": "nextcloud",
  "name": "Nextcloud GmbH",
  "country": "DE",
  "country_name": "Germany",
  "website": "https://nextcloud.com",
  "updated_at": "2025-12-25"
}
```

### 11.4 Alternative Mapping

```json
{
  "product_id": "ms-teams",
  "alternative_ids": [
    "whereby",
    "element",
    "mattermost",
    "pexip",
    "opentalk",
    "rocket-chat",
    "wire"
  ],
  "sources": [
    {
      "sourceName": "euro-stack",
      "sourceUrl": "https://euro-stack.com/alternatives/microsoft-teams",
      "fetchedAt": "2025-12-23T09:48:43.750Z"
    }
  ],
  "updated_at": "2025-12-25"
}
```

---

## 12. Future Data Sources

When adding new sources (AlternativeTo, G2, Capterra, etc.):

### 12.1 Create Mapping Files

```
alternativeto-category-map.json
alternativeto-product-map.json
```

### 12.2 Import Script Pattern

```javascript
// 1. Load source data
const sourceData = loadSourceData();

// 2. For each product:
for (const item of sourceData) {
  // Apply ID mapping
  const productId = PRODUCT_ID_MAP[item.id] || item.id;
  
  // Check if exists
  if (existingProducts.has(productId)) {
    // Merge: add source, merge categories
    mergeProduct(productId, item);
  } else {
    // Create new product
    createProduct(item);
  }
}

// 3. For alternatives:
// Merge into software-alternatives.json
// Add new source to sources array
// Union alternative_ids arrays
```

### 12.3 Source Priority

When data conflicts between sources:

1. **Manual entry** - highest priority
2. **Official source** (vendor website)
3. **Curated sources** (euro-stack, G2)
4. **Crowdsourced** (AlternativeTo)

---

## 13. Validation Rules

### 13.1 Referential Integrity

```javascript
// Every product.vendor_id must exist in vendors
products.forEach(p => {
  assert(vendors.some(v => v.id === p.vendor_id));
});

// Every alternative_ids entry must exist in products
alternatives.forEach(a => {
  a.alternative_ids.forEach(id => {
    assert(products.some(p => p.id === id));
  });
});

// Every taxonomy value must exist in taxonomy file
products.forEach(p => {
  Object.entries(p.taxonomies).forEach(([dim, cats]) => {
    const taxonomy = loadTaxonomy(dim);
    cats.forEach(cat => {
      assert(taxonomy.categories.some(c => c.id === cat));
    });
  });
});
```

### 13.2 Required Fields

- Products: `id`, `name`, `description`, `vendor_id`, `open_source`, `updated_at`
- Vendors: `id`, `name`, `country`, `country_name`, `website`, `updated_at`
- Alternatives: `product_id`, `alternative_ids`, `updated_at`

### 13.3 ID Format

```javascript
const ID_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;
assert(ID_PATTERN.test(product.id));
```

---

## 14. Summary Statistics

After euro-stack import:

| Metric | Count |
|--------|-------|
| Total products | 1,236 |
| EU products | 1,100 |
| Non-EU products | 136 |
| Vendors | 886 |
| Alternative mappings | 171 |
| Total alternative relationships | 1,872 |
| Open source products | ~751 (68%) |
| Products with country | ~512 (46%) |

Top products by alternatives count:
1. google-workspace: 54
2. datadog: 50
3. ms-teams: 50
4. azure: 43
5. aws: 36

---

## Appendix A: File Checklist

**Schema files:**
- [ ] software-products_schema.json
- [ ] software-vendors_schema.json
- [ ] software-alternatives_schema.json
- [ ] software-taxonomy_schema.json
- [ ] software-assessments_schema.json
- [ ] framework_schema.json

**Data files:**
- [ ] software-products.json
- [ ] software-vendors.json
- [ ] software-alternatives.json
- [ ] software-taxonomy-technical.json
- [ ] software-taxonomy-business.json
- [ ] software-taxonomy-platforms.json
- [ ] software-assessments.json

**Mapping files:**
- [ ] euro-stack-category-map.json
- [ ] product-id-map.json

**Scripts:**
- [ ] import-euro-stack-complete.js
- [ ] generate-alternatives.js
- [ ] merge-euro-stack.js

---

## Appendix B: Glossary

| Term | Definition |
|------|------------|
| Canonical taxonomy | The authoritative category vocabulary defined in software-taxonomy files |
| Source categories | Original categories from external data sources, preserved for reference |
| ID mapping | Translation table between external source IDs and internal product IDs |
| Alternative | A product that can substitute for another (typically EU for non-EU) |
| Vendor | The company that produces/maintains a software product |
| NDSI | Nasjonal Digital Suverenitet Index - sovereignty risk assessment framework |
