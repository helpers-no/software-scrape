# Software Scrape

A TypeScript tool to discover, categorize, and map relationships between software tools and services by scraping multiple sources.

## Purpose

This repository contains modular scrapers that gather software data from various online catalogs (AlternativeTo, GitHub topics, Product Hunt, Flathub, and more). The main goal is to **create a comprehensive, normalized dataset of software tools and their relationships** that powers the **[sovereignsky.no](https://sovereignsky.no)** website.

The scraped and normalized data is consumed by **sovereignsky.no**, a [Hugo](https://gohugo.io/) static site built with the [Blowfish](https://blowfish.page/) template. This website helps users discover and compare software tools, especially focusing on alternatives to proprietary software.

Key objectives:
1. **Scrape multiple sources** - Unified pipeline for collecting software metadata from diverse catalogs
2. **Categorize software** - Organize tools by their function and purpose with canonical schema
3. **Map alternatives** - Connect software tools that serve similar purposes
4. **Discover relationships** - Find connections between proprietary and open-source alternatives
5. **Feed sovereignsky.no** - Provide clean, normalized data to the sovereignsky.no Hugo website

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

Output is saved to `data/normalized/<source>.json`.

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
└── scrapers/
    ├── euro-stack/         # Example: euro-stack.com scraper
    │   ├── index.ts
    │   └── README.md
    ├── alternativeto/      # Placeholder for AlternativeTo scraper
    └── README.md           # Scrapers index with registry table

data/
├── raw/                    # Raw downloads from sources (if needed)
└── normalized/             # Normalized JSON output from scrapers

data-schema/                # Canonical JSON Schema definitions and sample data
├── schema/                 # JSON Schema files for products, vendors, assessments, etc.
├── *.json                  # Sample/seed data files
├── validate.js             # Schema validation script
└── README.md               # Schema documentation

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

The `data-schema/` folder contains the canonical JSON Schema definitions for the software catalog. Before pushing data to sovereignsky.no, validate all data files:

```bash
cd data-schema
yarn install        # First time only
npm run validate
```

See [data-schema/README.md](data-schema/README.md) for full schema documentation.

## Adding a New Scraper

1. Create a folder under `src/scrapers/<source>/`
2. Implement `src/scrapers/<source>/index.ts` with a `run()` function returning `Software[]`
3. Add the scraper to `src/core/registry.ts`
4. Test with `npm run scrape <source>`

See `src/scrapers/euro-stack/` for a complete example.

## Schema

Every scraped record follows the `Software` interface in `src/core/schema.ts`:

```typescript
interface Software {
  id: string;                    // canonical ID (slug)
  name: string;
  description?: string;
  homepage?: string;
  categories: string[];
  tags?: string[];
  sources: SourceProvenance[];   // where the data came from
  createdAt?: string;
  updatedAt?: string;
}
```

## Scrapers Registry

See [src/scrapers/README.md](src/scrapers/README.md) for the full list of implemented and planned scrapers.

## Features (in development)

- [x] CLI for running scrapers
- [x] Scraper registry and modular architecture
- [x] TypeScript interfaces and JSON schema
- [ ] Relationship graph builder
- [ ] Storage adapters (JSON + SQLite)
- [ ] Deduplication and normalization utilities
- [ ] Graph export (GraphML, GEXF)
- [ ] Tests and CI/CD





