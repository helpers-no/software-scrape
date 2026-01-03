/**
 * SILL France Scraper
 *
 * Scrapes the French government's official open-source software catalog (SILL).
 * https://code.gouv.fr/sill/
 *
 * Data license: Etalab-2.0 (French open data license)
 * Priority: P1 (Government catalog)
 * Trust level: 5 (Government-vetted)
 */

import * as fs from 'fs';
import * as path from 'path';
import { Software, SourceProvenance } from '../../core/schema';
import { CategoryResolver } from '../../utils/resolve-category';
import { printScraperSummary, createLogger, ensureDir, slugify, getTimestamp, getDateStamp } from '../../utils/scraper-summary';
import {
  SillRawItem,
  NormalizedSoftware,
  NormalizedCategory,
  NormalizedAlternative,
  LocalizedString,
} from './types';

/**
 * Extract string from LocalizedString (prefer English, fallback to French)
 */
function getLocalizedString(value: LocalizedString): string {
  if (typeof value === 'string') {
    return value;
  }
  return value.en || value.fr || '';
}

// API endpoint
const API_URL = 'https://code.gouv.fr/sill/api/catalogi.json';

// Directories
const RAW_DIR = path.join(__dirname, '../../../scraped/raw/sill-france');
const NORMALIZED_DIR = path.join(__dirname, '../../../scraped/normalized');

// Category resolver
const resolver = new CategoryResolver();
resolver.setSource('sill-france');

// Logger
const log = createLogger('sill-france');

// Load category map
const categoryMapPath = path.join(__dirname, 'sill-france-category-map.json');
const categoryMap: Record<string, string | null> = JSON.parse(
  fs.readFileSync(categoryMapPath, 'utf-8')
).mappings;

/**
 * Extract platforms from softwareType.os
 */
function extractPlatforms(item: SillRawItem): string[] {
  const platforms: string[] = [];
  const os = item.softwareType?.os;

  if (os) {
    if (os.windows) platforms.push('windows');
    if (os.mac) platforms.push('macos');
    if (os.linux) platforms.push('linux');
    if (os.ios) platforms.push('ios');
    if (os.android) platforms.push('android');
  }

  // Cloud software is web-based
  if (item.softwareType?.type === 'cloud') {
    platforms.push('web');
  }

  return platforms;
}

/**
 * Build tags from item data
 */
function buildTags(item: SillRawItem): string[] {
  const tags: string[] = ['open-source']; // All SILL software is open source

  // Software type tag
  const type = item.softwareType?.type;
  if (type === 'desktop/mobile') {
    tags.push('desktop');
  } else if (type === 'stack') {
    tags.push('self-hosted');
  } else if (type === 'cloud') {
    tags.push('cloud');
  }

  // Add some keywords as tags
  if (item.keywords) {
    // Only add English keywords
    const englishKeywords = item.keywords.filter(k =>
      /^[a-z0-9-]+$/i.test(k)
    );
    tags.push(...englishKeywords.slice(0, 3));
  }

  return [...new Set(tags)]; // Deduplicate
}

/**
 * Build source provenance
 */
function buildProvenance(item: SillRawItem) {
  return {
    sourceName: 'sill-france',
    sourceUrl: 'https://code.gouv.fr/sill/',
    rawId: slugify(item.name),
    license: 'Etalab-2.0',
    fetchedAt: getTimestamp(),
  };
}

/**
 * Fetch API data
 */
async function fetchApi(): Promise<SillRawItem[]> {
  log(`  Fetching SILL API...`);

  const response = await fetch(API_URL);
  if (!response.ok) {
    throw new Error(`Failed to fetch SILL API: ${response.status} ${response.statusText}`);
  }

  const data = await response.json() as SillRawItem[];
  log(`  Fetched ${data.length} items from API`);

  // Cache raw data
  ensureDir(RAW_DIR);
  fs.writeFileSync(
    path.join(RAW_DIR, 'catalogi.json'),
    JSON.stringify(data, null, 2)
  );
  log(`  Cached raw data`);

  return data;
}

/**
 * Deduplicate items by name (keep first occurrence)
 */
function deduplicateByName(items: SillRawItem[]): SillRawItem[] {
  const seen = new Map<string, SillRawItem>();

  for (const item of items) {
    const key = item.name.toLowerCase();
    if (!seen.has(key)) {
      seen.set(key, item);
    }
  }

  return Array.from(seen.values());
}

/**
 * Normalize products
 */
function normalizeProducts(items: SillRawItem[]): NormalizedSoftware[] {
  const total = items.length;
  const progressInterval = total < 100 ? 10 : 100;
  const results: NormalizedSoftware[] = [];

  log(`  Normalizing ${total} products...`);

  for (let i = 0; i < items.length; i++) {
    const item = items[i];

    // Map source categories to canonical categories
    const sourceCategories: string[] = [];
    for (const cat of item.categories || []) {
      const mappedCat = categoryMap[cat];
      if (mappedCat) {
        sourceCategories.push(mappedCat);
      }
    }

    // Resolve categories using CategoryResolver
    const resolved = resolver.resolve(sourceCategories, slugify(item.name));

    // Build applicationCategory with defaults for required fields
    const applicationCategory = {
      technical: resolved.technical || [],
      developer: resolved.developer || [],
      business: resolved.business || [],
      platforms: extractPlatforms(item),
      publiccode: resolved.publiccode || [],
    };

    results.push({
      id: slugify(item.name),
      name: item.name,
      description: item.description,
      homepage: item.websiteUrl,
      repository: item.sourceUrl,
      applicationCategory,
      tags: buildTags(item),
      license: item.license,
      sources: [buildProvenance(item)],
      updatedAt: getDateStamp(),
    });

    if ((i + 1) % progressInterval === 0) {
      log(`  Progress: ${i + 1}/${total}`);
    }
  }

  return results;
}

/**
 * Extract categories with product counts
 */
function extractCategories(items: SillRawItem[]): NormalizedCategory[] {
  const categoryCount: Map<string, number> = new Map();

  for (const item of items) {
    for (const cat of item.categories || []) {
      categoryCount.set(cat, (categoryCount.get(cat) || 0) + 1);
    }
  }

  return Array.from(categoryCount.entries()).map(([name, count]) => ({
    id: slugify(name),
    name,
    productCount: count,
    source: {
      sourceName: 'sill-france',
      sourceUrl: 'https://code.gouv.fr/sill/',
      fetchedAt: getTimestamp(),
    },
  }));
}

/**
 * Extract alternatives from similarExternalSoftwares
 * Groups by proprietary software (Wikidata ID)
 */
function extractAlternatives(items: SillRawItem[]): NormalizedAlternative[] {
  // Map: proprietary wikidata ID -> { name, solutions }
  const alternativesMap: Map<string, { name: string; wikidataId: string; solutions: Set<string> }> = new Map();

  for (const item of items) {
    const solutions = item.similarExternalSoftwares || [];
    const ossId = slugify(item.name);

    for (const similar of solutions) {
      const key = similar.externalId;
      const name = getLocalizedString(similar.label);

      // Skip if no valid name
      if (!name) continue;

      if (!alternativesMap.has(key)) {
        alternativesMap.set(key, {
          name,
          wikidataId: similar.externalId,
          solutions: new Set(),
        });
      }

      alternativesMap.get(key)!.solutions.add(ossId);
    }
  }

  return Array.from(alternativesMap.values()).map(alt => ({
    id: slugify(alt.name),
    name: alt.name,
    wikidataId: alt.wikidataId,
    solutions: Array.from(alt.solutions),
    source: {
      sourceName: 'sill-france',
      sourceUrl: 'https://code.gouv.fr/sill/',
      fetchedAt: getTimestamp(),
    },
  }));
}

/**
 * Print statistics
 */
function printStats(
  products: NormalizedSoftware[],
  categories: NormalizedCategory[],
  alternatives: NormalizedAlternative[],
  duration: number
): void {
  // Platform distribution
  const platformCount: Record<string, number> = {};
  for (const p of products) {
    for (const platform of p.applicationCategory.platforms || []) {
      platformCount[platform] = (platformCount[platform] || 0) + 1;
    }
  }

  // Count open-source and self-hosted
  const openSource = products.filter(p => p.tags.includes('open-source')).length;
  const selfHosted = products.filter(p => p.tags.includes('self-hosted')).length;

  const unmapped = resolver.getUnmapped();

  printScraperSummary({
    source: 'sill-france',
    duration,
    products: products.length,
    categories: categories.length,
    alternatives: alternatives.length,
    openSource,
    selfHosted,
    platforms: platformCount,
    unmappedCategories: unmapped.map(u => ({ category: u.category, count: u.productCount })),
  });
}

/**
 * Main run function
 */
export async function run(): Promise<Software[]> {
  const startTime = Date.now();
  log('Starting SILL France scraper');

  // Phase 1: Fetch source data (French government API)
  log('Phase 1: Fetching source data');
  const rawItems = await fetchApi();

  // Phase 2: Process products (deduplicate and normalize)
  log('Phase 2: Processing products');
  const uniqueItems = deduplicateByName(rawItems);
  log(`  Deduplicated to ${uniqueItems.length} unique products`);
  const products = normalizeProducts(uniqueItems);

  // Phase 3: Extract categories
  log('Phase 3: Extracting categories');
  const categories = extractCategories(uniqueItems);
  log(`  Found ${categories.length} categories`);

  // Phase 4: Extract alternatives (proprietary software mappings)
  log('Phase 4: Extracting alternatives');
  const alternatives = extractAlternatives(uniqueItems);
  log(`  Found ${alternatives.length} alternative mappings`);

  // Phase 5: Write output
  ensureDir(NORMALIZED_DIR);

  const productsPath = path.join(NORMALIZED_DIR, 'sill-france.json');
  fs.writeFileSync(productsPath, JSON.stringify(products, null, 2));
  log(`  Wrote ${products.length} products`);

  const categoriesPath = path.join(NORMALIZED_DIR, 'sill-france-categories.json');
  fs.writeFileSync(categoriesPath, JSON.stringify(categories, null, 2));
  log(`  Wrote ${categories.length} categories`);

  const alternativesPath = path.join(NORMALIZED_DIR, 'sill-france-alternatives.json');
  fs.writeFileSync(alternativesPath, JSON.stringify(alternatives, null, 2));
  log(`  Wrote ${alternatives.length} alternatives`);

  // Print stats (includes unmapped categories)
  const duration = Date.now() - startTime;
  printStats(products, categories, alternatives, duration);

  // Save unmapped categories report
  resolver.saveUnmappedReport();

  // Return products for registry
  return products as unknown as Software[];
}

// Allow direct execution
if (require.main === module) {
  run().catch(console.error);
}
