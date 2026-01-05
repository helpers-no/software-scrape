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
  querySoftwareDetails,
  querySoftwareTypeCheck,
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
  extractWikidataId,
  countryNameToCode,
  isOpenSourceLicense,
} from './mapper';

// ─────────────────────────────────────────────────────────────────────────────
// Configuration
// ─────────────────────────────────────────────────────────────────────────────

const WIKIDATA_ENDPOINT = 'https://query.wikidata.org/sparql';
const USER_AGENT = 'SoftwareScrape/1.0 (https://github.com/terchris/software-scrape; terchris@sovereignsky.eu)';
const SOURCE_NAME = 'wikidata';

// Rate limiting: 3 seconds between requests to avoid 504/429 errors
const RATE_LIMIT_MS = 3000;
const MAX_RETRIES = 3;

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

async function executeSparql<T>(query: string, retryCount = 0, totalAttempts = 0): Promise<T[]> {
  // Limit total attempts to prevent infinite loops
  const MAX_TOTAL_ATTEMPTS = 5;
  if (totalAttempts >= MAX_TOTAL_ATTEMPTS) {
    logError(`Max total attempts (${MAX_TOTAL_ATTEMPTS}) reached. Giving up.`);
    return [];
  }

  try {
    // Use POST with form-urlencoded body (more reliable than GET with query params)
    const params = new URLSearchParams();
    params.append('query', query.trim());
    params.append('format', 'json');

    // Debug: log request details
    if (totalAttempts === 0) {
      log(`  DEBUG: POST to ${WIKIDATA_ENDPOINT}, body length: ${params.toString().length}`);
    }

    const response = await axios.post<SparqlResponse<T>>(WIKIDATA_ENDPOINT, params, {
      headers: {
        'User-Agent': USER_AGENT,
        'Accept': 'application/sparql-results+json',
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      timeout: 90000, // 90 second timeout (Wikidata can be slow)
    });

    return response.data.results.bindings;
  } catch (error) {
    if (axios.isAxiosError(error)) {
      const status = error.response?.status;

      // Rate limited - wait 60s and retry (but count toward total attempts)
      if (status === 429) {
        logError('Rate limited by Wikidata. Waiting 60 seconds...');
        await sleep(60000);
        return executeSparql(query, 0, totalAttempts + 1);
      }

      // Server errors (502, 503, 504) - retry with exponential backoff
      if ((status === 502 || status === 503 || status === 504) && retryCount < MAX_RETRIES) {
        const waitTime = Math.pow(2, retryCount) * 10000; // 10s, 20s, 40s
        log(`  Server error (${status}), retrying in ${waitTime / 1000}s... (attempt ${retryCount + 1}/${MAX_RETRIES})`);
        await sleep(waitTime);
        return executeSparql(query, retryCount + 1, totalAttempts + 1);
      }

      if (status === 500 || status === 502 || status === 503 || status === 504) {
        logError(`Wikidata server error (${status}). Skipping after ${totalAttempts + 1} total attempts.`);
        return [];
      }

      logError(`HTTP error: ${status} - ${error.message}`);
    } else {
      logError(`Query error: ${error}`);
    }
    return [];
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Wikidata Search API (for fuzzy matching)
// ─────────────────────────────────────────────────────────────────────────────

const WIKIDATA_SEARCH_API = 'https://www.wikidata.org/w/api.php';

interface WikidataSearchResult {
  id: string;          // Q-number
  label: string;       // Item label
  description?: string; // Item description
}

/**
 * Search Wikidata using the wbsearchentities API
 * This is much better for fuzzy matching than SPARQL exact label match
 */
async function searchWikidataEntities(searchTerm: string, limit = 5): Promise<WikidataSearchResult[]> {
  try {
    const params = new URLSearchParams({
      action: 'wbsearchentities',
      search: searchTerm,
      language: 'en',
      type: 'item',
      limit: limit.toString(),
      format: 'json',
    });

    const response = await axios.get(`${WIKIDATA_SEARCH_API}?${params}`, {
      headers: {
        'User-Agent': USER_AGENT,
      },
      timeout: 10000,
    });

    const results = response.data.search || [];
    return results.map((r: any) => ({
      id: r.id,
      label: r.label,
      description: r.description,
    }));
  } catch (error) {
    if (axios.isAxiosError(error)) {
      logError(`Search API error: ${error.message}`);
    } else {
      logError(`Search API error: ${error}`);
    }
    return [];
  }
}

/**
 * Execute an ASK query and return boolean result
 */
async function executeAskQuery(query: string): Promise<boolean> {
  try {
    const params = new URLSearchParams();
    params.append('query', query.trim());
    params.append('format', 'json');

    const response = await axios.post(WIKIDATA_ENDPOINT, params, {
      headers: {
        'User-Agent': USER_AGENT,
        'Accept': 'application/sparql-results+json',
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      timeout: 30000,
    });

    return response.data.boolean === true;
  } catch (error) {
    if (axios.isAxiosError(error)) {
      logError(`ASK query error: ${error.message}`);
    }
    return false;
  }
}

/**
 * Get software details by Wikidata ID
 */
interface SoftwareDetailsResult {
  itemLabel: { value: string };
  itemDescription?: { value: string };
  website?: { value: string };
  countryLabel?: { value: string };
  licenseLabel?: { value: string };
  developerLabel?: { value: string };
  developerId?: { value: string };
}

async function getSoftwareDetails(wikidataId: string): Promise<SoftwareDetailsResult | null> {
  const results = await executeSparql<SoftwareDetailsResult>(querySoftwareDetails(wikidataId));
  return results.length > 0 ? results[0] : null;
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
  const nameVariations = generateNameVariations(stub.identifier, stub.name);

  log(`  Trying ${nameVariations.length} variations: ${nameVariations.slice(0, 4).join(', ')}${nameVariations.length > 4 ? '...' : ''}`);

  // Strategy 1: Use Wikidata Search API (best for fuzzy matching)
  // Try up to 5 variations with the Search API
  for (const searchName of nameVariations.slice(0, 5)) {
    const searchResults = await searchWikidataEntities(searchName, 5);

    if (searchResults.length > 0) {
      log(`  Search API returned ${searchResults.length} candidates`);

      // Check each candidate to see if it's software-related
      for (const candidate of searchResults) {
        log(`    Checking: ${candidate.label} (${candidate.id})`);

        // Verify it's a software type
        const isSoftware = await executeAskQuery(querySoftwareTypeCheck(candidate.id));
        await sleep(500); // Small delay between checks

        if (isSoftware) {
          log(`  ✓ Found via Search API: ${candidate.label} (${candidate.id})`);

          // Get full details
          const details = await getSoftwareDetails(candidate.id);

          const enrichment: WikidataEnrichment = {
            identifier: stub.identifier,
            wikidataId: candidate.id,
            name: details?.itemLabel?.value || candidate.label,
            fetchedAt,
          };

          if (details?.itemDescription?.value) {
            enrichment.description = details.itemDescription.value;
          } else if (candidate.description) {
            enrichment.description = candidate.description;
          }

          if (details?.website?.value) {
            enrichment.url = details.website.value;
          }

          if (details?.countryLabel?.value) {
            enrichment.country = countryNameToCode(details.countryLabel.value);
          }

          if (details?.licenseLabel?.value) {
            enrichment.license = details.licenseLabel.value;
            enrichment.isOpenSource = isOpenSourceLicense(details.licenseLabel.value);
          }

          if (details?.developerLabel?.value) {
            enrichment.manufacturer = {
              name: details.developerLabel.value,
              wikidataId: details.developerId?.value,
            };

            // Fetch company details if we have developer ID
            if (details.developerId?.value) {
              await sleep(RATE_LIMIT_MS);
              const companyResults = await executeSparql<WikidataCompanyResult>(
                queryCompanyById(details.developerId.value)
              );
              if (companyResults.length > 0) {
                const companyData = mapCompanyResult(companyResults[0], fetchedAt);
                enrichment.manufacturer = {
                  ...enrichment.manufacturer,
                  ...companyData,
                  wikidataId: details.developerId.value,
                };
              }
            }
          }

          return enrichment;
        }
      }
    }

    await sleep(RATE_LIMIT_MS);
  }

  // Strategy 2: Fallback to SPARQL exact match (in case Search API missed it)
  for (const searchName of nameVariations.slice(0, 2)) {
    const results = await executeSparql<WikidataSoftwareResult>(
      querySoftwareByName(searchName)
    );

    if (results.length > 0) {
      const scored = results.map(r => ({
        result: r,
        score: scoreMatch(r, searchName),
      }));
      scored.sort((a, b) => b.score - a.score);

      const best = scored[0];
      if (best.score >= 50) {
        log(`  ✓ Found via SPARQL: ${best.result.itemLabel.value}`);
        const enrichment = mapSoftwareResult(best.result, stub.identifier, fetchedAt);

        // Fetch company details if we have developer ID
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
    notFound: number;
    withUrl: number;
    withDescription: number;
    withManufacturer: number;
    withCountry: number;
  };
  itemListElement: WikidataEnrichment[];
}

async function runScraper(testProduct?: string, retryNotFound = false): Promise<void> {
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
  const notFoundIds = new Set<string>();

  if (!testProduct && fs.existsSync(OUTPUT_FILE)) {
    const existingData = JSON.parse(fs.readFileSync(OUTPUT_FILE, 'utf-8'));
    existingEnrichments = existingData.itemListElement || [];
    for (const e of existingEnrichments) {
      if (e._notFound) {
        notFoundIds.add(e.identifier);
      } else {
        existingIds.add(e.identifier);
      }
    }
    log(`Found ${existingIds.size} enriched, ${notFoundIds.size} not-found`);

    // If retrying not-found, remove them from existing so they get reprocessed
    if (retryNotFound && notFoundIds.size > 0) {
      log(`Retrying ${notFoundIds.size} not-found products with new Search API...`);
      existingEnrichments = existingEnrichments.filter(e => !e._notFound);
    }
  }

  // Filter out already enriched products (skip not-found if retrying)
  let toProcess: StubProduct[];
  if (retryNotFound) {
    toProcess = stubs.filter(s => !existingIds.has(s.identifier));
  } else {
    toProcess = stubs.filter(s => !existingIds.has(s.identifier) && !notFoundIds.has(s.identifier));
  }
  log(`Processing ${toProcess.length} products...\n`);

  // Process products
  const enrichments: WikidataEnrichment[] = [...existingEnrichments];
  let enriched = 0;
  let failed = 0;
  const startTime = Date.now();
  let lastStatusTime = startTime;
  const STATUS_INTERVAL_MS = 5 * 60 * 1000; // 5 minutes

  function printStatus(current: number, total: number): void {
    const elapsed = Date.now() - startTime;
    const elapsedMin = Math.floor(elapsed / 60000);
    const elapsedSec = Math.floor((elapsed % 60000) / 1000);
    const avgPerItem = current > 0 ? elapsed / current : 0;
    const remaining = total - current;
    const etaMs = avgPerItem * remaining;
    const etaMin = Math.floor(etaMs / 60000);
    const etaSec = Math.floor((etaMs % 60000) / 1000);

    log('');
    log('═══════════════════════════════════════════════════════════════');
    log(`STATUS UPDATE - ${new Date().toISOString()}`);
    log('───────────────────────────────────────────────────────────────');
    log(`Progress: ${current}/${total} products (${((current/total)*100).toFixed(1)}%)`);
    log(`Enriched: ${enriched} | Failed: ${failed}`);
    log(`Elapsed: ${elapsedMin}m ${elapsedSec}s | ETA: ${etaMin}m ${etaSec}s`);
    log(`Total enrichments in cache: ${enrichments.length}`);
    log('═══════════════════════════════════════════════════════════════');
    log('');
  }

  for (let i = 0; i < toProcess.length; i++) {
    const stub = toProcess[i];
    log(`[${i + 1}/${toProcess.length}] Processing: ${stub.identifier} (${stub.name})`);

    // Print status every 5 minutes
    const now = Date.now();
    if (now - lastStatusTime >= STATUS_INTERVAL_MS) {
      printStatus(i, toProcess.length);
      lastStatusTime = now;
    }

    try {
      const result = await enrichProduct(stub);
      if (result) {
        enrichments.push(result);
        enriched++;
      } else {
        // Record "not found" entry so we track that this stub was attempted
        const notFoundEntry: WikidataEnrichment = {
          identifier: stub.identifier,
          name: stub.name,
          fetchedAt: getTimestamp(),
          _notFound: true,
        };
        enrichments.push(notFoundEntry);
        failed++;
      }

      // Save progress periodically (every 10 products)
      if (!testProduct && (enriched + failed) % 10 === 0) {
        saveOutput(enrichments);
        log(`  Saved progress: ${enrichments.length} enrichments`);
      }
    } catch (error) {
      logError(`Failed to enrich ${stub.identifier}: ${error}`);
      // Also record failed attempts due to errors
      const errorEntry: WikidataEnrichment = {
        identifier: stub.identifier,
        name: stub.name,
        fetchedAt: getTimestamp(),
        _notFound: true,
      };
      enrichments.push(errorEntry);
      failed++;
    }

    // Rate limiting
    await sleep(RATE_LIMIT_MS);
  }

  // Final status
  printStatus(toProcess.length, toProcess.length);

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
  const found = enrichments.filter(e => !e._notFound);
  const notFound = enrichments.filter(e => e._notFound);

  const stats = {
    total: enrichments.length,
    enriched: found.length,
    notFound: notFound.length,
    withUrl: found.filter(e => e.url).length,
    withDescription: found.filter(e => e.description).length,
    withManufacturer: found.filter(e => e.manufacturer).length,
    withCountry: found.filter(e => e.country).length,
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
let retryNotFound = false;

for (let i = 0; i < args.length; i++) {
  if (args[i] === '--test' && args[i + 1]) {
    testProduct = args[i + 1];
    i++;
  }
  if (args[i] === '--retry-not-found') {
    retryNotFound = true;
  }
}

runScraper(testProduct, retryNotFound).catch(error => {
  logError(`Fatal error: ${error}`);
  process.exit(1);
});
