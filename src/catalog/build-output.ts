/**
 * Build Output - Generate publishing-ready output files
 *
 * Reads from: catalog/*.json (software-products, vendors, alternatives)
 * Writes to: output/software-products-full.json
 *
 * This script creates the enriched Schema.org aligned output with:
 * - Embedded vendor information
 * - Bidirectional alternatives (isSimilarTo, isAlternativeFor)
 * - Source count (popularity signal)
 *
 * Usage: npm run catalog:output
 */

import * as fs from 'fs';
import * as path from 'path';

// === PATHS ===
const CATALOG_DIR = path.join(__dirname, '../../catalog');
const OUTPUT_DIR = path.join(__dirname, '../../output');

// Input files
const PRODUCTS_FILE = path.join(CATALOG_DIR, 'software-products.json');
const VENDORS_FILE = path.join(CATALOG_DIR, 'software-vendors.json');
const ALTERNATIVES_FILE = path.join(CATALOG_DIR, 'software-alternatives.json');

// Output file
const OUTPUT_PRODUCTS_FULL = path.join(OUTPUT_DIR, 'software-products-full.json');

// === TYPES ===

interface CatalogProduct {
  '@type'?: 'SoftwareApplication';
  identifier: string;
  name: string;
  description: string;
  descriptionSource?: {
    sourceName: string;
    sourceUrl?: string;
    license?: string;
    fetchedAt?: string;
  };
  url?: string;
  manufacturer: string;
  applicationCategory?: {
    technical?: string[];
    business?: string[];
    platforms?: string[];
  };
  isOpenSource: boolean;
  selfHostable?: boolean;
  maturity?: {
    level: 1 | 2 | 3;
    source?: {
      name: string;
      level?: string;
      date?: string;
    };
  };
  targetAudience?: string[];
  tags?: string[];
  links?: Array<{
    type: string;
    url: string;
    label?: string;
  }>;
  dataPortability?: 'none' | 'partial' | 'full';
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
  dateModified: string;
}

interface CatalogVendor {
  '@type'?: 'Organization';
  identifier: string;
  name: string;
  addressCountry: string;
  url: string;
  description?: string;
  _needs_review?: boolean;
  dateModified: string;
}

interface CatalogAlternative {
  identifier: string;
  isSimilarTo: string[];
  sources: Array<{
    sourceName: string;
    sourceUrl?: string;
    fetchedAt?: string;
  }>;
  dateModified: string;
}

interface EnrichedProduct {
  '@type': 'SoftwareApplication';
  identifier: string;
  name: string;
  description: string;
  descriptionSource?: {
    sourceName: string;
    sourceUrl?: string;
    license?: string;
    fetchedAt?: string;
  };
  url?: string;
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
  targetAudience?: string[];
  tags?: string[];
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
  isSimilarTo?: string[];
  isAlternativeFor?: string[];
  repository?: {
    url: string;
    stars?: number;
  };
  sourceCount: number;
  sources?: Array<{
    sourceName: string;
    sourceUrl?: string;
    fetchedAt?: string;
  }>;
  dateModified: string;
}

// === MAIN ===

function buildOutput(): void {
  console.log('Building enriched output (Schema.org aligned)...\n');

  // Check input files exist
  if (!fs.existsSync(PRODUCTS_FILE)) {
    console.error('Error: catalog/software-products.json not found');
    console.error('Run npm run catalog:build first');
    process.exit(1);
  }

  // Load catalog files
  console.log('Loading catalog files...');

  const productsData = JSON.parse(fs.readFileSync(PRODUCTS_FILE, 'utf-8'));
  const products: CatalogProduct[] = productsData.itemListElement || [];
  console.log(`  - Products: ${products.length}`);

  let vendors: CatalogVendor[] = [];
  if (fs.existsSync(VENDORS_FILE)) {
    const vendorsData = JSON.parse(fs.readFileSync(VENDORS_FILE, 'utf-8'));
    vendors = vendorsData.itemListElement || [];
    console.log(`  - Vendors: ${vendors.length}`);
  }

  let alternatives: CatalogAlternative[] = [];
  if (fs.existsSync(ALTERNATIVES_FILE)) {
    const alternativesData = JSON.parse(fs.readFileSync(ALTERNATIVES_FILE, 'utf-8'));
    alternatives = alternativesData.itemListElement || [];
    console.log(`  - Alternatives: ${alternatives.length}`);
  }

  // Build lookup maps
  console.log('\nBuilding lookup maps...');

  const vendorLookup = new Map<string, CatalogVendor>();
  for (const vendor of vendors) {
    vendorLookup.set(vendor.identifier, vendor);
  }

  // Build bidirectional alternatives lookup
  // isSimilarTo: products that this product can replace
  // isAlternativeFor: products that list this as alternative
  const isSimilarToMap = new Map<string, Set<string>>();
  const isAlternativeForMap = new Map<string, Set<string>>();

  for (const alt of alternatives) {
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

  console.log(`  - Products with isSimilarTo (can replace): ${isSimilarToMap.size}`);
  console.log(`  - Products with isAlternativeFor (has alternatives): ${isAlternativeForMap.size}`);

  // Build enriched products
  console.log('\nBuilding enriched products...');

  const enrichedProducts: EnrichedProduct[] = products.map(product => {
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

  // Ensure output directory exists
  if (!fs.existsSync(OUTPUT_DIR)) {
    fs.mkdirSync(OUTPUT_DIR, { recursive: true });
    console.log(`  Created output directory: ${OUTPUT_DIR}`);
  }

  // Write output
  fs.writeFileSync(OUTPUT_PRODUCTS_FULL, JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: 'Software Products (Full)',
    description: 'Enriched catalog with vendor details and bidirectional alternatives',
    numberOfItems: enrichedProducts.length,
    itemListElement: enrichedProducts,
  }, null, 2));

  // Summary
  console.log('\n--- Summary ---');
  console.log(`Output: ${OUTPUT_PRODUCTS_FULL}`);
  console.log(`Products: ${enrichedProducts.length}`);
  console.log(`  - Open source: ${enrichedProducts.filter(p => p.isOpenSource).length}`);
  console.log(`  - With repository: ${enrichedProducts.filter(p => p.repository).length}`);
  console.log(`  - With isSimilarTo: ${enrichedProducts.filter(p => p.isSimilarTo).length}`);
  console.log(`  - With isAlternativeFor: ${enrichedProducts.filter(p => p.isAlternativeFor).length}`);

  // Source count distribution
  const sourceCountDist = new Map<number, number>();
  for (const p of enrichedProducts) {
    const count = p.sourceCount;
    sourceCountDist.set(count, (sourceCountDist.get(count) || 0) + 1);
  }
  console.log('\nSource count distribution (popularity):');
  const sortedCounts = Array.from(sourceCountDist.entries()).sort((a, b) => b[0] - a[0]);
  for (const [count, numProducts] of sortedCounts) {
    console.log(`  - ${count} source${count !== 1 ? 's' : ''}: ${numProducts} products`);
  }
}

// Run
buildOutput();
