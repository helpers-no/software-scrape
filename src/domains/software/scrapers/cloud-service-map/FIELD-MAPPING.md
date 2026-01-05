# Field Mapping: cloud-service-map

This document tracks how source fields map to the catalog schema.

**Source:** https://docs.cloud.google.com/products/ai-ml (Cloud Service Map)
**Last Updated:** 2025-12-30

---

## Product Field Mapping

| Catalog Field | Source Field | Normalized Field | Status |
|---------------|--------------|------------------|--------|
| **Core Fields** |
| `identifier` | Service name (kebab-case) | `id` | ✅ Mapped |
| `name` | Service name | `name` | ✅ Mapped |
| `description` | Service type + category | `description` | ✅ Mapped |
| `url` | (generated from vendor docs) | `homepage` | ✅ Mapped |
| `manufacturer` | Vendor (aws/azure/gcp) | `platforms[0]` | ✅ Mapped |
| `isOpenSource` | (constant false) | - | ✅ Mapped |
| `selfHostable` | (constant false - cloud hosted) | - | ✅ Mapped |
| `dateModified` | Timestamp | `updatedAt` | ✅ Mapped |
| **Description Source** |
| `descriptionSource.sourceName` | (constant "cloud-service-map") | `sources[].sourceName` | ✅ Mapped |
| `descriptionSource.sourceUrl` | Source page URL | `sources[].sourceUrl` | ✅ Mapped |
| `descriptionSource.license` | (constant "public-docs") | `sources[].license` | ✅ Mapped |
| `descriptionSource.fetchedAt` | Timestamp | `sources[].fetchedAt` | ✅ Mapped |
| **Categories** |
| `applicationCategory.technical` | Category from table | `categories[]` | ✅ Mapped |
| `applicationCategory.business` | - | - | ⬚ Not available |
| `applicationCategory.platforms` | - | - | ⬚ Not available |
| **Tags** |
| `tags` | - | - | ⬚ Not available |
| **Repository** |
| `repository.url` | - | - | ⬚ Not available (proprietary) |
| `repository.stars` | - | - | ⬚ Not available |
| `repository.forks` | - | - | ⬚ Not available |
| `repository.lastCommitDate` | - | - | ⬚ Not available |
| `repository.firstCommitDate` | - | - | ⬚ Not available |
| `repository.statsUpdatedAt` | - | - | ⬚ Not available |
| **Links** |
| `links[type=repository]` | - | - | ⬚ Not available |
| `links[type=blog]` | - | - | ⬚ Not available |
| `links[type=chat]` | - | - | ⬚ Not available |
| `links[type=documentation]` | - | - | ⬚ Not available |
| `links[type=video]` | - | - | ⬚ Not available |
| `links[type=statistics]` | - | - | ⬚ Not available |
| `links[type=social]` | - | - | ⬚ Not available |
| **Maturity** |
| `maturity.level` | (constant 3) | - | ✅ Mapped |
| `maturity.source.name` | (constant "cloud-provider") | - | ✅ Mapped |
| `maturity.source.level` | (constant "GA") | - | ✅ Mapped |
| **Other Catalog Fields** |
| `targetAudience` | - | - | ⬚ Not available |
| `dataPortability` | - | - | ⬚ Not available |
| `sources` | Page metadata | `sources[]` | ✅ Mapped |

---

## Alternative Field Mapping

| Catalog Field | Source Field | Normalized Field | Status |
|---------------|--------------|------------------|--------|
| `identifier` | Service ID (any vendor) | `id` | ✅ Mapped |
| `isSimilarTo` | Equivalent services from other vendors | `isSimilarTo[]` | ✅ Mapped |
| `sources` | Page metadata | `source` | ✅ Mapped |
| `dateModified` | Timestamp | (derived) | ✅ Mapped |

---

## Category Field Mapping

| Catalog Field | Source Field | Normalized Field | Status |
|---------------|--------------|------------------|--------|
| `termCode` | Category slug | `id` | ✅ Mapped |
| `name` | Category name | `name` | ✅ Mapped |
| `parentCategory` | Service type | `parentCategory` | ✅ Mapped |
| `productCount` | Count of services | `productCount` | ⏭️ Skip (not in catalog) |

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
| ✅ Mapped | 15 | identifier, name, description, url, manufacturer, isOpenSource, selfHostable, dateModified, descriptionSource.*, applicationCategory.technical, maturity.level/source.*, sources |
| ⏭️ Skipped | 1 | productCount |
| ⬚ Not available | 17 | applicationCategory.business/platforms, tags, repository.*, links.*, targetAudience, dataPortability |

---

## Data Extraction Notes

### HTML Table Structure
The Cloud Service Map is presented as an HTML table comparing AWS, Azure, and GCP services:

| Service Type | Category | GCP | AWS | Azure |
|--------------|----------|-----|-----|-------|
| Compute | VMs | Compute Engine | EC2 | Virtual Machines |

### Service Equivalence
Services in the same row are considered equivalent (alternatives to each other). This creates bidirectional `isSimilarTo` relationships between cloud vendor services.

### Vendor Detection
Vendor is determined by the table column:
- Column 3 (GCP) → manufacturer: `gcp`
- Column 4 (AWS) → manufacturer: `aws`
- Column 5 (Azure) → manufacturer: `azure`

### Maturity
All cloud services from major providers are considered:
- `maturity.level: 3` (stable/production-ready)
- `maturity.source.level: "GA"` (Generally Available)

### No Repository
These are proprietary cloud services, so no repository information is available.

---

## Changelog

| Date | Change |
|------|--------|
| 2025-12-30 | Initial mapping document created |
