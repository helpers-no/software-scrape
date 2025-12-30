# Requirements: Software Data for SovereignSky

## Executive Summary

SovereignSky helps Nordic organizations understand and reduce their digital dependency on foreign jurisdictions. The software catalog is a core component that enables users to:

1. **Assess exposure** - "What sovereignty risk does our software portfolio create?"
2. **Find alternatives** - "What European/open-source options can replace US tools?"
3. **Take action** - "How do we reduce our dependency?"

This document defines requirements for how software-scrape data should be structured for the SovereignSky Hugo site and PWA.

---

## Context: Why This Matters

### The Problem

Norway's Minister of Digitalisation has urged all organizations to prepare exit strategies from US cloud providers. The reasons:

- **CLOUD Act** - US law requires American providers to hand over data regardless of where it's stored
- **Geopolitical risk** - GPS jamming 294 days/year in Finnmark, 40 sabotage operations across Europe in 2024
- **Regulatory fragility** - EU-US data frameworks depend on executive orders that can change
- **Vendor lock-in** - 80% of protected Norwegian data will be in cloud solutions within 10 years

### The Solution

SovereignSky provides:

| Resource | Purpose |
|----------|---------|
| **Software Database** | Risk assessment of common tools with NDSI scores |
| **Laws Database** | CLOUD Act, GDPR, FISA 702, etc. by jurisdiction |
| **Jurisdictions Database** | Which laws apply where, risk by country |
| **Datacenters Database** | Where providers operate, jurisdiction implications |
| **NDSI Framework** | Norwegian Digital Sovereignty Index for self-assessment |

### Role of Software Data

The software catalog is the **primary touchpoint** for users. It answers:
- "Is Microsoft Teams safe?" → Product page with NDSI score
- "What can replace Slack?" → Alternatives page with sovereign options
- "How exposed are we?" → Portfolio builder with exposure report

---

## Personas

### 1. IT Decision Maker (CIO / IT Manager)

**Profile:** Responsible for technology strategy, vendor selection, risk management

**Goals:**
- Justify migration decisions to leadership with data
- Understand total organizational exposure
- Prioritize which tools to replace first
- Find vendors that meet sovereignty requirements

**Key questions:**
- "What's our overall sovereignty risk score?"
- "Which of our tools are highest risk?"
- "What would it cost to reduce our US dependency by 50%?"

**Needs from software data:**
- Aggregate portfolio risk score
- Risk-ranked list of their tools
- Alternatives with comparable functionality
- Migration complexity indicators

---

### 2. Compliance / Security Officer

**Profile:** Ensures regulatory compliance, manages security assessments, documents risk

**Goals:**
- Document which laws affect their software choices
- Create compliance reports for auditors
- Assess GDPR implications of US tools
- Understand data residency options

**Key questions:**
- "Which tools expose us to CLOUD Act?"
- "Can we use Teams and still be GDPR compliant?"
- "What mitigations are available?"

**Needs from software data:**
- Jurisdiction exposure per product
- Applicable laws (links to laws database)
- Available mitigations (EU Data Boundary, Customer Key, etc.)
- Compliance status indicators

---

### 3. Public Sector IT

**Profile:** Government, municipality, or public institution IT staff

**Goals:**
- Meet NSM (National Security Authority) guidelines
- Comply with sovereign cloud mandates
- Reduce single-vendor dependency
- Find Norwegian/Nordic alternatives

**Key questions:**
- "What do other municipalities use?"
- "Which tools are approved for public sector?"
- "What Norwegian alternatives exist?"

**Needs from software data:**
- Country of vendor headquarters
- Norwegian/Nordic providers highlighted
- Self-hosting capability
- Public sector usage indicators

---

### 4. Developer / Technical Lead

**Profile:** Evaluates and implements technology, cares about open source

**Goals:**
- Find open-source alternatives
- Evaluate self-hosting options
- Understand technical sovereignty
- Avoid proprietary lock-in

**Key questions:**
- "Is there an open-source alternative to X?"
- "Can we self-host this?"
- "What's the migration path from Y to Z?"

**Needs from software data:**
- Open source status
- Self-hostable flag
- Repository links and activity
- Technical categories

---

### 5. Researcher / Journalist

**Profile:** Writing about digital sovereignty, analyzing trends

**Goals:**
- Understand the landscape
- Find data for articles/reports
- Compare jurisdictions
- Track industry trends

**Key questions:**
- "How many US vs EU alternatives exist?"
- "What percentage of collaboration tools are US-based?"
- "Which categories have the most sovereign options?"

**Needs from software data:**
- Statistics and counts
- Filterable/queryable data
- Source attribution
- Trend data over time

---

## User Journeys

### Journey 1: "How exposed are we?"

```
Google search: "microsoft teams gdpr"
        │
        ▼
SEO Landing: /software/microsoft-teams/
        │  Shows: NDSI score, risk level, key concerns
        ▼
CTA: "Check your full portfolio"
        │
        ▼
Portfolio Builder: /assess/
        │  User ticks: Teams ✓, Slack ✓, AWS ✓, Jira ✓
        ▼
Exposure Report: /report/
        │  Shows: Overall score 2.3 (Elevated)
        │         4 products expose to CLOUD Act
        │         Recommended replacements
        ▼
Action: Download report / Share with leadership
```

### Journey 2: "What can replace Slack?"

```
Google search: "slack alternative europe"
        │
        ▼
SEO Landing: /software/alternatives/slack/
        │  Shows: 5 alternatives with risk comparison
        │         Mattermost (Low), Element (Low), Rocket.Chat (Low)
        ▼
Click: Mattermost details
        │
        ▼
Product Page: /software/mattermost/
        │  Shows: Full NDSI assessment, features, hosting options
        ▼
Action: Visit vendor / Add to consideration list
```

### Journey 3: "Is this tool safe?"

```
Direct visit: /software/notion/
        │
        ▼
Product Page shows:
        │  NDSI Score: 2.5 (Elevated)
        │  Jurisdiction: US (CLOUD Act applies)
        │  Key concerns: No EU data residency, no self-host
        │  Alternatives: AppFlowy, Outline, BookStack
        ▼
Action: Check alternatives / Read mitigation options
```

---

## Static Site vs Interactive App

The software data serves two distinct experiences with different technical requirements:

### Hugo Static Site (SEO & Content)

**Purpose:** Drive organic traffic, provide detailed product information, establish authority

**Characteristics:**
- Pre-rendered HTML at build time
- Crawlable by search engines
- Fast initial page load
- Content changes require rebuild
- No user state or personalization

**Pages generated from software data:**

| Page Type | URL Pattern | Data Source | Example |
|-----------|-------------|-------------|---------|
| Product detail | `/software/{id}/` | products.json | /software/microsoft-teams/ |
| Alternatives list | `/software/alternatives/{id}/` | alternatives.json | /software/alternatives/slack/ |
| Category browse | `/software/category/{cat}/` | taxonomies.json | /software/category/communication/ |
| Tag filter | `/software/tag/{tag}/` | products.json | /software/tag/open-source/ |

**Shared pages (used by multiple sections):**

| Page Type | URL Pattern | Data Source | Shows |
|-----------|-------------|-------------|-------|
| Vendor page | `/vendors/{id}/` | vendors.json | Software products + Datacenters |

**Data structure implications:**
- Denormalized data preferred (avoid lookups at build time)
- All product data in single file for Hugo `range` loops
- Pre-computed counts (products per category, per vendor)
- Embedded alternative details (not just IDs)

**Hugo template example:**
```go-html-template
{{ $products := .Site.Data.software.products.itemListElement }}
{{ range where $products "applicationCategory.technical" "intersect" (slice "communication") }}
  <div class="product-card">
    <h3>{{ .name }}</h3>
    <span class="risk-level-{{ .riskLevel }}">Risk: {{ .riskLevel }}</span>
    <span class="vendor">{{ .vendorName }} ({{ .vendorCountry }})</span>
  </div>
{{ end }}
```

---

### PWA Interactive App (Portfolio & Reports)

**Purpose:** Personalized risk assessment, portfolio building, exposure reports

**Characteristics:**
- Client-side JavaScript application
- User selections stored in localStorage
- Dynamic calculations and filtering
- Works offline after initial load
- No server required for core functionality

**Interactive features:**

| Feature | User Action | Data Needed |
|---------|-------------|-------------|
| Product search | Type to find product | products-lite.json (fast) |
| Portfolio builder | Tick products used | Product IDs + names + risk |
| Multi-filter | Filter by category + tag + country | taxonomies.json, tags.json |
| Exposure report | Calculate from portfolio | NDSI scores, jurisdiction data |
| Alternative suggestions | Show lower-risk options | alternatives.json with risk comparison |
| Export/share | Download PDF or share link | All selected product details |

**Data structure implications:**
- Minimal initial payload for fast load (~200KB)
- Full data loaded on demand or progressively
- Optimized for client-side filtering
- May need separate "lite" and "full" versions

**PWA data loading strategy:**
```
Initial load: products-lite.json (200KB)
    │         - id, name, vendor, riskLevel, categories
    │
    ▼
On search: Filter products-lite locally
    │
    ▼
On select: Fetch full product detail (or from cache)
    │
    ▼
On report: Calculate aggregates from selected products
```

---

### Output Files for Hugo

Software-scrape generates these files in `data/software/` for Hugo consumption:

| Output File | Source(s) | Schema | Notes |
|-------------|-----------|--------|-------|
| `products.json` | products + alternatives + assessments + vendors | **New** | Enriched/denormalized |
| `products-lite.json` | products + assessments | **New** | Minimal fields for PWA |
| `vendors.json` | `software-vendors.json` | Reuse | Ensures referential integrity |
| `alternatives.json` | `software-alternatives.json` | Reuse | Direct copy (see note) |
| `taxonomies.json` | `software-taxonomy-*.json` | **New** | Merged from 4 files |
| `tags.json` | `software-tags.json` | Reuse | Direct copy |
| `assessments.json` | `software-assessments.json` | Reuse | Direct copy |
| `personas.json` | `software-personas.json` | Reuse | Direct copy |

#### products.json Schema (New - Enriched)

Full product data with denormalized fields from alternatives, assessments, and vendors.

**Base:** All fields from `software-products.schema.json` (see Appendix B)

**Additional enriched fields:**

```json
{
    "$schema": "http://json-schema.org/draft-07/schema#",
    "title": "Software Products (Enriched)",
    "description": "Product data enriched with alternatives, risk scores, and vendor details",
    "type": "object",
    "properties": {
        "@context": { "type": "string", "const": "https://schema.org" },
        "@type": { "type": "string", "const": "ItemList" },
        "numberOfItems": { "type": "integer" },
        "itemListElement": {
            "type": "array",
            "items": {
                "allOf": [
                    { "$ref": "software-products.schema.json#/properties/itemListElement/items" },
                    {
                        "type": "object",
                        "properties": {
                            "isAlternativeFor": {
                                "type": "array",
                                "items": { "type": "string" },
                                "description": "Product IDs this product is an alternative for"
                            },
                            "riskLevel": {
                                "type": ["integer", "null"],
                                "minimum": 0,
                                "maximum": 3,
                                "description": "NDSI risk level: 0=Low, 1=Moderate, 2=Elevated, 3=High (null if no assessment)"
                            },
                            "riskScore": {
                                "type": ["number", "null"],
                                "minimum": 0,
                                "maximum": 3,
                                "description": "NDSI weighted average score 0-3 (null if no assessment)"
                            },
                            "vendorName": {
                                "type": "string",
                                "description": "Vendor display name"
                            },
                            "vendorCountry": {
                                "type": "string",
                                "description": "Vendor ISO country code"
                            },
                            "vendorUrl": {
                                "type": "string",
                                "format": "uri",
                                "description": "Vendor website URL"
                            },
                            "assessmentMethod": {
                                "type": "string",
                                "enum": ["manual", "inferred", "none"],
                                "description": "How the risk score was determined"
                            },
                            "maxSourceTrustLevel": {
                                "type": ["integer", "null"],
                                "minimum": 1,
                                "maximum": 5,
                                "description": "Highest trust level from any source (5=government-vetted, null if no sources)"
                            },
                            "sourceAttribution": {
                                "type": "array",
                                "description": "All sources that include this product with trust/publisher info",
                                "items": {
                                    "type": "object",
                                    "properties": {
                                        "source": { "type": "string", "description": "Source identifier from software-sources.json" },
                                        "trustLevel": { "type": "integer", "minimum": 1, "maximum": 5 },
                                        "trustLabel": { "type": "string", "enum": ["government-vetted", "foundation-backed", "expert-curated", "community-curated", "aggregator"] },
                                        "publisherName": { "type": "string", "description": "Publisher organization name" },
                                        "publisherCountry": { "type": "string", "description": "ISO country code of publisher" }
                                    },
                                    "required": ["source", "trustLevel", "trustLabel"]
                                }
                            }
                        }
                    }
                ]
            }
        }
    },
    "required": ["@context", "@type", "itemListElement"]
}
```

**Enrichment summary:**

| Enriched Field | Source | Computation |
|----------------|--------|-------------|
| `isAlternativeFor` | `software-alternatives.json` | Reverse lookup: find all alternatives where this product is in `isSimilarTo` |
| `riskLevel` | `software-assessments.json` | Copy from assessment.riskLevel (null if no assessment) |
| `riskScore` | `software-assessments.json` | Copy from assessment.reviewRating.ratingValue (null if no assessment) |
| `assessmentMethod` | `software-assessments.json` | `"manual"` if assessment exists, `"inferred"` if computed from metadata, `"none"` otherwise |
| `vendorName` | `software-vendors.json` | Lookup by manufacturer ID |
| `vendorCountry` | `software-vendors.json` | Lookup by manufacturer ID |
| `vendorUrl` | `software-vendors.json` | Lookup by manufacturer ID |
| `maxSourceTrustLevel` | `software-sources.json` + product.sources | Max trustLevel from all sources that include this product |
| `sourceAttribution[]` | `software-sources.json` + product.sources | For each source in product.sources, lookup trust level and publisher info |

**Assessment method tiers:**
- `manual` - Product has been manually assessed with NDSI framework (highest confidence)
- `inferred` - Risk inferred from metadata (e.g., US vendor → elevated legal risk)
- `none` - No assessment data available (show "Unassessed" in UI)

**Example enriched product:**
```json
{
    "identifier": "mattermost",
    "name": "Mattermost",
    "description": "Open source messaging platform...",
    "manufacturer": "mattermost-inc",
    "isOpenSource": true,
    "selfHostable": true,
    "applicationCategory": { "technical": ["communication"] },
    "tags": ["open-source", "self-hosted"],

    "isAlternativeFor": ["slack", "microsoft-teams", "discord"],
    "riskLevel": 0,
    "riskScore": 0.8,
    "assessmentMethod": "manual",
    "vendorName": "Mattermost, Inc.",
    "vendorCountry": "US",
    "vendorUrl": "https://mattermost.com",
    "maxSourceTrustLevel": 4,
    "sourceAttribution": [
        {
            "source": "cncf-landscape",
            "trustLevel": 4,
            "trustLabel": "foundation-backed",
            "publisherName": "Linux Foundation",
            "publisherCountry": "US"
        },
        {
            "source": "switching-software",
            "trustLevel": 3,
            "trustLabel": "expert-curated",
            "publisherName": "Switching.software",
            "publisherCountry": "DE"
        }
    ]
}
```

#### products-lite.json Schema (New)

Minimal product data for fast PWA loading (~500KB-1MB uncompressed, ~100-200KB gzipped):

```json
{
    "$schema": "http://json-schema.org/draft-07/schema#",
    "title": "Software Products Lite",
    "description": "Minimal product data for PWA search, filtering, and selection",
    "type": "object",
    "properties": {
        "@context": { "type": "string", "const": "https://schema.org" },
        "@type": { "type": "string", "const": "ItemList" },
        "numberOfItems": { "type": "integer" },
        "itemListElement": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "identifier": { "type": "string" },
                    "name": { "type": "string" },
                    "manufacturer": { "type": "string" },
                    "vendorCountry": { "type": "string", "description": "ISO country code for filtering" },
                    "isOpenSource": { "type": "boolean" },
                    "selfHostable": { "type": "boolean" },
                    "applicationCategory": {
                        "type": "object",
                        "additionalProperties": { "type": "array", "items": { "type": "string" } }
                    },
                    "tags": { "type": "array", "items": { "type": "string" } },
                    "riskLevel": { "type": ["integer", "null"], "minimum": 0, "maximum": 3 },
                    "assessmentMethod": { "type": "string", "enum": ["manual", "inferred", "none"] },
                    "maxSourceTrustLevel": { "type": ["integer", "null"], "minimum": 1, "maximum": 5, "description": "Highest trust level from any source" },
                    "vettedBy": { "type": "array", "items": { "type": "string" }, "description": "Source identifiers with trustLevel >= 3" }
                },
                "required": ["identifier", "name", "manufacturer"]
            }
        }
    },
    "required": ["@context", "@type", "itemListElement"]
}
```

**Fields included (for search/filter):**
- `identifier`, `name` - Display and linking
- `manufacturer`, `vendorCountry` - Vendor info and jurisdiction filter
- `isOpenSource`, `selfHostable` - Developer/Public Sector persona filters
- `applicationCategory` - Category filtering
- `tags[]` - Tag filtering (open-source, gdpr-compliant, etc.)
- `riskLevel`, `assessmentMethod` - Risk filtering and confidence display
- `maxSourceTrustLevel`, `vettedBy[]` - Trust filtering (e.g., "show only government-vetted")

**Fields excluded (load on-demand):**
- `description`, `url`, `repository` - Full product details
- `sources`, `links`, `descriptionSource` - Metadata
- `riskScore`, `isAlternativeFor` - Full assessment data
- `vendorName`, `vendorUrl` - Full vendor details (vendorCountry included for filtering)
- `sourceAttribution[]` - Full source details (vettedBy[] is sufficient for filtering)

#### taxonomies.json Schema (New)

Merged taxonomy file combining all 4 category files with product counts:

```json
{
    "$schema": "http://json-schema.org/draft-07/schema#",
    "title": "Software Taxonomies",
    "description": "All taxonomies merged into single file for Hugo/PWA with product counts",
    "type": "object",
    "properties": {
        "technical": {
            "type": "array",
            "items": { "$ref": "#/$defs/term" }
        },
        "business": {
            "type": "array",
            "items": { "$ref": "#/$defs/term" }
        },
        "platforms": {
            "type": "array",
            "items": { "$ref": "#/$defs/term" }
        },
        "developer": {
            "type": "array",
            "items": { "$ref": "#/$defs/term" }
        }
    },
    "$defs": {
        "term": {
            "type": "object",
            "properties": {
                "termCode": { "type": "string" },
                "name": { "type": "string" },
                "description": { "type": "string" },
                "icon": { "type": "string" },
                "productCount": { "type": "integer", "minimum": 0, "description": "Number of products in this category" }
            },
            "required": ["termCode", "name", "productCount"]
        }
    },
    "required": ["technical", "business", "platforms", "developer"]
}
```

**Example output:**
```json
{
    "technical": [
        { "termCode": "communication", "name": "Communication", "productCount": 127 },
        { "termCode": "cloud-storage", "name": "Cloud Storage", "productCount": 89 }
    ],
    "business": [
        { "termCode": "crm", "name": "CRM", "productCount": 45 }
    ]
}
```

Note: `productCount` is computed at build time by counting products with each category.

#### alternatives.json (Direct Copy - No Enrichment)

The alternatives file is copied directly without enrichment because:

1. **Products already enriched** - Each product in `products.json` has `isAlternativeFor[]` computed from alternatives
2. **Hugo can lookup** - Alternative pages use Hugo's `index` function to lookup product details:

```go-html-template
{{ $products := .Site.Data.software.products.itemListElement }}
{{ $alt := index (where .Site.Data.software.alternatives.itemListElement "identifier" "slack") 0 }}
<h1>Alternatives to {{ $alt.identifier }}</h1>
{{ range $alt.isSimilarTo }}
  {{ $product := index (where $products "identifier" .) 0 }}
  <div class="alternative">
    <h3>{{ $product.name }}</h3>
    <span class="risk-{{ $product.riskLevel }}">Risk: {{ $product.riskLevel }}</span>
  </div>
{{ end }}
```

3. **Avoids duplication** - Product names, risk levels, and vendor info are already in `products.json`
4. **Simple maintenance** - Alternatives data changes independently of product enrichment

**PWA handling:** The PWA loads `products-lite.json` for fast filtering. When showing alternatives, it uses the pre-computed `isAlternativeFor` field on products or loads the alternatives file on-demand.

### Data File Usage Matrix

**From software-scrape (`data/software/`):**

| Data File | Hugo Build | Hugo Runtime | PWA Initial | PWA On-Demand |
|-----------|------------|--------------|-------------|---------------|
| products.json | ✅ Generate pages | ❌ | ❌ Too large | ✅ Product details |
| products-lite.json | ❌ | ❌ | ✅ Search/select | ❌ |
| vendors.json | ✅ Vendor pages | ❌ | ❌ | ✅ Jurisdiction lookup |
| alternatives.json | ✅ Alt pages | ❌ | ❌ | ✅ Suggestions |
| taxonomies.json | ✅ Category pages | ❌ | ✅ Filter UI | ❌ |
| tags.json | ✅ Tag pages | ❌ | ✅ Filter chips | ❌ |
| assessments.json | ✅ Risk badges | ❌ | ❌ | ✅ Full assessment |
| personas.json | ❌ | ❌ | ✅ Persona picker | ❌ |

Note: vendors.json is generated by software-scrape to ensure referential integrity. sovereignsky-site can extend it with additional vendors (e.g., datacenter operators).

---

### Data Generation (software-scrape)

Software-scrape generates software-specific data files. Hugo only consumes the output.

```
software-scrape build process:

catalog/*.json (source of truth)
        │
        ▼
build-output.ts (with validation)
        │
        ├──► data/software/products.json      (full product data, enriched)
        ├──► data/software/products-lite.json (minimal for PWA)
        ├──► data/software/vendors.json       (ensures referential integrity)
        ├──► data/software/alternatives.json
        ├──► data/software/taxonomies.json    (merged from 4 taxonomy files)
        ├──► data/software/tags.json
        ├──► data/software/assessments.json
        └──► data/software/personas.json

        │
        ▼ (manual copy)

sovereignsky-site/data/
└── software/          ← from software-scrape
    ├── products.json
    ├── products-lite.json
    ├── vendors.json
    ├── alternatives.json
    ├── taxonomies.json
    ├── tags.json
    ├── assessments.json
    └── personas.json
        │
        ▼

Hugo build (consumes data, generates HTML)
```

**Key points:**
- Hugo does NOT generate data files - it only reads them
- vendors.json IS generated by software-scrape to ensure all manufacturer references are valid
- sovereignsky-site can extend/override vendor data if needed (e.g., add datacenter vendors)

### Build Validation Requirements

The `build-output.ts` script MUST validate data before writing output files:

| Validation | Action on Failure |
|------------|-------------------|
| Every `product.manufacturer` exists in vendors | **Error** - Build fails |
| Every `alternative.isSimilarTo[]` ID exists in products | **Warning** - Log missing, continue |
| Every `alternative.identifier` exists in products | **Warning** - Log orphaned, continue |
| Every `assessment.itemReviewed` exists in products | **Warning** - Log orphaned, continue |
| No circular alternative references (A→B→A) | **Warning** - Log cycles, continue |
| All required fields present per schema | **Error** - Build fails |

**Validation output example:**
```
✓ Validated 4,073 products
✓ Validated 2,406 vendors
✓ All manufacturer references valid
⚠ 3 alternatives reference missing products: [foo, bar, baz]
⚠ 2 assessments reference missing products: [old-tool, deprecated-app]
✓ No circular alternative references
✓ Build complete: 8 files written to data/software/
```

---

## Data Requirements Summary

Based on personas and journeys, the software data must support:

| Requirement | Used By | Priority |
|-------------|---------|----------|
| Product name, description, URL | All personas | Must have |
| NDSI score and risk level | IT Decision Maker, Compliance | Must have |
| Vendor country/jurisdiction | Compliance, Public Sector | Must have |
| Alternative products | All personas | Must have |
| Open source status | Developer | Must have |
| Self-hostable flag | Developer, Public Sector | Must have |
| Key concerns | Compliance | Should have |
| Mitigations | Compliance | Should have |
| Category/tags | All (for filtering) | Must have |
| Repository info | Developer | Nice to have |
| Applicable laws | Compliance | Nice to have |

---

## Open Requirements Questions

### REQ-Q1: NDSI Score Generation

How should NDSI scores be generated for 4,000+ products?

- [ ] AI-generated with "unverified" disclaimer
- [ ] Only products manually assessed get scores
- [ ] Inferred basic risk from metadata (country, open-source)
- [ ] Combination: inferred for all, AI-detailed for top 500

### REQ-Q2: Product Scope for SEO Pages

Which products should have dedicated Hugo pages?

- [ ] All 4,073 products
- [ ] Only assessed products (~100-500)
- [ ] Assessed + products with alternatives
- [ ] Top 1,000 by popularity/references

### REQ-Q3: Portfolio Builder Data

What data does the PWA portfolio builder need?

- [ ] Full product data (large download)
- [ ] Minimal: id, name, vendor, riskLevel (~200KB)
- [ ] Chunked by category
- [ ] Server-side search API

### REQ-Q4: Alternative Enrichment ✅ DECIDED

What should alternatives data include?

- [x] Just product ID references
- [ ] ID + name + risk level
- [ ] ID + name + risk + isOpenSource + selfHostable
- [ ] Full comparison data

**Decision:** Keep alternatives.json as direct copy with product ID references only. Product details (name, risk, vendor) are looked up from `products.json` at Hugo build time. This avoids data duplication and keeps maintenance simple. See "alternatives.json (Direct Copy)" section above.

### REQ-Q5: Integration with Other Databases

How should software link to laws/jurisdictions?

- [ ] Embedded jurisdiction data in product
- [ ] Reference by ID to laws database
- [ ] Both: key data embedded, full data linked
- [ ] No direct integration (separate concerns)

---

## Technical Requirements

### Output Location

```
software-scrape/
├── data/
│   └── software/           →  copy  →  sovereignsky-site/data/software/

sovereignsky-site/
└── data/
    └── software/           (from software-scrape, includes vendors.json)
```

**Vendor data ownership:**
- `vendors.json` is generated by software-scrape from scraped vendor data
- This ensures all product→vendor references are valid (referential integrity)
- sovereignsky-site can extend/override vendor data for additional use cases (e.g., datacenter operators)

### File Structure

**All files** (`data/software/`) - generated by software-scrape:

| File | Purpose | Primary Consumer |
|------|---------|------------------|
| products.json | Full product data | Hugo pages, Exposure report |
| products-lite.json | Minimal for search | PWA portfolio picker |
| vendors.json | Vendor/company data | Vendor pages, jurisdiction lookup |
| alternatives.json | Alternative mappings | Hugo alternative pages |
| taxonomies.json | Categories for filters | Filter UI |
| tags.json | Tag definitions | Filter chips |
| assessments.json | NDSI assessments | Risk badges, detailed view |
| personas.json | User personas | Persona picker |

Products in `products.json` reference vendors by ID (e.g., `"manufacturer": "microsoft"`). The vendor details are looked up from `vendors.json` at Hugo build time or PWA runtime.

### Schema Format ✅ DECIDED

- [x] Schema.org structure (SEO benefits)
- [ ] Simplified JSON (easier Hugo templating)

**Decision:** Use Schema.org structure with `@context`, `@type`, `ItemList`, and `DefinedTermSet` wrappers. This provides:
- SEO benefits (structured data for Google)
- Consistent vocabulary across all files
- Machine-readable linked data

Hugo templates access items via `.itemListElement` or `.hasDefinedTerm`. The slight template complexity is worth the SEO and interoperability benefits.

---

## Success Metrics

How will we know the software data is working?

1. **SEO traffic** - Product pages ranking for "[tool] alternative" searches
2. **Portfolio completion** - Users completing the risk assessment
3. **Report generation** - Exposure reports downloaded/shared
4. **Alternative discovery** - Clicks from product pages to alternatives

---

## Dependencies

- [ ] NDSI scoring methodology finalized
- [ ] Hugo template requirements confirmed
- [ ] PWA technical approach decided
- [ ] Laws/jurisdiction linking strategy

---

## Appendix A: Data Model

### Entity Relationship Diagram

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                              SOFTWARE CATALOG                                │
└─────────────────────────────────────────────────────────────────────────────┘

┌─────────────┐       ┌─────────────────┐       ┌─────────────┐
│   VENDOR    │       │     PRODUCT     │       │ ALTERNATIVE │
├─────────────┤       ├─────────────────┤       ├─────────────┤
│ identifier  │◄──────│ manufacturer    │       │ identifier  │
│ name        │   1:N │ identifier      │◄──────│ isSimilarTo │
│ addressCntry│       │ name            │   N:M │ sources[]   │
│ url         │       │ description     │       └─────────────┘
└─────────────┘       │ url             │
                      │ isOpenSource    │
                      │ selfHostable    │
                      │ applicationCat{}│──┐
                      │ tags[]          │──┼──┐
                      │ riskLevel       │  │  │  (from assessment)
                      │ riskScore       │  │  │  (from assessment)
                      │ isAlternativeFor│  │  │  (from alternatives)
                      └─────────────────┘  │  │
                                           │  │
                        ┌──────────────────┘  │
                        │                     │
                        ▼                     ▼
               ┌─────────────┐         ┌─────────────┐
               │  TAXONOMY   │         │    TAG      │
               ├─────────────┤         ├─────────────┤
               │ termCode    │         │ termCode    │
               │ name        │         │ name        │
               │ termSet     │         │ inDefinedTS │
               │ description │         │ description │
               │ productCount│         │ productCount│
               └─────────────┘         └─────────────┘

               ┌─────────────┐
               │   PERSONA   │
               ├─────────────┤
               │ termCode    │
               │ name        │
               │ description │
               │ filterCrit{}│──► TAXONOMY
               └─────────────┘
```

**Field name mapping (ERD → Actual Schema):**
| ERD | Schema | Notes |
|-----|--------|-------|
| `manufacturer` | `manufacturer` | String ID referencing vendor |
| `applicationCat{}` | `applicationCategory` | Object with technical[], business[], platforms[] |
| `riskLevel` | `riskLevel` | Integer 0-3 (enriched from assessments) |
| `riskScore` | `riskScore` | Decimal 0-3 (enriched from assessments) |
| `isAlternativeFor` | `isAlternativeFor` | Array of product IDs (enriched from alternatives) |
| `inDefinedTS` | `inDefinedTermSet` | Tag grouping (licensing, deployment, etc.) |

### Relationships

| From | To | Type | Description |
|------|-----|------|-------------|
| Product | Vendor | N:1 | Each product has one vendor |
| Product | Taxonomy | N:M | Products belong to multiple categories |
| Product | Tag | N:M | Products have multiple tags (flat labels) |
| Alternative | Product | 1:N | Each alternative lists multiple replacement products |
| Persona | Taxonomy | 1:N | Personas have relevant categories |

**Note:** Tags and Taxonomy are independent - no relationship between them.
- **Taxonomy** = flat categories grouped by termSet (technical, business, platforms, developer)
- **Tags** = flat labels (e.g., `open-source`, `self-hosted`, `gdpr-compliant`)

### Key Identifiers

All entities use kebab-case string identifiers:
- Products: `microsoft-teams`, `nextcloud`, `mattermost`
- Vendors: `microsoft`, `nextcloud-gmbh`, `mattermost-inc`
- Categories: `communication`, `cloud-storage`, `ci-cd`
- Tags: `open-source`, `self-hosted`, `gdpr-compliant`
- Alternatives: `slack`, `gcp-kubernetes`, `aws-s3` (any product with similar alternatives)

---

## Appendix B: Current Data Inventory

### Catalog Files (Source of Truth)

| File | Schema Type | Records | Description |
|------|-------------|---------|-------------|
| software-products.json | ItemList | 4,073 | All software products |
| software-alternatives.json | ItemList | 1,545 | Alternative mappings |
| software-vendors.json | ItemList | 2,406 | Vendor/company data |
| software-assessments.json | ItemList | 41 | Curated recommendations |
| software-taxonomy-technical.json | DefinedTermSet | ~30 | Technical categories |
| software-taxonomy-business.json | DefinedTermSet | ~20 | Business categories |
| software-taxonomy-platforms.json | DefinedTermSet | ~10 | Platform categories |
| software-taxonomy-developer.json | DefinedTermSet | ~15 | Developer tool categories |
| software-personas.json | DefinedTermSet | 9 | User personas |
| software-tags.json | DefinedTermSet | ~50 | Product tags |

### JSON Schemas

All data files are validated against JSON Schema (draft-07). Schemas are the source of truth for data structure.

#### Product Schema (`software-products.schema.json`)

```json
{
    "$schema": "http://json-schema.org/draft-07/schema#",
    "title": "Software Products",
    "description": "Schema for software product definitions using Schema.org vocabulary",
    "type": "object",
    "properties": {
        "@context": { "type": "string", "const": "https://schema.org" },
        "@type": { "type": "string", "const": "ItemList" },
        "name": { "type": "string", "description": "Name of this item list" },
        "description": { "type": "string", "description": "Description of this item list" },
        "numberOfItems": { "type": "integer", "minimum": 0 },
        "itemListElement": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "@type": { "type": "string", "const": "SoftwareApplication" },
                    "identifier": { "type": "string", "description": "Unique identifier (kebab-case)" },
                    "name": { "type": "string", "description": "Product name" },
                    "description": { "type": "string", "description": "Short product description" },
                    "descriptionSource": {
                        "type": "object",
                        "description": "Attribution for the description text",
                        "properties": {
                            "sourceName": { "type": "string" },
                            "sourceUrl": { "type": "string", "format": "uri" },
                            "license": { "type": "string" },
                            "fetchedAt": { "type": "string", "format": "date-time" }
                        },
                        "required": ["sourceName"]
                    },
                    "url": { "type": "string", "format": "uri", "description": "Official product website" },
                    "repository": {
                        "type": "object",
                        "properties": {
                            "url": { "type": "string", "format": "uri" },
                            "stars": { "type": "integer", "minimum": 0 },
                            "created_at": { "type": "string", "format": "date-time" },
                            "updated_at": { "type": "string", "format": "date-time" },
                            "last_checked": { "type": "string", "format": "date-time" }
                        },
                        "required": ["url"]
                    },
                    "manufacturer": { "type": "string", "description": "Reference to vendor identifier" },
                    "applicationCategory": {
                        "type": "object",
                        "additionalProperties": { "type": "array", "items": { "type": "string" } },
                        "description": "Taxonomy category assignments (business, technical, platforms)"
                    },
                    "isOpenSource": { "type": "boolean" },
                    "selfHostable": { "type": "boolean" },
                    "maturity": {
                        "type": "object",
                        "properties": {
                            "level": { "type": "integer", "minimum": 1, "maximum": 3 },
                            "source": {
                                "type": "object",
                                "properties": {
                                    "name": { "type": "string" },
                                    "level": { "type": "string" },
                                    "date": { "type": "string", "format": "date" }
                                },
                                "required": ["name"]
                            }
                        },
                        "required": ["level"]
                    },
                    "tags": { "type": "array", "items": { "type": "string" } },
                    "targetAudience": {
                        "type": "array",
                        "items": {
                            "type": "string",
                            "enum": ["platform-engineer", "developer", "sre", "devops", "devsecops",
                                     "architect", "security-engineer", "network-engineer", "data-engineer",
                                     "ml-engineer", "cluster-admin", "database-admin", "system-admin",
                                     "it-operations", "compliance-officer"]
                        }
                    },
                    "dataPortability": { "type": "string", "enum": ["none", "partial", "full"] },
                    "sources": {
                        "type": "array",
                        "items": {
                            "type": "object",
                            "properties": {
                                "sourceName": { "type": "string" },
                                "sourceUrl": { "type": "string", "format": "uri" },
                                "rawId": { "type": "string" },
                                "fetchedAt": { "type": "string", "format": "date-time" }
                            },
                            "required": ["sourceName"]
                        }
                    },
                    "dateModified": { "type": "string", "format": "date" },
                    "links": {
                        "type": "array",
                        "items": {
                            "type": "object",
                            "properties": {
                                "type": { "type": "string", "enum": ["blog", "chat", "documentation", "video", "statistics", "repository", "social", "other"] },
                                "url": { "type": "string", "format": "uri" },
                                "label": { "type": "string" }
                            },
                            "required": ["type", "url"]
                        }
                    }
                },
                "required": ["identifier", "name", "description", "manufacturer", "isOpenSource", "dateModified"]
            }
        }
    },
    "required": ["@context", "@type", "itemListElement"]
}
```

#### Alternative Schema (`software-alternatives.schema.json`)

```json
{
    "$schema": "http://json-schema.org/draft-07/schema#",
    "title": "Software Alternatives",
    "description": "Schema for software alternative relationships using Schema.org vocabulary",
    "type": "object",
    "properties": {
        "@context": { "type": "string", "const": "https://schema.org" },
        "@type": { "type": "string", "const": "ItemList" },
        "name": { "type": "string" },
        "description": { "type": "string" },
        "numberOfItems": { "type": "integer", "minimum": 0 },
        "itemListElement": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "identifier": { "type": "string", "description": "Product identifier that has alternatives" },
                    "isSimilarTo": {
                        "type": "array",
                        "items": { "type": "string" },
                        "description": "List of alternative product identifiers"
                    },
                    "sources": {
                        "type": "array",
                        "items": {
                            "type": "object",
                            "properties": {
                                "sourceName": { "type": "string" },
                                "sourceUrl": { "type": "string", "format": "uri" },
                                "fetchedAt": { "type": "string", "format": "date-time" }
                            },
                            "required": ["sourceName"]
                        }
                    },
                    "dateModified": { "type": "string", "format": "date" }
                },
                "required": ["identifier", "isSimilarTo", "dateModified"]
            }
        }
    },
    "required": ["@context", "@type", "itemListElement"]
}
```

#### Vendor Schema (`software-vendors.schema.json`)

```json
{
    "$schema": "http://json-schema.org/draft-07/schema#",
    "title": "Software Vendors",
    "description": "Schema for software vendor definitions using Schema.org vocabulary",
    "type": "object",
    "properties": {
        "@context": { "type": "string", "const": "https://schema.org" },
        "@type": { "type": "string", "const": "ItemList" },
        "name": { "type": "string" },
        "description": { "type": "string" },
        "numberOfItems": { "type": "integer", "minimum": 0 },
        "itemListElement": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "@type": { "type": "string", "const": "Organization" },
                    "identifier": { "type": "string", "description": "Unique vendor identifier (kebab-case)" },
                    "name": { "type": "string", "description": "Vendor name" },
                    "addressCountry": { "type": "string", "description": "ISO 3166-1 alpha-2 country code" },
                    "url": { "type": "string", "format": "uri", "description": "Vendor website URL" },
                    "description": { "type": "string" },
                    "dateModified": { "type": "string", "format": "date" }
                },
                "required": ["identifier", "name", "addressCountry", "url", "dateModified"]
            }
        }
    },
    "required": ["@context", "@type", "itemListElement"]
}
```

#### Taxonomy Schema (`software-taxonomy.schema.json`)

Used for taxonomies, tags, and personas (DefinedTermSet files).

```json
{
    "$schema": "http://json-schema.org/draft-07/schema#",
    "title": "Software Taxonomy",
    "description": "Schema for software taxonomy, personas, and tags using Schema.org vocabulary",
    "type": "object",
    "properties": {
        "@context": { "type": "string", "const": "https://schema.org" },
        "@type": { "type": "string", "const": "DefinedTermSet" },
        "name": { "type": "string", "description": "Name of this taxonomy/term set" },
        "description": { "type": "string", "description": "Description of this taxonomy/term set" },
        "hasDefinedTerm": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "@type": { "type": "string", "const": "DefinedTerm" },
                    "termCode": { "type": "string", "description": "Unique identifier (kebab-case)" },
                    "name": { "type": "string", "description": "Human-readable name" },
                    "description": { "type": "string", "description": "Detailed description of the term" },
                    "icon": { "type": "string", "description": "Icon identifier" },
                    "parentTermCode": { "type": "string", "description": "Parent term for hierarchical taxonomies" },
                    "inDefinedTermSet": { "type": "string", "description": "Group/category this term belongs to (for tags)" },
                    "taxonomy": { "type": ["string", "null"], "description": "Associated taxonomy file (for personas)" },
                    "filterCriteria": { "type": "object", "description": "Filtering criteria for this persona" },
                    "exampleQueries": { "type": "array", "items": { "type": "string" } },
                    "dateModified": { "type": "string", "format": "date" }
                },
                "required": ["termCode", "name", "description", "dateModified"],
                "additionalProperties": true
            },
            "minItems": 1
        }
    },
    "required": ["@context", "@type", "name", "description", "hasDefinedTerm"]
}
```

#### Assessment Schema (`software-assessments.schema.json`)

NDSI and other sovereignty risk assessments.

```json
{
    "$schema": "http://json-schema.org/draft-07/schema#",
    "title": "Software Assessments",
    "description": "Schema for software risk and compliance assessments using Schema.org vocabulary",
    "type": "object",
    "properties": {
        "@context": { "type": "string", "const": "https://schema.org" },
        "@type": { "type": "string", "const": "ItemList" },
        "name": { "type": "string" },
        "description": { "type": "string" },
        "numberOfItems": { "type": "integer", "minimum": 0 },
        "itemListElement": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "@type": { "type": "string", "const": "Review" },
                    "itemReviewed": { "type": "string", "description": "Reference to product identifier" },
                    "framework": { "type": "string", "description": "Assessment framework (e.g., ndsi, eu_csf)" },
                    "version": { "type": "string", "description": "Version of the framework used" },
                    "datePublished": { "type": "string", "format": "date" },
                    "reviewRating": {
                        "type": "object",
                        "properties": {
                            "@type": { "type": "string", "const": "Rating" },
                            "ratingValue": { "type": "number", "minimum": 0 },
                            "bestRating": { "type": "number" },
                            "worstRating": { "type": "number" }
                        },
                        "required": ["ratingValue", "bestRating", "worstRating"]
                    },
                    "riskLevel": { "type": "integer", "minimum": 0 },
                    "scores": {
                        "type": "object",
                        "additionalProperties": {
                            "type": "object",
                            "properties": {
                                "score": { "type": "integer", "minimum": 0 },
                                "rationale": { "type": "string" }
                            },
                            "required": ["score"]
                        }
                    },
                    "negativeNotes": { "type": "array", "items": { "type": "string" } },
                    "suggestedActions": {
                        "type": "array",
                        "items": {
                            "type": "object",
                            "properties": {
                                "title": { "type": "string" },
                                "description": { "type": "string" },
                                "effort": { "type": "string", "enum": ["low", "medium", "high"] },
                                "impact": { "type": "string", "enum": ["low", "medium", "high"] },
                                "requires_license": { "type": "string" },
                                "url": { "type": "string", "format": "uri" }
                            },
                            "required": ["title", "description"]
                        }
                    },
                    "citation": { "type": "array", "items": { "type": "string", "format": "uri" } },
                    "dateModified": { "type": "string", "format": "date" }
                },
                "required": ["itemReviewed", "framework", "version", "datePublished", "reviewRating", "riskLevel", "dateModified"]
            }
        }
    },
    "required": ["@context", "@type", "itemListElement"]
}
```

#### Canonical Products Schema (`canonical-products.schema.json`)

Product ID deduplication registry.

```json
{
    "$schema": "http://json-schema.org/draft-07/schema#",
    "$id": "canonical-products.schema.json",
    "title": "Canonical Product Registry",
    "description": "Single source of truth for product IDs and their aliases",
    "type": "object",
    "required": ["$schema", "products"],
    "additionalProperties": false,
    "properties": {
        "$schema": { "type": "string" },
        "$comment": { "type": "string" },
        "products": {
            "type": "object",
            "description": "Map of canonical product IDs to their metadata",
            "additionalProperties": {
                "type": "object",
                "required": ["name", "aliases"],
                "additionalProperties": false,
                "properties": {
                    "name": { "type": "string", "minLength": 1 },
                    "aliases": {
                        "type": "array",
                        "items": { "type": "string", "minLength": 1 },
                        "uniqueItems": true
                    },
                    "note": { "type": "string" }
                }
            }
        }
    }
}
```

#### Framework Schema (`framework.schema.json`)

Defines assessment frameworks like NDSI.

```json
{
    "$schema": "http://json-schema.org/draft-07/schema#",
    "$id": "framework.schema.json",
    "title": "Sovereignty Assessment Framework",
    "description": "Schema for sovereignty assessment frameworks (EU-CSF, NDSI, etc.)",
    "type": "object",
    "required": ["id", "name", "version", "description", "scoring", "levels", "dimensions", "updated_at"],
    "properties": {
        "id": { "type": "string", "pattern": "^[a-z0-9-]+$" },
        "name": { "type": "string" },
        "version": { "type": "string", "pattern": "^[0-9]+\\.[0-9]+(\\.[0-9]+)?$" },
        "description": { "type": "string" },
        "source": { "type": "string" },
        "scoring": {
            "type": "object",
            "required": ["min", "max", "labels", "calculation", "guidance"],
            "properties": {
                "min": { "type": "integer" },
                "max": { "type": "integer" },
                "labels": { "type": "object", "additionalProperties": { "type": "string" } },
                "calculation": { "type": "string", "enum": ["average", "weighted_average", "max"] },
                "guidance": { "type": "object", "additionalProperties": { "type": "string" } }
            }
        },
        "levels": {
            "type": "object",
            "additionalProperties": {
                "type": "object",
                "required": ["max_avg", "label", "description"],
                "properties": {
                    "max_avg": { "type": "number" },
                    "label": { "type": "string" },
                    "description": { "type": "string" },
                    "color": { "type": "string" },
                    "recommendation": { "type": "string" }
                }
            }
        },
        "dimensions": {
            "type": "array",
            "items": {
                "type": "object",
                "required": ["id", "name", "description"],
                "properties": {
                    "id": { "type": "string", "pattern": "^[a-z_]+$" },
                    "code": { "type": "string" },
                    "name": { "type": "string" },
                    "description": { "type": "string" },
                    "source": { "type": "string" },
                    "weight": { "type": "number", "minimum": 0 },
                    "considerations": { "type": "array", "items": { "type": "string" } }
                }
            },
            "minItems": 1
        },
        "derived_fields": {
            "type": "object",
            "additionalProperties": {
                "type": "object",
                "required": ["description", "rule"],
                "properties": {
                    "description": { "type": "string" },
                    "rule": { "type": "string" }
                }
            }
        },
        "updated_at": { "type": "string", "format": "date" }
    }
}
```

#### Schema Notes

- **`manufacturer`** in products is a string ID referencing `vendors.json` - vendor details (name, country) are looked up at build/runtime
- **`isSimilarTo`** in alternatives contains product IDs - names looked up from products.json
- **`addressCountry`** uses ISO 3166-1 alpha-2 codes ("XX" = unknown)
- **Taxonomies** are flat, grouped by file (technical, business, platforms, developer)
- **Tags** use `inDefinedTermSet` for grouping (licensing, deployment, sovereignty)
- **Canonical products** maps aliases to canonical IDs for deduplication across sources

### Data Statistics

| Metric | Count |
|--------|-------|
| Total products | 4,073 |
| Open source products | 2,068 (51%) |
| Products with repository | 2,030 (50%) |
| Products with alternatives | 1,891 (46%) |
| Unique vendors | 2,406 |
| Alternative mappings | 1,545 |
| Total alternative relationships | 7,737 |

### Data Sources

| Source | Products | License |
|--------|----------|---------|
| euro-stack | ~1,100 | Verify |
| openalternative | 649 | Verify |
| cncf-landscape | ~1,354 | CC-BY-4.0 |
| switching-software | ~200 | CC-BY-SA-4.0 |
| cloud-service-map | ~582 | Public docs |

---

## Appendix C: NDSI Framework Reference

The Norwegian Digital Sovereignty Index (NDSI) assesses products across 10 dimensions:

| Dimension | Score Range | Description |
|-----------|-------------|-------------|
| Strategic | 0-3 | Vendor ownership, headquarters location |
| Legal | 0-3 | Applicable laws (CLOUD Act, GDPR) |
| Data | 0-3 | Data residency, encryption options |
| Operational | 0-3 | Dependency on vendor infrastructure |
| Supply Chain | 0-3 | Third-party dependencies |
| Technology | 0-3 | Proprietary vs open standards |
| Security | 0-3 | Security certifications, practices |
| Environment | 0-3 | Sustainability commitments |
| National Security | 0-3 | Critical infrastructure implications |
| Local Presence | 0-3 | Local support, partners |

### Dimension Scoring (per dimension)

Each dimension is scored 0-3:

| Score | Label | Meaning |
|-------|-------|---------|
| 0 | Full sovereignty | No concerns in this dimension |
| 1 | Minor concerns | Limited exposure, manageable risk |
| 2 | Moderate concerns | Notable exposure requiring attention |
| 3 | Significant concerns | High exposure, action recommended |

### Overall Risk Score

**Calculation:** Weighted average of all dimension scores (0.0 - 3.0 scale)

**Risk Levels:** The `riskLevel` integer (0-3) is derived from the weighted average `riskScore`:

| riskLevel | riskScore Range | Label | Recommendation |
|-----------|-----------------|-------|----------------|
| 0 | 0.0 - 1.0 | Low | Continue monitoring |
| 1 | 1.1 - 2.0 | Moderate | Review and document |
| 2 | 2.1 - 2.5 | Elevated | Plan mitigation |
| 3 | 2.6 - 3.0 | High | Priority action required |

**Note:** Individual dimension scores (0-3 integers) feed into the weighted average. The overall `riskScore` is a decimal (e.g., 2.3), and `riskLevel` is the corresponding bucket (0-3 integer).

---

## Changelog

| Date | Change |
|------|--------|
| 2025-12-30 | Initial requirements document with strategic context |
| 2025-12-30 | Added Static vs Interactive section, appendices |
| 2025-12-30 | Updated URL structure: `/software/alternatives/`, `/vendors/` as shared |
| 2025-12-30 | ~~Clarified vendors.json ownership (sovereignsky-site)~~ → superseded below |
| 2025-12-30 | Fixed ERD: taxonomy is flat (no parent-child), grouped by termSet |
| 2025-12-30 | Embedded full JSON schemas inline (document is now self-contained) |
| 2025-12-30 | Fixed Hugo template example (.ndsi.riskLevel → .riskLevel) |
| 2025-12-30 | Fixed ERD field names to match actual schemas |
| 2025-12-30 | Added selfHostable, tags[], vendorCountry to products-lite.json schema |
| 2025-12-30 | Added productCount to taxonomies.json term schema |
| 2025-12-30 | Defined complete enriched products.json schema with example |
| 2025-12-30 | Clarified alternatives.json as direct copy (no enrichment needed) |
| 2025-12-30 | Aligned NDSI scoring: dimension labels vs overall risk levels |
| 2025-12-30 | Decided Schema.org format (REQ-Q4, Schema Format marked as decided) |
| 2025-12-30 | **vendors.json now generated by software-scrape** (ensures referential integrity) |
| 2025-12-30 | Added `assessmentMethod` field (manual/inferred/none) for score transparency |
| 2025-12-30 | Updated products-lite.json size estimate (~500KB-1MB, ~100-200KB gzipped) |
| 2025-12-30 | Added Build Validation Requirements section with integrity checks |
| 2025-12-30 | **Added source vetting fields**: `sourceAttribution[]`, `maxSourceTrustLevel` (from software-sources.json) |
| 2025-12-30 | Added `vettedBy[]` to products-lite.json for trust-based filtering |
| 2025-12-30 | Fixed nullable types: `riskLevel`, `riskScore`, `maxSourceTrustLevel` can be null |
