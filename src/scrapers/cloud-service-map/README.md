# Cloud Service Map Scraper

Scrapes AWS/Azure/GCP service equivalents from Google Cloud's official comparison page.

## Source

- **URL:** https://docs.cloud.google.com/docs/get-started/aws-azure-gcp-service-comparison
- **License:** Public documentation
- **Format:** HTML table

## Output Files

| File | Count | Description |
|------|-------|-------------|
| `cloud-service-map.json` | 582 | Cloud service products |
| `cloud-service-map-categories.json` | 29 | Service categories |
| `cloud-service-map-alternatives.json` | 562 | Service equivalents |

## Usage

**Run inside devcontainer.** See [CLAUDE.md](../../../CLAUDE.md).

```bash
# Run scraper
npm run scrape cloud-service-map

# Run tests (validates output)
npm test

# Build catalog
npm run catalog:build

# Force re-fetch
rm scraped/raw/cloud-service-map/comparison.html
npm run scrape cloud-service-map
```

## Service Distribution

- AWS services: 191
- Azure services: 169
- GCP services: 222

## Example Query

"What can replace AWS RDS?"

→ Look up `amazon-rds` in alternatives → get `isSimilarTo`:
- `azure-sql-database`
- `cloud-sql`
- `postgresql` (self-hosted)
