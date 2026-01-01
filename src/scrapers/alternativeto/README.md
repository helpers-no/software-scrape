# AlternativeTo Product Scraper

Fetches detailed product information from [AlternativeTo.net](https://alternativeto.net) for stub products.

## Data Extracted

| Field | Description |
|-------|-------------|
| name | Product name |
| description | Product description |
| url | Official website |
| platforms | Supported platforms (windows, macos, linux, web, etc.) |
| tags | Product categories/tags |
| isOpenSource | Whether the product is open source |
| isFree | Whether the product is free |

## Usage

**Run inside devcontainer.** See [CLAUDE.md](../../../CLAUDE.md).

```bash
# Enrich all stub products (slow - ~2s per product)
npm run scrape:alternativeto

# Test with a single product
npm run scrape:alternativeto -- --test dropbox
npm run scrape:alternativeto -- --test slack
```

## Output

`scraped/normalized/alternativeto-products.json`:

```json
{
  "@context": "https://schema.org",
  "@type": "ItemList",
  "numberOfItems": 300,
  "stats": {
    "withDescription": 280,
    "withUrl": 250,
    "openSource": 50,
    "free": 120
  },
  "itemListElement": [
    {
      "identifier": "dropbox",
      "name": "Dropbox",
      "description": "Dropbox is a cloud storage service...",
      "url": "https://www.dropbox.com",
      "platforms": ["windows", "macos", "linux", "web", "android", "ios"],
      "tags": ["cloud-storage", "file-sync", "backup"],
      "isOpenSource": false,
      "isFree": true,
      "alternativeToUrl": "https://alternativeto.net/software/dropbox/",
      "fetchedAt": "2025-12-30T12:00:00.000Z"
    }
  ]
}
```

## URL Patterns Tried

1. `https://alternativeto.net/software/{identifier}/`
2. `https://alternativeto.net/software/{identifier-without-dashes}/`
3. `https://alternativeto.net/software/{name-as-slug}/`

## Rate Limiting

- 2 second delay between requests
- Automatic retry on 429 (rate limited)
- 15 second timeout per request

## Terms of Service

AlternativeTo's Terms of Service should be reviewed before bulk scraping.
This scraper is designed to be respectful:
- Low request rate (2 seconds between requests)
- Identifies itself via User-Agent
- Only fetches public product pages

## Platform Mapping

| AlternativeTo | Our Taxonomy |
|---------------|--------------|
| Windows | windows |
| Mac | macos |
| Linux | linux |
| Online / Web-Based | web |
| Android | android |
| iPhone / iPad | ios |
| Self-Hosted | self-hosted |
| Browser Extension | browser-extension |

## Limitations

- Not all products exist on AlternativeTo
- Site structure may change (selectors may need updating)
- Rate limiting may slow down bulk scraping
- Some products have minimal information
