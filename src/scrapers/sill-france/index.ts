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

// Load category map
const categoryMapPath = path.join(__dirname, 'sill-france-category-map.json');
const categoryMap: Record<string, string | null> = JSON.parse(
  fs.readFileSync(categoryMapPath, 'utf-8')
).mappings;

/**
 * Convert name to kebab-case ID
 */
function toKebabCase(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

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
    rawId: toKebabCase(item.name),
    license: 'Etalab-2.0',
    fetchedAt: new Date().toISOString(),
  };
}

/**
 * Fetch API data
 */
async function fetchApi(): Promise<SillRawItem[]> {
  console.log(`Fetching SILL API from ${API_URL}...`);

  const response = await fetch(API_URL);
  if (!response.ok) {
    throw new Error(`Failed to fetch SILL API: ${response.status} ${response.statusText}`);
  }

  const data = await response.json() as SillRawItem[];
  console.log(`Fetched ${data.length} items from API`);

  // Cache raw data
  if (!fs.existsSync(RAW_DIR)) {
    fs.mkdirSync(RAW_DIR, { recursive: true });
  }
  fs.writeFileSync(
    path.join(RAW_DIR, 'catalogi.json'),
    JSON.stringify(data, null, 2)
  );
  console.log(`Cached raw data to ${RAW_DIR}/catalogi.json`);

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
  return items.map(item => {
    // Map source categories to canonical categories
    const sourceCategories: string[] = [];
    for (const cat of item.categories || []) {
      const mappedCat = categoryMap[cat];
      if (mappedCat) {
        sourceCategories.push(mappedCat);
      }
    }

    // Resolve categories using CategoryResolver
    const resolved = resolver.resolve(sourceCategories, toKebabCase(item.name));

    // Build applicationCategory with defaults for required fields
    const applicationCategory = {
      technical: resolved.technical || [],
      developer: resolved.developer || [],
      business: resolved.business || [],
      platforms: extractPlatforms(item),
      publiccode: resolved.publiccode || [],
    };

    return {
      id: toKebabCase(item.name),
      name: item.name,
      description: item.description,
      homepage: item.websiteUrl,
      repository: item.sourceUrl,
      applicationCategory,
      tags: buildTags(item),
      license: item.license,
      sources: [buildProvenance(item)],
      updatedAt: new Date().toISOString().split('T')[0],
    };
  });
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
    id: toKebabCase(name),
    name,
    productCount: count,
    source: {
      sourceName: 'sill-france',
      sourceUrl: 'https://code.gouv.fr/sill/',
      fetchedAt: new Date().toISOString(),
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
    const ossId = toKebabCase(item.name);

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
    id: toKebabCase(alt.name),
    name: alt.name,
    wikidataId: alt.wikidataId,
    solutions: Array.from(alt.solutions),
    source: {
      sourceName: 'sill-france',
      sourceUrl: 'https://code.gouv.fr/sill/',
      fetchedAt: new Date().toISOString(),
    },
  }));
}

/**
 * Print statistics
 */
function printStats(
  products: NormalizedSoftware[],
  categories: NormalizedCategory[],
  alternatives: NormalizedAlternative[]
): void {
  console.log('\n=== SILL France Scraper Results ===');
  console.log(`Products: ${products.length}`);
  console.log(`Categories: ${categories.length}`);
  console.log(`Alternatives: ${alternatives.length}`);

  // Platform distribution
  const platformCount: Record<string, number> = {};
  for (const p of products) {
    for (const platform of p.applicationCategory.platforms || []) {
      platformCount[platform] = (platformCount[platform] || 0) + 1;
    }
  }
  console.log('\nPlatform distribution:');
  Object.entries(platformCount)
    .sort((a, b) => b[1] - a[1])
    .forEach(([p, c]) => console.log(`  ${p}: ${c}`));

  // Tag distribution
  const tagCount: Record<string, number> = {};
  for (const p of products) {
    for (const tag of p.tags) {
      tagCount[tag] = (tagCount[tag] || 0) + 1;
    }
  }
  console.log('\nTop tags:');
  Object.entries(tagCount)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .forEach(([t, c]) => console.log(`  ${t}: ${c}`));

  // Sample product
  console.log('\nSample product:');
  console.log(JSON.stringify(products[0], null, 2));
}

/**
 * Main run function
 */
export async function run(): Promise<Software[]> {
  console.log('Starting SILL France scraper...\n');

  // Fetch API data
  const rawItems = await fetchApi();

  // Deduplicate by name
  const uniqueItems = deduplicateByName(rawItems);
  console.log(`Deduplicated to ${uniqueItems.length} unique products`);

  // Normalize products
  const products = normalizeProducts(uniqueItems);

  // Extract categories
  const categories = extractCategories(uniqueItems);

  // Extract alternatives
  const alternatives = extractAlternatives(uniqueItems);

  // Ensure output directory exists
  if (!fs.existsSync(NORMALIZED_DIR)) {
    fs.mkdirSync(NORMALIZED_DIR, { recursive: true });
  }

  // Save outputs
  const productsPath = path.join(NORMALIZED_DIR, 'sill-france.json');
  fs.writeFileSync(productsPath, JSON.stringify(products, null, 2));
  console.log(`Saved products to ${productsPath}`);

  const categoriesPath = path.join(NORMALIZED_DIR, 'sill-france-categories.json');
  fs.writeFileSync(categoriesPath, JSON.stringify(categories, null, 2));
  console.log(`Saved categories to ${categoriesPath}`);

  const alternativesPath = path.join(NORMALIZED_DIR, 'sill-france-alternatives.json');
  fs.writeFileSync(alternativesPath, JSON.stringify(alternatives, null, 2));
  console.log(`Saved alternatives to ${alternativesPath}`);

  // Save unmapped categories report
  resolver.saveUnmappedReport();

  // Print stats
  printStats(products, categories, alternatives);

  // Return products for registry
  return products as unknown as Software[];
}

// Allow direct execution
if (require.main === module) {
  run().catch(console.error);
}
