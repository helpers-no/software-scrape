# Adding a New Domain

This guide explains how to add a new content domain to the project.

## Overview

The project is organized into domains, each representing a different type of content:
- **software** - Open source tools, cloud services, alternatives
- **datacenters** - EU/sovereign cloud providers, colocation facilities
- **events** - Tech conferences, meetups, webinars
- **laws** - GDPR, Digital Services Act, AI Act, regulations
- **media** - News sources, thought leaders, blogs

## Directory Structure

Each domain follows a consistent structure:

```
src/
├── types/
│   └── <domain>.ts           # Domain-specific types
│
├── domains/
│   └── <domain>/
│       ├── scrapers/         # Data collection
│       │   └── <source>/
│       │       ├── index.ts  # Scraper entry point
│       │       └── types.ts  # Source-specific types
│       │
│       ├── catalog/          # Data processing
│       │   ├── sources/      # Per-source loaders/transformers
│       │   │   └── <source>/
│       │   │       ├── loader.ts
│       │   │       └── transformer.ts
│       │   ├── build.ts      # Main catalog builder
│       │   └── types.ts      # Catalog output types
│       │
│       └── README.md         # Domain documentation
```

## Step-by-Step Guide

### 1. Define Types

Create `src/types/<domain>.ts`:

```typescript
import { SourceProvenance } from './common';

export interface MyEntity {
  id: string;
  name: string;
  description?: string;
  // Domain-specific fields...
  sources: SourceProvenance[];
}
```

Export from `src/types/index.ts`:

```typescript
export { MyEntity } from './<domain>';
```

### 2. Create Domain Directory

```bash
mkdir -p src/domains/<domain>/scrapers
mkdir -p src/domains/<domain>/catalog/sources
```

Add a README.md explaining the domain.

### 3. Implement First Scraper

Create `src/domains/<domain>/scrapers/<source>/index.ts`:

```typescript
import { fetchWithRetry, sleep, ensureDir, writeJson } from '../../../../lib';
import { printScraperSummary } from '../../../../lib';

const SOURCE_ID = '<source>';
const OUTPUT_DIR = path.join(__dirname, '../../../../../scraped/raw/<source>');

async function scrape(): Promise<void> {
  const startTime = Date.now();
  ensureDir(OUTPUT_DIR);

  // Scraping logic...

  printScraperSummary({
    source: SOURCE_ID,
    recordCount: items.length,
    duration: Date.now() - startTime,
  });
}

scrape().catch(console.error);
```

### 4. Add to package.json

```json
{
  "scripts": {
    "scrape:<source>": "ts-node src/domains/<domain>/scrapers/<source>/index.ts"
  }
}
```

### 5. Create Catalog Source Module

Create loader (`src/domains/<domain>/catalog/sources/<source>/loader.ts`):

```typescript
import * as fs from 'fs';
import * as path from 'path';

const RAW_DIR = path.join(__dirname, '../../../../../../scraped/raw/<source>');

export function load(): RawData[] {
  // Load and return raw data
}
```

Create transformer (`src/domains/<domain>/catalog/sources/<source>/transformer.ts`):

```typescript
export interface TransformDependencies {
  mapId: (id: string) => string;
}

export function transformEntity(raw: RawEntity, deps: TransformDependencies): CatalogEntity {
  // Transform raw data to catalog format
}
```

### 6. Create Catalog Builder

Create `src/domains/<domain>/catalog/build.ts`:

```typescript
import * as sources from './sources';

export function build(): void {
  console.log('Building <domain> catalog...');

  // Load from sources
  const sourceData = sources.<source>.load();

  // Transform and merge
  // ...

  // Write output
  // ...
}

if (require.main === module) {
  build();
}
```

### 7. Add Build Script

```json
{
  "scripts": {
    "<domain>:build": "ts-node src/domains/<domain>/catalog/build.ts"
  }
}
```

## Best Practices

1. **Consistent Naming**: Use kebab-case for directories, camelCase for functions
2. **Type Safety**: Define types before implementing scrapers
3. **Source Provenance**: Always track where data came from
4. **Idempotent Builds**: Running build multiple times should produce same output
5. **Error Handling**: Scrapers should handle failures gracefully
6. **Rate Limiting**: Respect source websites with delays between requests

## Reference Implementation

See `src/domains/software/` for a complete working example with:
- Multiple scrapers (euro-stack, cncf-landscape, sill-france, etc.)
- Catalog builder with source merging
- Enrichment pipeline (Wikidata, homepage-meta)
- Vendor generation
- Output validation
