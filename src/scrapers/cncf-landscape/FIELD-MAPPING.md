# Field Mapping: cncf-landscape

This document tracks how source fields map to the catalog schema.

**Source:** https://landscape.cncf.io (YAML file)
**Last Updated:** 2025-12-30

---

## Product Field Mapping

| Catalog Field | Source Field | Normalized Field | Status |
|---------------|--------------|------------------|--------|
| **Core Fields** |
| `identifier` | (derived from name) | `id` | ✅ Mapped |
| `name` | `name` | `name` | ✅ Mapped |
| `description` | `description` | `description` | ✅ Mapped |
| `url` | `homepage_url` | `homepage` | ✅ Mapped |
| `manufacturer` | (derived from homepage) | - | ✅ Mapped |
| `isOpenSource` | `open_source` OR has `repo_url` | `tags[]` | ✅ Mapped |
| `selfHostable` | - | - | ⬚ Not available |
| `dateModified` | Timestamp | `updatedAt` | ✅ Mapped |
| **Description Source** |
| `descriptionSource.sourceName` | (constant "cncf-landscape") | `sources[].sourceName` | ✅ Mapped |
| `descriptionSource.sourceUrl` | Landscape page URL | `sources[].sourceUrl` | ✅ Mapped |
| `descriptionSource.license` | (constant "CC-BY-4.0") | `sources[].license` | ✅ Mapped |
| `descriptionSource.fetchedAt` | Timestamp | `sources[].fetchedAt` | ✅ Mapped |
| **Categories** |
| `applicationCategory.technical` | `category` + `subcategory` | `categories[]` | ✅ Mapped |
| `applicationCategory.business` | - | - | ⬚ Not available |
| `applicationCategory.platforms` | - | - | ⬚ Not available |
| **Tags** |
| `tags` | `extra.summary_tags` | `summary.tags[]` | ✅ Mapped |
| **Repository** |
| `repository.url` | `repo_url` | `repository` | ✅ Mapped |
| `repository.stars` | - | - | ⬚ Not available |
| `repository.forks` | - | - | ⬚ Not available |
| `repository.lastCommitDate` | - | - | ⬚ Not available |
| `repository.firstCommitDate` | - | - | ⬚ Not available |
| `repository.statsUpdatedAt` | - | - | ⬚ Not available |
| **Links** |
| `links[type=repository]` | `repo_url` | `repository` | ✅ Mapped |
| `links[type=blog]` | `extra.blog_url` | `links.blog` | ✅ Mapped |
| `links[type=chat]` | `extra.slack_url` | `links.slack` | ✅ Mapped |
| `links[type=documentation]` | - | - | ⬚ Not available |
| `links[type=video]` | `extra.summary_intro_url` | `summary.introUrl` | ✅ Mapped |
| `links[type=statistics]` | `extra.dev_stats_url` | `links.devStats` | ✅ Mapped |
| `links[type=social]` | `twitter` | - | ⏭️ Skip |
| **Maturity** |
| `maturity.level` | `project` → see mapping table below | - | ✅ Mapped |
| `maturity.source.name` | (constant "cncf") | - | ✅ Mapped |
| `maturity.source.level` | `project` value | - | ✅ Mapped |
| `maturity.source.date` | `extra.graduated`/`incubating`/`accepted` | `maturity.*` | ✅ Mapped |
| **Other Catalog Fields** |
| `targetAudience` | `extra.summary_personas` | `summary.personas[]` | ✅ Mapped |
| `dataPortability` | - | - | ⬚ Not available |
| `sources` | Page metadata | `sources[]` | ✅ Mapped |
| **Source-Specific Fields** |
| - | `extra.summary_use_case` | `summary.useCase` | ✅ Mapped to tags |
| - | `extra.summary_business_use_case` | `summary.businessUseCase` | ✅ Mapped to tags |
| - | `extra.summary_integrations` | `summary.integrations[]` | ⏭️ Skip |
| - | `extra.summary_release_rate` | `summary.releaseRate` | ⏭️ Skip |
| - | `extra.audits` | `audits[]` | ⏭️ Skip |
| - | `crunchbase` | - | ⏭️ Skip |
| - | `logo` | - | ⏭️ Skip |

---

## Category Field Mapping

| Catalog Field | Source Field | Normalized Field | Status |
|---------------|--------------|------------------|--------|
| `termCode` | `category` + `subcategory` slug | `categories[]` | ✅ Mapped |
| `name` | Category/subcategory name | - | ⏭️ (uses category-map.json) |
| `description` | - | - | ⬚ Not available |

---

## Status Legend

| Symbol | Meaning |
|--------|---------|
| ✅ | Fully mapped to catalog |
| ❌ | Source has data, but NOT mapped (bug/gap) |
| 🔧 | Needs schema extension or TODO |
| ⏭️ | Intentionally skipped |
| ⬚ | Not available from this source |

---

## Implementation Summary

| Status | Count | Fields |
|--------|-------|--------|
| ✅ Mapped | 22 | identifier, name, description, url, manufacturer, isOpenSource, dateModified, descriptionSource.*, applicationCategory.technical, tags, repository.url, links.blog/chat/video/statistics, maturity.level/source.*, targetAudience, sources, useCase, businessUseCase |
| ⏭️ Skipped | 7 | twitter, integrations, releaseRate, audits, crunchbase, logo, category names |
| ⬚ Not available | 8 | selfHostable, applicationCategory.business/platforms, repository.stars/forks/dates, dataPortability |

---

## Data Extraction Notes

### YAML Structure
The CNCF Landscape is defined in a YAML file with hierarchical structure:
```yaml
landscape:
  - category: null
    name: "App Definition and Development"
    subcategories:
      - subcategory: null
        name: "Database"
        items:
          - item: null
            name: "PostgreSQL"
            homepage_url: "https://..."
            repo_url: "https://..."
```

The `null` keys are markers in the YAML structure (not actual values).

### Maturity Level Mapping

CNCF `project` status is mapped to numeric `maturity.level`:

| CNCF `project` | `maturity.level` | `maturity.source.level` | Description |
|----------------|------------------|-------------------------|-------------|
| (has `extra.accepted` date) | 1 | "sandbox" | Early stage, experimental |
| (has `extra.incubating` date) | 2 | "incubating" | Growing adoption |
| (has `extra.graduated` date) | 3 | "graduated" | Stable, production-ready |
| archived | (excluded) | - | No longer maintained |

The `maturity.source.date` is set to the date when the project reached its current level.

### Persona Normalization
`summary_personas` contains free-form text that is normalized to:
- platform-engineer, developer, sre, devops, devsecops
- architect, security-engineer, network-engineer
- data-engineer, ml-engineer, cluster-admin
- database-admin, system-admin, it-operations
- compliance-officer

### License
Content is licensed under CC-BY-4.0.

---

## Changelog

| Date | Change |
|------|--------|
| 2025-12-30 | Initial mapping document created |
