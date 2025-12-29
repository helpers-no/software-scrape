# Software Scrape

A TypeScript tool to discover, categorize, and map relationships between software tools and services by scraping multiple sources.

## Purpose

This repository contains modular scrapers that gather software data from various online catalogs (AlternativeTo, GitHub topics, Product Hunt, Flathub, and more). The main goal is to **create a comprehensive, normalized dataset of software tools and their relationships** that powers the **[sovereignsky.no](https://sovereignsky.no)** website.

The scraped and normalized data is consumed by **sovereignsky.no**, a [Hugo](https://gohugo.io/) static site built with the [Blowfish](https://blowfish.page/) template. This website helps users discover and compare software tools, especially focusing on alternatives to proprietary software.

Key objectives:
1. **Scrape multiple sources** - Unified pipeline for collecting software metadata from diverse catalogs
2. **Categorize software** - Multi-dimensional taxonomies (business, technical, developer, platforms)
3. **Map alternatives** - Connect software tools that serve similar purposes
4. **Support user personas** - Developer, business, privacy-conscious, enterprise, and more
5. **Tag-based filtering** - Cross-cutting tags for compliance, deployment, licensing, etc.
6. **Feed sovereignsky.no** - Provide clean, normalized data to the sovereignsky.no Hugo website

## Example Use Cases

Find relationships between tools like:
- Microsoft Word ↔ LibreOffice Writer ↔ Google Docs
- Adobe Photoshop ↔ GIMP ↔ Photopea
- Slack ↔ Microsoft Teams ↔ Mattermost

## Quick Start

### Install dependencies

```bash
npm install
```

### Run scrapers

List available scrapers:
```bash
npm run scrape -- --list
```

Run a specific scraper (e.g., euro-stack):
```bash
npm run scrape euro-stack
```

Run all implemented scrapers:
```bash
npm run scrape -- --all
```

Scraper output is saved to `scraped/normalized/<source>.json`.

### Build the catalog

After scraping, build the unified catalog:
```bash
npm run catalog:build
```

This merges normalized scraper data into the canonical schema files in `catalog/`.

### Validate the catalog

Validate the catalog against the JSON schemas:
```bash
npm run catalog:validate
```

## Data Pipeline

The project uses a two-stage pipeline:

```
Stage 1: Scrape                    Stage 2: Build Catalog
─────────────────                  ─────────────────────
euro-stack.com                     scraped/normalized/*.json
switching.software                          │
       │                                    ▼
       ▼                           npm run catalog:build
npm run scrape <source>                     │
       │                                    ▼
       ▼                              catalog/
scraped/normalized/                ├── software-products.json (1,448 products)
├── euro-stack.json                ├── software-vendors.json (985 vendors)
├── euro-stack-alternatives.json   ├── software-alternatives.json
├── switching-software.json        ├── software-taxonomy-*.json (4 taxonomies)
└── switching-software-...         ├── software-personas.json (9 personas)
                                   └── software-tags.json (34 tags)
```

**Stage 1** fetches and normalizes data from external sources.
**Stage 2** merges normalized data into the canonical schema, applying ID mappings and deduplication.

## Project Structure

```
src/
├── index.ts                 # CLI entry point (scrape command handler)
├── core/
│   ├── schema.ts           # TypeScript interfaces (Software, Relationship, SourceProvenance)
│   ├── http.ts             # HTTP client with retry/backoff
│   ├── registry.ts         # Scraper registry and loader
│   ├── storage.ts          # Storage adapter interface (future)
│   └── normalize.ts        # Normalization utilities (future)
├── catalog/
│   └── build-catalog.ts    # Catalog builder (merges normalized data to catalog/)
└── scrapers/
    ├── euro-stack/         # Euro Stack alternatives catalog
    │   ├── index.ts                      # Main scraper
    │   ├── types.ts                      # TypeScript interfaces
    │   ├── euro-stack-category-map.json  # Category ID mapping
    │   ├── euro-stack-product-map.json   # Product ID mapping
    │   └── README.md
    ├── switching-software/ # Privacy-focused alternatives (switching.software)
    │   ├── index.ts                      # Main scraper
    │   ├── types.ts                      # TypeScript interfaces
    │   ├── PLAN.md                       # Implementation plan
    │   └── README.md
    ├── alternativeto/      # Placeholder for AlternativeTo scraper
    └── README.md           # Scrapers index with registry table

scraped/
├── raw/                    # Raw downloads from sources (gitignored)
└── normalized/             # Normalized JSON output from scrapers

catalog/                    # Canonical JSON Schema definitions and catalog data
├── schema/                     # JSON Schema files for products, vendors, assessments, etc.
├── software-products.json      # Product catalog (output from catalog:build)
├── software-vendors.json       # Vendor registry
├── software-alternatives.json  # Alternative relationships
├── software-assessments.json   # Risk/sovereignty assessments
├── software-taxonomy-business.json   # Business function categories
├── software-taxonomy-technical.json  # Technical categories
├── software-taxonomy-developer.json  # Developer/cloud categories
├── software-taxonomy-platforms.json  # Platform categories
├── software-personas.json      # User personas with filter criteria
├── software-tags.json          # Cross-cutting tags (compliance, deployment, etc.)
├── validate.js                 # Schema validation script
└── README.md                   # Schema documentation

sovereignsky-site-data/     # Symbolic link to /Users/terje.christensen/learn/projects-2025/sovereignsky-site/data
                            # (Reference to sovereignsky.no website data for context)

package.json
tsconfig.json
```

## Linked Data

The `sovereignsky-site-data/` folder is a symbolic link pointing to the data directory of the sovereignsky-site repository. This allows this project to understand and reference the existing data structure and content from the sovereignsky.no website.

**sovereignsky.no** is a [Hugo](https://gohugo.io/) static site built with the [Blowfish](https://blowfish.page/) template. The scrapers in this repository generate normalized software data that is consumed by that Hugo site to populate its content and enable software discovery and comparison features.

To set up the symlink:

```bash
ln -s /Users/terje.christensen/learn/projects-2025/sovereignsky-site/data sovereignsky-site-data
```

### sovereignsky-site-data Structure

The linked data directory contains several JSON files that define the sovereignsky.no data model:

| File | Purpose |
|---|---|
| `products.json` | Core dataset of software products with metadata, vendor info, use areas, risk assessments (NDSI scores), key concerns, and mitigation strategies |
| `vendors.json` | Registry of software vendors/publishers with ID, name, country, and website |
| `useAreas.json` | Taxonomy of functional categories (Communication, Collaboration, Project Management, Office Suite, Finance, etc.) used to classify products |
| `laws.json` | Database of laws/regulations affecting software choice (GDPR, CLOUD Act, FISA 702, AI Act, DORA, etc.) with classifications of privacy/access/surveillance provisions |
| `jurisdictions.json` | Geographic and regulatory jurisdictions (EU, USA, Norway, UK, China, Australia, etc.) for legal/compliance context |
| `regions.json` | Regional groupings and metadata |
| `datacenters.json` | Cloud datacenter locations and regional information |
| `productsList.json` | Simplified product listing (used in UI/export) |
| `tag-vocabulary.json` | Controlled vocabulary for tags (laws, jurisdictions, concepts, audience, technical tags) to ensure consistent cross-linking |
| `frameworks/` | Assessment frameworks (EU-CSF, NDSI) with scoring methodologies |
| `schemas/` | JSON Schema files validating the structure of products, vendors, laws, jurisdictions, frameworks, use areas, and datacenters |

The scrapers in this repository should consume and augment this dataset with new product discoveries from online sources.

## Data Schema & Validation

The `catalog/` folder contains the canonical JSON Schema definitions for the software catalog. Before pushing data to sovereignsky.no, validate all data files:

```bash
cd catalog
yarn install        # First time only
npm run catalog:validate
```

See [catalog/README.md](catalog/README.md) for full schema documentation.

## Adding a New Scraper

1. Copy `src/scrapers/euro-stack/euro-stack-plan.md` as a template
2. Create a folder under `src/scrapers/<source>/`
3. Implement `src/scrapers/<source>/index.ts` with a `run()` function returning `Software[]`
4. Create mapping files (e.g., `<source>-product-map.json`, `<source>-category-map.json`)
5. Add the scraper to `src/core/registry.ts`
6. Update `src/catalog/build-catalog.ts` to include the new source
7. Test with `npm run scrape <source> && npm run catalog:build && npm run catalog:validate`

See `src/scrapers/euro-stack/` for a complete example.

## Schema

Every scraped record follows the `Software` interface in `src/core/schema.ts`:

```typescript
interface Software {
  identifier: string;            // canonical ID (slug)
  name: string;
  description?: string;
  url?: string;                  // homepage URL
  applicationCategory: string[]; // category assignments
  tags?: string[];
  sources: SourceProvenance[];   // where the data came from
  dateModified?: string;         // ISO date (YYYY-MM-DD)
}
```

The catalog uses [Schema.org](https://schema.org) vocabulary for field naming. See [catalog/README.md](catalog/README.md) for full schema documentation.

## Scrapers Registry

See [src/scrapers/README.md](src/scrapers/README.md) for the full list of implemented and planned scrapers.

## Features

### Implemented
- [x] CLI for running scrapers (`npm run scrape`)
- [x] Scraper registry and modular architecture
- [x] TypeScript interfaces and JSON schemas
- [x] Multi-source catalog builder with deduplication
- [x] Schema.org vocabulary alignment
- [x] **Multi-dimensional taxonomies** - Business, technical, developer, platform categories
- [x] **User personas** - 9 personas with filter criteria (developer, business, privacy-conscious, etc.)
- [x] **Cross-cutting tags** - 34 tags for compliance, deployment, licensing, etc.

### Scrapers
- [x] **euro-stack** - Euro Stack alternatives catalog
- [x] **switching-software** - Privacy-focused alternatives from switching.software

### In Development
- [ ] CNCF Landscape scraper (cloud-native infrastructure)
- [ ] awesome-selfhosted scraper
- [ ] Relationship graph builder
- [ ] Graph export (GraphML, GEXF)
- [ ] Tests and CI/CD





