# Homepage Meta Scraper

Scrapes meta descriptions from product homepages as fallback enrichment data.

## Data Extracted

| Field | Source | Description |
|-------|--------|-------------|
| title | `<title>` | Page title |
| description | `<meta name="description">` | Meta description |
| ogDescription | `<meta property="og:description">` | OpenGraph description (often better) |
| ogImage | `<meta property="og:image">` | Product logo/image |

## URL Discovery Strategy

The scraper tries URLs in this order:
1. **Wikidata URL** - If available from wikidata-enrichment.json
2. **Known patterns** - Pre-defined URLs for major products (Google, Microsoft, Adobe, etc.)
3. **Standard patterns**:
   - `https://{identifier}.com`
   - `https://www.{identifier}.com`
   - `https://{identifier}.io`
   - `https://{identifier}.co`
   - `https://{identifier}.app`

## Usage

**Run inside devcontainer.** See [CLAUDE.md](../../../CLAUDE.md).

```bash
# First, run Wikidata scraper to get official URLs
npm run scrape:wikidata

# Then run homepage meta scraper
npm run scrape:homepage-meta

# Test with a single product
npm run scrape:homepage-meta -- --test dropbox
npm run scrape:homepage-meta -- --test slack
```

## Output

`scraped/normalized/homepage-meta.json`:

```json
{
  "@context": "https://schema.org",
  "@type": "ItemList",
  "numberOfItems": 200,
  "stats": {
    "withDescription": 150,
    "withOgDescription": 180,
    "withTitle": 195
  },
  "itemListElement": [
    {
      "identifier": "dropbox",
      "url": "https://www.dropbox.com",
      "title": "Dropbox - Share files with ease",
      "description": "Dropbox brings everything together...",
      "ogDescription": "Keep life organized and work moving...",
      "ogImage": "https://aem.dropbox.com/cms/content/dam/dropbox/...",
      "fetchedAt": "2025-12-30T12:00:00.000Z"
    }
  ]
}
```

## Known URL Patterns

The scraper includes pre-defined URLs for 80+ common products including:
- Google products (Drive, Docs, Sheets, Meet, etc.)
- Microsoft products (365, Teams, Office apps)
- AWS services (S3, EC2, Lambda, etc.)
- Adobe products (Photoshop, Illustrator, etc.)
- SaaS tools (Slack, Notion, Figma, etc.)

## Rate Limiting

- 500ms delay between requests
- 10 second timeout per request
- Follows up to 5 redirects

## Limitations

- Some sites block scrapers (403 Forbidden)
- Sites may require JavaScript rendering
- Meta descriptions may be generic/unhelpful
- Some products don't have standalone homepages
