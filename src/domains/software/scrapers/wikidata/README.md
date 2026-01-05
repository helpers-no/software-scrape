# Wikidata Enrichment Scraper

Fetches product and company data from Wikidata SPARQL endpoint to enrich stub products.

## Data Available

| Wikidata Property | Our Field | Description |
|-------------------|-----------|-------------|
| P856 | url | Official website |
| P495 | country | Country of origin |
| P275 | license | Software license |
| P178 | manufacturer | Developer/company |
| description | description | Wikidata description |

## Usage

**Run inside devcontainer.** See [CLAUDE.md](../../../CLAUDE.md).

```bash
# First, export stub products
npm run catalog:export-stubs

# Enrich all stub products (takes ~10 minutes for 542 products)
npm run scrape:wikidata

# Test with a single product
npm run scrape:wikidata -- --test dropbox
npm run scrape:wikidata -- --test google-drive
```

## Rate Limiting

Wikidata allows ~60 requests/minute for anonymous users. The scraper uses a 1-second delay between requests.

## Output

`scraped/normalized/wikidata-enrichment.json`:

```json
{
  "@context": "https://schema.org",
  "@type": "ItemList",
  "numberOfItems": 123,
  "stats": {
    "withUrl": 98,
    "withDescription": 110,
    "withManufacturer": 85,
    "withCountry": 72
  },
  "itemListElement": [
    {
      "identifier": "dropbox",
      "wikidataId": "Q1126380",
      "name": "Dropbox",
      "description": "cloud storage and file synchronization service",
      "url": "https://www.dropbox.com/",
      "country": "US",
      "manufacturer": {
        "wikidataId": "Q846216",
        "name": "Dropbox, Inc.",
        "country": "US"
      },
      "fetchedAt": "2025-12-30T12:00:00.000Z"
    }
  ]
}
```

## Matching Strategy

1. **Exact match**: Search for software with label exactly matching product name
2. **Fuzzy match**: If exact fails, search for software containing product name
3. **Name variations**: Try multiple variations (e.g., "Google Docs" from "google-docs")

## Wikidata SPARQL

The scraper uses these SPARQL queries:

- `querySoftwareByName`: Exact label match for software (instance of Q7397)
- `querySoftwareByNameFuzzy`: Contains match for software
- `queryCompanyById`: Get company details by Wikidata Q-ID

## License

Wikidata content is available under CC0 (public domain).

## Limitations

- Not all products exist in Wikidata
- Some products may have incomplete data
- Company/developer information may be missing
- Country information may not be accurate for global companies
