# Field Mapping: openalternative

This document tracks how source fields map to the catalog schema.

**Source:** https://openalternative.co
**Last Updated:** 2025-12-30

---

## Product Field Mapping

| Catalog Field | Source Field | Normalized Field | Status |
|---------------|--------------|------------------|--------|
| **Core Fields** |
| `identifier` | URL slug | `id` | ✅ Mapped |
| `name` | `<h1>` title | `name` | ✅ Mapped |
| `description` | `<meta description>` | `description` | ✅ Mapped |
| `url` | Website link | `homepage` | ✅ Mapped |
| `manufacturer` | (derived from homepage) | - | ✅ Mapped |
| `isOpenSource` | (all products are OS) | `tags[].includes('open-source')` | ✅ Mapped |
| `selfHostable` | "self-hosted" in description | `tags[].includes('self-hosted')` | ✅ Mapped |
| `dateModified` | Timestamp | `updatedAt` | ✅ Mapped |
| **Description Source** |
| `descriptionSource.sourceName` | (constant) | `sources[].sourceName` | ✅ Mapped |
| `descriptionSource.sourceUrl` | Page URL | `sources[].sourceUrl` | ✅ Mapped |
| `descriptionSource.license` | (constant "verify") | `sources[].license` | ✅ Mapped |
| `descriptionSource.fetchedAt` | Timestamp | `sources[].fetchedAt` | ✅ Mapped |
| **Categories** |
| `applicationCategory.technical` | `/categories/` links | `categories[]` | ✅ Mapped |
| `applicationCategory.business` | - | - | ⬚ Not available |
| `applicationCategory.platforms` | JSON-LD operatingSystem | `platforms[]` | ✅ Mapped |
| **Tags** |
| `tags` | `/tags/` links | `tags[]` | ✅ Mapped |
| **Repository** |
| `repository.url` | Repository link | `repository` | ✅ Mapped |
| `repository.stars` | Hidden S:1 div | `stars` | ✅ Mapped |
| `repository.forks` | Hidden S:1 div | `forks` | ✅ Mapped |
| `repository.lastCommitDate` | Hidden S:1 div "11 hours ago" | `lastCommitDate` (calculated) | ✅ Mapped |
| `repository.firstCommitDate` | Hidden S:1 div "4 years" | `firstCommitDate` (calculated) | ✅ Mapped |
| `repository.statsUpdatedAt` | Timestamp | `sources[].fetchedAt` | ✅ Mapped |
| **Links** |
| `links[type=repository]` | Repository link | `repository` | ✅ Mapped |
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
| - | `/alternatives/` links | `alternativeTo[]` | ✅ Mapped (→ alternatives.json) |
| - | Hidden S:4 div (similar OS) | `similarTo[]` | ✅ Mapped (→ alternatives.json) |
| - | `/stacks/` links | `builtWith[]` | ⏭️ Skip |
| - | JSON-LD ratingValue | `rating` | ⏭️ Keep in normalized only |
| - | JSON-LD ratingCount | `ratingCount` | ⏭️ Keep in normalized only |

---

## Alternative Field Mapping

| Catalog Field | Source Field | Normalized Field | Status |
|---------------|--------------|------------------|--------|
| `identifier` | Proprietary product slug | `id` | ✅ Mapped |
| `isSimilarTo` | Open source solutions | `solutions[]` | ✅ Mapped |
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
| ✅ Mapped | 21 | identifier, name, description, url, manufacturer, isOpenSource, selfHostable, dateModified, descriptionSource.*, applicationCategory.technical, applicationCategory.platforms, tags, repository.url/stars/forks/lastCommitDate/firstCommitDate/statsUpdatedAt, sources, alternativeTo, similarTo |
| ⏭️ Skipped | 3 | builtWith, rating, ratingCount |
| ⬚ Not available | 9 | applicationCategory.business, maturity.*, targetAudience, dataPortability, links.* |

---

## Data Extraction Notes

### Hidden RSC Divs
OpenAlternative uses React Server Components with streaming:
- `<div hidden id="S:1">` - GitHub stats (stars, forks, last commit, repo age)
- `<div hidden id="S:4">` - Similar open source alternatives

Extract using Cheerio with escaped selectors: `$('div#S\\:1')`

### JSON-LD
Structured data in `<script type="application/ld+json">`:
```json
{
  "@type": "SoftwareApplication",
  "aggregateRating": { "ratingValue": "4.6", "ratingCount": 731 },
  "operatingSystem": "Windows, macOS, Linux, Web"
}
```

---

## Changelog

| Date | Change |
|------|--------|
| 2025-12-30 | Initial mapping document created |
| 2025-12-30 | Consolidated into single table with source-specific fields |
| 2025-12-30 | Implemented all mappings: platforms, tags, repository stats, similarTo |
| 2025-12-30 | Added date precision convention for lastCommitDate/firstCommitDate |
