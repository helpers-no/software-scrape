# SILL France Scraper

Scrapes the French government's official open-source software catalog (SILL - Socle Interministériel de Logiciels Libres).

## Source Information

- **URL:** https://code.gouv.fr/sill/
- **API:** https://code.gouv.fr/sill/api/catalogi.json
- **License:** Etalab-2.0 (French open data license)
- **Priority:** P1 (Government catalog)
- **Trust Level:** 5 (Government-vetted)

## Data Extracted

| Field | Source | Description |
|-------|--------|-------------|
| name | `name` | Software name |
| description | `description` | French description |
| homepage | `websiteUrl` | Official website |
| repository | `sourceUrl` | GitHub/GitLab URL |
| license | `license` | SPDX license identifier |
| platforms | `softwareType.os` | Windows/macOS/Linux/iOS/Android |
| categories | `categories` | English category names |
| alternatives | `similarExternalSoftwares` | Proprietary alternatives (Wikidata IDs) |

## Output Files

| File | Description | Count |
|------|-------------|-------|
| `sill-france.json` | Software products | ~625 |
| `sill-france-categories.json` | Categories with product counts | ~24 |
| `sill-france-alternatives.json` | "Replace X with Y" mappings | ~462 |

## Usage

**Run inside devcontainer.** See [CLAUDE.md](../../../CLAUDE.md).

```bash
# Run scraper
npm run scrape sill-france

# Run tests (validates output)
npm test

# Check unmapped categories
cat scraped/normalized/unmapped-categories.json | jq '.[] | select(.source == "sill-france")'

# Rebuild catalog (merges all sources)
npm run catalog:build

# Validate
npm run catalog:validate
```

## API Structure

The API returns a JSON array with ~1000 entries (625 unique after deduplication):

```json
{
  "name": "7zip",
  "description": "Compression: Création de .zip, .rar, .tar.gz etc.",
  "license": "LGPL-2.0-only",
  "keywords": ["compression", "fichier", "file", "archive"],
  "softwareType": {
    "os": { "windows": true, "mac": false, "linux": false, "android": false, "ios": false },
    "type": "desktop/mobile"
  },
  "websiteUrl": "http://www.7-zip.org/",
  "sourceUrl": "https://github.com/pornel/7z.git",
  "categories": ["Desktop Applications"],
  "externalId": "Q13568",
  "externalDataOrigin": "wikidata",
  "similarExternalSoftwares": [
    { "externalId": "Q1146121", "label": "WinRAR" }
  ]
}
```

## Category Mapping

Categories are mapped via `sill-france-category-map.json`:

| SILL Category | Technical Category |
|---------------|-------------------|
| API Management & Networking | api-gateway |
| Configuration Management | infrastructure-as-code |
| Content Management Systems | content-management-system |
| Databases | database |
| IDEs & Text Editors | software-development-tool |
| Monitoring & Logging | monitoring |
| Security & Privacy | security |
| Testing & CI/CD | ci-cd |
| Virtualization & Containers | container-management |

## Platform Detection

Platforms are extracted from `softwareType.os`:

| API Field | Platform |
|-----------|----------|
| `os.windows == true` | `windows` |
| `os.mac == true` | `macos` |
| `os.linux == true` | `linux` |
| `os.ios == true` | `ios` |
| `os.android == true` | `android` |
| `type == "cloud"` | `web` |

## Alternatives

SILL includes `similarExternalSoftwares` which maps open-source software to proprietary alternatives. These are stored with Wikidata IDs for later resolution.

Example: NextCloud is an alternative to Dropbox (Q1126380), Google Drive (Q402915), etc.

## Caching

Raw API data is cached in `scraped/raw/sill-france/catalogi.json`. Delete to force re-fetch:

```bash
rm -rf scraped/raw/sill-france/
npm run scrape sill-france
```

## Files

```
src/scrapers/sill-france/
├── index.ts                        # Main scraper
├── types.ts                        # TypeScript interfaces
├── sill-france-category-map.json   # Category mapping
├── FIELD-MAPPING.md                # Field mapping documentation
├── PLAN.md                         # Implementation plan
└── README.md                       # This file
```
