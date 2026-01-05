/**
 * Wikidata Vendor Enrichment Scraper
 *
 * Fetches company/organization data from Wikidata to enrich vendors with country info.
 *
 * Strategy:
 * 1. Use Wikidata Search API to find company by name
 * 2. Verify it's a company/business type
 * 3. Get country from headquarters or country property
 *
 * Usage:
 *   npm run scrape:wikidata:vendors              # Enrich all vendors with XX country
 *   npm run scrape:wikidata:vendors -- --test adobe  # Test single vendor
 *   npm run scrape:wikidata:vendors -- --limit 50    # Limit number of vendors
 */

import * as fs from 'fs';
import * as path from 'path';
import axios from 'axios';

// ─────────────────────────────────────────────────────────────────────────────
// Configuration
// ─────────────────────────────────────────────────────────────────────────────

const WIKIDATA_SPARQL = 'https://query.wikidata.org/sparql';
const WIKIDATA_SEARCH_API = 'https://www.wikidata.org/w/api.php';
const USER_AGENT = 'SoftwareScrape/1.0 (https://github.com/terchris/software-scrape; terchris@sovereignsky.eu)';

const RATE_LIMIT_MS = 2000;
const MAX_RETRIES = 3;

// Directories
const CATALOG_DIR = path.join(__dirname, '../../../../../catalog');
const NORMALIZED_DIR = path.join(__dirname, '../../../../../scraped/normalized');
const VENDORS_FILE = path.join(CATALOG_DIR, 'software-vendors.json');
const OUTPUT_FILE = path.join(NORMALIZED_DIR, 'wikidata-vendor-enrichment.json');

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

interface Vendor {
  identifier: string;
  name: string;
  addressCountry: string;
  url?: string;
  _needs_review?: boolean;
}

interface VendorEnrichment {
  identifier: string;
  wikidataId?: string;
  name: string;
  country?: string;
  url?: string;
  description?: string;
  fetchedAt: string;
  _notFound?: boolean;
}

interface WikidataSearchResult {
  id: string;
  label: string;
  description?: string;
}

// Country name to ISO code mapping
const COUNTRY_CODES: Record<string, string> = {
  'united states of america': 'US',
  'united states': 'US',
  'usa': 'US',
  'united kingdom': 'GB',
  'germany': 'DE',
  'france': 'FR',
  'canada': 'CA',
  'australia': 'AU',
  'netherlands': 'NL',
  'sweden': 'SE',
  'switzerland': 'CH',
  'austria': 'AT',
  'belgium': 'BE',
  'denmark': 'DK',
  'finland': 'FI',
  'ireland': 'IE',
  'italy': 'IT',
  'spain': 'ES',
  'portugal': 'PT',
  'poland': 'PL',
  'czech republic': 'CZ',
  'czechia': 'CZ',
  'norway': 'NO',
  'japan': 'JP',
  'china': 'CN',
  "people's republic of china": 'CN',
  'india': 'IN',
  'brazil': 'BR',
  'mexico': 'MX',
  'russia': 'RU',
  'south korea': 'KR',
  'israel': 'IL',
  'singapore': 'SG',
  'hong kong': 'HK',
  'taiwan': 'TW',
  'new zealand': 'NZ',
  'south africa': 'ZA',
  'estonia': 'EE',
  'latvia': 'LV',
  'lithuania': 'LT',
  'ukraine': 'UA',
  'romania': 'RO',
  'bulgaria': 'BG',
  'hungary': 'HU',
  'greece': 'GR',
  'croatia': 'HR',
  'slovenia': 'SI',
  'slovakia': 'SK',
  'luxembourg': 'LU',
  'argentina': 'AR',
  'chile': 'CL',
  'colombia': 'CO',
  'turkey': 'TR',
  'indonesia': 'ID',
  'malaysia': 'MY',
  'philippines': 'PH',
  'thailand': 'TH',
  'vietnam': 'VN',
  'pakistan': 'PK',
  'bangladesh': 'BD',
  'egypt': 'EG',
  'nigeria': 'NG',
  'kenya': 'KE',
};

function countryNameToCode(name: string | undefined): string | undefined {
  if (!name) return undefined;
  return COUNTRY_CODES[name.toLowerCase().trim()];
}

// ─────────────────────────────────────────────────────────────────────────────
// Utility functions
// ─────────────────────────────────────────────────────────────────────────────

function log(message: string): void {
  console.log(`[wikidata-vendors] ${message}`);
}

function logError(message: string): void {
  console.error(`[wikidata-vendors] ERROR: ${message}`);
}

async function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function getTimestamp(): string {
  return new Date().toISOString();
}

// ─────────────────────────────────────────────────────────────────────────────
// Wikidata Search API
// ─────────────────────────────────────────────────────────────────────────────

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
      headers: { 'User-Agent': USER_AGENT },
      timeout: 10000,
    });

    return (response.data.search || []).map((r: any) => ({
      id: r.id,
      label: r.label,
      description: r.description,
    }));
  } catch (error: any) {
    logError(`Search API failed for "${searchTerm}": ${error.message}`);
    return [];
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// SPARQL Queries
// ─────────────────────────────────────────────────────────────────────────────

async function executeSparql<T>(query: string): Promise<T[]> {
  try {
    const params = new URLSearchParams();
    params.append('query', query);
    params.append('format', 'json');

    const response = await axios.post(WIKIDATA_SPARQL, params.toString(), {
      headers: {
        'User-Agent': USER_AGENT,
        'Content-Type': 'application/x-www-form-urlencoded',
        'Accept': 'application/sparql-results+json',
      },
      timeout: 30000,
    });

    return response.data.results?.bindings || [];
  } catch (error: any) {
    if (error.response?.status === 429 || error.response?.status === 504) {
      log('Rate limited, waiting...');
      await sleep(5000);
    }
    return [];
  }
}

/**
 * Check if an entity is a company/business and get its country
 */
async function getCompanyDetails(wikidataId: string): Promise<{ isCompany: boolean; country?: string; url?: string; description?: string }> {
  const query = `
SELECT ?itemLabel ?itemDescription ?website ?countryLabel ?hqCountryLabel WHERE {
  # Check if it's a company/business type
  VALUES ?bizType {
    wd:Q4830453   # business
    wd:Q783794    # company
    wd:Q6881511   # enterprise
    wd:Q43229     # organization
    wd:Q163740    # nonprofit organization
    wd:Q1058914   # software company
    wd:Q210167    # video game company
    wd:Q18388277  # technology company
  }

  wd:${wikidataId} wdt:P31 ?type.
  ?type wdt:P279* ?bizType.

  # Get label
  wd:${wikidataId} rdfs:label ?itemLabel. FILTER(LANG(?itemLabel) = "en")

  # Optional fields
  OPTIONAL { wd:${wikidataId} schema:description ?itemDescription. FILTER(LANG(?itemDescription) = "en") }
  OPTIONAL { wd:${wikidataId} wdt:P856 ?website. }
  OPTIONAL { wd:${wikidataId} wdt:P17 ?country. }
  OPTIONAL {
    wd:${wikidataId} wdt:P159 ?hq.
    ?hq wdt:P17 ?hqCountry.
  }

  SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
}
LIMIT 1
`;

  const results = await executeSparql<any>(query);

  if (results.length === 0) {
    return { isCompany: false };
  }

  const result = results[0];
  const countryName = result.countryLabel?.value || result.hqCountryLabel?.value;

  return {
    isCompany: true,
    country: countryNameToCode(countryName),
    url: result.website?.value,
    description: result.itemDescription?.value,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Vendor Enrichment
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Generate search name variations for a vendor
 */
function generateVendorNameVariations(identifier: string, name: string): string[] {
  const variations: string[] = [];

  // Use the actual vendor name
  if (name && name !== identifier) {
    variations.push(name);
  }

  // Convert identifier to title case
  const titleCase = identifier
    .split('-')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');

  if (!variations.includes(titleCase)) {
    variations.push(titleCase);
  }

  // Try common suffixes
  const suffixes = ['Inc', 'Inc.', 'LLC', 'Ltd', 'Corp', 'Corporation', 'Software', 'Technologies'];
  for (const suffix of suffixes) {
    variations.push(`${titleCase} ${suffix}`);
  }

  return variations;
}

/**
 * Get developer info from a software entity
 */
async function getDeveloperFromSoftware(wikidataId: string): Promise<{ developerId?: string; developerName?: string; country?: string }> {
  const query = `
SELECT ?developerLabel ?developerId ?countryLabel ?hqCountryLabel WHERE {
  wd:${wikidataId} wdt:P178 ?developer.
  BIND(REPLACE(STR(?developer), "http://www.wikidata.org/entity/", "") AS ?developerId)

  # Get developer's country
  OPTIONAL { ?developer wdt:P17 ?country. }
  OPTIONAL {
    ?developer wdt:P159 ?hq.
    ?hq wdt:P17 ?hqCountry.
  }

  SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
}
LIMIT 1
`;

  const results = await executeSparql<any>(query);

  if (results.length === 0) {
    return {};
  }

  const result = results[0];
  const countryName = result.countryLabel?.value || result.hqCountryLabel?.value;

  return {
    developerId: result.developerId?.value,
    developerName: result.developerLabel?.value,
    country: countryNameToCode(countryName),
  };
}

async function enrichVendor(vendor: Vendor): Promise<VendorEnrichment> {
  const fetchedAt = getTimestamp();
  const variations = generateVendorNameVariations(vendor.identifier, vendor.name);

  // Strategy 1: Search for company directly
  for (const searchName of variations.slice(0, 3)) { // Limit to first 3 variations
    const searchResults = await searchWikidataEntities(searchName, 3);

    for (const result of searchResults) {
      // Check if description looks like a company
      const desc = (result.description || '').toLowerCase();
      const isLikelyCompany =
        desc.includes('company') ||
        desc.includes('corporation') ||
        desc.includes('software') ||
        desc.includes('technology') ||
        desc.includes('enterprise') ||
        desc.includes('business') ||
        desc.includes('inc.') ||
        desc.includes('ltd') ||
        desc.includes('llc') ||
        desc.includes('publisher') ||
        desc.includes('developer');

      if (!isLikelyCompany && searchResults.length > 1) {
        continue; // Skip unlikely matches if we have alternatives
      }

      // Verify it's a company and get details
      await sleep(RATE_LIMIT_MS);
      const details = await getCompanyDetails(result.id);

      if (details.isCompany && details.country) {
        return {
          identifier: vendor.identifier,
          wikidataId: result.id,
          name: result.label,
          country: details.country,
          url: details.url,
          description: details.description,
          fetchedAt,
        };
      }
    }

    await sleep(RATE_LIMIT_MS);
  }

  // Strategy 2: Search for software/product and get developer
  const productSearchName = vendor.identifier
    .split('-')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');

  const productResults = await searchWikidataEntities(productSearchName, 3);

  for (const result of productResults) {
    // Check if description looks like software
    const desc = (result.description || '').toLowerCase();
    const isLikelySoftware =
      desc.includes('software') ||
      desc.includes('application') ||
      desc.includes('app') ||
      desc.includes('service') ||
      desc.includes('platform') ||
      desc.includes('tool') ||
      desc.includes('website') ||
      desc.includes('browser') ||
      desc.includes('manager');

    if (!isLikelySoftware) {
      continue;
    }

    // Get developer from software
    await sleep(RATE_LIMIT_MS);
    const devInfo = await getDeveloperFromSoftware(result.id);

    if (devInfo.developerId && devInfo.country) {
      return {
        identifier: vendor.identifier,
        wikidataId: devInfo.developerId,
        name: devInfo.developerName || vendor.name,
        country: devInfo.country,
        fetchedAt,
      };
    }
  }

  // Not found
  return {
    identifier: vendor.identifier,
    name: vendor.name,
    fetchedAt,
    _notFound: true,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Main
// ─────────────────────────────────────────────────────────────────────────────

async function main(): Promise<void> {
  log('Starting vendor enrichment...');

  // Parse arguments
  const args = process.argv.slice(2);
  const testIndex = args.indexOf('--test');
  const limitIndex = args.indexOf('--limit');

  const testVendor = testIndex >= 0 ? args[testIndex + 1] : null;
  const limit = limitIndex >= 0 ? parseInt(args[limitIndex + 1]) : null;

  // Load vendors
  if (!fs.existsSync(VENDORS_FILE)) {
    logError(`Vendors file not found: ${VENDORS_FILE}`);
    process.exit(1);
  }

  const vendorsData = JSON.parse(fs.readFileSync(VENDORS_FILE, 'utf-8'));
  const allVendors: Vendor[] = vendorsData.itemListElement || [];

  // Filter to vendors with XX country that need enrichment
  let vendors = allVendors.filter(v => v.addressCountry === 'XX');

  if (testVendor) {
    vendors = vendors.filter(v => v.identifier === testVendor);
    if (vendors.length === 0) {
      logError(`Vendor not found: ${testVendor}`);
      process.exit(1);
    }
  }

  if (limit) {
    vendors = vendors.slice(0, limit);
  }

  log(`Found ${vendors.length} vendors needing enrichment`);

  // Load existing enrichments
  let existingEnrichments: VendorEnrichment[] = [];
  if (fs.existsSync(OUTPUT_FILE)) {
    const existing = JSON.parse(fs.readFileSync(OUTPUT_FILE, 'utf-8'));
    existingEnrichments = existing.itemListElement || [];
  }
  const existingIds = new Set(existingEnrichments.map(e => e.identifier));

  // Filter out already enriched
  const toEnrich = vendors.filter(v => !existingIds.has(v.identifier));
  log(`Skipping ${vendors.length - toEnrich.length} already enriched`);
  log(`Enriching ${toEnrich.length} vendors...`);

  // Enrich vendors
  const enrichments: VendorEnrichment[] = [...existingEnrichments];
  let found = 0;
  let notFound = 0;

  for (let i = 0; i < toEnrich.length; i++) {
    const vendor = toEnrich[i];
    log(`[${i + 1}/${toEnrich.length}] Enriching: ${vendor.name}`);

    const enrichment = await enrichVendor(vendor);
    enrichments.push(enrichment);

    if (enrichment._notFound) {
      notFound++;
    } else {
      found++;
      log(`  → Found: ${enrichment.wikidataId} (${enrichment.country})`);
    }

    // Save periodically
    if ((i + 1) % 10 === 0) {
      saveOutput(enrichments, found, notFound);
    }
  }

  // Final save
  saveOutput(enrichments, found, notFound);

  log(`\n=== Summary ===`);
  log(`Total enriched: ${enrichments.length}`);
  log(`Found in Wikidata: ${found}`);
  log(`Not found: ${notFound}`);
  log(`Output: ${OUTPUT_FILE}`);
}

function saveOutput(enrichments: VendorEnrichment[], found: number, notFound: number): void {
  const output = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: 'Wikidata Vendor Enrichment',
    description: 'Vendor/company data enriched from Wikidata',
    generatedAt: getTimestamp(),
    numberOfItems: enrichments.length,
    stats: {
      total: enrichments.length,
      found: found,
      notFound: notFound,
    },
    itemListElement: enrichments,
  };

  fs.writeFileSync(OUTPUT_FILE, JSON.stringify(output, null, 2));
}

main().catch(error => {
  logError(`Fatal error: ${error.message}`);
  process.exit(1);
});
