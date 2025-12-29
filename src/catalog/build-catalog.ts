/**
 * Build Software Catalog from normalized scraper data
 *
 * Reads from: scraped/normalized/*.json (euro-stack, switching-software, etc.)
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

// Switching-software input files
const SWITCHING_SOFTWARE_PRODUCTS = path.join(NORMALIZED_DIR, 'switching-software.json');
const SWITCHING_SOFTWARE_ALTERNATIVES = path.join(NORMALIZED_DIR, 'switching-software-alternatives.json');
const SWITCHING_SOFTWARE_PRODUCT_MAP = path.join(__dirname, '../scrapers/switching-software/switching-software-product-map.json');
const SWITCHING_SOFTWARE_CATEGORY_MAP = path.join(__dirname, '../scrapers/switching-software/switching-software-category-map.json');

// CNCF Landscape input files
const CNCF_LANDSCAPE_PRODUCTS = path.join(NORMALIZED_DIR, 'cncf-landscape.json');
const CNCF_LANDSCAPE_CATEGORY_MAP = path.join(__dirname, '../scrapers/cncf-landscape/cncf-landscape-category-map.json');

// Cloud Service Map input files
const CLOUD_SERVICE_MAP_PRODUCTS = path.join(NORMALIZED_DIR, 'cloud-service-map.json');
const CLOUD_SERVICE_MAP_ALTERNATIVES = path.join(NORMALIZED_DIR, 'cloud-service-map-alternatives.json');
const CLOUD_SERVICE_MAP_CATEGORY_MAP = path.join(__dirname, '../scrapers/cloud-service-map/cloud-service-map-category-map.json');
const CLOUD_SERVICE_MAP_PRODUCT_MAP = path.join(__dirname, '../scrapers/cloud-service-map/cloud-service-map-product-map.json');

// Output files (catalog - for maintenance)
const OUTPUT_PRODUCTS = path.join(CATALOG_DIR, 'software-products.json');
const OUTPUT_VENDORS = path.join(CATALOG_DIR, 'software-vendors.json');
const OUTPUT_ALTERNATIVES = path.join(CATALOG_DIR, 'software-alternatives.json');
const OUTPUT_TAXONOMY_TECHNICAL = path.join(CATALOG_DIR, 'software-taxonomy-technical.json');

// Output files (enriched - for publishing)
const OUTPUT_DIR = path.join(__dirname, '../../output');
const OUTPUT_PRODUCTS_FULL = path.join(OUTPUT_DIR, 'software-products-full.json');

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

// CNCF Landscape normalized format
interface CNCFProduct {
  id: string;
  name: string;
  description: string;
  homepage: string;
  repository?: string;
  categories: string[];
  tags: string[];
  platforms: string[];
  sources: Array<{
    sourceName: string;
    sourceUrl: string;
    license: string;
    fetchedAt: string;
  }>;
  updatedAt: string;
}

// Cloud Service Map normalized format
interface CloudServiceMapProduct {
  id: string;
  name: string;
  description: string;
  homepage: string;
  categories: string[];
  tags: string[];
  platforms: string[];
  sources: Array<{
    sourceName: string;
    sourceUrl: string;
    license: string;
    fetchedAt: string;
  }>;
  updatedAt: string;
}

interface CloudServiceMapAlternative {
  id: string;
  name: string;
  isSimilarTo: string[];
  source: {
    sourceName: string;
    sourceUrl: string;
    fetchedAt: string;
  };
}

// Software catalog format (Schema.org aligned)
interface CatalogProduct {
  '@type'?: 'SoftwareApplication';
  identifier: string;              // was: id
  name: string;
  description: string;
  descriptionSource?: {            // Attribution for description text
    sourceName: string;
    sourceUrl?: string;
    license?: string;
    fetchedAt?: string;
  };
  url?: string;
  manufacturer: string;            // was: vendor_id
  applicationCategory?: {          // was: taxonomies
    technical?: string[];
    business?: string[];
    platforms?: string[];
  };
  isOpenSource: boolean;           // was: open_source
  selfHostable?: boolean;          // was: self_hostable
  dataPortability?: 'none' | 'partial' | 'full';  // was: data_portability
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
  sourceCategories?: Record<string, string[]>;  // was: source_categories
  dateModified: string;            // was: updated_at
}

interface CatalogVendor {
  '@type'?: 'Organization';
  identifier: string;              // was: id
  name: string;
  addressCountry: string;          // was: country
  url: string;                     // was: website
  description?: string;
  _needs_review?: boolean;
  dateModified: string;            // was: updated_at
}

interface CatalogAlternative {
  identifier: string;              // was: product_id
  isSimilarTo: string[];           // was: alternative_ids
  sources: Array<{
    sourceName: string;
    sourceUrl?: string;
    fetchedAt?: string;
  }>;
  dateModified: string;            // was: updated_at
}

interface CatalogCategory {
  '@type'?: 'DefinedTerm';
  termCode: string;                // was: id
  name: string;
  description: string;
  dateModified: string;            // was: updated_at
}

// Enriched product for full output (Schema.org aligned)
interface EnrichedProduct {
  '@type': 'SoftwareApplication';
  identifier: string;
  name: string;
  description: string;
  descriptionSource?: {            // Attribution for description text
    sourceName: string;
    sourceUrl?: string;
    license?: string;
    fetchedAt?: string;
  };
  url?: string;
  applicationCategory?: string[];
  isOpenSource: boolean;
  manufacturer?: {
    '@type': 'Organization';
    identifier: string;
    name: string;
    url: string;
    address?: {
      '@type': 'PostalAddress';
      addressCountry: string;
    };
  };
  // Bidirectional alternatives
  isSimilarTo?: string[];        // Products this can replace (from alternatives where this is listed)
  isAlternativeFor?: string[];   // Products that list this as alternative
  repository?: {
    url: string;
    stars?: number;
  };
  sourceCount: number;           // Number of catalogs this product appears in (popularity signal)
  sources?: Array<{
    sourceName: string;
    sourceUrl?: string;
    fetchedAt?: string;
  }>;
  dateModified: string;          // was: updated_at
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

// Category mapping (source → canonical taxonomy)
// Merges mappings from all scrapers
const CATEGORY_MAP: Record<string, string> = {
  ...JSON.parse(fs.readFileSync(EURO_STACK_CATEGORY_MAP, 'utf-8')),
  ...(fs.existsSync(SWITCHING_SOFTWARE_CATEGORY_MAP)
    ? JSON.parse(fs.readFileSync(SWITCHING_SOFTWARE_CATEGORY_MAP, 'utf-8'))
    : {}),
  ...(fs.existsSync(CNCF_LANDSCAPE_CATEGORY_MAP)
    ? JSON.parse(fs.readFileSync(CNCF_LANDSCAPE_CATEGORY_MAP, 'utf-8'))
    : {}),
};

// Product ID mapping (source IDs → canonical IDs)
// Merges mappings from all scrapers
const PRODUCT_ID_MAP: Record<string, string> = {
  ...JSON.parse(fs.readFileSync(EURO_STACK_PRODUCT_MAP, 'utf-8')),
  ...(fs.existsSync(SWITCHING_SOFTWARE_PRODUCT_MAP)
    ? JSON.parse(fs.readFileSync(SWITCHING_SOFTWARE_PRODUCT_MAP, 'utf-8'))
    : {}),
  ...(fs.existsSync(CLOUD_SERVICE_MAP_PRODUCT_MAP)
    ? JSON.parse(fs.readFileSync(CLOUD_SERVICE_MAP_PRODUCT_MAP, 'utf-8'))
    : {}),
};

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

  // Get source info for description attribution
  const sourceInfo = euroProduct.sources[0];

  const product: CatalogProduct = {
    '@type': 'SoftwareApplication',
    identifier: euroProduct.id,
    name: euroProduct.name,
    description: euroProduct.description,
    descriptionSource: {
      sourceName: 'euro-stack',
      sourceUrl: sourceInfo?.sourceUrl,
      license: 'verify', // euro-stack license needs verification
      fetchedAt: sourceInfo?.fetchedAt,
    },
    url: euroProduct.homepage,
    manufacturer: vendorId,
    isOpenSource: openSource,
    dateModified: TODAY,
  };

  // Map categories to applicationCategory
  if (euroProduct.categories && euroProduct.categories.length > 0) {
    product.applicationCategory = {
      technical: euroProduct.categories.map(mapCategory),
    };
    product.sourceCategories = {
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
    '@type': 'Organization',
    identifier: vendorId,
    name: generateVendorName(vendorId),
    addressCountry: countryCode,
    url: generateVendorWebsite(vendorId, product.homepage),
    _needs_review: true,
    dateModified: TODAY,
  };
}

/**
 * Transform euro-stack alternative to catalog alternative
 * Note: euro-stack format has non-EU product with EU solutions
 * We need to invert this to: non-EU product → has alternatives [EU products]
 */
function transformAlternative(euroAlt: EuroStackAlternative): CatalogAlternative {
  return {
    identifier: mapProductId(euroAlt.id),
    isSimilarTo: euroAlt.solutions.map(mapProductId),
    sources: [{
      sourceName: euroAlt.source.sourceName,
      sourceUrl: euroAlt.source.sourceUrl,
      fetchedAt: euroAlt.source.fetchedAt,
    }],
    dateModified: TODAY,
  };
}

/**
 * Create stub product for non-EU products from alternatives
 */
function createNonEuProduct(euroAlt: EuroStackAlternative): CatalogProduct {
  const mappedId = mapProductId(euroAlt.id);
  return {
    '@type': 'SoftwareApplication',
    identifier: mappedId,
    name: euroAlt.name,
    description: `Non-EU product. See alternatives for European options.`,
    descriptionSource: {
      sourceName: 'generated',
      license: 'none', // Auto-generated description, no copyright
    },
    manufacturer: mappedId, // Use product ID as manufacturer ID for now
    isOpenSource: false,
    dateModified: TODAY,
    sources: [{
      sourceName: 'euro-stack-alternatives',
      sourceUrl: euroAlt.source.sourceUrl,
      fetchedAt: euroAlt.source.fetchedAt,
    }],
  };
}

/**
 * Transform switching-software product to catalog product
 */
function transformSwitchingProduct(product: EuroStackProduct): CatalogProduct {
  const vendorId = extractVendorId(product.homepage || '');
  const openSource = isOpenSource(product.tags);
  const selfHosted = product.tags?.includes('self-hosted') || false;

  // Get source info for description attribution
  const sourceInfo = product.sources[0];

  const catalogProduct: CatalogProduct = {
    '@type': 'SoftwareApplication',
    identifier: mapProductId(product.id),
    name: product.name,
    description: product.description,
    descriptionSource: {
      sourceName: 'switching.software',
      sourceUrl: sourceInfo?.sourceUrl,
      license: 'CC-BY-SA-4.0',
      fetchedAt: sourceInfo?.fetchedAt,
    },
    url: product.homepage,
    manufacturer: vendorId,
    isOpenSource: openSource,
    selfHostable: selfHosted || undefined,
    dateModified: TODAY,
  };

  // Map categories to applicationCategory (if any)
  if (product.categories && product.categories.length > 0) {
    catalogProduct.applicationCategory = {
      technical: product.categories.map(mapCategory),
    };
    catalogProduct.sourceCategories = {
      switching_software: product.categories,
    };
  }

  // Add platforms if available
  const platforms = (product as { platforms?: string[] }).platforms;
  if (platforms && platforms.length > 0) {
    catalogProduct.applicationCategory = catalogProduct.applicationCategory || {};
    catalogProduct.applicationCategory.platforms = platforms;
  }

  // Add sources
  catalogProduct.sources = product.sources.map(s => ({
    sourceName: s.sourceName,
    sourceUrl: s.sourceUrl,
    rawId: s.rawId,
    fetchedAt: s.fetchedAt,
  }));

  // For open source products, add repository placeholder
  if (openSource) {
    if (product.homepage) {
      const url = product.homepage.toLowerCase();
      if (url.includes('github.com') || url.includes('gitlab.com') || url.includes('codeberg.org')) {
        catalogProduct.repository = { url: product.homepage };
      }
    }
  }

  return catalogProduct;
}

/**
 * Transform CNCF Landscape product to catalog product
 */
function transformCNCFProduct(product: CNCFProduct): CatalogProduct {
  const vendorId = product.homepage ? extractVendorId(product.homepage) : 'cncf';
  const isOpenSourceTag = product.tags.includes('open-source');
  const hasRepo = !!product.repository;

  // Get source info for description attribution
  const sourceInfo = product.sources[0];

  const catalogProduct: CatalogProduct = {
    '@type': 'SoftwareApplication',
    identifier: mapProductId(product.id),
    name: product.name,
    description: product.description,
    descriptionSource: {
      sourceName: 'cncf-landscape',
      sourceUrl: sourceInfo?.sourceUrl,
      license: 'CC-BY-4.0',
      fetchedAt: sourceInfo?.fetchedAt,
    },
    url: product.homepage,
    manufacturer: vendorId,
    isOpenSource: isOpenSourceTag || hasRepo,
    dateModified: TODAY,
  };

  // Map categories to applicationCategory (developer taxonomy)
  if (product.categories && product.categories.length > 0) {
    catalogProduct.applicationCategory = {
      technical: product.categories.filter(c => c !== '_skip'),
    };
    catalogProduct.sourceCategories = {
      cncf_landscape: product.categories,
    };
  }

  // Add CNCF maturity tags
  const cncfTags = product.tags.filter(t =>
    t.startsWith('cncf-') || t === 'open-source'
  );
  if (cncfTags.length > 0) {
    // Store in sources or add to a tags field if available
  }

  // Add sources
  catalogProduct.sources = product.sources.map(s => ({
    sourceName: s.sourceName,
    sourceUrl: s.sourceUrl,
    fetchedAt: s.fetchedAt,
  }));

  // Add repository if available
  if (product.repository) {
    catalogProduct.repository = { url: product.repository };
  }

  return catalogProduct;
}

/**
 * Transform Cloud Service Map product to catalog product
 */
function transformCloudServiceMapProduct(product: CloudServiceMapProduct): CatalogProduct {
  // Vendor is derived from platforms (aws, azure, gcp)
  const vendorId = product.platforms[0] || 'unknown';

  // Get source info for description attribution
  const sourceInfo = product.sources[0];

  const catalogProduct: CatalogProduct = {
    '@type': 'SoftwareApplication',
    identifier: mapProductId(product.id),
    name: product.name,
    description: product.description,
    descriptionSource: {
      sourceName: 'cloud-service-map',
      sourceUrl: sourceInfo?.sourceUrl,
      license: 'public-docs',
      fetchedAt: sourceInfo?.fetchedAt,
    },
    url: product.homepage,
    manufacturer: vendorId,
    isOpenSource: false, // Cloud services are not open source
    dateModified: TODAY,
  };

  // Map categories to applicationCategory
  if (product.categories && product.categories.length > 0) {
    catalogProduct.applicationCategory = {
      technical: product.categories.filter(c => c !== '_skip'),
    };
    catalogProduct.sourceCategories = {
      cloud_service_map: product.categories,
    };
  }

  // Add sources
  catalogProduct.sources = product.sources.map(s => ({
    sourceName: s.sourceName,
    sourceUrl: s.sourceUrl,
    fetchedAt: s.fetchedAt,
  }));

  return catalogProduct;
}

/**
 * Transform euro-stack category to catalog category
 */
function transformCategory(euroCat: EuroStackCategory): CatalogCategory | null {
  const mappedId = mapCategoryId(euroCat.id);
  if (!mappedId) return null; // Skip this category

  return {
    '@type': 'DefinedTerm',
    termCode: mappedId,
    name: euroCat.name,
    description: euroCat.description,
    dateModified: TODAY,
  };
}

// === MAIN BUILD FUNCTION ===

function buildCatalog() {
  console.log('Building software catalog from scraper data...\n');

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

  // Load switching-software data (if available)
  let switchingProducts: EuroStackProduct[] = [];
  let switchingAlternatives: EuroStackAlternative[] = [];

  if (fs.existsSync(SWITCHING_SOFTWARE_PRODUCTS)) {
    switchingProducts = JSON.parse(
      fs.readFileSync(SWITCHING_SOFTWARE_PRODUCTS, 'utf-8')
    );
    console.log(`  - Switching-software products: ${switchingProducts.length}`);
  }

  if (fs.existsSync(SWITCHING_SOFTWARE_ALTERNATIVES)) {
    switchingAlternatives = JSON.parse(
      fs.readFileSync(SWITCHING_SOFTWARE_ALTERNATIVES, 'utf-8')
    );
    console.log(`  - Switching-software alternatives: ${switchingAlternatives.length}`);
  }

  // Load CNCF Landscape data (if available)
  let cncfProducts: CNCFProduct[] = [];

  if (fs.existsSync(CNCF_LANDSCAPE_PRODUCTS)) {
    cncfProducts = JSON.parse(
      fs.readFileSync(CNCF_LANDSCAPE_PRODUCTS, 'utf-8')
    );
    console.log(`  - CNCF Landscape products: ${cncfProducts.length}`);
  }

  let cloudServiceMapProducts: CloudServiceMapProduct[] = [];
  let cloudServiceMapAlternatives: CloudServiceMapAlternative[] = [];

  if (fs.existsSync(CLOUD_SERVICE_MAP_PRODUCTS)) {
    cloudServiceMapProducts = JSON.parse(
      fs.readFileSync(CLOUD_SERVICE_MAP_PRODUCTS, 'utf-8')
    );
    console.log(`  - Cloud Service Map products: ${cloudServiceMapProducts.length}`);
  }

  if (fs.existsSync(CLOUD_SERVICE_MAP_ALTERNATIVES)) {
    cloudServiceMapAlternatives = JSON.parse(
      fs.readFileSync(CLOUD_SERVICE_MAP_ALTERNATIVES, 'utf-8')
    );
    console.log(`  - Cloud Service Map alternatives: ${cloudServiceMapAlternatives.length}`);
  }

  // === LOAD EXISTING CATALOG FILES ===
  console.log('\nLoading existing catalog files...');

  let existingProducts: CatalogProduct[] = [];
  if (fs.existsSync(OUTPUT_PRODUCTS)) {
    const data = JSON.parse(fs.readFileSync(OUTPUT_PRODUCTS, 'utf-8'));
    existingProducts = data.itemListElement || [];
    console.log(`  - Existing products: ${existingProducts.length}`);
  }

  let existingVendors: CatalogVendor[] = [];
  if (fs.existsSync(OUTPUT_VENDORS)) {
    const data = JSON.parse(fs.readFileSync(OUTPUT_VENDORS, 'utf-8'));
    existingVendors = data.itemListElement || [];
    console.log(`  - Existing vendors: ${existingVendors.length}`);
  }

  let existingAlternatives: CatalogAlternative[] = [];
  if (fs.existsSync(OUTPUT_ALTERNATIVES)) {
    const data = JSON.parse(fs.readFileSync(OUTPUT_ALTERNATIVES, 'utf-8'));
    existingAlternatives = data.itemListElement || [];
    console.log(`  - Existing alternatives: ${existingAlternatives.length}`);
  }

  let existingCategories: CatalogCategory[] = [];
  if (fs.existsSync(OUTPUT_TAXONOMY_TECHNICAL)) {
    const data = JSON.parse(fs.readFileSync(OUTPUT_TAXONOMY_TECHNICAL, 'utf-8'));
    existingCategories = data.hasDefinedTerm || [];
    console.log(`  - Existing categories: ${existingCategories.length}`);
  }

  // === BUILD PRODUCT MAP (existing takes precedence) ===
  console.log('\nBuilding product catalog...');

  const productMap = new Map<string, CatalogProduct>();

  // Build lookup for euro-stack products by ID
  const euroProductLookup = new Map<string, EuroStackProduct>();
  for (const euroProduct of euroProducts) {
    euroProductLookup.set(euroProduct.id, euroProduct);
  }

  // First, add all existing products (these take precedence)
  // Apply product ID mapping to merge duplicates, migrate old field names, backfill missing fields
  let backfilledDescriptionSource = 0;
  let migratedFieldNames = 0;
  let mergedDuplicates = 0;
  for (const product of existingProducts) {
    // Apply product ID mapping to existing products
    const canonicalId = mapProductId(product.identifier);

    // Check if a product with the canonical ID already exists
    const existing = productMap.get(canonicalId);
    if (existing && existing !== product) {
      // Merge sources from this duplicate into the existing product
      if (product.sources) {
        existing.sources = existing.sources || [];
        for (const source of product.sources) {
          if (!existing.sources.some(s => s.sourceName === source.sourceName)) {
            existing.sources.push(source);
          }
        }
      }
      mergedDuplicates++;
      continue; // Skip adding this product, it was merged
    }

    // Update identifier if it was mapped
    if (canonicalId !== product.identifier) {
      product.identifier = canonicalId;
    }
    // Migrate old snake_case field names to camelCase
    const anyProduct = product as unknown as Record<string, unknown>;
    if ('self_hostable' in anyProduct) {
      product.selfHostable = anyProduct.self_hostable as boolean;
      delete anyProduct.self_hostable;
      migratedFieldNames++;
    }
    if ('data_portability' in anyProduct) {
      product.dataPortability = anyProduct.data_portability as 'none' | 'partial' | 'full';
      delete anyProduct.data_portability;
      migratedFieldNames++;
    }

    // Backfill descriptionSource for products that don't have it
    if (!product.descriptionSource) {
      // Check if this product came from euro-stack
      const euroSource = product.sources?.find(s => s.sourceName === 'euro-stack');
      if (euroSource) {
        product.descriptionSource = {
          sourceName: 'euro-stack',
          sourceUrl: euroSource.sourceUrl,
          license: 'verify', // euro-stack license needs verification
          fetchedAt: euroSource.fetchedAt,
        };
        backfilledDescriptionSource++;
      } else if (product.sources?.find(s => s.sourceName === 'euro-stack-alternatives')) {
        // Non-EU stub products have generated descriptions
        product.descriptionSource = {
          sourceName: 'generated',
          license: 'none', // Auto-generated description, no copyright
        };
        backfilledDescriptionSource++;
      }
    }
    productMap.set(product.identifier, product);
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
  console.log(`  - Merged duplicates: ${mergedDuplicates}`);
  console.log(`  - Migrated field names: ${migratedFieldNames}`);
  console.log(`  - Backfilled descriptionSource: ${backfilledDescriptionSource}`);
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

  // Transform and add switching-software products (merge if already exists)
  let addedFromSwitching = 0;
  let mergedFromSwitching = 0;
  for (const switchingProduct of switchingProducts) {
    const mappedId = mapProductId(switchingProduct.id);
    const existing = productMap.get(mappedId);

    if (existing) {
      // Merge: add switching-software as additional source
      const hasSource = existing.sources?.some(s => s.sourceName === 'switching.software');
      if (!hasSource && switchingProduct.sources[0]) {
        existing.sources = existing.sources || [];
        existing.sources.push({
          sourceName: 'switching.software',
          sourceUrl: switchingProduct.sources[0].sourceUrl,
          fetchedAt: switchingProduct.sources[0].fetchedAt,
        });
        // Update selfHostable if switching-software has it
        if (switchingProduct.tags?.includes('self-hosted')) {
          existing.selfHostable = true;
        }
        mergedFromSwitching++;
      }
    } else {
      productMap.set(mappedId, transformSwitchingProduct(switchingProduct));
      addedFromSwitching++;
    }
  }
  console.log(`  - Added from switching-software: ${addedFromSwitching}`);
  console.log(`  - Merged from switching-software: ${mergedFromSwitching}`);

  // Add non-EU products from switching-software alternatives
  let addedNonEuSwitching = 0;
  for (const switchingAlt of switchingAlternatives) {
    const mappedId = mapProductId(switchingAlt.id);
    if (!productMap.has(mappedId)) {
      // Create stub product for the proprietary software being replaced
      const stubProduct: CatalogProduct = {
        '@type': 'SoftwareApplication',
        identifier: mappedId,
        name: switchingAlt.name,
        description: `Proprietary software. See alternatives for privacy-conscious options.`,
        descriptionSource: {
          sourceName: 'generated',
          license: 'none',
        },
        manufacturer: mappedId,
        isOpenSource: false,
        dateModified: TODAY,
        sources: [{
          sourceName: 'switching-software-alternatives',
          sourceUrl: switchingAlt.source.sourceUrl,
          fetchedAt: switchingAlt.source.fetchedAt,
        }],
      };
      productMap.set(mappedId, stubProduct);
      addedNonEuSwitching++;
    }
  }
  console.log(`  - Added proprietary stubs from switching-software: ${addedNonEuSwitching}`);

  // Transform and add CNCF Landscape products (merge if already exists)
  let addedFromCNCF = 0;
  let mergedFromCNCF = 0;
  for (const cncfProduct of cncfProducts) {
    const mappedId = mapProductId(cncfProduct.id);
    const existing = productMap.get(mappedId);

    if (existing) {
      // Merge: add CNCF as additional source
      const hasSource = existing.sources?.some(s => s.sourceName === 'cncf-landscape');
      if (!hasSource && cncfProduct.sources[0]) {
        existing.sources = existing.sources || [];
        existing.sources.push({
          sourceName: 'cncf-landscape',
          sourceUrl: cncfProduct.sources[0].sourceUrl,
          fetchedAt: cncfProduct.sources[0].fetchedAt,
        });

        // Add repository if existing doesn't have one
        if (!existing.repository && cncfProduct.repository) {
          existing.repository = { url: cncfProduct.repository };
        }

        // Merge developer categories
        if (cncfProduct.categories && cncfProduct.categories.length > 0) {
          existing.applicationCategory = existing.applicationCategory || {};
          const existingTech = existing.applicationCategory.technical || [];
          const newCats = cncfProduct.categories.filter(c => c !== '_skip' && !existingTech.includes(c));
          if (newCats.length > 0) {
            existing.applicationCategory.technical = [...existingTech, ...newCats];
          }
          // Add to sourceCategories
          existing.sourceCategories = existing.sourceCategories || {};
          existing.sourceCategories.cncf_landscape = cncfProduct.categories;
        }

        mergedFromCNCF++;
      }
    } else {
      productMap.set(mappedId, transformCNCFProduct(cncfProduct));
      addedFromCNCF++;
    }
  }
  console.log(`  - Added from CNCF Landscape: ${addedFromCNCF}`);
  console.log(`  - Merged from CNCF Landscape: ${mergedFromCNCF}`);

  // Transform and add Cloud Service Map products (merge if already exists)
  let addedFromCloudServiceMap = 0;
  let mergedFromCloudServiceMap = 0;
  for (const cloudProduct of cloudServiceMapProducts) {
    const mappedId = mapProductId(cloudProduct.id);
    const existing = productMap.get(mappedId);

    if (existing) {
      // Merge: add cloud-service-map as additional source
      const hasSource = existing.sources?.some(s => s.sourceName === 'cloud-service-map');
      if (!hasSource && cloudProduct.sources[0]) {
        existing.sources = existing.sources || [];
        existing.sources.push({
          sourceName: 'cloud-service-map',
          sourceUrl: cloudProduct.sources[0].sourceUrl,
          fetchedAt: cloudProduct.sources[0].fetchedAt,
        });

        // Merge categories
        if (cloudProduct.categories && cloudProduct.categories.length > 0) {
          existing.applicationCategory = existing.applicationCategory || {};
          const existingTech = existing.applicationCategory.technical || [];
          const newCats = cloudProduct.categories.filter(c => c !== '_skip' && !existingTech.includes(c));
          if (newCats.length > 0) {
            existing.applicationCategory.technical = [...existingTech, ...newCats];
          }
          existing.sourceCategories = existing.sourceCategories || {};
          existing.sourceCategories.cloud_service_map = cloudProduct.categories;
        }

        mergedFromCloudServiceMap++;
      }
    } else {
      productMap.set(mappedId, transformCloudServiceMapProduct(cloudProduct));
      addedFromCloudServiceMap++;
    }
  }
  console.log(`  - Added from Cloud Service Map: ${addedFromCloudServiceMap}`);
  console.log(`  - Merged from Cloud Service Map: ${mergedFromCloudServiceMap}`);

  // === BUILD VENDOR MAP ===
  console.log('\nBuilding vendor catalog...');

  const vendorMap = new Map<string, CatalogVendor>();

  // First, add existing vendors (curated ones take precedence)
  let curatedCount = 0;
  let needsReviewCount = 0;
  for (const vendor of existingVendors) {
    vendorMap.set(vendor.identifier, vendor);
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
    const existing = vendorMap.get(vendor.identifier);

    if (!existing) {
      // New vendor
      vendorMap.set(vendor.identifier, vendor);
      generatedVendors++;
    } else if (existing._needs_review) {
      // Update vendor that needs review with better data
      existing.url = vendor.url;
      existing.addressCountry = vendor.addressCountry;
      existing.dateModified = TODAY;
      updatedVendors++;
    }
    // Curated vendors (no _needs_review) are kept as-is
  }
  console.log(`  - Curated (kept as-is): ${curatedCount}`);
  console.log(`  - Needs review (updated): ${updatedVendors}`);
  console.log(`  - Generated new from euro-stack: ${generatedVendors}`);

  // Generate/update vendors from switching-software products
  let generatedFromSwitching = 0;
  for (const switchingProduct of switchingProducts) {
    if (!switchingProduct.homepage) continue;

    const vendor = generateVendor(switchingProduct);
    const existing = vendorMap.get(vendor.identifier);

    if (!existing) {
      // New vendor
      vendorMap.set(vendor.identifier, vendor);
      generatedFromSwitching++;
    }
    // Don't update existing vendors from switching-software (less reliable country data)
  }
  console.log(`  - Generated new from switching-software: ${generatedFromSwitching}`);

  // Generate/update vendors from CNCF Landscape products
  let generatedFromCNCF = 0;
  for (const cncfProduct of cncfProducts) {
    if (!cncfProduct.homepage) continue;

    const vendorId = extractVendorId(cncfProduct.homepage);
    const existing = vendorMap.get(vendorId);

    if (!existing) {
      // New vendor - CNCF doesn't have country data, so use XX
      const vendor: CatalogVendor = {
        '@type': 'Organization',
        identifier: vendorId,
        name: generateVendorName(vendorId),
        addressCountry: 'XX',
        url: generateVendorWebsite(vendorId, cncfProduct.homepage),
        _needs_review: true,
        dateModified: TODAY,
      };
      vendorMap.set(vendorId, vendor);
      generatedFromCNCF++;
    }
  }
  console.log(`  - Generated new from CNCF Landscape: ${generatedFromCNCF}`);

  // Generate/update vendors from Cloud Service Map products
  let generatedFromCloudServiceMap = 0;
  for (const cloudProduct of cloudServiceMapProducts) {
    // Cloud service vendors are aws, azure, gcp
    const vendorId = cloudProduct.platforms[0] || 'unknown';
    const existing = vendorMap.get(vendorId);

    if (!existing) {
      const vendorNames: Record<string, string> = {
        aws: 'Amazon Web Services',
        azure: 'Microsoft Azure',
        gcp: 'Google Cloud Platform',
      };
      const vendorUrls: Record<string, string> = {
        aws: 'https://aws.amazon.com/',
        azure: 'https://azure.microsoft.com/',
        gcp: 'https://cloud.google.com/',
      };
      const vendorCountries: Record<string, string> = {
        aws: 'US',
        azure: 'US',
        gcp: 'US',
      };

      const vendor: CatalogVendor = {
        '@type': 'Organization',
        identifier: vendorId,
        name: vendorNames[vendorId] || vendorId,
        addressCountry: vendorCountries[vendorId] || 'XX',
        url: vendorUrls[vendorId] || '',
        _needs_review: false,
        dateModified: TODAY,
      };
      vendorMap.set(vendorId, vendor);
      generatedFromCloudServiceMap++;
    }
  }
  console.log(`  - Generated new from Cloud Service Map: ${generatedFromCloudServiceMap}`);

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
    alternativeMap.set(alt.identifier, alt);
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
      const existingSet = new Set(existing.isSimilarTo);
      const newAlts = mappedSolutions.filter(id => !existingSet.has(id));

      if (newAlts.length > 0) {
        // Merge: add new isSimilarTo
        existing.isSimilarTo = [...existing.isSimilarTo, ...newAlts];
        existing.dateModified = TODAY;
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

  // Add switching-software alternatives (merge if exists)
  let addedSwitchingAlts = 0;
  let mergedSwitchingAlts = 0;
  for (const switchingAlt of switchingAlternatives) {
    const mappedId = mapProductId(switchingAlt.id);
    const existing = alternativeMap.get(mappedId);

    if (existing) {
      // Merge: add new alternatives
      const mappedSolutions = switchingAlt.solutions.map(mapProductId);
      const existingSet = new Set(existing.isSimilarTo);
      const newAlts = mappedSolutions.filter(id => !existingSet.has(id));

      if (newAlts.length > 0) {
        existing.isSimilarTo = [...existing.isSimilarTo, ...newAlts];
        existing.dateModified = TODAY;
        mergedSwitchingAlts++;
      }

      // Add source if not present
      const hasSource = existing.sources.some(s => s.sourceName === 'switching.software');
      if (!hasSource) {
        existing.sources.push({
          sourceName: 'switching.software',
          sourceUrl: switchingAlt.source.sourceUrl,
          fetchedAt: switchingAlt.source.fetchedAt,
        });
      }
    } else {
      // Create new alternative entry
      alternativeMap.set(mappedId, {
        identifier: mappedId,
        isSimilarTo: switchingAlt.solutions.map(mapProductId),
        sources: [{
          sourceName: 'switching.software',
          sourceUrl: switchingAlt.source.sourceUrl,
          fetchedAt: switchingAlt.source.fetchedAt,
        }],
        dateModified: TODAY,
      });
      addedSwitchingAlts++;
    }
  }
  console.log(`  - Added from switching-software: ${addedSwitchingAlts}`);
  console.log(`  - Merged from switching-software: ${mergedSwitchingAlts}`);

  // Add cloud-service-map alternatives
  let addedCloudServiceMapAlts = 0;
  let mergedCloudServiceMapAlts = 0;
  for (const cloudAlt of cloudServiceMapAlternatives) {
    const mappedId = mapProductId(cloudAlt.id);
    const existing = alternativeMap.get(mappedId);

    if (existing) {
      // Merge alternatives
      const newAlts = cloudAlt.isSimilarTo.map(mapProductId).filter(alt => !existing.isSimilarTo.includes(alt));
      if (newAlts.length > 0) {
        existing.isSimilarTo = [...existing.isSimilarTo, ...newAlts];
        mergedCloudServiceMapAlts++;
      }
      // Add source if not present
      const hasSource = existing.sources.some(s => s.sourceName === 'cloud-service-map');
      if (!hasSource) {
        existing.sources.push({
          sourceName: 'cloud-service-map',
          sourceUrl: cloudAlt.source.sourceUrl,
          fetchedAt: cloudAlt.source.fetchedAt,
        });
      }
    } else {
      alternativeMap.set(mappedId, {
        identifier: mappedId,
        isSimilarTo: cloudAlt.isSimilarTo.map(mapProductId),
        sources: [{
          sourceName: 'cloud-service-map',
          sourceUrl: cloudAlt.source.sourceUrl,
          fetchedAt: cloudAlt.source.fetchedAt,
        }],
        dateModified: TODAY,
      });
      addedCloudServiceMapAlts++;
    }
  }
  console.log(`  - Added from cloud-service-map: ${addedCloudServiceMapAlts}`);
  console.log(`  - Merged from cloud-service-map: ${mergedCloudServiceMapAlts}`);

  // === BUILD CATEGORY MAP ===
  console.log('\nBuilding category catalog...');

  const categoryMap = new Map<string, CatalogCategory>();

  // First, add existing categories (these take precedence)
  for (const cat of existingCategories) {
    categoryMap.set(cat.termCode, cat);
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
    if (!categoryMap.has(transformed.termCode)) {
      categoryMap.set(transformed.termCode, transformed);
      addedCategories++;
    }
  }
  console.log(`  - Kept from existing: ${existingCatCount}`);
  console.log(`  - Added from euro-stack: ${addedCategories}`);
  console.log(`  - Skipped (mapped to _skip): ${skippedCategories}`);

  // === SORT AND WRITE OUTPUT ===
  console.log('\nWriting output files...');

  const finalProducts = Array.from(productMap.values()).sort((a, b) => a.identifier.localeCompare(b.identifier));
  const finalVendors = Array.from(vendorMap.values()).sort((a, b) => a.identifier.localeCompare(b.identifier));
  const finalAlternatives = Array.from(alternativeMap.values()).sort((a, b) => a.identifier.localeCompare(b.identifier));
  const finalCategories = Array.from(categoryMap.values()).sort((a, b) => a.termCode.localeCompare(b.termCode));

  fs.writeFileSync(OUTPUT_PRODUCTS, JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    itemListElement: finalProducts,
  }, null, 2));
  console.log(`  ✓ software-products.json: ${finalProducts.length} products`);

  fs.writeFileSync(OUTPUT_VENDORS, JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    itemListElement: finalVendors,
  }, null, 2));
  console.log(`  ✓ software-vendors.json: ${finalVendors.length} vendors`);

  fs.writeFileSync(OUTPUT_ALTERNATIVES, JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    itemListElement: finalAlternatives,
  }, null, 2));
  console.log(`  ✓ software-alternatives.json: ${finalAlternatives.length} alternatives`);

  fs.writeFileSync(OUTPUT_TAXONOMY_TECHNICAL, JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'DefinedTermSet',
    hasDefinedTerm: finalCategories,
  }, null, 2));
  console.log(`  ✓ software-taxonomy-technical.json: ${finalCategories.length} categories`);

  // === BUILD ENRICHED OUTPUT ===
  console.log('\nBuilding enriched output (Schema.org aligned)...');

  // Ensure output directory exists
  if (!fs.existsSync(OUTPUT_DIR)) {
    fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  }

  // Build lookup maps for enrichment
  const vendorLookup = new Map<string, CatalogVendor>();
  for (const vendor of finalVendors) {
    vendorLookup.set(vendor.identifier, vendor);
  }

  // Build bidirectional alternatives lookup
  // isSimilarTo: identifier -> what it can replace (products that list this as alternative)
  // isAlternativeFor: identifier -> products that have this as alternative
  const isSimilarToMap = new Map<string, Set<string>>();
  const isAlternativeForMap = new Map<string, Set<string>>();

  for (const alt of finalAlternatives) {
    // isAlternativeFor: the identifier has these as alternatives
    if (!isAlternativeForMap.has(alt.identifier)) {
      isAlternativeForMap.set(alt.identifier, new Set());
    }
    for (const altId of alt.isSimilarTo) {
      isAlternativeForMap.get(alt.identifier)!.add(altId);

      // isSimilarTo: each alternative can replace the identifier
      if (!isSimilarToMap.has(altId)) {
        isSimilarToMap.set(altId, new Set());
      }
      isSimilarToMap.get(altId)!.add(alt.identifier);
    }
  }

  // Count bidirectional stats
  const productsWithIsSimilarTo = isSimilarToMap.size;
  const productsWithIsAlternativeFor = isAlternativeForMap.size;
  console.log(`  - Products with isSimilarTo (can replace): ${productsWithIsSimilarTo}`);
  console.log(`  - Products with isAlternativeFor (has alternatives): ${productsWithIsAlternativeFor}`);

  // Build enriched products
  const enrichedProducts: EnrichedProduct[] = finalProducts.map(product => {
    const vendor = vendorLookup.get(product.manufacturer);
    const isSimilarTo = isSimilarToMap.get(product.identifier);
    const isAlternativeFor = isAlternativeForMap.get(product.identifier);

    const sourceCount = product.sources?.length || 0;

    const enriched: EnrichedProduct = {
      '@type': 'SoftwareApplication',
      identifier: product.identifier,
      name: product.name,
      description: product.description,
      isOpenSource: product.isOpenSource,
      sourceCount,
      dateModified: product.dateModified,
    };

    if (product.descriptionSource) {
      enriched.descriptionSource = product.descriptionSource;
    }

    if (product.url) {
      enriched.url = product.url;
    }

    if (product.applicationCategory?.technical && product.applicationCategory.technical.length > 0) {
      enriched.applicationCategory = product.applicationCategory.technical;
    }

    if (vendor) {
      enriched.manufacturer = {
        '@type': 'Organization',
        identifier: vendor.identifier,
        name: vendor.name,
        url: vendor.url,
      };
      if (vendor.addressCountry && vendor.addressCountry !== 'XX') {
        enriched.manufacturer.address = {
          '@type': 'PostalAddress',
          addressCountry: vendor.addressCountry,
        };
      }
    }

    // Bidirectional alternatives
    if (isSimilarTo && isSimilarTo.size > 0) {
      enriched.isSimilarTo = Array.from(isSimilarTo).sort();
    }
    if (isAlternativeFor && isAlternativeFor.size > 0) {
      enriched.isAlternativeFor = Array.from(isAlternativeFor).sort();
    }

    if (product.repository) {
      enriched.repository = product.repository;
    }

    if (product.sources) {
      enriched.sources = product.sources;
    }

    return enriched;
  });

  // Write enriched output
  fs.writeFileSync(OUTPUT_PRODUCTS_FULL, JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    numberOfItems: enrichedProducts.length,
    itemListElement: enrichedProducts,
  }, null, 2));
  console.log(`  ✓ output/software-products-full.json: ${enrichedProducts.length} products`);

  // === SUMMARY ===
  console.log('\n--- Summary ---');
  console.log(`Products: ${finalProducts.length}`);
  console.log(`  - Open source: ${finalProducts.filter(p => p.isOpenSource).length}`);
  console.log(`  - With repository: ${finalProducts.filter(p => p.repository).length}`);
  console.log(`Vendors: ${finalVendors.length}`);
  console.log(`  - Curated: ${finalVendors.filter(v => !v._needs_review).length}`);
  console.log(`  - Needs review: ${finalVendors.filter(v => v._needs_review).length}`);
  console.log(`Alternatives: ${finalAlternatives.length}`);
  console.log(`  - Total relationships: ${finalAlternatives.reduce((sum, a) => sum + a.isSimilarTo.length, 0)}`);
  console.log(`Categories: ${finalCategories.length}`);
  console.log(`\nEnriched output:`);
  console.log(`  - Products with isSimilarTo: ${productsWithIsSimilarTo}`);
  console.log(`  - Products with isAlternativeFor: ${productsWithIsAlternativeFor}`);

  // Source count distribution
  const sourceCountDist = new Map<number, number>();
  for (const p of enrichedProducts) {
    const count = p.sourceCount;
    sourceCountDist.set(count, (sourceCountDist.get(count) || 0) + 1);
  }
  console.log(`\nSource count distribution (popularity):`);
  const sortedCounts = Array.from(sourceCountDist.entries()).sort((a, b) => b[0] - a[0]);
  for (const [count, products] of sortedCounts) {
    console.log(`  - ${count} source${count !== 1 ? 's' : ''}: ${products} products`);
  }
}

// Run
buildCatalog();
