# Field Mapping: switching-software

This document tracks how source fields map to the catalog schema.

**Source:** https://switching.software
**Last Updated:** 2025-12-30

---

## Product Field Mapping

| Catalog Field | Source Field | Normalized Field | Status |
|---------------|--------------|------------------|--------|
| **Core Fields** |
| `identifier` | (derived from name) | `id` | ✅ Mapped |
| `name` | Alternative name | `name` | ✅ Mapped |
| `description` | Alternative description | `description` | ✅ Mapped |
| `url` | Website link | `homepage` | ✅ Mapped |
| `manufacturer` | (derived from homepage) | - | ✅ Mapped |
| `isOpenSource` | Detected from description keywords | `tags[].includes('open-source')` | ✅ Mapped |
| `selfHostable` | Detected from description keywords | `tags[].includes('self-hosted')` | ✅ Mapped |
| `dateModified` | Timestamp | `updatedAt` | ✅ Mapped |
| **Description Source** |
| `descriptionSource.sourceName` | (constant "switching.software") | `sources[].sourceName` | ✅ Mapped |
| `descriptionSource.sourceUrl` | Replace page URL | `sources[].sourceUrl` | ✅ Mapped |
| `descriptionSource.license` | (constant "CC-BY-SA-4.0") | `sources[].license` | ✅ Mapped |
| `descriptionSource.fetchedAt` | Timestamp | `sources[].fetchedAt` | ✅ Mapped |
| **Categories** |
| `applicationCategory.technical` | (derived from replace page) | `categories[]` | ✅ Mapped |
| `applicationCategory.business` | - | - | ⬚ Not available |
| `applicationCategory.platforms` | Detected from description | `platforms[]` | ✅ Mapped |
| **Tags** |
| `tags` | (derived: open-source, self-hosted) | `tags[]` | ✅ Mapped |
| **Repository** |
| `repository.url` | Homepage if GitHub/GitLab/Codeberg | `homepage` | ✅ Mapped |
| `repository.stars` | - | - | ⬚ Not available |
| `repository.forks` | - | - | ⬚ Not available |
| `repository.lastCommitDate` | - | - | ⬚ Not available |
| `repository.firstCommitDate` | - | - | ⬚ Not available |
| `repository.statsUpdatedAt` | - | - | ⬚ Not available |
| **Links** |
| `links[type=repository]` | Homepage if code host | `homepage` | ✅ Mapped |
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

---

## Alternative Field Mapping

| Catalog Field | Source Field | Normalized Field | Status |
|---------------|--------------|------------------|--------|
| `identifier` | Replace page slug (proprietary) | `id` | ✅ Mapped |
| `isSimilarTo` | Alternative product IDs | `solutions[]` | ✅ Mapped |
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
| ✅ Mapped | 16 | identifier, name, description, url, manufacturer, isOpenSource, selfHostable, dateModified, descriptionSource.*, applicationCategory.technical/platforms, tags, repository.url, sources |
| ⬚ Not available | 14 | applicationCategory.business, repository.stars/forks/dates, links.*, maturity.*, targetAudience, dataPortability |

---

## Data Extraction Notes

### Page Structure
Each `/replace/{product}` page contains:
- Page title with proprietary product name
- List of alternatives with name, description, website link
- Platform icons (detected from HTML classes)

### Keyword Detection
Open source and self-hosted status are detected from description text using keyword matching:

**Open Source Keywords:**
- open source, open-source, opensource
- libre, free software, foss, floss
- gpl, mit license, apache license, bsd license

**Self-Hosted Keywords:**
- self-hosted, self hosted, selfhosted
- host your own, run your own, own server

**Platform Keywords:**
- windows, macos, linux, android, ios, web
- Also detects app store mentions

### License
Content is licensed under CC-BY-SA-4.0, which requires attribution when using descriptions.

---

## Changelog

| Date | Change |
|------|--------|
| 2025-12-30 | Initial mapping document created |
