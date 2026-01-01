# Backlog: AlternativeTo Scraper

> **Status: BLOCKED** (2025-12-30)
>
> AlternativeTo.net returns 403 for automated requests.

## Problem

The AlternativeTo scraper (`src/scrapers/alternativeto/`) was created to enrich stub products with:
- Description
- Official URL
- Tags/Categories
- Platform support
- License type

However, AlternativeTo blocks automated requests (HTTP 403).

## Options to Revisit

1. **Check for official API** - AlternativeTo may have a partner API
2. **Use headless browser** - Playwright/Puppeteer might bypass blocks
3. **Manual fallback** - Export high-priority stubs for manual lookup
4. **Alternative source** - Find another aggregator (Product Hunt, G2, etc.)

## Current Workaround

The Wikidata and homepage-meta scrapers provide sufficient enrichment for most stub products. AlternativeTo enrichment is nice-to-have, not critical.

## Files

- `src/scrapers/alternativeto/index.ts` - Scraper implementation (blocked)

## Related

- Moved from: `PLAN-missing-products.md` Phase 4
