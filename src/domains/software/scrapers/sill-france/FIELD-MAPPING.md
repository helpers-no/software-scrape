# Field Mapping: SILL France

This document tracks how source fields map to the catalog schema.

**Source:** https://code.gouv.fr/sill/api/catalogi.json
**Last Updated:** 2025-01-01

---

## Product Field Mapping

| Catalog Field | Source Field | Normalized Field | Status |
|---------------|--------------|------------------|--------|
| **Core Fields** |
| `identifier` | `name` (kebab-case) | `id` | ✅ |
| `name` | `name` | `name` | ✅ |
| `description` | `description` | `description` | ✅ |
| `url` | `websiteUrl` | `homepage` | ✅ |
| `manufacturer` | - | - | ⬚ |
| `isOpenSource` | (always true) | `tags[]` | ✅ |
| `selfHostable` | `softwareType.type == "stack"` | `tags[]` | ✅ |
| `dateModified` | - | `updatedAt` | ✅ |
| **Description Source** |
| `descriptionSource.sourceName` | (constant: "sill-france") | `sources[].sourceName` | ✅ |
| `descriptionSource.sourceUrl` | (constant) | `sources[].sourceUrl` | ✅ |
| `descriptionSource.license` | (constant: "Etalab-2.0") | `sources[].license` | ✅ |
| `descriptionSource.fetchedAt` | (runtime) | `sources[].fetchedAt` | ✅ |
| **Categories** |
| `applicationCategory.technical` | `categories` | via CategoryResolver | ✅ |
| `applicationCategory.business` | `categories` | via CategoryResolver | ✅ |
| `applicationCategory.platforms` | `softwareType.os` | `platforms[]` | ✅ |
| **Tags** |
| `tags` | `keywords`, `softwareType.type` | `tags[]` | ✅ |
| **Repository** |
| `repository.url` | `sourceUrl` | `repository` | ✅ |
| `repository.stars` | - | - | ⬚ |
| `repository.forks` | - | - | ⬚ |
| `repository.lastCommitDate` | - | - | ⬚ |
| **Links** |
| `links[type=repository]` | `sourceUrl` | `repository` | ✅ |
| `links[type=documentation]` | `documentationUrl` | - | ⏭️ |
| **License** |
| `license` | `license` | `license` | ✅ |
| **Source-Specific Fields** |
| - | `externalId` | (metadata) | ⏭️ |
| - | `externalDataOrigin` | (metadata) | ⏭️ |
| - | `similarCount` | (for alternatives) | ⏭️ |

---

## Platform Mapping

| Source Field | Platform Value |
|--------------|----------------|
| `softwareType.os.windows == true` | `windows` |
| `softwareType.os.mac == true` | `macos` |
| `softwareType.os.linux == true` | `linux` |
| `softwareType.os.ios == true` | `ios` |
| `softwareType.os.android == true` | `android` |
| `softwareType.type == "cloud"` | `web` |

---

## Alternative Field Mapping

| Catalog Field | Source Field | Normalized Field | Status |
|---------------|--------------|------------------|--------|
| `identifier` | `similarExternalSoftwares[].label` (kebab) | `id` | ✅ |
| `name` | `similarExternalSoftwares[].label` | `name` | ✅ |
| `wikidataId` | `similarExternalSoftwares[].externalId` | `wikidataId` | ✅ |
| `isSimilarTo` | (current product id) | `solutions[]` | ✅ |
| `sources` | (constant) | `source` | ✅ |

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
| ✅ Mapped | 20 | All core fields, categories, tags, sources |
| ⏭️ Skipped | 4 | externalId, externalDataOrigin, similarCount, documentationUrl |
| ⬚ Not available | 4 | manufacturer, stars, forks, lastCommitDate |

---

## Data Extraction Notes

- **API Format**: Single JSON file with array of software entries
- **Deduplication**: 1061 entries with 625 unique names (duplicates from different external sources)
- **Categories**: French language - need translation/mapping
- **Alternatives**: Uses Wikidata Q-IDs, labels included in API response
- **Platforms**: Boolean flags in `softwareType.os` object

---

## Changelog

| Date | Change |
|------|--------|
| 2025-01-01 | Initial mapping document created |
