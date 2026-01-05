# Euro-Stack Scraper

Scrapes software solutions from [euro-stack.com](https://euro-stack.com/), a directory of European-made and European-supported digital solutions.

## Features

- **1,100+ software solutions** with detailed metadata
- **60 categories** covering software development, DevOps, collaboration, security, and more
- **170+ alternatives** mapping non-European software to European alternatives
- **European focus** with country of origin data
- **Open source indicators** for each solution
- **Resumable** - uses cached HTML files to avoid re-fetching
- **Rate limited** - 500ms between requests to be respectful

## Usage

### Full Workflow

**Run inside devcontainer.** See [CLAUDE.md](../../../CLAUDE.md).

```bash
# Step 1: Scrape euro-stack.com
npm run scrape euro-stack

# Step 2: Run tests (validates output)
npm test

# Step 3: Build catalog (merge to catalog/)
npm run catalog:build

# Step 4: Validate catalog
npm run catalog:validate
```

### Run Scraper Only

```bash
npm run scrape euro-stack
```

### Output Files

Three normalized output files are generated in `scraped/normalized/`:

| File | Description |
|------|-------------|
| `euro-stack.json` | Software solutions (1,100+ records) |
| `euro-stack-categories.json` | Category definitions (60 records) |
| `euro-stack-alternatives.json` | Alternative relationships (170+ records) |

## How It Works

The scraper runs in 5 phases:

### Phase 1: Category Discovery
- Fetches `https://euro-stack.com/categories/`
- Parses category names, slugs, and solution counts
- Output: `scraped/raw/euro-stack/categories.json`

### Phase 2: Solution Discovery
- Fetches each category page (60 pages)
- Extracts solution slugs and category assignments
- Output: `scraped/raw/euro-stack/solutions-unique.json`

### Phase 3: Solution Details
- Fetches each solution page (1,100+ pages)
- Parses: name, description, country, open source status, homepage, source code URL
- Output: `scraped/raw/euro-stack/solutions-complete.json`

### Phase 4: Normalization
- Transforms euro-stack data to `Software` interface
- Maps categories to our taxonomy
- Adds tags: `country:XX`, `open-source`, `european`

### Phase 5: Alternatives
- Fetches `https://euro-stack.com/alternatives/`
- Parses each alternative page to extract European solution alternatives
- Output: `scraped/raw/euro-stack/alternatives-complete.json`

### Phase 6: Catalog Build
After scraping, build the unified catalog:
```bash
npm run catalog:build
```

This phase:
- Applies ID mappings from `euro-stack-product-map.json` and `euro-stack-category-map.json`
- Merges products, vendors, and alternatives into `catalog/software-*.json`
- Generates vendor entries from product homepages
- Merges categories into taxonomy files

## Data Structures

### Software (euro-stack.json)

```json
{
  "id": "nextcloud-hub",
  "name": "Nextcloud Hub",
  "description": "Nextcloud Hub is a secure, integrated collaboration platform...",
  "homepage": "https://nextcloud.com/hub/",
  "categories": ["collaboration"],
  "tags": ["country:DE", "open-source", "european"],
  "sources": [{
    "sourceName": "euro-stack",
    "sourceUrl": "https://euro-stack.com/solutions/nextcloud-hub",
    "rawId": "nextcloud-hub",
    "fetchedAt": "2025-12-22T17:44:29.368Z"
  }],
  "updatedAt": "2025-12-22T17:44:29.369Z"
}
```

### Category (euro-stack-categories.json)

```json
{
  "id": "collaboration",
  "name": "Collaboration",
  "description": "Software for team communication and collaboration.",
  "solutionCount": 45,
  "source": {
    "sourceName": "euro-stack",
    "sourceUrl": "https://euro-stack.com/categories/collaboration",
    "fetchedAt": "2025-12-22T17:44:29.368Z"
  }
}
```

### Alternative (euro-stack-alternatives.json)

```json
{
  "id": "google-workspace",
  "name": "Google Workspace",
  "solutions": ["nextcloud-hub", "collabora-online", "onlyoffice", ...],
  "source": {
    "sourceName": "euro-stack",
    "sourceUrl": "https://euro-stack.com/alternatives/google-workspace",
    "fetchedAt": "2025-12-22T17:44:29.368Z"
  }
}
```

The `solutions` array contains IDs that reference software in `euro-stack.json`.

## Relational Structure

The three output files are linked by IDs:

```
euro-stack.json
  └── categories: ["collaboration"]  ──→  euro-stack-categories.json[id="collaboration"]

euro-stack-alternatives.json
  └── solutions: ["nextcloud-hub"]   ──→  euro-stack.json[id="nextcloud-hub"]
```

## Cached Files

Raw HTML is cached in `scraped/raw/euro-stack/` to enable:
- Resumable runs (skip already-fetched pages)
- Re-parsing without re-fetching
- Debugging and inspection

```
scraped/raw/euro-stack/
├── categories.html           # Categories page
├── categories.json           # Parsed categories
├── categories/               # Individual category pages
│   └── {slug}.html
├── solutions-unique.json     # Solution index
├── solutions/                # Individual solution pages
│   └── {slug}.html
├── solutions-complete.json   # Parsed solution details
├── alternatives.html         # Alternatives listing page
├── alternatives-index.json   # Alternative slugs
├── alternatives/             # Individual alternative pages
│   └── {slug}.html
└── alternatives-complete.json # Parsed alternative details
```

## ID Mapping

Two mapping files normalize euro-stack IDs to canonical IDs:

### Product Mapping (`euro-stack-product-map.json`)

Maps product IDs to canonical IDs (e.g., for major vendors):

| Euro-stack ID | Canonical ID |
|---------------|--------------|
| `microsoft-teams` | `ms-teams` |
| `microsoft-azure` | `azure` |
| `amazon-web-services-aws` | `aws` |
| `google-cloud-platform-gcp` | `gcp` |

### Category Mapping (`euro-stack-category-map.json`)

Maps category IDs to taxonomy IDs:

| Euro-stack | Taxonomy ID |
|------------|-------------|
| `backend-as-a-service-baas` | `baas` |
| `content-delivery-network` | `cdn` |
| `platform-as-a-service-paas` | `paas` |
| `other` | `_skip` (excluded) |

## Statistics

From last scrape (December 2025):
- **1,103 solutions**
- **60 categories**
- **171 alternatives**
- **751 open source** (68.1%)
- **454 European** (41.2%)

Top countries:
1. France (178)
2. Germany (103)
3. Switzerland (45)
4. Netherlands (27)
5. Belgium (15)

## Files

```
src/scrapers/euro-stack/
├── index.ts                      # Main scraper (run function)
├── types.ts                      # TypeScript interfaces
├── euro-stack-product-map.json   # Product ID mapping (source → canonical)
├── euro-stack-category-map.json  # Category ID mapping (source → taxonomy)
├── euro-stack-plan.md            # Implementation plan (template for new scrapers)
└── README.md                     # This file
```

## Development

### Force re-fetch

Delete the cached HTML files to force re-fetching:

```bash
rm -rf scraped/raw/euro-stack/
npm run scrape euro-stack
```

### Force re-fetch alternatives only

```bash
rm -rf scraped/raw/euro-stack/alternatives*
npm run scrape euro-stack
```
