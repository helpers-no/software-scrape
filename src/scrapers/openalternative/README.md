# OpenAlternative Scraper

Scrapes open-source software alternatives from [openalternative.co](https://openalternative.co/).

## Source Information

- **URL:** https://openalternative.co
- **License:** VERIFY - No explicit license found
- **Products:** ~1,087 open-source tools
- **Categories:** ~60-80 categories
- **Alternatives:** ~500+ proprietary → open source mappings

## Data Extracted

| Field | Source |
|-------|--------|
| name | Page h1 |
| description | Meta description |
| website | Main CTA link |
| repository | GitHub link on page |
| license | /licenses/ link |
| categories | /categories/ links |
| alternativeTo | /alternatives/ links |
| isSelfHosted | Text detection |

## Output Files

- `scraped/normalized/openalternative.json` - Products
- `scraped/normalized/openalternative-categories.json` - Categories
- `scraped/normalized/openalternative-alternatives.json` - Proprietary → OSS mappings

## Usage

**Run inside devcontainer.** See [CLAUDE.md](../../../CLAUDE.md).

```bash
# Run scraper
npm run scrape openalternative

# Run tests (validates output)
npm test

# Build catalog (merges all sources)
npm run catalog:build

# Validate
npm run catalog:validate
```

## Rate Limiting

The scraper uses a 500ms delay between requests to be polite to the server.

## Caching

Raw HTML is cached in `scraped/raw/openalternative/`:
- `sitemap-0.xml` - Sitemap with all tool URLs
- `tools/*.html` - Individual tool pages
- `categories.html` - Categories page

To force re-fetch, delete the raw files:
```bash
rm -rf scraped/raw/openalternative/
npm run scrape openalternative
```
