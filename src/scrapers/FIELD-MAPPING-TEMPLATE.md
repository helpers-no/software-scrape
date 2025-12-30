# Field Mapping: {source-name}

This document tracks how source fields map to the catalog schema.

**Source:** {source-url}
**Last Updated:** {date}

---

## Product Field Mapping

| Catalog Field | Source Field | Normalized Field | Status |
|---------------|--------------|------------------|--------|
| **Core Fields** |
| `identifier` | | `id` | |
| `name` | | `name` | |
| `description` | | `description` | |
| `url` | | `homepage` | |
| `manufacturer` | | (derived) | |
| `isOpenSource` | | | |
| `selfHostable` | | | |
| `dateModified` | | `updatedAt` | |
| **Description Source** |
| `descriptionSource.sourceName` | (constant) | `sources[].sourceName` | |
| `descriptionSource.sourceUrl` | | `sources[].sourceUrl` | |
| `descriptionSource.license` | | `sources[].license` | |
| `descriptionSource.fetchedAt` | | `sources[].fetchedAt` | |
| **Categories** |
| `applicationCategory.technical` | | `categories[]` | |
| `applicationCategory.business` | | | |
| `applicationCategory.platforms` | | `platforms[]` | |
| **Tags** |
| `tags` | | `tags[]` | |
| **Repository** |
| `repository.url` | | `repository` | |
| `repository.stars` | | `stars` | |
| `repository.forks` | | `forks` | |
| `repository.lastCommitDate` | | `lastCommitDate` | |
| `repository.firstCommitDate` | | `firstCommitDate` | |
| `repository.statsUpdatedAt` | | `sources[].fetchedAt` | |
| **Links** |
| `links[type=repository]` | | `repository` | |
| `links[type=blog]` | | | |
| `links[type=chat]` | | | |
| `links[type=documentation]` | | | |
| `links[type=video]` | | | |
| `links[type=statistics]` | | | |
| `links[type=social]` | | | |
| **Maturity** |
| `maturity.level` | | | |
| `maturity.source` | | | |
| **Other Catalog Fields** |
| `targetAudience` | | | |
| `dataPortability` | | | |
| `sources` | | `sources[]` | |
| **Source-Specific Fields** |
| - | {source field 1} | {normalized field} | |
| - | {source field 2} | {normalized field} | |

---

## Alternative Field Mapping

| Catalog Field | Source Field | Normalized Field | Status |
|---------------|--------------|------------------|--------|
| `identifier` | | `id` | |
| `isSimilarTo` | | `solutions[]` | |
| `sources` | | `source` | |
| `dateModified` | | (derived) | |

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
| ✅ Mapped | | |
| ❌ Not mapped | | |
| 🔧 Schema extension | | |
| ⏭️ Skipped | | |
| ⬚ Not available | | |

---

## Date Precision Convention

For date fields calculated from relative time strings (e.g., "4 years ago"):

| Date Format | Day | Meaning | Display As |
|-------------|-----|---------|------------|
| `"2025-12-30"` | != 01 | Exact date known | "December 30, 2025" |
| `"2025-10-01"` | == 01 | Month precision (approximate) | "October 2025" |

**Implementation:**
- Hours/days/weeks ago → exact date (calculate and use actual day)
- Months/years ago → month precision (use day=01)

---

## Data Extraction Notes

{Document any special extraction techniques here, e.g.:}
- Hidden divs with pre-rendered content
- JSON-LD structured data
- API endpoints
- Sitemap parsing

---

## Changelog

| Date | Change |
|------|--------|
| {date} | Initial mapping document created |
