# CNCF Landscape Scraper

Scrapes cloud-native software from the [CNCF Landscape](https://landscape.cncf.io).

## Source

- **URL:** https://landscape.cncf.io
- **Data:** https://github.com/cncf/landscape/blob/master/landscape.yml
- **License:** Apache 2.0 (code) + CC-BY-4.0 (data)
- **Format:** YAML

## Statistics

- ~2,400 items in landscape
- ~200 CNCF projects (graduated/incubating/sandbox)
- 11 main categories

## Usage

```bash
npm run scrape cncf-landscape
```

## Output

- `scraped/normalized/cncf-landscape.json` - Products

## Target Personas

- `developer` - Cloud service alternatives
- `technical` - Infrastructure tools

## See Also

- [PLAN.md](./PLAN.md) - Implementation plan
