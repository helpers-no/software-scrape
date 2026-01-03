/**
 * Wikidata Enrichment Scraper
 *
 * Fetches product/company data from Wikidata SPARQL endpoint to enrich stub products.
 *
 * Data available:
 * - Official website (P856)
 * - Country of origin (P495)
 * - License (P275)
 * - Developer/manufacturer (P178)
 * - Description
 *
 * Rate limiting: Wikidata allows ~60 requests/minute for anonymous users.
 *
 * Usage:
 *   npm run scrape:wikidata              # Enrich all stub products
 *   npm run scrape:wikidata -- --test dropbox  # Test single product
 */

import * as fs from 'fs';
import * as path from 'path';
import axios from 'axios';
import {
  querySoftwareByName,
  querySoftwareByNameFuzzy,
  queryCompanyById,
} from './sparql-queries';
import {
  WikidataSoftwareResult,
  WikidataCompanyResult,
  WikidataEnrichment,
  mapSoftwareResult,
  mapCompanyResult,
  generateNameVariations,
  scoreMatch,
} from './mapper';

// ─────────────────────────────────────────────────────────────────────────────
// Configuration
// ─────────────────────────────────────────────────────────────────────────────

const WIKIDATA_ENDPOINT = 'https://query.wikidata.org/sparql';
const USER_AGENT = 'SoftwareScrape/1.0 (https://github.com/terchris/software-scrape; terchris@sovereignsky.eu)';
const SOURCE_NAME = 'wikidata';

// Rate limiting: 1 request per second to be polite
const RATE_LIMIT_MS = 1000;

// Directories
const NORMALIZED_DIR = path.join(__dirname, '../../../../../scraped/normalized');
const STUBS_FILE = path.join(NORMALIZED_DIR, 'stub-products.json');
const OUTPUT_FILE = path.join(NORMALIZED_DIR, 'wikidata-enrichment.json');

// ─────────────────────────────────────────────────────────────────────────────
// Utility functions
// ─────────────────────────────────────────────────────────────────────────────

function log(message: string): void {
  console.log(`[wikidata] ${message}`);
}

function logError(message: string): void {
  console.error(`[wikidata] ERROR: ${message}`);
}

async function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function getTimestamp(): string {
  return new Date().toISOString();
}

// ─────────────────────────────────────────────────────────────────────────────
// SPARQL Query Execution
// ─────────────────────────────────────────────────────────────────────────────

interface SparqlResponse<T> {
  results: {
    bindings: T[];
  };
}

async function executeSparql<T>(query: string): Promise<T[]> {
  try {
    const response = await axios.get<SparqlResponse<T>>(WIKIDATA_ENDPOINT, {
      params: {
        query: query.trim(),
        format: 'json',
      },
      headers: {
        'User-Agent': USER_AGENT,
        'Accept': 'application/sparql-results+json',
      },
      timeout: 30000, // 30 second timeout
    });

    return response.data.results.bindings;
  } catch (error) {
    if (axios.isAxiosError(error)) {
      if (error.response?.status === 429) {
        logError('Rate limited by Wikidata. Waiting 60 seconds...');
        await sleep(60000);
        return executeSparql(query); // Retry
      }
      if (error.response?.status === 500) {
        logError(`Wikidata server error for query. Skipping.`);
        return [];
      }
      logError(`HTTP error: ${error.response?.status} - ${error.message}`);
    } else {
      logError(`Query error: ${error}`);
    }
    return [];
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Product Enrichment
// ─────────────────────────────────────────────────────────────────────────────

interface StubProduct {
  identifier: string;
  name: string;
  currentSources: string[];
  referencedBy: string[];
}

async function enrichProduct(stub: StubProduct): Promise<WikidataEnrichment | null> {
  const fetchedAt = getTimestamp();
  const nameVariations = generateNameVariations(stub.identifier);

  // Also use the actual name if different from variations
  if (!nameVariations.includes(stub.name)) {
    nameVariations.unshift(stub.name);
  }

  log(`  Searching for: ${nameVariations.join(', ')}`);

  // Try exact match first for each variation
  for (const searchName of nameVariations) {
    const results = await executeSparql<WikidataSoftwareResult>(
      querySoftwareByName(searchName)
    );

    if (results.length > 0) {
      // Score and pick the best match
      const scored = results.map(r => ({
        result: r,
        score: scoreMatch(r, searchName),
      }));
      scored.sort((a, b) => b.score - a.score);

      const best = scored[0];
      if (best.score >= 100) { // Require exact name match
        log(`  ✓ Found exact match: ${best.result.itemLabel.value} (score: ${best.score})`);
        const enrichment = mapSoftwareResult(best.result, stub.identifier, fetchedAt);

        // If we have a developer ID, fetch company details
        if (best.result.developerId?.value) {
          await sleep(RATE_LIMIT_MS);
          const companyResults = await executeSparql<WikidataCompanyResult>(
            queryCompanyById(best.result.developerId.value)
          );
          if (companyResults.length > 0) {
            const companyData = mapCompanyResult(companyResults[0], fetchedAt);
            enrichment.manufacturer = {
              ...enrichment.manufacturer,
              ...companyData,
              wikidataId: best.result.developerId.value,
            };
          }
        }

        return enrichment;
      }
    }

    await sleep(RATE_LIMIT_MS);
  }

  // Try fuzzy match if exact didn't work
  for (const searchName of nameVariations.slice(0, 2)) { // Only try first 2 variations
    const results = await executeSparql<WikidataSoftwareResult>(
      querySoftwareByNameFuzzy(searchName)
    );

    if (results.length > 0) {
      // Score and pick the best match
      const scored = results.map(r => ({
        result: r,
        score: scoreMatch(r, searchName),
      }));
      scored.sort((a, b) => b.score - a.score);

      const best = scored[0];
      if (best.score >= 30) { // Lower threshold for fuzzy
        log(`  ✓ Found fuzzy match: ${best.result.itemLabel.value} (score: ${best.score})`);
        return mapSoftwareResult(best.result, stub.identifier, fetchedAt);
      }
    }

    await sleep(RATE_LIMIT_MS);
  }

  log(`  ✗ No match found`);
  return null;
}

// ─────────────────────────────────────────────────────────────────────────────
// Main Scraper
// ─────────────────────────────────────────────────────────────────────────────

interface EnrichmentOutput {
  '@context': string;
  '@type': string;
  name: string;
  description: string;
  generatedAt: string;
  numberOfItems: number;
  stats: {
    total: number;
    enriched: number;
    failed: number;
    withUrl: number;
    withDescription: number;
    withManufacturer: number;
    withCountry: number;
  };
  itemListElement: WikidataEnrichment[];
}

async function runScraper(testProduct?: string): Promise<void> {
  log('Starting Wikidata enrichment scraper...');

  // Load stub products
  if (!fs.existsSync(STUBS_FILE)) {
    logError(`Stub products file not found: ${STUBS_FILE}`);
    logError('Run "npm run catalog:export-stubs" first.');
    process.exit(1);
  }

  const stubsData = JSON.parse(fs.readFileSync(STUBS_FILE, 'utf-8'));
  let stubs: StubProduct[] = stubsData.itemListElement || [];

  log(`Loaded ${stubs.length} stub products`);

  // If testing single product, filter
  if (testProduct) {
    stubs = stubs.filter(s => s.identifier === testProduct);
    if (stubs.length === 0) {
      logError(`Product "${testProduct}" not found in stub products.`);
      process.exit(1);
    }
    log(`Testing single product: ${testProduct}`);
  }

  // Load existing enrichments (to resume)
  let existingEnrichments: WikidataEnrichment[] = [];
  const existingIds = new Set<string>();

  if (!testProduct && fs.existsSync(OUTPUT_FILE)) {
    const existingData = JSON.parse(fs.readFileSync(OUTPUT_FILE, 'utf-8'));
    existingEnrichments = existingData.itemListElement || [];
    for (const e of existingEnrichments) {
      existingIds.add(e.identifier);
    }
    log(`Found ${existingEnrichments.length} existing enrichments (will skip)`);
  }

  // Filter out already enriched products
  const toProcess = stubs.filter(s => !existingIds.has(s.identifier));
  log(`Processing ${toProcess.length} products...\n`);

  // Process products
  const enrichments: WikidataEnrichment[] = [...existingEnrichments];
  let enriched = 0;
  let failed = 0;

  for (let i = 0; i < toProcess.length; i++) {
    const stub = toProcess[i];
    log(`[${i + 1}/${toProcess.length}] Processing: ${stub.identifier} (${stub.name})`);

    try {
      const result = await enrichProduct(stub);
      if (result) {
        enrichments.push(result);
        enriched++;

        // Save progress periodically (every 10 products)
        if (!testProduct && enriched % 10 === 0) {
          saveOutput(enrichments);
          log(`  Saved progress: ${enrichments.length} enrichments`);
        }
      } else {
        failed++;
      }
    } catch (error) {
      logError(`Failed to enrich ${stub.identifier}: ${error}`);
      failed++;
    }

    // Rate limiting
    await sleep(RATE_LIMIT_MS);
  }

  // Final save
  if (!testProduct) {
    saveOutput(enrichments);
  }

  // Print summary
  log('\n--- Summary ---');
  log(`Total processed: ${toProcess.length}`);
  log(`Enriched: ${enriched}`);
  log(`Failed/Not found: ${failed}`);

  if (testProduct && enrichments.length > existingEnrichments.length) {
    log('\nTest result:');
    console.log(JSON.stringify(enrichments[enrichments.length - 1], null, 2));
  }
}

function saveOutput(enrichments: WikidataEnrichment[]): void {
  const stats = {
    total: enrichments.length,
    enriched: enrichments.length,
    failed: 0, // TODO: track this
    withUrl: enrichments.filter(e => e.url).length,
    withDescription: enrichments.filter(e => e.description).length,
    withManufacturer: enrichments.filter(e => e.manufacturer).length,
    withCountry: enrichments.filter(e => e.country).length,
  };

  const output: EnrichmentOutput = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: 'Wikidata Enrichment',
    description: 'Product data enriched from Wikidata',
    generatedAt: getTimestamp(),
    numberOfItems: enrichments.length,
    stats,
    itemListElement: enrichments.sort((a, b) => a.identifier.localeCompare(b.identifier)),
  };

  fs.writeFileSync(OUTPUT_FILE, JSON.stringify(output, null, 2));
  log(`✓ Saved to: ${OUTPUT_FILE}`);
}

// ─────────────────────────────────────────────────────────────────────────────
// CLI Entry Point
// ─────────────────────────────────────────────────────────────────────────────

const args = process.argv.slice(2);
let testProduct: string | undefined;

for (let i = 0; i < args.length; i++) {
  if (args[i] === '--test' && args[i + 1]) {
    testProduct = args[i + 1];
    i++;
  }
}

runScraper(testProduct).catch(error => {
  logError(`Fatal error: ${error}`);
  process.exit(1);
});
