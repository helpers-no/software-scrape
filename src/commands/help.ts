/**
 * Help - List all available npm scripts
 */

const help = `
Available Commands
==================

PIPELINE & SCRAPING
  npm run pipeline              Full pipeline (scrape all sources)
  npm run pipeline <source>     Single source pipeline
  npm run scrape                Run scraper

CATALOG MANAGEMENT
  npm run catalog:build         Build catalog from scraped data
  npm run catalog:output        Generate output files to data/software/
  npm run catalog:validate      Validate catalog schemas
  npm run catalog:gaps          Show gaps in catalog data
  npm run catalog:report        Generate health report

CANONICAL / DUPLICATES
  npm run catalog:map-canonical       Interactive duplicate mapping
  npm run catalog:suggest-canonical   Suggest duplicates (non-interactive)
  npm run catalog:check-duplicates    Check for remaining duplicates
  npm run catalog:export-canonical    Export canonical mappings
  npm run catalog:export-stubs        Export stub products

CATEGORY MAPPING
  npm run catalog:map-categories      Interactive category mapping

SOURCES
  npm run sources:validate      Validate sources.json against schema

ENRICHMENT SCRAPERS
  npm run scrape:wikidata           Enrich from Wikidata
  npm run scrape:wikidata:web-search   Web search enrichment
  npm run scrape:wikidata:vendors      Vendor enrichment
  npm run scrape:homepage-meta      Fetch homepage metadata
  npm run scrape:report <source>    Generate scraper report

VALIDATION & TESTING
  npm run data:validate         Validate output data
  npm test                      Run tests
  npm run build                 TypeScript build

HELP
  npm run help                  Show this help
`;

console.log(help);
