# Implementation Plan: Content Type Command Structure

> **Status: BACKLOG** (2026-01-02)
>
> Refactor commands to `<content-type>:<action>` pattern before adding events/datacenters.

## Goal

Establish a consistent command pattern across all content types:

| Action | Software | Events | Datacenters |
|--------|----------|--------|-------------|
| Scrape single | `software:scrape:<source>` | `events:scrape:<source>` | `datacenters:scrape:<source>` |
| Scrape all | `software:scrape` | `events:scrape` | `datacenters:scrape` |
| Build catalog | `software:build` | `events:build` | `datacenters:build` |
| Output to Hugo | `software:output` | `events:output` | `datacenters:output` |
| Full pipeline | `software:pipeline` | `events:pipeline` | `datacenters:pipeline` |
| Show gaps | `software:gaps` | `events:gaps` | `datacenters:gaps` |
| Health report | `software:report` | `events:report` | `datacenters:report` |

---

## Current State

```json
{
  "scrape": "ts-node src/index.ts scrape",
  "scrape:run": "ts-node src/index.ts scrape",
  "scrape:euro-stack": "ts-node src/scrapers/euro-stack/index.ts",
  "scrape:cncf-landscape": "ts-node src/scrapers/cncf-landscape/index.ts",
  "scrape:switching-software": "ts-node src/scrapers/switching-software/index.ts",
  "scrape:cloud-service-map": "ts-node src/scrapers/cloud-service-map/index.ts",
  "scrape:openalternative": "ts-node src/scrapers/openalternative/index.ts",
  "scrape:sill-france": "ts-node src/scrapers/sill-france/index.ts",
  "scrape:wikidata": "ts-node src/scrapers/wikidata/index.ts",
  "scrape:homepage-meta": "ts-node src/scrapers/homepage-meta/index.ts",
  "catalog:build": "ts-node src/catalog/build-catalog.ts",
  "catalog:output": "ts-node src/catalog/build-output.ts",
  "catalog:gaps": "ts-node src/catalog/show-gaps.ts",
  "pipeline": "ts-node src/catalog/pipeline.ts"
}
```

---

## Target State

### New Commands (software:*)

```json
{
  "software:scrape": "ts-node src/software/pipeline.ts scrape",
  "software:scrape:euro-stack": "ts-node src/software/scrapers/euro-stack/index.ts",
  "software:scrape:cncf-landscape": "ts-node src/software/scrapers/cncf-landscape/index.ts",
  "software:scrape:switching-software": "ts-node src/software/scrapers/switching-software/index.ts",
  "software:scrape:cloud-service-map": "ts-node src/software/scrapers/cloud-service-map/index.ts",
  "software:scrape:openalternative": "ts-node src/software/scrapers/openalternative/index.ts",
  "software:scrape:sill-france": "ts-node src/software/scrapers/sill-france/index.ts",
  "software:scrape:wikidata": "ts-node src/software/scrapers/wikidata/index.ts",
  "software:scrape:homepage-meta": "ts-node src/software/scrapers/homepage-meta/index.ts",
  "software:build": "ts-node src/software/build-catalog.ts",
  "software:output": "ts-node src/software/build-output.ts",
  "software:gaps": "ts-node src/software/show-gaps.ts",
  "software:report": "ts-node src/software/generate-health-report.ts",
  "software:pipeline": "ts-node src/software/pipeline.ts"
}
```

### Backwards Compatibility Aliases

```json
{
  "scrape": "npm run software:scrape",
  "scrape:euro-stack": "npm run software:scrape:euro-stack",
  "scrape:cncf-landscape": "npm run software:scrape:cncf-landscape",
  "catalog:build": "npm run software:build",
  "catalog:output": "npm run software:output",
  "catalog:gaps": "npm run software:gaps",
  "pipeline": "npm run software:pipeline"
}
```

---

## Directory Restructure

### Current

```
src/
├── scrapers/           # Software scrapers
│   ├── euro-stack/
│   ├── cncf-landscape/
│   └── ...
├── catalog/            # Software catalog tools
│   ├── build-catalog.ts
│   ├── build-output.ts
│   ├── pipeline.ts
│   └── show-gaps.ts
├── core/               # Shared utilities
│   ├── schema.ts
│   └── http.ts
└── utils/              # Shared utilities
    └── resolve-category.ts
```

### Target

```
src/
├── software/           # Software content type
│   ├── scrapers/       # Moved from src/scrapers/
│   │   ├── euro-stack/
│   │   ├── cncf-landscape/
│   │   └── ...
│   ├── build-catalog.ts
│   ├── build-output.ts
│   ├── pipeline.ts
│   ├── show-gaps.ts
│   └── generate-health-report.ts
│
├── events/             # Events content type (future)
│   ├── scrapers/
│   ├── build-catalog.ts
│   ├── build-output.ts
│   ├── pipeline.ts
│   └── show-gaps.ts
│
├── datacenters/        # Datacenters content type (future)
│   └── ...
│
├── core/               # Shared across all content types
│   ├── schema.ts
│   ├── http.ts
│   └── content-type.ts # Base interfaces
│
└── utils/              # Shared utilities
    └── ...
```

---

## Implementation Steps

### Phase 1: Restructure Directories

1. [ ] Create `src/software/` directory
2. [ ] Move `src/scrapers/` → `src/software/scrapers/`
3. [ ] Move `src/catalog/*.ts` → `src/software/`
4. [ ] Update all import paths

### Phase 2: Update package.json

1. [ ] Add new `software:*` commands pointing to new paths
2. [ ] Add backwards compatibility aliases
3. [ ] Test all commands work

### Phase 3: Update Documentation

1. [ ] Update README.md with new command structure
2. [ ] Update any docs referencing old commands
3. [ ] Add command pattern documentation

### Phase 4: Verify

1. [ ] Run `npm run software:pipeline` - full pipeline works
2. [ ] Run `npm run pipeline` - alias works
3. [ ] Run individual scrapers with both old and new names
4. [ ] Run tests

---

## Files to Update

### Move Files

| From | To |
|------|-----|
| `src/scrapers/*` | `src/software/scrapers/*` |
| `src/catalog/build-catalog.ts` | `src/software/build-catalog.ts` |
| `src/catalog/build-output.ts` | `src/software/build-output.ts` |
| `src/catalog/pipeline.ts` | `src/software/pipeline.ts` |
| `src/catalog/show-gaps.ts` | `src/software/show-gaps.ts` |
| `src/catalog/scraper-report.ts` | `src/software/scraper-report.ts` |

### Keep in Place (shared)

| File | Reason |
|------|--------|
| `src/core/*` | Shared across content types |
| `src/utils/*` | Shared utilities |
| `src/index.ts` | CLI entry point |

### Update Imports

All files in `src/software/` need import path updates:
- `../../core/` → `../core/`
- `../../utils/` → `../utils/`
- `../scrapers/` → `./scrapers/`

---

## Risks

| Risk | Mitigation |
|------|------------|
| Breaking existing scripts | Backwards compatibility aliases |
| Import path errors | Run TypeScript compiler to catch errors |
| CI/CD breakage | Test all commands before merging |

---

## Success Criteria

1. All `software:*` commands work
2. All old commands work (via aliases)
3. Directory structure ready for events/datacenters
4. No broken imports
5. Tests pass

---

## Dependencies

**Blocked by this plan:**
- PLAN-events-scraper.md
- PLAN-catalog-health-report.md (should use `software:report`)

**Not blocked:**
- PLAN-auto-categorization.md (works with either structure)

---

## Future Content Types

The same pattern extends to additional content types:

| Content Type | Command Prefix | Description |
|--------------|----------------|-------------|
| Software | `software:*` | Open source software catalog |
| Events | `events:*` | Conferences, exercises, meetups |
| Datacenters | `datacenters:*` | European datacenter catalog |
| Publications | `publications:*` | Reports, guidelines, whitepapers |
| News | `news:*` | Automated news/blog generation |

### Publications

Monitor sources that publish relevant reports and guidelines:

```
src/publications/
├── scrapers/
│   ├── dsb/              # DSB reports and guidelines
│   ├── nkom/             # NKOM publications
│   ├── nsm/              # NSM security advisories
│   ├── enisa/            # ENISA reports
│   └── eu-commission/    # EU directives, regulations
├── build-catalog.ts
└── pipeline.ts
```

**Use cases:**
- Monitor government agencies for new cybersecurity guidelines
- Track EU regulations (NIS2, DORA, AI Act updates)
- Collect industry reports on digital sovereignty

**Schema:** `schema.org/Report` or `schema.org/DigitalDocument`

### News / Automated Blog Posts

Monitor newspapers and news sources, use AI/LLM to generate blog post drafts:

```
src/news/
├── monitors/
│   ├── rss-feeds/        # RSS feed monitors
│   ├── newspapers/       # Norwegian newspapers (Digi.no, TU, etc.)
│   └── government/       # Government press releases
├── generators/
│   ├── summarizer.ts     # LLM-based article summarization
│   └── blog-draft.ts     # Generate blog post drafts
├── build-catalog.ts
└── pipeline.ts
```

**Workflow:**
1. Monitor RSS feeds / news sites for relevant keywords (totalforsvar, cybersikkerhet, NIS2, etc.)
2. Fetch and store articles metadata
3. Use LLM to summarize and identify relevance
4. Generate draft blog posts for human review
5. Human approves/edits → publish

**Commands:**
```
npm run news:monitor          # Check sources for new articles
npm run news:generate         # Generate blog drafts from new articles
npm run news:pipeline         # Full workflow
```

**Considerations:**
- Respect copyright - summarize, don't copy
- Human review required before publishing
- Track source attribution
- Rate limiting on news sources
