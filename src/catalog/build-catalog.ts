/**
 * Build Software Catalog from normalized euro-stack data
 *
 * Reads from: scraped/normalized/euro-stack*.json
 * Writes to: catalog/software-*.json
 *
 * Merges with existing catalog files (legacy products take precedence)
 *
 * Usage: npx ts-node src/catalog/build-catalog.ts
 */

import * as fs from 'fs';
import * as path from 'path';

// === PATHS ===
const NORMALIZED_DIR = path.join(__dirname, '../../scraped/normalized');
const CATALOG_DIR = path.join(__dirname, '../../catalog');

// Input files (from scraper)
const EURO_STACK_PRODUCTS = path.join(NORMALIZED_DIR, 'euro-stack.json');
const EURO_STACK_ALTERNATIVES = path.join(NORMALIZED_DIR, 'euro-stack-alternatives.json');
const EURO_STACK_CATEGORIES = path.join(NORMALIZED_DIR, 'euro-stack-categories.json');

// Mapping files
const EURO_STACK_PRODUCT_MAP = path.join(__dirname, '../scrapers/euro-stack/euro-stack-product-map.json');
const EURO_STACK_CATEGORY_MAP = path.join(__dirname, '../scrapers/euro-stack/euro-stack-category-map.json');

// Output files (catalog)
const OUTPUT_PRODUCTS = path.join(CATALOG_DIR, 'software-products.json');
const OUTPUT_VENDORS = path.join(CATALOG_DIR, 'software-vendors.json');
const OUTPUT_ALTERNATIVES = path.join(CATALOG_DIR, 'software-alternatives.json');
const OUTPUT_TAXONOMY_TECHNICAL = path.join(CATALOG_DIR, 'software-taxonomy-technical.json');

// === TYPES ===

// Euro-stack normalized format
interface EuroStackProduct {
  id: string;
  name: string;
  description: string;
  homepage: string;
  categories: string[];
  tags?: string[];
  sources: Array<{
    sourceName: string;
    sourceUrl: string;
    rawId?: string;
    fetchedAt: string;
  }>;
  updatedAt: string;
}

interface EuroStackAlternative {
  id: string;
  name: string;
  solutions: string[];
  source: {
    sourceName: string;
    sourceUrl: string;
    fetchedAt: string;
  };
}

interface EuroStackCategory {
  id: string;
  name: string;
  description: string;
  solutionCount: number;
  source: {
    sourceName: string;
    sourceUrl: string;
    fetchedAt: string;
  };
}

// Software catalog format
interface CatalogProduct {
  id: string;
  name: string;
  description: string;
  url?: string;
  vendor_id: string;
  taxonomies?: {
    technical?: string[];
    business?: string[];
    platforms?: string[];
  };
  open_source: boolean;
  self_hostable?: boolean;
  data_portability?: 'none' | 'partial' | 'full';
  repository?: {
    url: string;
    stars?: number;
  };
  sources?: Array<{
    sourceName: string;
    sourceUrl?: string;
    rawId?: string;
    fetchedAt?: string;
  }>;
  source_categories?: Record<string, string[]>;
  updated_at: string;
}

interface CatalogVendor {
  id: string;
  name: string;
  country: string;
  country_name: string;
  website: string;
  description?: string;
  _needs_review?: boolean;
  updated_at: string;
}

interface CatalogAlternative {
  product_id: string;
  alternative_ids: string[];
  sources: Array<{
    sourceName: string;
    sourceUrl?: string;
    fetchedAt?: string;
  }>;
  updated_at: string;
}

interface CatalogCategory {
  id: string;
  name: string;
  description: string;
  updated_at: string;
}

// === CONSTANTS ===

const TODAY = new Date().toISOString().split('T')[0];

// Country code to name mapping
const COUNTRY_NAMES: Record<string, string> = {
  'AT': 'Austria',
  'BE': 'Belgium',
  'BG': 'Bulgaria',
  'CA': 'Canada',
  'CH': 'Switzerland',
  'CZ': 'Czech Republic',
  'DE': 'Germany',
  'DK': 'Denmark',
  'EE': 'Estonia',
  'ES': 'Spain',
  'FI': 'Finland',
  'FR': 'France',
  'GB': 'United Kingdom',
  'GR': 'Greece',
  'HR': 'Croatia',
  'HU': 'Hungary',
  'IE': 'Ireland',
  'IL': 'Israel',
  'IT': 'Italy',
  'LT': 'Lithuania',
  'LU': 'Luxembourg',
  'LV': 'Latvia',
  'NL': 'Netherlands',
  'NO': 'Norway',
  'PL': 'Poland',
  'PT': 'Portugal',
  'RO': 'Romania',
  'SE': 'Sweden',
  'SI': 'Slovenia',
  'SK': 'Slovakia',
  'UA': 'Ukraine',
  'US': 'USA',
  'XX': 'Unknown'
};

// Category mapping (euro-stack → canonical taxonomy)
// Loaded from external file for maintainability
const CATEGORY_MAP: Record<string, string> = JSON.parse(
  fs.readFileSync(EURO_STACK_CATEGORY_MAP, 'utf-8')
);

// Product ID mapping (euro-stack/alternatives → canonical IDs)
// Loaded from external file for maintainability
const PRODUCT_ID_MAP: Record<string, string> = JSON.parse(
  fs.readFileSync(EURO_STACK_PRODUCT_MAP, 'utf-8')
);

/**
 * Map product ID to canonical ID
 */
function mapProductId(id: string): string {
  return PRODUCT_ID_MAP[id] || id;
}

/**
 * Map category ID to canonical ID
 * Returns null if category should be skipped
 */
function mapCategoryId(id: string): string | null {
  const mapped = CATEGORY_MAP[id];
  if (mapped === '_skip') return null;
  return mapped || id;
}

// === HELPER FUNCTIONS ===

/**
 * Extract vendor ID from homepage URL
 */
function extractVendorId(homepage: string): string {
  try {
    const url = new URL(homepage);
    let host = url.hostname.replace(/^www\./, '');

    // Handle GitHub URLs
    if (host === 'github.com') {
      const parts = url.pathname.split('/').filter(Boolean);
      if (parts.length > 0) {
        return parts[0].toLowerCase();
      }
    }

    // Handle GitLab URLs
    if (host === 'gitlab.com') {
      const parts = url.pathname.split('/').filter(Boolean);
      if (parts.length > 0) {
        return parts[0].toLowerCase();
      }
    }

    // Extract domain name without TLD
    const parts = host.split('.');
    if (parts.length >= 2) {
      // Return the main domain part (e.g., "nextcloud" from "nextcloud.com")
      return parts[parts.length - 2].toLowerCase();
    }

    return host.toLowerCase();
  } catch {
    return 'unknown';
  }
}

// Country TLD to ISO code mapping
const TLD_COUNTRY_MAP: Record<string, string> = {
  'at': 'AT', 'be': 'BE', 'bg': 'BG', 'ch': 'CH', 'cz': 'CZ',
  'de': 'DE', 'dk': 'DK', 'ee': 'EE', 'es': 'ES', 'fi': 'FI',
  'fr': 'FR', 'gr': 'GR', 'hr': 'HR', 'hu': 'HU', 'ie': 'IE',
  'it': 'IT', 'lt': 'LT', 'lu': 'LU', 'lv': 'LV', 'nl': 'NL',
  'no': 'NO', 'pl': 'PL', 'pt': 'PT', 'ro': 'RO', 'se': 'SE',
  'si': 'SI', 'sk': 'SK', 'ua': 'UA', 'uk': 'GB', 'co.uk': 'GB',
};

/**
 * Extract country code from TLD
 */
function extractCountryFromUrl(url: string): string | null {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();

    // Check for country TLDs (e.g., .fr, .de, .co.uk)
    const parts = host.split('.');
    if (parts.length >= 2) {
      // Try two-part TLD first (e.g., co.uk)
      const twoPartTld = parts.slice(-2).join('.');
      if (TLD_COUNTRY_MAP[twoPartTld]) {
        return TLD_COUNTRY_MAP[twoPartTld];
      }
      // Try single TLD
      const tld = parts[parts.length - 1];
      if (TLD_COUNTRY_MAP[tld]) {
        return TLD_COUNTRY_MAP[tld];
      }
    }
  } catch {
    // Invalid URL
  }
  return null;
}

/**
 * Extract country code from tags or URL
 */
function extractCountry(tags?: string[], homepage?: string): string {
  // First check tags
  if (tags) {
    for (const tag of tags) {
      if (tag.startsWith('country:')) {
        return tag.replace('country:', '').toUpperCase();
      }
    }
  }

  // Then try to extract from homepage URL TLD
  if (homepage) {
    const countryFromUrl = extractCountryFromUrl(homepage);
    if (countryFromUrl) {
      return countryFromUrl;
    }
  }

  return 'XX';
}

/**
 * Check if product is open source from tags
 */
function isOpenSource(tags?: string[]): boolean {
  if (!tags) return false;
  return tags.includes('open-source');
}

/**
 * Map category to canonical taxonomy
 */
function mapCategory(category: string): string {
  return CATEGORY_MAP[category] || category;
}

/**
 * Generate vendor name from ID
 */
function generateVendorName(vendorId: string): string {
  return vendorId
    .split('-')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

/**
 * Generate vendor website from ID
 */
function generateVendorWebsite(vendorId: string, homepage: string): string {
  try {
    const url = new URL(homepage);
    const host = url.hostname;

    // For GitHub/GitLab, include the user/org path
    if (host === 'github.com' || host === 'gitlab.com') {
      const parts = url.pathname.split('/').filter(Boolean);
      if (parts.length > 0) {
        return `${url.protocol}//${host}/${parts[0]}`;
      }
    }

    return `${url.protocol}//${host}`;
  } catch {
    return `https://${vendorId}.com`;
  }
}

// === MAIN TRANSFORMATION FUNCTIONS ===

/**
 * Transform euro-stack product to catalog product
 */
function transformProduct(euroProduct: EuroStackProduct): CatalogProduct {
  const vendorId = extractVendorId(euroProduct.homepage);
  const openSource = isOpenSource(euroProduct.tags);

  const product: CatalogProduct = {
    id: euroProduct.id,
    name: euroProduct.name,
    description: euroProduct.description,
    url: euroProduct.homepage,
    vendor_id: vendorId,
    open_source: openSource,
    updated_at: TODAY,
  };

  // Map categories to taxonomies
  if (euroProduct.categories && euroProduct.categories.length > 0) {
    product.taxonomies = {
      technical: euroProduct.categories.map(mapCategory),
    };
    product.source_categories = {
      euro_stack: euroProduct.categories,
    };
  }

  // Add sources
  product.sources = euroProduct.sources.map(s => ({
    sourceName: s.sourceName,
    sourceUrl: s.sourceUrl,
    rawId: s.rawId,
    fetchedAt: s.fetchedAt,
  }));

  // For open source products, add repository
  if (openSource) {
    if (euroProduct.homepage) {
      const url = euroProduct.homepage.toLowerCase();
      if (url.includes('github.com') || url.includes('gitlab.com')) {
        product.repository = { url: euroProduct.homepage };
      } else {
        // Placeholder - needs manual lookup
        product.repository = { url: 'https://github.com/NEEDS_REPOSITORY_URL' };
      }
    } else {
      product.repository = { url: 'https://github.com/NEEDS_REPOSITORY_URL' };
    }
  }

  return product;
}

/**
 * Generate vendor from product
 */
function generateVendor(product: EuroStackProduct): CatalogVendor {
  const vendorId = extractVendorId(product.homepage);
  // Pass homepage to extract country from TLD if not found in tags
  const countryCode = extractCountry(product.tags, product.homepage);

  return {
    id: vendorId,
    name: generateVendorName(vendorId),
    country: countryCode,
    country_name: COUNTRY_NAMES[countryCode] || 'Unknown',
    website: generateVendorWebsite(vendorId, product.homepage),
    _needs_review: true,
    updated_at: TODAY,
  };
}

/**
 * Transform euro-stack alternative to catalog alternative
 * Note: euro-stack format has non-EU product with EU solutions
 * We need to invert this to: non-EU product → has alternatives [EU products]
 */
function transformAlternative(euroAlt: EuroStackAlternative): CatalogAlternative {
  return {
    product_id: mapProductId(euroAlt.id),
    alternative_ids: euroAlt.solutions.map(mapProductId),
    sources: [{
      sourceName: euroAlt.source.sourceName,
      sourceUrl: euroAlt.source.sourceUrl,
      fetchedAt: euroAlt.source.fetchedAt,
    }],
    updated_at: TODAY,
  };
}

/**
 * Create stub product for non-EU products from alternatives
 */
function createNonEuProduct(euroAlt: EuroStackAlternative): CatalogProduct {
  const mappedId = mapProductId(euroAlt.id);
  return {
    id: mappedId,
    name: euroAlt.name,
    description: `Non-EU product. See alternatives for European options.`,
    vendor_id: mappedId, // Use product ID as vendor ID for now
    open_source: false,
    updated_at: TODAY,
    sources: [{
      sourceName: 'euro-stack-alternatives',
      sourceUrl: euroAlt.source.sourceUrl,
      fetchedAt: euroAlt.source.fetchedAt,
    }],
  };
}

/**
 * Transform euro-stack category to catalog category
 */
function transformCategory(euroCat: EuroStackCategory): CatalogCategory | null {
  const mappedId = mapCategoryId(euroCat.id);
  if (!mappedId) return null; // Skip this category

  return {
    id: mappedId,
    name: euroCat.name,
    description: euroCat.description,
    updated_at: TODAY,
  };
}

// === MAIN BUILD FUNCTION ===

function buildCatalog() {
  console.log('Building software catalog from euro-stack data...\n');

  // === LOAD INPUT DATA ===
  console.log('Loading input data...');

  const euroProducts: EuroStackProduct[] = JSON.parse(
    fs.readFileSync(EURO_STACK_PRODUCTS, 'utf-8')
  );
  console.log(`  - Euro-stack products: ${euroProducts.length}`);

  const euroAlternatives: EuroStackAlternative[] = JSON.parse(
    fs.readFileSync(EURO_STACK_ALTERNATIVES, 'utf-8')
  );
  console.log(`  - Euro-stack alternatives: ${euroAlternatives.length}`);

  const euroCategories: EuroStackCategory[] = JSON.parse(
    fs.readFileSync(EURO_STACK_CATEGORIES, 'utf-8')
  );
  console.log(`  - Euro-stack categories: ${euroCategories.length}`);

  // === LOAD EXISTING CATALOG FILES ===
  console.log('\nLoading existing catalog files...');

  let existingProducts: CatalogProduct[] = [];
  if (fs.existsSync(OUTPUT_PRODUCTS)) {
    const data = JSON.parse(fs.readFileSync(OUTPUT_PRODUCTS, 'utf-8'));
    existingProducts = data.products || [];
    console.log(`  - Existing products: ${existingProducts.length}`);
  }

  let existingVendors: CatalogVendor[] = [];
  if (fs.existsSync(OUTPUT_VENDORS)) {
    const data = JSON.parse(fs.readFileSync(OUTPUT_VENDORS, 'utf-8'));
    existingVendors = data.vendors || [];
    console.log(`  - Existing vendors: ${existingVendors.length}`);
  }

  let existingAlternatives: CatalogAlternative[] = [];
  if (fs.existsSync(OUTPUT_ALTERNATIVES)) {
    const data = JSON.parse(fs.readFileSync(OUTPUT_ALTERNATIVES, 'utf-8'));
    existingAlternatives = data.alternatives || [];
    console.log(`  - Existing alternatives: ${existingAlternatives.length}`);
  }

  let existingCategories: CatalogCategory[] = [];
  if (fs.existsSync(OUTPUT_TAXONOMY_TECHNICAL)) {
    const data = JSON.parse(fs.readFileSync(OUTPUT_TAXONOMY_TECHNICAL, 'utf-8'));
    existingCategories = data.categories || [];
    console.log(`  - Existing categories: ${existingCategories.length}`);
  }

  // === BUILD PRODUCT MAP (existing takes precedence) ===
  console.log('\nBuilding product catalog...');

  const productMap = new Map<string, CatalogProduct>();

  // First, add all existing products (these take precedence)
  for (const product of existingProducts) {
    productMap.set(product.id, product);
  }
  const existingCount = productMap.size;

  // Transform and add euro-stack products (skip if already exists)
  let addedFromEuroStack = 0;
  for (const euroProduct of euroProducts) {
    if (!productMap.has(euroProduct.id)) {
      productMap.set(euroProduct.id, transformProduct(euroProduct));
      addedFromEuroStack++;
    }
  }
  console.log(`  - Kept from existing: ${existingCount}`);
  console.log(`  - Added from euro-stack: ${addedFromEuroStack}`);

  // Add non-EU products from alternatives (if not already exists)
  let addedNonEu = 0;
  let skippedNonEu = 0;
  for (const euroAlt of euroAlternatives) {
    const mappedId = mapProductId(euroAlt.id);
    if (!productMap.has(mappedId)) {
      productMap.set(mappedId, createNonEuProduct(euroAlt));
      addedNonEu++;
    } else {
      skippedNonEu++;
    }
  }
  console.log(`  - Added non-EU from alternatives: ${addedNonEu}`);
  console.log(`  - Skipped (already exist): ${skippedNonEu}`);

  // === BUILD VENDOR MAP ===
  console.log('\nBuilding vendor catalog...');

  const vendorMap = new Map<string, CatalogVendor>();

  // First, add existing vendors (curated ones take precedence)
  let curatedCount = 0;
  let needsReviewCount = 0;
  for (const vendor of existingVendors) {
    vendorMap.set(vendor.id, vendor);
    if (vendor._needs_review) {
      needsReviewCount++;
    } else {
      curatedCount++;
    }
  }

  // Generate/update vendors from euro-stack products
  let generatedVendors = 0;
  let updatedVendors = 0;
  for (const euroProduct of euroProducts) {
    const vendor = generateVendor(euroProduct);
    const existing = vendorMap.get(vendor.id);

    if (!existing) {
      // New vendor
      vendorMap.set(vendor.id, vendor);
      generatedVendors++;
    } else if (existing._needs_review) {
      // Update vendor that needs review with better data
      existing.website = vendor.website;
      existing.country = vendor.country;
      existing.country_name = vendor.country_name;
      existing.updated_at = TODAY;
      updatedVendors++;
    }
    // Curated vendors (no _needs_review) are kept as-is
  }
  console.log(`  - Curated (kept as-is): ${curatedCount}`);
  console.log(`  - Needs review (updated): ${updatedVendors}`);
  console.log(`  - Generated new: ${generatedVendors}`);

  // === BUILD ALTERNATIVES MAP ===
  console.log('\nBuilding alternatives catalog...');

  const alternativeMap = new Map<string, CatalogAlternative>();

  // First, add existing alternatives (deduplicate sources)
  for (const alt of existingAlternatives) {
    // Deduplicate sources by sourceName
    const seenSources = new Set<string>();
    alt.sources = alt.sources.filter(s => {
      if (seenSources.has(s.sourceName)) return false;
      seenSources.add(s.sourceName);
      return true;
    });
    alternativeMap.set(alt.product_id, alt);
  }
  const existingAltCount = alternativeMap.size;

  // Add euro-stack alternatives (merge if exists)
  let addedAlternatives = 0;
  let mergedAlternatives = 0;
  let unchangedAlternatives = 0;
  for (const euroAlt of euroAlternatives) {
    const mappedId = mapProductId(euroAlt.id);
    const existing = alternativeMap.get(mappedId);
    if (existing) {
      // Check if there are new alternatives to add
      const mappedSolutions = euroAlt.solutions.map(mapProductId);
      const existingSet = new Set(existing.alternative_ids);
      const newAlts = mappedSolutions.filter(id => !existingSet.has(id));

      if (newAlts.length > 0) {
        // Merge: add new alternative_ids
        existing.alternative_ids = [...existing.alternative_ids, ...newAlts];
        existing.updated_at = TODAY;
        mergedAlternatives++;
      } else {
        unchangedAlternatives++;
      }

      // Update source fetchedAt if source exists, otherwise add it
      const existingSource = existing.sources.find(s => s.sourceName === euroAlt.source.sourceName);
      if (existingSource) {
        existingSource.fetchedAt = euroAlt.source.fetchedAt;
      } else {
        existing.sources.push({
          sourceName: euroAlt.source.sourceName,
          sourceUrl: euroAlt.source.sourceUrl,
          fetchedAt: euroAlt.source.fetchedAt,
        });
      }
    } else {
      alternativeMap.set(mappedId, transformAlternative(euroAlt));
      addedAlternatives++;
    }
  }
  console.log(`  - Kept from existing: ${existingAltCount}`);
  console.log(`  - Added from euro-stack: ${addedAlternatives}`);
  console.log(`  - Merged (new alts): ${mergedAlternatives}`);
  console.log(`  - Unchanged: ${unchangedAlternatives}`);

  // === BUILD CATEGORY MAP ===
  console.log('\nBuilding category catalog...');

  const categoryMap = new Map<string, CatalogCategory>();

  // First, add existing categories (these take precedence)
  for (const cat of existingCategories) {
    categoryMap.set(cat.id, cat);
  }
  const existingCatCount = categoryMap.size;

  // Add euro-stack categories (skip if exists, apply mapping)
  let addedCategories = 0;
  let skippedCategories = 0;
  for (const euroCat of euroCategories) {
    const transformed = transformCategory(euroCat);
    if (!transformed) {
      skippedCategories++;
      continue;
    }
    if (!categoryMap.has(transformed.id)) {
      categoryMap.set(transformed.id, transformed);
      addedCategories++;
    }
  }
  console.log(`  - Kept from existing: ${existingCatCount}`);
  console.log(`  - Added from euro-stack: ${addedCategories}`);
  console.log(`  - Skipped (mapped to _skip): ${skippedCategories}`);

  // === SORT AND WRITE OUTPUT ===
  console.log('\nWriting output files...');

  const finalProducts = Array.from(productMap.values()).sort((a, b) => a.id.localeCompare(b.id));
  const finalVendors = Array.from(vendorMap.values()).sort((a, b) => a.id.localeCompare(b.id));
  const finalAlternatives = Array.from(alternativeMap.values()).sort((a, b) => a.product_id.localeCompare(b.product_id));
  const finalCategories = Array.from(categoryMap.values()).sort((a, b) => a.id.localeCompare(b.id));

  fs.writeFileSync(OUTPUT_PRODUCTS, JSON.stringify({ products: finalProducts }, null, 2));
  console.log(`  ✓ software-products.json: ${finalProducts.length} products`);

  fs.writeFileSync(OUTPUT_VENDORS, JSON.stringify({ vendors: finalVendors }, null, 2));
  console.log(`  ✓ software-vendors.json: ${finalVendors.length} vendors`);

  fs.writeFileSync(OUTPUT_ALTERNATIVES, JSON.stringify({ alternatives: finalAlternatives }, null, 2));
  console.log(`  ✓ software-alternatives.json: ${finalAlternatives.length} alternatives`);

  fs.writeFileSync(OUTPUT_TAXONOMY_TECHNICAL, JSON.stringify({ categories: finalCategories }, null, 2));
  console.log(`  ✓ software-taxonomy-technical.json: ${finalCategories.length} categories`);

  // === SUMMARY ===
  console.log('\n--- Summary ---');
  console.log(`Products: ${finalProducts.length}`);
  console.log(`  - Open source: ${finalProducts.filter(p => p.open_source).length}`);
  console.log(`  - With repository: ${finalProducts.filter(p => p.repository).length}`);
  console.log(`Vendors: ${finalVendors.length}`);
  console.log(`  - Curated: ${finalVendors.filter(v => !v._needs_review).length}`);
  console.log(`  - Needs review: ${finalVendors.filter(v => v._needs_review).length}`);
  console.log(`Alternatives: ${finalAlternatives.length}`);
  console.log(`  - Total relationships: ${finalAlternatives.reduce((sum, a) => sum + a.alternative_ids.length, 0)}`);
  console.log(`Categories: ${finalCategories.length}`);
}

// Run
buildCatalog();
