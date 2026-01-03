# Field Mapping: euro-stack

This document tracks how source fields map to the catalog schema.

**Source:** https://eurostack.eu
**Last Updated:** 2025-12-30

---

## Product Field Mapping

| Catalog Field | Source Field | Normalized Field | Status |
|---------------|--------------|------------------|--------|
| **Core Fields** |
| `identifier` | Solution slug | `id` | ✅ Mapped |
| `name` | Solution name | `name` | ✅ Mapped |
| `description` | Solution description | `description` | ✅ Mapped |
| `url` | Homepage link | `homepage` | ✅ Mapped |
| `manufacturer` | (derived from homepage) | - | ✅ Mapped |
| `isOpenSource` | "open-source" tag | `tags[]` | ✅ Mapped |
| `selfHostable` | - | - | ⬚ Not available |
| `dateModified` | Timestamp | `updatedAt` | ✅ Mapped |
| **Description Source** |
| `descriptionSource.sourceName` | (constant "euro-stack") | `sources[].sourceName` | ✅ Mapped |
| `descriptionSource.sourceUrl` | Solution page URL | `sources[].sourceUrl` | ✅ Mapped |
| `descriptionSource.license` | (constant "verify") | `sources[].license` | ✅ Mapped |
| `descriptionSource.fetchedAt` | Timestamp | `sources[].fetchedAt` | ✅ Mapped |
| **Categories** |
| `applicationCategory.technical` | Category slugs | `categories[]` | ✅ Mapped |
| `applicationCategory.business` | - | - | ⬚ Not available |
| `applicationCategory.platforms` | - | - | ⬚ Not available |
| **Tags** |
| `tags` | - | - | ⬚ Not available (only open-source tag) |
| **Repository** |
| `repository.url` | sourceCode link OR homepage if GitHub/GitLab | `sourceCode` | ✅ Mapped |
| `repository.stars` | - | - | ⬚ Not available |
| `repository.forks` | - | - | ⬚ Not available |
| `repository.lastCommitDate` | - | - | ⬚ Not available |
| `repository.firstCommitDate` | - | - | ⬚ Not available |
| `repository.statsUpdatedAt` | - | - | ⬚ Not available |
| **Links** |
| `links[type=repository]` | sourceCode link | `sourceCode` | ✅ Mapped |
| `links[type=blog]` | - | - | ⬚ Not available |
| `links[type=chat]` | - | - | ⬚ Not available |
| `links[type=documentation]` | - | - | ⬚ Not available |
| `links[type=video]` | - | - | ⬚ Not available |
| `links[type=statistics]` | - | - | ⬚ Not available |
| `links[type=social]` | - | - | ⬚ Not available |
| **Maturity** |
| `maturity.level` | - | - | ⬚ Not available |
| `maturity.source` | - | - | ⬚ Not available |
| **Other Catalog Fields** |
| `targetAudience` | - | - | ⬚ Not available |
| `dataPortability` | - | - | ⬚ Not available |
| `sources` | Page metadata | `sources[]` | ✅ Mapped |
| **Source-Specific Fields** |
| - | Country tag | `country` | ✅ Used for vendor addressCountry |
| - | "is-european" tag | `isEuropean` | ⏭️ Skip (all are European) |

---

## Category Field Mapping

| Catalog Field | Source Field | Normalized Field | Status |
|---------------|--------------|------------------|--------|
| `termCode` | Category slug | `id` | ✅ Mapped |
| `name` | Category name | `name` | ✅ Mapped |
| `description` | Category description | `description` | ✅ Mapped |
| `productCount` | Solution count | `solutionCount` | ⏭️ Skip (not in catalog) |

---

## Alternative Field Mapping

| Catalog Field | Source Field | Normalized Field | Status |
|---------------|--------------|------------------|--------|
| `identifier` | Non-EU product slug | `id` | ✅ Mapped |
| `isSimilarTo` | EU solution slugs | `solutions[]` | ✅ Mapped |
| `sources` | Page metadata | `source` | ✅ Mapped |
| `dateModified` | Timestamp | (derived) | ✅ Mapped |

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
| ✅ Mapped | 13 | identifier, name, description, url, manufacturer, isOpenSource, dateModified, descriptionSource.*, applicationCategory.technical, repository.url, sources, country→vendor |
| ⏭️ Skipped | 2 | isEuropean, productCount |
| ⬚ Not available | 15 | selfHostable, applicationCategory.business/platforms, tags, repository.stars/forks/dates, links.*, maturity.*, targetAudience, dataPortability |

---

## Data Extraction Notes

### Multi-Step Scraping
Euro-stack requires multiple fetch passes:
1. Category index → list of categories
2. Each category page → list of solutions in category
3. Each solution page → full solution details
4. Alternatives index → list of non-EU products
5. Each alternative page → list of EU alternatives

### Country Extraction
Country is extracted from tags on the solution page (e.g., "germany", "france") and mapped to ISO country codes for vendor addressCountry.

---

## Changelog

| Date | Change |
|------|--------|
| 2025-12-30 | Initial mapping document created |
