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
import { loadCanonicalLookup, CanonicalLookup } from '../domains/software/lib/canonical-lookup';
import { LICENSE_TAGS } from '../domains/software/scrapers/openalternative/types';
import { SourcesUpdater } from './sources-updater';

// === PATHS ===
const NORMALIZED_DIR = path.join(__dirname, '../../scraped/normalized');
const CATALOG_DIR = path.join(__dirname, '../../catalog');

// Input files (from scraper)
const EURO_STACK_PRODUCTS = path.join(NORMALIZED_DIR, 'euro-stack.json');
const EURO_STACK_ALTERNATIVES = path.join(NORMALIZED_DIR, 'euro-stack-alternatives.json');
const EURO_STACK_CATEGORIES = path.join(NORMALIZED_DIR, 'euro-stack-categories.json');

// Category mapping files (per-scraper, maps source categories to taxonomy)
const EURO_STACK_CATEGORY_MAP = path.join(__dirname, '../domains/software/scrapers/euro-stack/euro-stack-category-map.json');

// Switching-software input files
const SWITCHING_SOFTWARE_PRODUCTS = path.join(NORMALIZED_DIR, 'switching-software.json');
const SWITCHING_SOFTWARE_ALTERNATIVES = path.join(NORMALIZED_DIR, 'switching-software-alternatives.json');
const SWITCHING_SOFTWARE_CATEGORY_MAP = path.join(__dirname, '../domains/software/scrapers/switching-software/switching-software-category-map.json');

// CNCF Landscape input files
const CNCF_LANDSCAPE_PRODUCTS = path.join(NORMALIZED_DIR, 'cncf-landscape.json');
const CNCF_LANDSCAPE_CATEGORY_MAP = path.join(__dirname, '../domains/software/scrapers/cncf-landscape/cncf-landscape-category-map.json');

// Cloud Service Map input files
const CLOUD_SERVICE_MAP_PRODUCTS = path.join(NORMALIZED_DIR, 'cloud-service-map.json');
const CLOUD_SERVICE_MAP_ALTERNATIVES = path.join(NORMALIZED_DIR, 'cloud-service-map-alternatives.json');
const CLOUD_SERVICE_MAP_CATEGORY_MAP = path.join(__dirname, '../domains/software/scrapers/cloud-service-map/cloud-service-map-category-map.json');

// OpenAlternative input files
const OPENALTERNATIVE_PRODUCTS = path.join(NORMALIZED_DIR, 'openalternative.json');
const OPENALTERNATIVE_ALTERNATIVES = path.join(NORMALIZED_DIR, 'openalternative-alternatives.json');
const OPENALTERNATIVE_CATEGORY_MAP = path.join(__dirname, '../domains/software/scrapers/openalternative/openalternative-category-map.json');

// SILL France input files
const SILL_FRANCE_PRODUCTS = path.join(NORMALIZED_DIR, 'sill-france.json');
const SILL_FRANCE_ALTERNATIVES = path.join(NORMALIZED_DIR, 'sill-france-alternatives.json');

// Enrichment files (for stub products)
const WIKIDATA_ENRICHMENT = path.join(NORMALIZED_DIR, 'wikidata-enrichment.json');
const HOMEPAGE_META_ENRICHMENT = path.join(NORMALIZED_DIR, 'homepage-meta.json');
const WEB_SEARCH_ENRICHMENT = path.join(NORMALIZED_DIR, 'web-search-enrichment.json');
const WIKIDATA_VENDOR_ENRICHMENT = path.join(NORMALIZED_DIR, 'wikidata-vendor-enrichment.json');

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
  // Extra fields from CNCF landscape
  maturity?: {
    accepted?: string;
    incubating?: string;
    graduated?: string;
    archived?: string;
  };
  summary?: {
    useCase?: string;
    businessUseCase?: string;
    personas?: string[];
    tags?: string[];
    integrations?: string[];
    releaseRate?: string;
    introUrl?: string;
  };
  audits?: Array<{
    date: string;
    type: string;
    url: string;
    vendor: string;
  }>;
  links?: {
    blog?: string;
    slack?: string;
    devStats?: string;
  };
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

// Enrichment data types (from wikidata and homepage-meta scrapers)
interface WikidataEnrichment {
  identifier: string;
  wikidataId: string;
  name: string;
  description?: string;
  url?: string;
  country?: string;
  license?: string;
  isOpenSource?: boolean;
  manufacturer?: {
    wikidataId?: string;
    name: string;
    country?: string;
    url?: string;
  };
  fetchedAt: string;
}

interface HomepageMetaEnrichment {
  identifier: string;
  url: string;
  title?: string;
  description?: string;
  ogDescription?: string;
  ogImage?: string;
  fetchedAt: string;
}

interface WebSearchEnrichment {
  identifier: string;
  name: string;
  url?: string;
  description?: string;
  source: string;
  fetchedAt: string;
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

// TLD to country code mapping for vendors
const TLD_TO_COUNTRY: Record<string, string> = {
  'de': 'DE', 'fr': 'FR', 'uk': 'GB', 'nl': 'NL', 'se': 'SE', 'ch': 'CH',
  'at': 'AT', 'be': 'BE', 'dk': 'DK', 'fi': 'FI', 'ie': 'IE', 'it': 'IT',
  'es': 'ES', 'pt': 'PT', 'pl': 'PL', 'cz': 'CZ', 'no': 'NO', 'jp': 'JP',
  'cn': 'CN', 'in': 'IN', 'br': 'BR', 'mx': 'MX', 'ru': 'RU', 'kr': 'KR',
  'il': 'IL', 'sg': 'SG', 'hk': 'HK', 'tw': 'TW', 'nz': 'NZ', 'za': 'ZA',
  'ee': 'EE', 'lv': 'LV', 'lt': 'LT', 'ua': 'UA', 'ro': 'RO', 'bg': 'BG',
  'hu': 'HU', 'gr': 'GR', 'hr': 'HR', 'si': 'SI', 'sk': 'SK', 'lu': 'LU',
  'au': 'AU', 'ca': 'CA',
};

/**
 * Infer country from URL TLD
 */
function inferCountryFromTLD(url: string | undefined): string | undefined {
  if (!url) return undefined;
  try {
    const hostname = new URL(url).hostname;
    const parts = hostname.split('.');
    const tld = parts[parts.length - 1];
    return TLD_TO_COUNTRY[tld];
  } catch {
    return undefined;
  }
}

// Software catalog format (Schema.org aligned)
// Target audience normalization mapping (CNCF personas → normalized)
const TARGET_AUDIENCE_MAP: Record<string, string> = {
  // Platform Engineers
  'Platform Engineers': 'platform-engineer',
  'Platform engineers': 'platform-engineer',
  'platform engineers': 'platform-engineer',
  'Platform engineering': 'platform-engineer',
  'Platform teams': 'platform-engineer',
  'Platform Architect': 'platform-engineer',
  // Developers
  'Developers': 'developer',
  'developers': 'developer',
  'Developers.': 'developer',
  'Application Developer': 'developer',
  'Application Developers': 'developer',
  'Backend Engineers': 'developer',
  'Cloud Developers': 'developer',
  'Python Developers': 'developer',
  'Machine Learning Developers': 'developer',
  'Engineers': 'developer',
  // SREs
  'SREs': 'sre',
  'SRE': 'sre',
  'SRE Engineers': 'sre',
  'SRE/ DevOps Engineers': 'sre',
  'Developers and SRE/DevOps Engineers': 'sre',
  // DevOps
  'DevOps Engineers': 'devops',
  'DevOps Engineer': 'devops',
  'DevOps engineers': 'devops',
  'DevOps': 'devops',
  'DevOps practitioners': 'devops',
  'DevOps Practitioners': 'devops',
  'DevOps & Platform Engineers': 'devops',
  'DevOps and Platform Engineers': 'devops',
  // DevSecOps
  'DevSecOps': 'devsecops',
  'DevSecOps practitioners': 'devsecops',
  // Architects
  'Architects': 'architect',
  'Cloud Architects': 'architect',
  'Enterprise Architects': 'architect',
  'Kubernetes Architects': 'architect',
  // Security
  'Security Engineers': 'security-engineer',
  'Security teams': 'security-engineer',
  'Security admins': 'security-engineer',
  'Security Admin': 'security-engineer',
  'Product security and CISO': 'security-engineer',
  'CISO': 'security-engineer',
  // Network
  'Network Engineers': 'network-engineer',
  'Network teams': 'network-engineer',
  // Data
  'Data Engineers': 'data-engineer',
  'Data Scientists': 'data-engineer',
  'Research Scientists': 'data-engineer',
  // ML
  'ML Engineers': 'ml-engineer',
  // Cluster Admin
  'Cluster admins': 'cluster-admin',
  'Cluster Administrators': 'cluster-admin',
  'Cluster administrators': 'cluster-admin',
  'Cluster Admins': 'cluster-admin',
  'Kubernetes Administrators': 'cluster-admin',
  // Database Admin
  'DBA': 'database-admin',
  'DBAs': 'database-admin',
  'PostgreSQL Administrators': 'database-admin',
  // System Admin
  'SysAdmins': 'system-admin',
  'System Admin': 'system-admin',
  'System Administrators': 'system-admin',
  'Administrators': 'system-admin',
  'Registry administrators': 'system-admin',
  'Repository administrators': 'system-admin',
  // IT Operations
  'IT Operations': 'it-operations',
  'IT Managers': 'it-operations',
  'Operators': 'it-operations',
  'Enterprise Operator': 'it-operations',
  'Enterprise Operators': 'it-operations',
  'Infrastructure teams': 'it-operations',
  // Compliance
  'Compliance officers': 'compliance-officer',
  'Auditors': 'compliance-officer',
  'Regulators': 'compliance-officer',
  'Control assessors': 'compliance-officer',
  'Control providers': 'compliance-officer',
  'System owners': 'compliance-officer',
  'Policy authors': 'compliance-officer',
  'Sustainability Officers': 'compliance-officer',
  // QA (map to developer)
  'QA Testers': 'developer',
  'Quality Assurance Engineer': 'developer',
  // API (map to developer)
  'API Managers': 'developer',
  'API Owners': 'developer',
};

/**
 * Map CNCF maturity to our 1-3 scale
 * Returns { level, sourceLevel, date } or null if no maturity data
 */
function mapCNCFMaturity(cncfMaturity: {
  accepted?: string;
  incubating?: string;
  graduated?: string;
  archived?: string;
}): { level: 1 | 2 | 3; sourceLevel: string; date: string } | null {
  // Check in order of highest maturity first
  if (cncfMaturity.graduated) {
    return { level: 3, sourceLevel: 'graduated', date: cncfMaturity.graduated };
  }
  if (cncfMaturity.incubating) {
    return { level: 2, sourceLevel: 'incubating', date: cncfMaturity.incubating };
  }
  if (cncfMaturity.accepted) {
    // Sandbox = accepted but not incubating
    return { level: 1, sourceLevel: 'sandbox', date: cncfMaturity.accepted };
  }
  return null;
}

/**
 * Normalize CNCF personas to standard target audience values
 */
function normalizeTargetAudience(personas: string[]): string[] {
  const normalized = new Set<string>();
  for (const persona of personas) {
    const mapped = TARGET_AUDIENCE_MAP[persona];
    if (mapped) {
      normalized.add(mapped);
    }
    // Skip unmapped personas (they're often technology keywords, not job roles)
  }
  return Array.from(normalized).sort();
}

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
  image?: string;                  // Product logo/image URL (from ogImage)
  manufacturer: string;            // was: vendor_id
  applicationCategory?: {          // was: taxonomies
    technical?: string[];
    developer?: string[];
    business?: string[];
    platforms?: string[];
    publiccode?: string[];
  };
  isOpenSource: boolean;           // was: open_source
  selfHostable?: boolean;          // was: self_hostable
  maturity?: {
    level: 1 | 2 | 3;              // 1=experimental, 2=incubating, 3=stable
    source?: {
      name: string;
      level?: string;              // Original terminology (e.g., 'graduated')
      date?: string;               // When this level was reached
    };
  };
  targetAudience?: string[];       // Normalized job roles (from CNCF personas)
  tags?: string[];                 // Technology tags
  links?: Array<{
    type: 'blog' | 'chat' | 'documentation' | 'video' | 'statistics' | 'repository' | 'social' | 'other';
    url: string;
    label?: string;
  }>;
  dataPortability?: 'none' | 'partial' | 'full';  // was: data_portability
  repository?: {
    url: string;
    stars?: number;
    forks?: number;
    // Date precision convention for lastCommitDate and firstCommitDate:
    // - Day != 01: Exact date (e.g., "2025-12-30" means exactly Dec 30, 2025)
    // - Day == 01: Month precision (e.g., "2025-10-01" means "October 2025")
    // Display layer should interpret day=01 as approximate and show "Month Year".
    lastCommitDate?: string;     // ISO date of last commit
    firstCommitDate?: string;    // ISO date of first commit (repo creation)
    statsUpdatedAt?: string;     // ISO timestamp when stats were fetched
  };
  sources?: Array<{
    sourceName: string;
    sourceUrl?: string;
    rawId?: string;
    fetchedAt?: string;
  }>;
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
  image?: string;                  // Product logo/image URL (from ogImage)
  applicationCategory?: string[];
  isOpenSource: boolean;
  maturity?: {
    level: 1 | 2 | 3;
    source?: {
      name: string;
      level?: string;
      date?: string;
    };
  };
  targetAudience?: string[];       // Normalized job roles
  tags?: string[];                 // Technology tags
  links?: Array<{
    type: string;
    url: string;
    label?: string;
  }>;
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
    forks?: number;
    // Date precision convention: see CatalogProduct.repository for details
    lastCommitDate?: string;     // ISO date of last commit
    firstCommitDate?: string;    // ISO date of first commit (repo creation)
    statsUpdatedAt?: string;     // ISO timestamp when stats were fetched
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
  ...(fs.existsSync(OPENALTERNATIVE_CATEGORY_MAP)
    ? JSON.parse(fs.readFileSync(OPENALTERNATIVE_CATEGORY_MAP, 'utf-8'))
    : {}),
};

// Load canonical product registry (single source of truth for product ID mappings)
const canonicalLookup: CanonicalLookup = loadCanonicalLookup();

/**
 * Map product ID to canonical ID using the canonical registry
 */
function mapProductId(id: string): string {
  return canonicalLookup.resolve(id);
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

/**
 * Merge applicationCategory from source into target, preserving all taxonomies
 */
function mergeApplicationCategory(
  target: CatalogProduct['applicationCategory'],
  source: { [key: string]: string[] } | undefined
): CatalogProduct['applicationCategory'] {
  if (!source) return target;

  const result = { ...target } as { [key: string]: string[] };

  for (const [taxonomy, categories] of Object.entries(source)) {
    if (!categories || categories.length === 0) continue;

    const existing = result[taxonomy] || [];
    const newCats = categories.filter(c => c !== '_skip' && !existing.includes(c));
    if (newCats.length > 0) {
      result[taxonomy] = [...existing, ...newCats];
    }
  }

  return result as CatalogProduct['applicationCategory'];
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
    identifier: mapProductId(euroProduct.id),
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

  // Copy full applicationCategory from normalized data (all taxonomies)
  if ((euroProduct as any).applicationCategory) {
    product.applicationCategory = (euroProduct as any).applicationCategory;
  } else if (euroProduct.categories && euroProduct.categories.length > 0) {
    // Fallback for legacy format
    product.applicationCategory = {
      technical: euroProduct.categories.map(mapCategory),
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
    manufacturer: 'unknown', // Placeholder - needs enrichment from Wikidata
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

  // Copy full applicationCategory from normalized data (all taxonomies)
  if ((product as any).applicationCategory) {
    catalogProduct.applicationCategory = (product as any).applicationCategory;
  } else if (product.categories && product.categories.length > 0) {
    // Fallback for legacy format
    catalogProduct.applicationCategory = {
      technical: product.categories.map(mapCategory),
    };
    // Add platforms if available
    const platforms = (product as { platforms?: string[] }).platforms;
    if (platforms && platforms.length > 0) {
      catalogProduct.applicationCategory.platforms = platforms;
    }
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

  // Copy full applicationCategory from normalized data (all taxonomies)
  if ((product as any).applicationCategory) {
    catalogProduct.applicationCategory = (product as any).applicationCategory;
  } else if (product.categories && product.categories.length > 0) {
    // Fallback for legacy format
    catalogProduct.applicationCategory = {
      technical: product.categories.filter(c => c !== '_skip'),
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

  // Map CNCF maturity to general maturity field
  if (product.maturity) {
    const mapped = mapCNCFMaturity(product.maturity);
    if (mapped) {
      catalogProduct.maturity = {
        level: mapped.level,
        source: {
          name: 'cncf',
          level: mapped.sourceLevel,
          date: mapped.date,
        },
      };
    }
  }

  // Extract and normalize personas to targetAudience
  if (product.summary) {
    if (product.summary.personas && product.summary.personas.length > 0) {
      const normalized = normalizeTargetAudience(product.summary.personas);
      if (normalized.length > 0) {
        catalogProduct.targetAudience = normalized;
      }
    }
    // Move tags to general tags array
    if (product.summary.tags && product.summary.tags.length > 0) {
      catalogProduct.tags = product.summary.tags;
    }
    // Move introUrl to links array (only if it's a valid URL)
    if (product.summary.introUrl && product.summary.introUrl.startsWith('http')) {
      catalogProduct.links = catalogProduct.links || [];
      catalogProduct.links.push({ type: 'video', url: product.summary.introUrl });
    }
  }

  // Move cncfLinks to general links array
  if (product.links) {
    catalogProduct.links = catalogProduct.links || [];
    if (product.links.blog) {
      catalogProduct.links.push({ type: 'blog', url: product.links.blog });
    }
    if (product.links.slack) {
      catalogProduct.links.push({ type: 'chat', url: product.links.slack });
    }
    if (product.links.devStats) {
      catalogProduct.links.push({ type: 'statistics', url: product.links.devStats });
    }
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
    selfHostable: false, // Cloud services run on provider infrastructure
    // Cloud services from major providers are production-ready
    maturity: {
      level: 3,
      source: {
        name: 'cloud-provider',
        level: 'GA',
      },
    },
    dateModified: TODAY,
  };

  // Copy full applicationCategory from normalized data (all taxonomies)
  if ((product as any).applicationCategory) {
    catalogProduct.applicationCategory = (product as any).applicationCategory;
  } else if (product.categories && product.categories.length > 0) {
    // Fallback for legacy format
    catalogProduct.applicationCategory = {
      technical: product.categories.filter(c => c !== '_skip'),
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

  // Show canonical registry stats
  const stats = canonicalLookup.getStats();
  console.log('Canonical product registry:');
  console.log(`  - Canonical products: ${stats.products}`);
  console.log(`  - Aliases: ${stats.aliases}`);
  console.log('');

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

  // Load OpenAlternative data (if available)
  let openAlternativeProducts: EuroStackProduct[] = [];
  let openAlternativeAlternatives: EuroStackAlternative[] = [];

  if (fs.existsSync(OPENALTERNATIVE_PRODUCTS)) {
    openAlternativeProducts = JSON.parse(
      fs.readFileSync(OPENALTERNATIVE_PRODUCTS, 'utf-8')
    );
    console.log(`  - OpenAlternative products: ${openAlternativeProducts.length}`);
  }

  if (fs.existsSync(OPENALTERNATIVE_ALTERNATIVES)) {
    openAlternativeAlternatives = JSON.parse(
      fs.readFileSync(OPENALTERNATIVE_ALTERNATIVES, 'utf-8')
    );
    console.log(`  - OpenAlternative alternatives: ${openAlternativeAlternatives.length}`);
  }

  // Load SILL France data (if available)
  let sillFranceProducts: EuroStackProduct[] = [];
  let sillFranceAlternatives: EuroStackAlternative[] = [];

  if (fs.existsSync(SILL_FRANCE_PRODUCTS)) {
    sillFranceProducts = JSON.parse(
      fs.readFileSync(SILL_FRANCE_PRODUCTS, 'utf-8')
    );
    console.log(`  - SILL France products: ${sillFranceProducts.length}`);
  }

  if (fs.existsSync(SILL_FRANCE_ALTERNATIVES)) {
    sillFranceAlternatives = JSON.parse(
      fs.readFileSync(SILL_FRANCE_ALTERNATIVES, 'utf-8')
    );
    console.log(`  - SILL France alternatives: ${sillFranceAlternatives.length}`);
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
    const mappedId = mapProductId(euroProduct.id);
    if (!productMap.has(mappedId)) {
      productMap.set(mappedId, transformProduct(euroProduct));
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
        manufacturer: 'unknown', // Placeholder - needs enrichment from Wikidata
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
      // Merge: add or update CNCF source
      existing.sources = existing.sources || [];
      const existingSource = existing.sources.find(s => s.sourceName === 'cncf-landscape');
      const sourceInfo = cncfProduct.sources[0];

      if (existingSource && sourceInfo) {
        // Update existing source URL (e.g., to item-specific URL)
        existingSource.sourceUrl = sourceInfo.sourceUrl;
        existingSource.fetchedAt = sourceInfo.fetchedAt;
      } else if (!existingSource && sourceInfo) {
        existing.sources.push({
          sourceName: 'cncf-landscape',
          sourceUrl: sourceInfo.sourceUrl,
          fetchedAt: sourceInfo.fetchedAt,
        });
      }

      // Update description if existing is empty and CNCF has one
      if ((!existing.description || existing.description === '') && cncfProduct.description) {
        existing.description = cncfProduct.description;
        existing.descriptionSource = {
          sourceName: 'cncf-landscape',
          sourceUrl: sourceInfo?.sourceUrl,
          license: 'CC-BY-4.0',
          fetchedAt: sourceInfo?.fetchedAt,
        };
      }

      // Add repository if existing doesn't have one
      if (!existing.repository && cncfProduct.repository) {
        existing.repository = { url: cncfProduct.repository };
      }

      // Merge all taxonomy categories from CNCF
      const cncfAppCat = (cncfProduct as any).applicationCategory;
      if (cncfAppCat) {
        existing.applicationCategory = mergeApplicationCategory(existing.applicationCategory, cncfAppCat);
      } else if (cncfProduct.categories && cncfProduct.categories.length > 0) {
        // Fallback for legacy format
        existing.applicationCategory = existing.applicationCategory || {};
        const existingTech = existing.applicationCategory.technical || [];
        const newCats = cncfProduct.categories.filter(c => c !== '_skip' && !existingTech.includes(c));
        if (newCats.length > 0) {
          existing.applicationCategory.technical = [...existingTech, ...newCats];
        }
      }

      // Map CNCF maturity to general maturity field
      if (cncfProduct.maturity) {
        const mapped = mapCNCFMaturity(cncfProduct.maturity);
        if (mapped) {
          existing.maturity = {
            level: mapped.level,
            source: {
              name: 'cncf',
              level: mapped.sourceLevel,
              date: mapped.date,
            },
          };
        }
      }

      // Extract and normalize personas to targetAudience
      if (cncfProduct.summary) {
        if (cncfProduct.summary.personas && cncfProduct.summary.personas.length > 0) {
          const normalized = normalizeTargetAudience(cncfProduct.summary.personas);
          if (normalized.length > 0) {
            // Merge with existing targetAudience if any
            const existingAudience = new Set(existing.targetAudience || []);
            for (const aud of normalized) {
              existingAudience.add(aud);
            }
            existing.targetAudience = Array.from(existingAudience).sort();
          }
        }
        // Merge tags
        if (cncfProduct.summary.tags && cncfProduct.summary.tags.length > 0) {
          const existingTags = new Set(existing.tags || []);
          for (const tag of cncfProduct.summary.tags) {
            existingTags.add(tag);
          }
          existing.tags = Array.from(existingTags);
        }
        // Add introUrl to links array (only if it's a valid URL)
        if (cncfProduct.summary.introUrl && cncfProduct.summary.introUrl.startsWith('http')) {
          existing.links = existing.links || [];
          if (!existing.links.some(l => l.url === cncfProduct.summary!.introUrl)) {
            existing.links.push({ type: 'video', url: cncfProduct.summary.introUrl });
          }
        }
      }

      // Merge cncfLinks to general links array
      if (cncfProduct.links) {
        existing.links = existing.links || [];
        if (cncfProduct.links.blog && !existing.links.some(l => l.url === cncfProduct.links!.blog)) {
          existing.links.push({ type: 'blog', url: cncfProduct.links.blog });
        }
        if (cncfProduct.links.slack && !existing.links.some(l => l.url === cncfProduct.links!.slack)) {
          existing.links.push({ type: 'chat', url: cncfProduct.links.slack });
        }
        if (cncfProduct.links.devStats && !existing.links.some(l => l.url === cncfProduct.links!.devStats)) {
          existing.links.push({ type: 'statistics', url: cncfProduct.links.devStats });
        }
      }

      mergedFromCNCF++;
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
      // Set maturity to stable if not already set (cloud services are GA)
      if (!existing.maturity) {
        existing.maturity = {
          level: 3,
          source: {
            name: 'cloud-provider',
            level: 'GA',
          },
        };
      }

      // Merge: add cloud-service-map as additional source
      const hasSource = existing.sources?.some(s => s.sourceName === 'cloud-service-map');
      if (!hasSource && cloudProduct.sources[0]) {
        existing.sources = existing.sources || [];
        existing.sources.push({
          sourceName: 'cloud-service-map',
          sourceUrl: cloudProduct.sources[0].sourceUrl,
          fetchedAt: cloudProduct.sources[0].fetchedAt,
        });

        // Merge all taxonomy categories
        const cloudAppCat = (cloudProduct as any).applicationCategory;
        if (cloudAppCat) {
          existing.applicationCategory = mergeApplicationCategory(existing.applicationCategory, cloudAppCat);
        } else if (cloudProduct.categories && cloudProduct.categories.length > 0) {
          // Fallback for legacy format
          existing.applicationCategory = existing.applicationCategory || {};
          const existingTech = existing.applicationCategory.technical || [];
          const newCats = cloudProduct.categories.filter(c => c !== '_skip' && !existingTech.includes(c));
          if (newCats.length > 0) {
            existing.applicationCategory.technical = [...existingTech, ...newCats];
          }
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

  // Transform and add OpenAlternative products (merge if already exists)
  let addedFromOpenAlternative = 0;
  let mergedFromOpenAlternative = 0;
  for (const openAltProduct of openAlternativeProducts) {
    const mappedId = mapProductId(openAltProduct.id);
    const existing = productMap.get(mappedId);

    if (existing) {
      // Merge: add openalternative as additional source if not present
      const hasSource = existing.sources?.some(s => s.sourceName === 'openalternative');
      if (!hasSource && openAltProduct.sources[0]) {
        existing.sources = existing.sources || [];
        existing.sources.push({
          sourceName: 'openalternative',
          sourceUrl: openAltProduct.sources[0].sourceUrl,
          fetchedAt: openAltProduct.sources[0].fetchedAt,
        });
      }

      // Always update/merge fields (even if source already exists)
      // Update selfHostable if openalternative has it
      if (openAltProduct.tags?.includes('self-hosted')) {
        existing.selfHostable = true;
      }
      // Merge all taxonomy categories
      const openAltAppCat = (openAltProduct as any).applicationCategory;
      if (openAltAppCat) {
        existing.applicationCategory = mergeApplicationCategory(existing.applicationCategory, openAltAppCat);
      } else if (openAltProduct.categories && openAltProduct.categories.length > 0) {
        // Fallback for legacy format
        existing.applicationCategory = existing.applicationCategory || {};
        const existingTech = existing.applicationCategory.technical || [];
        const newCats = openAltProduct.categories
          .map(mapCategory)
          .filter(c => c !== '_skip' && !existingTech.includes(c));
        if (newCats.length > 0) {
          existing.applicationCategory.technical = [...existingTech, ...newCats];
        }
        // Merge platforms from legacy format
        const platforms = (openAltProduct as { platforms?: string[] }).platforms;
        if (platforms && platforms.length > 0) {
          const existingPlatforms = existing.applicationCategory.platforms || [];
          const newPlatforms = platforms.filter(p => !existingPlatforms.includes(p));
          if (newPlatforms.length > 0) {
            existing.applicationCategory.platforms = [...existingPlatforms, ...newPlatforms];
          }
        }
      }
      // Merge tags
      const productTags = (openAltProduct as { tags?: string[] }).tags;
      if (productTags && productTags.length > 0) {
        const filteredTags = productTags.filter(t =>
          t !== 'open-source' && t !== 'self-hosted' && !LICENSE_TAGS[t]
        );
        if (filteredTags.length > 0) {
          const existingTags = existing.tags || [];
          const newTags = filteredTags.filter(t => !existingTags.includes(t));
          if (newTags.length > 0) {
            existing.tags = [...existingTags, ...newTags];
          }
        }
      }
      // Add/update repository with stats
      const repoUrl = (openAltProduct as { repository?: string }).repository;
      const stars = (openAltProduct as { stars?: number }).stars;
      const forks = (openAltProduct as { forks?: number }).forks;
      const lastCommitDate = (openAltProduct as { lastCommitDate?: string }).lastCommitDate;
      const firstCommitDate = (openAltProduct as { firstCommitDate?: string }).firstCommitDate;
      if (repoUrl) {
        if (!existing.repository) {
          existing.repository = { url: repoUrl };
        }
        // Update stats (always refresh since they change over time)
        if (stars !== undefined) {
          existing.repository.stars = stars;
        }
        if (forks !== undefined) {
          existing.repository.forks = forks;
        }
        if (lastCommitDate) {
          existing.repository.lastCommitDate = lastCommitDate;
        }
        if (firstCommitDate) {
          existing.repository.firstCommitDate = firstCommitDate;
        }
        existing.repository.statsUpdatedAt = openAltProduct.sources[0]?.fetchedAt;
      }
      mergedFromOpenAlternative++;
    } else {
      // Create new product from OpenAlternative
      const vendorId = openAltProduct.homepage ? extractVendorId(openAltProduct.homepage) : 'unknown';
      const openSource = isOpenSource(openAltProduct.tags);
      const selfHosted = openAltProduct.tags?.includes('self-hosted') || false;
      const sourceInfo = openAltProduct.sources[0];
      const repoUrl = (openAltProduct as { repository?: string }).repository;

      const catalogProduct: CatalogProduct = {
        '@type': 'SoftwareApplication',
        identifier: mappedId,
        name: openAltProduct.name,
        description: openAltProduct.description,
        descriptionSource: {
          sourceName: 'openalternative',
          sourceUrl: sourceInfo?.sourceUrl,
          license: 'verify', // OpenAlternative license needs verification
          fetchedAt: sourceInfo?.fetchedAt,
        },
        url: openAltProduct.homepage,
        manufacturer: vendorId,
        isOpenSource: openSource,
        selfHostable: selfHosted || undefined,
        dateModified: TODAY,
      };

      // Map categories and platforms
      const platforms = (openAltProduct as { platforms?: string[] }).platforms;
      if (openAltProduct.categories && openAltProduct.categories.length > 0) {
        catalogProduct.applicationCategory = {
          technical: openAltProduct.categories.map(mapCategory).filter(c => c !== '_skip'),
          platforms: platforms && platforms.length > 0 ? platforms : undefined,
        };
      } else if (platforms && platforms.length > 0) {
        catalogProduct.applicationCategory = { platforms };
      }

      // Map tags (exclude license and self-hosted which are handled separately)
      const productTags = (openAltProduct as { tags?: string[] }).tags;
      if (productTags && productTags.length > 0) {
        const filteredTags = productTags.filter(t =>
          t !== 'open-source' && t !== 'self-hosted' && !LICENSE_TAGS[t]
        );
        if (filteredTags.length > 0) {
          catalogProduct.tags = filteredTags;
        }
      }

      // Add sources
      catalogProduct.sources = openAltProduct.sources.map(s => ({
        sourceName: s.sourceName,
        sourceUrl: s.sourceUrl,
        rawId: s.rawId,
        fetchedAt: s.fetchedAt,
      }));

      // Add repository with stats if available
      const stars = (openAltProduct as { stars?: number }).stars;
      const forks = (openAltProduct as { forks?: number }).forks;
      const lastCommitDate = (openAltProduct as { lastCommitDate?: string }).lastCommitDate;
      const firstCommitDate = (openAltProduct as { firstCommitDate?: string }).firstCommitDate;
      if (repoUrl) {
        catalogProduct.repository = {
          url: repoUrl,
          stars,
          forks,
          lastCommitDate,
          firstCommitDate,
          statsUpdatedAt: sourceInfo?.fetchedAt,
        };
      }

      productMap.set(mappedId, catalogProduct);
      addedFromOpenAlternative++;
    }
  }
  console.log(`  - Added from OpenAlternative: ${addedFromOpenAlternative}`);
  console.log(`  - Merged from OpenAlternative: ${mergedFromOpenAlternative}`);

  // Add proprietary stubs from OpenAlternative alternatives
  let addedProprietaryFromOpenAlternative = 0;
  for (const openAlt of openAlternativeAlternatives) {
    const mappedId = mapProductId(openAlt.id);
    if (!productMap.has(mappedId)) {
      // Create stub product for the proprietary software being replaced
      const stubProduct: CatalogProduct = {
        '@type': 'SoftwareApplication',
        identifier: mappedId,
        name: openAlt.name,
        description: `Proprietary software. See alternatives for open-source options.`,
        descriptionSource: {
          sourceName: 'generated',
          license: 'none',
        },
        manufacturer: 'unknown', // Placeholder - needs enrichment from Wikidata
        isOpenSource: false,
        dateModified: TODAY,
        sources: [{
          sourceName: 'openalternative-alternatives',
          sourceUrl: openAlt.source.sourceUrl,
          fetchedAt: openAlt.source.fetchedAt,
        }],
      };
      productMap.set(mappedId, stubProduct);
      addedProprietaryFromOpenAlternative++;
    }
  }
  console.log(`  - Added proprietary stubs from OpenAlternative: ${addedProprietaryFromOpenAlternative}`);

  // Transform and add SILL France products (merge if already exists)
  // SILL is a P1 government source with trust level 5, so we prioritize their data
  let addedFromSillFrance = 0;
  let mergedFromSillFrance = 0;
  for (const sillProduct of sillFranceProducts) {
    const mappedId = mapProductId(sillProduct.id);
    const existing = productMap.get(mappedId);

    if (existing) {
      // Merge: add sill-france as additional source if not present
      const hasSource = existing.sources?.some(s => s.sourceName === 'sill-france');
      if (!hasSource && sillProduct.sources[0]) {
        existing.sources = existing.sources || [];
        existing.sources.push({
          sourceName: 'sill-france',
          sourceUrl: sillProduct.sources[0].sourceUrl,
          fetchedAt: sillProduct.sources[0].fetchedAt,
        });
      }

      // Update selfHostable if sill-france has it
      if (sillProduct.tags?.includes('self-hosted')) {
        existing.selfHostable = true;
      }

      // Merge all taxonomy categories from SILL
      const sillAppCat = (sillProduct as any).applicationCategory;
      if (sillAppCat) {
        existing.applicationCategory = mergeApplicationCategory(existing.applicationCategory, sillAppCat);
      }

      // Add repository if not present
      const repo = (sillProduct as { repository?: string }).repository;
      if (repo && !existing.repository) {
        existing.repository = { url: repo };
      }

      mergedFromSillFrance++;
    } else {
      // Create new product from SILL France
      const appCat = (sillProduct as { applicationCategory?: { technical?: string[]; platforms?: string[] } }).applicationCategory;
      const repo = (sillProduct as { repository?: string }).repository;

      const catalogProduct: CatalogProduct = {
        '@type': 'SoftwareApplication',
        identifier: mappedId,
        name: sillProduct.name,
        description: sillProduct.description || `Open-source software recommended by the French government.`,
        descriptionSource: {
          sourceName: 'sill-france',
          sourceUrl: sillProduct.sources[0]?.sourceUrl,
          license: 'Etalab-2.0',
          fetchedAt: sillProduct.sources[0]?.fetchedAt,
        },
        url: sillProduct.homepage,
        manufacturer: sillProduct.homepage ? extractVendorId(sillProduct.homepage) : mappedId,
        isOpenSource: true, // All SILL products are open source
        selfHostable: sillProduct.tags?.includes('self-hosted') || undefined,
        dateModified: TODAY,
        sources: [{
          sourceName: 'sill-france',
          sourceUrl: sillProduct.sources[0]?.sourceUrl || 'https://code.gouv.fr/sill/',
          fetchedAt: sillProduct.sources[0]?.fetchedAt,
        }],
      };

      // Copy full applicationCategory from SILL (all taxonomies including publiccode)
      const sillAppCat = (sillProduct as any).applicationCategory;
      if (sillAppCat) {
        catalogProduct.applicationCategory = sillAppCat;
      }

      // Add repository
      if (repo) {
        catalogProduct.repository = { url: repo };
      }

      // Add tags
      if (sillProduct.tags?.length) {
        catalogProduct.tags = sillProduct.tags.filter(t => t !== 'open-source' && t !== 'self-hosted');
      }

      productMap.set(mappedId, catalogProduct);
      addedFromSillFrance++;
    }
  }
  console.log(`  - Added from SILL France: ${addedFromSillFrance}`);
  console.log(`  - Merged from SILL France: ${mergedFromSillFrance}`);

  // Add proprietary stubs from SILL France alternatives
  let addedProprietaryFromSillFrance = 0;
  for (const sillAlt of sillFranceAlternatives) {
    const mappedId = mapProductId(sillAlt.id);
    if (!productMap.has(mappedId)) {
      // Create stub product for the proprietary software being replaced
      const stubProduct: CatalogProduct = {
        '@type': 'SoftwareApplication',
        identifier: mappedId,
        name: sillAlt.name,
        description: `Proprietary software. See alternatives for government-approved open-source options.`,
        descriptionSource: {
          sourceName: 'generated',
          license: 'none',
        },
        manufacturer: 'unknown', // Placeholder - needs enrichment from Wikidata
        isOpenSource: false,
        dateModified: TODAY,
        sources: [{
          sourceName: 'sill-france-alternatives',
          sourceUrl: sillAlt.source.sourceUrl,
          fetchedAt: sillAlt.source.fetchedAt,
        }],
      };
      productMap.set(mappedId, stubProduct);
      addedProprietaryFromSillFrance++;
    }
  }
  console.log(`  - Added proprietary stubs from SILL France: ${addedProprietaryFromSillFrance}`);

  // === APPLY ENRICHMENTS (Wikidata + Homepage Meta + Web Search) ===
  console.log('\nApplying enrichments to stub products...');

  // Load Wikidata enrichments
  let wikidataEnrichments: WikidataEnrichment[] = [];
  if (fs.existsSync(WIKIDATA_ENRICHMENT)) {
    const data = JSON.parse(fs.readFileSync(WIKIDATA_ENRICHMENT, 'utf-8'));
    wikidataEnrichments = data.itemListElement || [];
    console.log(`  - Loaded ${wikidataEnrichments.length} Wikidata enrichments`);
  }

  // Load Homepage Meta enrichments
  let homepageMetaEnrichments: HomepageMetaEnrichment[] = [];
  if (fs.existsSync(HOMEPAGE_META_ENRICHMENT)) {
    const data = JSON.parse(fs.readFileSync(HOMEPAGE_META_ENRICHMENT, 'utf-8'));
    homepageMetaEnrichments = data.itemListElement || [];
    console.log(`  - Loaded ${homepageMetaEnrichments.length} Homepage Meta enrichments`);
  }

  // Load Web Search enrichments (fallback for products not in Wikidata)
  let webSearchEnrichments: WebSearchEnrichment[] = [];
  if (fs.existsSync(WEB_SEARCH_ENRICHMENT)) {
    const data = JSON.parse(fs.readFileSync(WEB_SEARCH_ENRICHMENT, 'utf-8'));
    webSearchEnrichments = data.itemListElement || [];
    console.log(`  - Loaded ${webSearchEnrichments.length} Web Search enrichments`);
  }

  // Build enrichment lookup maps
  const wikidataLookup = new Map<string, WikidataEnrichment>();
  for (const e of wikidataEnrichments) {
    wikidataLookup.set(e.identifier, e);
  }

  const homepageMetaLookup = new Map<string, HomepageMetaEnrichment>();
  for (const e of homepageMetaEnrichments) {
    homepageMetaLookup.set(e.identifier, e);
  }

  const webSearchLookup = new Map<string, WebSearchEnrichment>();
  for (const e of webSearchEnrichments) {
    webSearchLookup.set(e.identifier, e);
  }

  // Apply enrichments to products (priority: Wikidata > Homepage Meta > Web Search)
  let enrichedWithWikidata = 0;
  let enrichedWithHomepageMeta = 0;
  let enrichedWithWebSearch = 0;
  let enrichedUrl = 0;
  let enrichedDescription = 0;
  let enrichedImage = 0;

  for (const [identifier, product] of productMap) {
    const wikidata = wikidataLookup.get(identifier);
    const homepage = homepageMetaLookup.get(identifier);
    const webSearch = webSearchLookup.get(identifier);

    let wasEnriched = false;
    let enrichmentSource: 'wikidata' | 'homepage-meta' | 'web-search' | null = null;

    // Enrich URL (only if product doesn't have one)
    if (!product.url) {
      if (wikidata?.url) {
        product.url = wikidata.url;
        enrichedUrl++;
        wasEnriched = true;
        enrichmentSource = 'wikidata';
      } else if (homepage?.url) {
        product.url = homepage.url;
        enrichedUrl++;
        wasEnriched = true;
        enrichmentSource = 'homepage-meta';
      } else if (webSearch?.url) {
        product.url = webSearch.url;
        enrichedUrl++;
        wasEnriched = true;
        enrichmentSource = 'web-search';
      }
    }

    // Enrich image (from homepage-meta ogImage)
    if (!product.image && homepage?.ogImage) {
      product.image = homepage.ogImage;
      enrichedImage++;
      wasEnriched = true;
    }

    // Enrich description (only if product has placeholder/stub description)
    const isStubDescription = product.description?.startsWith('Proprietary software') ||
                              product.description?.startsWith('Non-EU product') ||
                              !product.description;

    if (isStubDescription) {
      if (wikidata?.description) {
        product.description = wikidata.description;
        product.descriptionSource = {
          sourceName: 'wikidata',
          sourceUrl: `https://www.wikidata.org/wiki/${wikidata.wikidataId}`,
          license: 'CC0',
          fetchedAt: wikidata.fetchedAt,
        };
        enrichedDescription++;
        wasEnriched = true;
        enrichmentSource = enrichmentSource || 'wikidata';
      } else if (homepage?.description || homepage?.ogDescription) {
        product.description = homepage.description || homepage.ogDescription || '';
        product.descriptionSource = {
          sourceName: 'homepage-meta',
          sourceUrl: homepage.url,
          license: 'verify',
          fetchedAt: homepage.fetchedAt,
        };
        enrichedDescription++;
        wasEnriched = true;
        enrichmentSource = enrichmentSource || 'homepage-meta';
      } else if (webSearch?.description) {
        product.description = webSearch.description;
        product.descriptionSource = {
          sourceName: 'web-search',
          sourceUrl: webSearch.url || '',
          license: 'verify',
          fetchedAt: webSearch.fetchedAt,
        };
        enrichedDescription++;
        wasEnriched = true;
        enrichmentSource = enrichmentSource || 'web-search';
      }
    }

    // Update isOpenSource from Wikidata
    if (wikidata?.isOpenSource === true) {
      product.isOpenSource = true;
    }

    // Add Wikidata as source
    if (wikidata && enrichmentSource === 'wikidata') {
      product.sources = product.sources || [];
      const hasWikidataSource = product.sources.some(s => s.sourceName === 'wikidata');
      if (!hasWikidataSource) {
        product.sources.push({
          sourceName: 'wikidata',
          sourceUrl: `https://www.wikidata.org/wiki/${wikidata.wikidataId}`,
          fetchedAt: wikidata.fetchedAt,
        });
        enrichedWithWikidata++;
      }
    }

    // Add homepage-meta as source
    if (homepage && enrichmentSource === 'homepage-meta') {
      product.sources = product.sources || [];
      const hasHomepageSource = product.sources.some(s => s.sourceName === 'homepage-meta');
      if (!hasHomepageSource) {
        product.sources.push({
          sourceName: 'homepage-meta',
          sourceUrl: homepage.url,
          fetchedAt: homepage.fetchedAt,
        });
        enrichedWithHomepageMeta++;
      }
    }

    // Add web-search as source
    if (webSearch && enrichmentSource === 'web-search') {
      product.sources = product.sources || [];
      const hasWebSearchSource = product.sources.some(s => s.sourceName === 'web-search');
      if (!hasWebSearchSource) {
        product.sources.push({
          sourceName: 'web-search',
          sourceUrl: webSearch.url || '',
          fetchedAt: webSearch.fetchedAt,
        });
        enrichedWithWebSearch++;
      }
    }
  }

  console.log(`  - Enriched with Wikidata: ${enrichedWithWikidata}`);
  console.log(`  - Enriched with Homepage Meta: ${enrichedWithHomepageMeta}`);
  console.log(`  - Enriched with Web Search: ${enrichedWithWebSearch}`);
  console.log(`  - URLs added: ${enrichedUrl}`);
  console.log(`  - Descriptions added: ${enrichedDescription}`);
  console.log(`  - Images added: ${enrichedImage}`);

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

  // Generate/update vendors from OpenAlternative products
  let generatedFromOpenAlternative = 0;
  for (const openAltProduct of openAlternativeProducts) {
    if (!openAltProduct.homepage) continue;

    const vendorId = extractVendorId(openAltProduct.homepage);
    const existing = vendorMap.get(vendorId);

    if (!existing) {
      // New vendor
      const vendor: CatalogVendor = {
        '@type': 'Organization',
        identifier: vendorId,
        name: generateVendorName(vendorId),
        addressCountry: 'XX', // OpenAlternative doesn't have country data
        url: generateVendorWebsite(vendorId, openAltProduct.homepage),
        _needs_review: true,
        dateModified: TODAY,
      };
      vendorMap.set(vendorId, vendor);
      generatedFromOpenAlternative++;
    }
  }
  console.log(`  - Generated new from OpenAlternative: ${generatedFromOpenAlternative}`);

  // Generate/update vendors from Wikidata manufacturer data
  let generatedFromWikidata = 0;
  for (const wikidata of wikidataEnrichments) {
    if (!wikidata.manufacturer) continue;

    const vendorId = wikidata.manufacturer.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const existing = vendorMap.get(vendorId);

    if (!existing) {
      const vendor: CatalogVendor = {
        '@type': 'Organization',
        identifier: vendorId,
        name: wikidata.manufacturer.name,
        addressCountry: wikidata.manufacturer.country || 'XX',
        url: wikidata.manufacturer.url || '',
        _needs_review: true,
        dateModified: TODAY,
      };
      vendorMap.set(vendorId, vendor);
      generatedFromWikidata++;
    } else if (existing._needs_review) {
      // Update existing vendor with better data from Wikidata
      if (wikidata.manufacturer.country && existing.addressCountry === 'XX') {
        existing.addressCountry = wikidata.manufacturer.country;
      }
      if (wikidata.manufacturer.url && !existing.url) {
        existing.url = wikidata.manufacturer.url;
      }
      existing.dateModified = TODAY;
    }
  }
  console.log(`  - Generated new from Wikidata: ${generatedFromWikidata}`);

  // === APPLY VENDOR ENRICHMENTS ===
  console.log('\nApplying vendor enrichments...');

  // Load Wikidata vendor enrichments
  let vendorEnrichments: VendorEnrichment[] = [];
  if (fs.existsSync(WIKIDATA_VENDOR_ENRICHMENT)) {
    const data = JSON.parse(fs.readFileSync(WIKIDATA_VENDOR_ENRICHMENT, 'utf-8'));
    vendorEnrichments = (data.itemListElement || []).filter((e: VendorEnrichment) => !e._notFound && e.country);
    console.log(`  - Loaded ${vendorEnrichments.length} Wikidata vendor enrichments`);
  }

  // Build vendor enrichment lookup
  const vendorEnrichmentLookup = new Map<string, VendorEnrichment>();
  for (const e of vendorEnrichments) {
    vendorEnrichmentLookup.set(e.identifier, e);
  }

  // Apply enrichments to vendors with XX country
  let enrichedFromWikidata = 0;
  let enrichedFromTLD = 0;
  let stillXX = 0;

  for (const [vendorId, vendor] of vendorMap) {
    if (vendor.addressCountry !== 'XX') {
      continue; // Already has country
    }

    // Try Wikidata enrichment first
    const enrichment = vendorEnrichmentLookup.get(vendorId);
    if (enrichment?.country) {
      vendor.addressCountry = enrichment.country;
      if (enrichment.url && !vendor.url) {
        vendor.url = enrichment.url;
      }
      vendor.dateModified = TODAY;
      enrichedFromWikidata++;
      continue;
    }

    // Fallback: Try TLD inference
    const tldCountry = inferCountryFromTLD(vendor.url);
    if (tldCountry) {
      vendor.addressCountry = tldCountry;
      vendor.dateModified = TODAY;
      enrichedFromTLD++;
      continue;
    }

    stillXX++;
  }

  console.log(`  - Enriched from Wikidata: ${enrichedFromWikidata}`);
  console.log(`  - Enriched from TLD: ${enrichedFromTLD}`);
  console.log(`  - Still XX: ${stillXX}`);

  // === BUILD ALTERNATIVES MAP ===
  console.log('\nBuilding alternatives catalog...');

  const alternativeMap = new Map<string, CatalogAlternative>();

  // First, add existing alternatives (deduplicate sources and apply canonical mapping)
  for (const alt of existingAlternatives) {
    // Map identifier to canonical
    const mappedId = mapProductId(alt.identifier);
    alt.identifier = mappedId;

    // Map isSimilarTo to canonical IDs
    alt.isSimilarTo = alt.isSimilarTo.map(mapProductId);

    // Deduplicate sources by sourceName
    const seenSources = new Set<string>();
    alt.sources = alt.sources.filter(s => {
      if (seenSources.has(s.sourceName)) return false;
      seenSources.add(s.sourceName);
      return true;
    });

    // Merge if canonical ID already exists
    const existing = alternativeMap.get(mappedId);
    if (existing) {
      const existingSet = new Set(existing.isSimilarTo);
      const newAlts = alt.isSimilarTo.filter(id => !existingSet.has(id));
      if (newAlts.length > 0) {
        existing.isSimilarTo = [...existing.isSimilarTo, ...newAlts];
      }
    } else {
      alternativeMap.set(mappedId, alt);
    }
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

  // Add OpenAlternative alternatives
  let addedOpenAlternativeAlts = 0;
  let mergedOpenAlternativeAlts = 0;
  for (const openAlt of openAlternativeAlternatives) {
    const mappedId = mapProductId(openAlt.id);
    const existing = alternativeMap.get(mappedId);

    if (existing) {
      // Merge alternatives
      const newAlts = openAlt.solutions.map(mapProductId).filter(alt => !existing.isSimilarTo.includes(alt));
      if (newAlts.length > 0) {
        existing.isSimilarTo = [...existing.isSimilarTo, ...newAlts];
        mergedOpenAlternativeAlts++;
      }
      // Add source if not present
      const hasSource = existing.sources.some(s => s.sourceName === 'openalternative');
      if (!hasSource) {
        existing.sources.push({
          sourceName: 'openalternative',
          sourceUrl: openAlt.source.sourceUrl,
          fetchedAt: openAlt.source.fetchedAt,
        });
      }
    } else {
      alternativeMap.set(mappedId, {
        identifier: mappedId,
        isSimilarTo: openAlt.solutions.map(mapProductId),
        sources: [{
          sourceName: 'openalternative',
          sourceUrl: openAlt.source.sourceUrl,
          fetchedAt: openAlt.source.fetchedAt,
        }],
        dateModified: TODAY,
      });
      addedOpenAlternativeAlts++;
    }
  }
  console.log(`  - Added from openalternative: ${addedOpenAlternativeAlts}`);
  console.log(`  - Merged from openalternative: ${mergedOpenAlternativeAlts}`);

  // Add similarTo relationships from OpenAlternative products
  // similarTo means "these open source tools are similar to this one"
  let addedSimilarToAlts = 0;
  let mergedSimilarToAlts = 0;
  for (const openAltProduct of openAlternativeProducts) {
    const similarTo = (openAltProduct as { similarTo?: string[] }).similarTo;
    if (!similarTo || similarTo.length === 0) continue;

    const mappedId = mapProductId(openAltProduct.id);
    const existing = alternativeMap.get(mappedId);

    if (existing) {
      // Merge similar alternatives
      const newAlts = similarTo.map(mapProductId).filter(alt => !existing.isSimilarTo.includes(alt));
      if (newAlts.length > 0) {
        existing.isSimilarTo = [...existing.isSimilarTo, ...newAlts];
        mergedSimilarToAlts++;
      }
    } else {
      alternativeMap.set(mappedId, {
        identifier: mappedId,
        isSimilarTo: similarTo.map(mapProductId),
        sources: [{
          sourceName: 'openalternative-similarTo',
          sourceUrl: `https://openalternative.co/${openAltProduct.id}`,
          fetchedAt: openAltProduct.sources[0]?.fetchedAt,
        }],
        dateModified: TODAY,
      });
      addedSimilarToAlts++;
    }
  }
  console.log(`  - Added similarTo relationships: ${addedSimilarToAlts}`);
  console.log(`  - Merged similarTo relationships: ${mergedSimilarToAlts}`);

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

  // Clean up products: filter out invalid links
  const finalProducts = Array.from(productMap.values())
    .map(p => {
      if (p.links) {
        p.links = p.links.filter(l => l.url && l.url.startsWith('http'));
        if (p.links.length === 0) delete p.links;
      }
      return p;
    })
    .sort((a, b) => a.identifier.localeCompare(b.identifier));
  const finalVendors = Array.from(vendorMap.values()).sort((a, b) => a.identifier.localeCompare(b.identifier));
  const finalAlternatives = Array.from(alternativeMap.values()).sort((a, b) => a.identifier.localeCompare(b.identifier));
  const finalCategories = Array.from(categoryMap.values()).sort((a, b) => a.termCode.localeCompare(b.termCode));

  fs.writeFileSync(OUTPUT_PRODUCTS, JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: 'Software Products',
    description: 'Catalog of open source and privacy-focused software products',
    numberOfItems: finalProducts.length,
    itemListElement: finalProducts,
  }, null, 2));
  console.log(`  ✓ software-products.json: ${finalProducts.length} products`);

  fs.writeFileSync(OUTPUT_VENDORS, JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: 'Software Vendors',
    description: 'Organizations that develop or maintain software products',
    numberOfItems: finalVendors.length,
    itemListElement: finalVendors,
  }, null, 2));
  console.log(`  ✓ software-vendors.json: ${finalVendors.length} vendors`);

  fs.writeFileSync(OUTPUT_ALTERNATIVES, JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: 'Software Alternatives',
    description: 'Mappings between proprietary software and open source alternatives',
    numberOfItems: finalAlternatives.length,
    itemListElement: finalAlternatives,
  }, null, 2));
  console.log(`  ✓ software-alternatives.json: ${finalAlternatives.length} alternatives`);

  fs.writeFileSync(OUTPUT_TAXONOMY_TECHNICAL, JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'DefinedTermSet',
    name: 'Technical Categories',
    description: 'Technical software categories for developers and IT operations',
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

    if (product.maturity) {
      enriched.maturity = product.maturity;
    }

    if (product.targetAudience && product.targetAudience.length > 0) {
      enriched.targetAudience = product.targetAudience;
    }

    if (product.tags && product.tags.length > 0) {
      enriched.tags = product.tags;
    }

    if (product.links && product.links.length > 0) {
      enriched.links = product.links;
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
    name: 'Software Products (Full)',
    description: 'Enriched catalog with vendor details and bidirectional alternatives',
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

  // === EXPORT BUILD STATISTICS ===
  // Calculate summary statistics for pipeline report
  const newProducts = addedFromEuroStack + addedFromSwitching + addedFromCNCF +
    addedFromCloudServiceMap + addedFromOpenAlternative + addedFromSillFrance;

  const mergedProducts = mergedFromSwitching + mergedFromCNCF +
    mergedFromCloudServiceMap + mergedFromOpenAlternative + mergedFromSillFrance;

  const stubsCreated = addedNonEu + addedNonEuSwitching +
    addedProprietaryFromOpenAlternative + addedProprietaryFromSillFrance;

  const vendorsGenerated = generatedVendors + generatedFromSwitching +
    generatedFromCNCF + generatedFromCloudServiceMap +
    generatedFromOpenAlternative + generatedFromWikidata;

  const buildStats = {
    timestamp: new Date().toISOString(),
    totalProducts: finalProducts.length,
    newProducts,
    mergedProducts,
    stubsCreated,
    vendorsGenerated,
    totalVendors: finalVendors.length,
    totalAlternatives: finalAlternatives.length,
    totalCategories: finalCategories.length,
  };

  // Write stats to file for pipeline to read
  const REPORTS_DIR = path.join(__dirname, '../../scraped/reports');
  if (!fs.existsSync(REPORTS_DIR)) {
    fs.mkdirSync(REPORTS_DIR, { recursive: true });
  }
  fs.writeFileSync(
    path.join(REPORTS_DIR, 'build-stats.json'),
    JSON.stringify(buildStats, null, 2)
  );
  console.log(`\n  ✓ Build stats saved to scraped/reports/build-stats.json`);

  // Update sources.json with per-source merge statistics
  const sourcesPath = path.join(CATALOG_DIR, 'sources.json');
  if (fs.existsSync(sourcesPath)) {
    try {
      const updater = new SourcesUpdater(sourcesPath);
      updater.loadSources();

      // Per-source merge stats
      const sourceStats: Record<string, { new: number; merged: number; stubs?: number }> = {
        'euro-stack': { new: addedFromEuroStack, merged: 0, stubs: addedNonEu },
        'switching-software': { new: addedFromSwitching, merged: mergedFromSwitching, stubs: addedNonEuSwitching },
        'cncf-landscape': { new: addedFromCNCF, merged: mergedFromCNCF },
        'cloud-service-map': { new: addedFromCloudServiceMap, merged: mergedFromCloudServiceMap },
        'openalternative': { new: addedFromOpenAlternative, merged: mergedFromOpenAlternative, stubs: addedProprietaryFromOpenAlternative },
        'sill-france': { new: addedFromSillFrance, merged: mergedFromSillFrance, stubs: addedProprietaryFromSillFrance },
      };

      for (const [sourceId, stats] of Object.entries(sourceStats)) {
        updater.setOperationSuccess(sourceId, 'merge', {
          productsNew: stats.new,
          productsMerged: stats.merged,
        });

        if (stats.stubs && stats.stubs > 0) {
          updater.setOperationSuccess(sourceId, 'referencedProducts', {
            created: stats.stubs,
            extracted: stats.stubs,
          });
        }
      }

      updater.saveSources();
      console.log(`  ✓ Updated sources.json with per-source merge statistics`);
    } catch (err) {
      console.warn(`  Warning: Could not update sources.json: ${err}`);
    }
  }
}

// Run
buildCatalog();
