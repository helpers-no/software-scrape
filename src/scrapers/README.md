# Scrapers Index

This file lists implemented scrapers and those planned for later. Use the simple by-source layout: one folder per source under `src/scrapers/<source>/`.

## Registry

| Source | Folder | Status | Notes |
|---|---:|---|---|
| euro-stack | `src/scrapers/euro-stack/` | Implemented | Template scraper with 1,100+ solutions, categories, and alternatives |
| AlternativeTo | `src/scrapers/alternativeto/` | Planned | Large catalog, requires careful rate-limiting and HTML parsing or API usage if available |
| GitHub Topics | `src/scrapers/github-topics/` | Planned | Use GitHub API or scrape topic pages; consider auth/token for rate limits |
| Product Hunt | `src/scrapers/product-hunt/` | Planned | API exists (requires key) — good source for recent products and metadata |
| Flathub | `src/scrapers/flathub/` | Planned | Structured pages and AppStream metadata; straightforward to parse |
| NPM packages | `src/scrapers/npm/` | Planned | Use registry API for package metadata and keywords |
| PyPI packages | `src/scrapers/pypi/` | Planned | Use PyPI JSON API for package metadata and classifiers |
| Awesome Lists | `src/scrapers/awesome-lists/` | Planned | Scrape curated GitHub lists; normalization required to avoid duplicates |
| Snapcraft | `src/scrapers/snapcraft/` | Planned | Use Snap store pages or API; includes metadata and categories |
| AppImageHub / Others | `src/scrapers/appimage/` | Planned | Misc desktop packaging catalogs; lower priority |

## Workflow

The full workflow from scraping to validated catalog:

```bash
# Step 1: Run scraper (outputs to scraped/normalized/)
npm run scrape euro-stack

# Step 2: Build catalog (merges to catalog/)
npm run catalog:build

# Step 3: Validate against schemas
npm run catalog:validate
```

## Guidelines

- Each scraper folder should export a `run()` function that returns `Software[]` (see `src/core/schema.ts`)
- Keep raw downloads in `scraped/raw/<source>/` and write normalized output to `scraped/normalized/<source>.json`
- Create mapping files for ID normalization:
  - `<source>-product-map.json` - Maps source product IDs to canonical IDs
  - `<source>-category-map.json` - Maps source categories to taxonomy IDs
- Add a `README.md` in each scraper folder documenting selectors, pagination, and any auth requirements
- Use `euro-stack/euro-stack-plan.md` as a template for new scrapers
