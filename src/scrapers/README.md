# Scrapers index

This file lists implemented scrapers and those planned for later. Use the Simple by-source layout: one folder per source under `src/scrapers/<source>/`.

| Source | Folder | Status | Notes |
|---|---:|---|---|
| euro-stack | `src/scrapers/euro-stack/` | Implemented (starter) | Template scraper added; selectors need tuning and pagination handling if required |
| AlternativeTo | `src/scrapers/alternativeto/` | Planned | Large catalog, requires careful rate-limiting and HTML parsing or API usage if available |
| GitHub Topics | `src/scrapers/github-topics/` | Planned | Use GitHub API or scrape topic pages; consider auth/token for rate limits |
| Product Hunt | `src/scrapers/product-hunt/` | Planned | API exists (requires key) — good source for recent products and metadata |
| Flathub | `src/scrapers/flathub/` | Planned | Structured pages and AppStream metadata; straightforward to parse |
| NPM packages | `src/scrapers/npm/` | Planned | Use registry API for package metadata and keywords |
| PyPI packages | `src/scrapers/pypi/` | Planned | Use PyPI JSON API for package metadata and classifiers |
| Awesome Lists | `src/scrapers/awesome-lists/` | Planned | Scrape curated GitHub lists; normalization required to avoid duplicates |
| Snapcraft | `src/scrapers/snapcraft/` | Planned | Use Snap store pages or API; includes metadata and categories |
| AppImageHub / Others | `src/scrapers/appimage/` | Planned | Misc desktop packaging catalogs; lower priority |

Guidelines

- Each scraper folder should export a `run()` function that returns `Software[]` (see `src/core/schema.ts`).
- Keep raw downloads in `data/raw/<source>/` and write normalized output to `data/normalized/<source>.json` or the chosen storage adapter.
- Add a `README.md` in each scraper folder documenting selectors, pagination, and any auth requirements.
