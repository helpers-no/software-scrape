# Scraper Plan: SILL France

## Source Information

**Source:** https://code.gouv.fr/sill/
**API Endpoint:** https://code.gouv.fr/sill/api/catalogi.json
**License:** Etalab-2.0 (French open data license)
**Priority:** P1 (Government catalog)
**Complexity:** Low (JSON API)
**Status:** Planning
**Target Personas:** eu-sovereignty, developer, privacy-conscious
**Trust Level:** 5 (Government-vetted)

---

## 1. Source Overview

SILL (Socle Interministériel de Logiciels Libres) is the French government's official catalog of recommended open-source software. It's maintained by the French inter-ministerial digital directorate (DINUM) and represents software vetted for use across French public administration.

This is a Priority 1 source because:
- Government-maintained catalog with high trust level
- Vetted for French/EU public sector use
- Contains alternatives to proprietary software (for sovereignty)
- Part of our EU OSS catalog initiative

### Key Statistics (from API exploration)

- **Total items:** 1061 entries (625 unique names)
- **Categories:** 559 products have categories
- **Has alternatives:** Yes (449 products with similarExternalSoftwares)
- **Data format:** JSON API
- **Languages:** French descriptions

#### Software Types Distribution
| Type | Count |
|------|-------|
| desktop/mobile | 374 |
| stack | 378 |
| cloud | 309 |

---

## 2. Output Files Specification

### 2.1 Products File: `sill-france.json`
- [x] Required: YES
- [x] Schema: Software[] (from `src/core/schema.ts`)
- [x] Expected count: ~625

```json
{
  "id": "7zip",
  "name": "7-Zip",
  "description": "Compression: Création de .zip, .rar, .tar.gz etc.",
  "homepage": "http://www.7-zip.org/",
  "repository": "https://github.com/pornel/7z.git",
  "applicationCategory": {
    "technical": ["compression"],
    "developer": [],
    "business": [],
    "platforms": ["windows"]
  },
  "tags": ["open-source", "desktop"],
  "sources": [{
    "sourceName": "sill-france",
    "sourceUrl": "https://code.gouv.fr/sill/",
    "rawId": "7zip",
    "license": "Etalab-2.0",
    "fetchedAt": "2025-01-01T00:00:00Z"
  }],
  "license": "LGPL-2.0-only",
  "updatedAt": "2025-01-01"
}
```

### 2.2 Categories File: `sill-france-categories.json`
- [x] Required: YES (source has categories)
- [x] Schema: NormalizedCategory[]
- [x] Expected count: ~50-80 categories

```json
{
  "id": "compression",
  "name": "Compression",
  "productCount": 5,
  "source": {
    "sourceName": "sill-france",
    "sourceUrl": "https://code.gouv.fr/sill/",
    "fetchedAt": "2025-01-01T00:00:00Z"
  }
}
```

### 2.3 Alternatives File: `sill-france-alternatives.json`
- [x] Required: YES (source has similarExternalSoftwares)
- [x] Schema: NormalizedAlternative[]
- [x] Expected count: ~300-400 mappings

Note: SILL uses Wikidata IDs (Q-numbers) for proprietary software references. We'll need to either:
1. Resolve Wikidata IDs to product names, OR
2. Store the Wikidata IDs for later resolution

```json
{
  "id": "dropbox",
  "name": "Dropbox",
  "wikidataId": "Q1126380",
  "solutions": ["nextcloud", "syncthing", "seafile"],
  "source": {
    "sourceName": "sill-france",
    "sourceUrl": "https://code.gouv.fr/sill/",
    "fetchedAt": "2025-01-01T00:00:00Z"
  }
}
```

---

## 3. Data Structure Analysis

### API Response Structure

```json
{
  "name": "7zip",
  "description": "Compression: Création de .zip, .rar, .tar.gz etc.",
  "license": "LGPL-2.0-only",
  "keywords": ["compression", "décompression", "fichier", "file", "archive"],
  "softwareType": {
    "os": { "ios": false, "mac": false, "linux": false, "android": false, "windows": true },
    "type": "desktop/mobile"
  },
  "websiteUrl": "http://www.7-zip.org/",
  "sourceUrl": "https://github.com/pornel/7z.git",
  "categories": ["Compression"],
  "externalId": "Q13568",
  "externalDataOrigin": "wikidata",
  "similarExternalSoftwares": [
    { "externalId": "Q1146121", "externalDataOrigin": "wikidata", "label": "WinRAR" }
  ]
}
```

### Available Fields

| Source Field | Maps To | Required | Notes |
|--------------|---------|----------|-------|
| `name` | `name`, `id` | Yes | ID is kebab-case of name |
| `description` | `description` | Yes | French language |
| `license` | `sources[].license` | No | SPDX format |
| `keywords` | `tags` | No | French/English mixed |
| `softwareType.os` | `applicationCategory.platforms` | No | Boolean flags |
| `softwareType.type` | `tags` | No | desktop/mobile, stack, cloud |
| `websiteUrl` | `homepage` | No | |
| `sourceUrl` | `repository` | No | GitHub URLs |
| `categories` | `applicationCategory.technical` | No | French category names |
| `externalId` | (metadata) | No | Wikidata Q-ID |
| `similarExternalSoftwares` | alternatives file | No | Wikidata Q-IDs |

### Platforms Mapping

| API Field | Platform |
|-----------|----------|
| `os.windows` | `windows` |
| `os.mac` | `macos` |
| `os.linux` | `linux` |
| `os.ios` | `ios` |
| `os.android` | `android` |

### Category Samples (French)

From API exploration, categories include:
- Compression
- Bureautique
- Communication
- Base de données
- Développement
- Sécurité
- Système d'exploitation
- Virtualisation

These need mapping via `sill-france-category-map.json`.

---

## 4. Implementation Phases

### Phase 1: Setup & Discovery
- [ ] 1.1 Create folder structure
- [ ] 1.2 Create types.ts with interfaces
- [ ] 1.3 Create sill-france-category-map.json
- [ ] 1.4 Create FIELD-MAPPING.md
- [ ] 1.5 Fetch API data (single JSON file)
- [ ] 1.6 Cache raw JSON

### Phase 2: Data Extraction
- [ ] 2.1 Extract products (deduplicate by name)
- [ ] 2.2 Extract categories (from categories field)
- [ ] 2.3 Extract alternatives (from similarExternalSoftwares)

### Phase 3: Normalization
- [ ] 3.1 Normalize products to schema
- [ ] 3.2 Map categories using CategoryResolver
- [ ] 3.3 Map platforms from softwareType.os
- [ ] 3.4 Normalize alternatives (resolve Wikidata labels)
- [ ] 3.5 Deduplicate by ID

### Phase 4: Output
- [ ] 4.1 Write `sill-france.json`
- [ ] 4.2 Write `sill-france-categories.json`
- [ ] 4.3 Write `sill-france-alternatives.json`
- [ ] 4.4 Save unmapped categories with `resolver.saveUnmapped()`
- [ ] 4.5 Print summary statistics

### Phase 5: Testing & Integration
- [ ] 5.1 Add scraper to `src/scrapers/output-validation.test.ts` SCRAPERS array
- [ ] 5.2 Run `npm test` - verify scraper output passes validation
- [ ] 5.3 Check unmapped categories
- [ ] 5.4 Add missing category mappings to `catalog/canonical-categories.json`
- [ ] 5.5 Add scraper to `src/core/registry.ts`
- [ ] 5.6 Update `src/catalog/build-catalog.ts`
- [ ] 5.7 Update FIELD-MAPPING.md with implementation status
- [ ] 5.8 Run `npm run catalog:build`
- [ ] 5.9 Run `npm run catalog:validate`

### Phase 6: Duplicate Resolution
- [ ] 6.1 Run `npm run catalog:suggest-canonical` to find new duplicates
- [ ] 6.2 Review and apply suggestions

---

## 5. Validation Checklist

**Before marking complete, verify:**

- [ ] All output files exist in `scraped/normalized/`
- [ ] Products file has ~625 items
- [ ] Categories file has ~50-80 categories
- [ ] Alternatives file has ~300-400 mappings
- [ ] Scraper added to output-validation.test.ts
- [ ] `npm test` passes
- [ ] Category mappings added to canonical-categories.json
- [ ] FIELD-MAPPING.md complete
- [ ] `npm run catalog:build` succeeds
- [ ] `npm run catalog:validate` passes

---

## 6. Usage

**All commands run inside devcontainer.** See [CLAUDE.md](../../../CLAUDE.md).

```bash
# Run scraper
npm run scrape sill-france

# Run tests
npm test

# Check unmapped categories
cat scraped/normalized/unmapped-categories.json | jq '.[] | select(.source == "sill-france")'

# Rebuild catalog
npm run catalog:build

# Validate
npm run catalog:validate
```

---

## 7. Results

| Metric | Expected | Actual |
|--------|----------|--------|
| Products | ~625 | 625 |
| Categories | ~50-80 | 24 |
| Alternatives | ~300-400 | 462 |
| Validations passed | 10/10 | ✅ All sill-france tests pass |

### Platform Distribution
| Platform | Count |
|----------|-------|
| windows | 202 |
| linux | 188 |
| web | 184 |
| macos | 152 |
| android | 25 |
| ios | 18 |

### Tag Distribution (Top 10)
| Tag | Count |
|-----|-------|
| open-source | 625 |
| desktop | 238 |
| self-hosted | 203 |
| cloud | 185 |
