# Claude Code Instructions

## Current Work

**Check `terchris/CURRENT-WORK.md` for ongoing work status and next steps.**

This file is updated at the end of each session with:
- What was just completed
- Current state (branch, remaining tasks)
- Next steps to continue

## Understanding the System

Before making changes, read these files to understand the architecture:

1. **README.md** - Project overview, data pipeline, project structure, features
2. **docs/DATA-FLOW.md** - Detailed data flow, scripts, weekly workflow, test suite
3. **docs/software-catalog-spec.md** - Schema specification
4. **src/types/** - Core TypeScript interfaces (Software, ApplicationCategory, SourceProvenance)
5. **src/domains/software/lib/category-resolver.ts** - Centralized category mapping logic
6. **catalog/README.md** - Schema documentation and catalog structure
7. **catalog/canonical-categories.json** - Category alias mappings
8. **src/domains/software/scrapers/README.md** - Scraper registry and implementation status

For architectural decisions, read completed plans in `docs/plans/completed/`.

For specific scrapers, read:
- `src/domains/software/scrapers/<scraper>/index.ts` - Main scraper implementation
- `src/domains/software/scrapers/<scraper>/types.ts` - Scraper-specific types

## Documentation Structure

```
docs/
├── DATA-FLOW.md              # Active reference - data pipeline, tests
├── FOLDER-STRUCTURE.md       # Active reference - project structure
├── software-catalog-spec.md  # Active reference - schema spec
├── plans/
│   ├── completed/            # Historical - why things were built
│   ├── active/               # Check before starting related work
│   └── backlog/              # Planned features (may be outdated)
└── reference/                # External docs, standards (publiccode.md, PDFs)
```

## Documentation Requirements

**ALWAYS keep documentation updated when making changes:**

- Move plans from `active/` to `completed/` when implementation is done
- Update `docs/DATA-FLOW.md` when changing the data pipeline
- Update `docs/README.md` if adding new documentation categories

- Update `README.md` when adding features, scrapers, or changing architecture
- Update `CLAUDE.md` when discovering new patterns or requirements
- Update `src/domains/software/scrapers/README.md` when adding/modifying scrapers
- Update `catalog/README.md` when changing schemas
- Add/update tests when adding functionality

Documentation is critical because LLMs read these files to understand the system. Outdated docs lead to mistakes.

## CRITICAL: Devcontainer Environment

**ALL commands that install packages or run code MUST be executed inside the devcontainer.**

The devcontainer name is `vibrant_feistel`. Use this pattern:

```bash
# Install packages
docker exec vibrant_feistel bash -c "cd /workspace && npm install <package>"

# Run npm scripts
docker exec vibrant_feistel bash -c "cd /workspace && npm test"

# Run TypeScript files
docker exec vibrant_feistel bash -c "cd /workspace && npx ts-node src/file.ts"

# TypeScript type checking
docker exec vibrant_feistel bash -c "cd /workspace && npx tsc --noEmit"
```

**DO NOT run these directly on the host machine:**
- `npm install`
- `npm test`
- `npx vitest`
- `ts-node` / `ts-node-dev`
- Any scraper execution

**You CAN run these on the host (read-only operations):**
- `ls`, `cat`, `head`, `tail` (file inspection)
- `git status`, `git diff`, `git log` (git inspection)
- File reads via the Read tool

## Project Context

This is a TypeScript project that scrapes software catalogs and normalizes them into a unified schema. The scraped data feeds the sovereignsky.no website.

### Key Directories
- `src/lib/` - Shared utilities (http, logger, files, text, dates, scraper-summary)
- `src/types/` - Shared TypeScript interfaces (Software, ApplicationCategory, SourceProvenance)
- `src/domains/software/` - Software catalog domain
  - `scrapers/` - Individual scraper implementations
  - `catalog/` - Modular catalog building (sources, enrichments, vendors)
  - `lib/` - Domain utilities (category-resolver, canonical-lookup)
  - `registry.ts` - Scraper registry
- `src/commands/` - CLI tools (check-duplicates, suggest-canonical, etc.)
- `src/catalog/` - Catalog build orchestration (build-catalog.ts, pipeline.ts)
- `catalog/` - Canonical schemas and data files
- `scraped/normalized/` - Scraper output files
- `data/software/` - Output for Hugo/PWA consumption
- `tests/` - Integration tests

### Testing
Run tests inside devcontainer:
```bash
docker exec vibrant_feistel bash -c "cd /workspace && npm test"
```

### Validation Workflow
Always validate after making changes:
1. TypeScript check: `docker exec vibrant_feistel bash -c "cd /workspace && npx tsc --noEmit"`
2. Run tests: `docker exec vibrant_feistel bash -c "cd /workspace && npm test"`
3. Schema validation: `docker exec vibrant_feistel bash -c "cd /workspace && npm run catalog:validate"`

## Adding a New Scraper

When implementing a new scraper:

1. Import utilities from `src/lib/` (fetchWithRetry, createLogger, slugify, etc.)
2. Use `CategoryResolver` from `src/domains/software/lib/category-resolver.ts` for category mapping
3. Add scraper to `src/domains/software/scrapers/output-validation.test.ts` SCRAPERS array
4. Add scraper to `src/domains/software/registry.ts`
5. Run tests to validate output structure automatically

### Scraper Testing Workflow

```bash
# Run scraper
docker exec vibrant_feistel bash -c "cd /workspace && npm run scrape <source>"

# Run tests (validates output automatically)
docker exec vibrant_feistel bash -c "cd /workspace && npm test"

# Check unmapped categories
docker exec vibrant_feistel bash -c "cd /workspace && cat scraped/normalized/unmapped-categories.json | jq '.[] | select(.source == \"<source>\")'"
```

The test suite validates:
- Output file exists and is valid JSON
- Required fields: id, name, applicationCategory, sources
- Valid taxonomy keys in applicationCategory
- Correct sourceName in source provenance
