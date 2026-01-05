/**
 * Export Stub Products for Enrichment
 *
 * Identifies products that ONLY come from *-alternatives sources.
 * These are products referenced in alternatives but never scraped as full products.
 *
 * Output: scraped/normalized/stub-products.json
 *
 * Usage: npx ts-node src/catalog/export-stubs.ts
 */

import * as fs from 'fs';
import * as path from 'path';

// === PATHS ===
const CATALOG_DIR = path.join(__dirname, '../../catalog');
const NORMALIZED_DIR = path.join(__dirname, '../../scraped/normalized');

const PRODUCTS_FILE = path.join(CATALOG_DIR, 'software-products.json');
const ALTERNATIVES_FILE = path.join(CATALOG_DIR, 'software-alternatives.json');
const OUTPUT_FILE = path.join(NORMALIZED_DIR, 'stub-products.json');

// Sources that indicate a product was created as a stub from alternatives data
const ALTERNATIVES_SOURCES = [
  'euro-stack-alternatives',
  'switching-software-alternatives',
  'openalternative-alternatives',
  'openalternative-similarTo',
];

// === TYPES ===

interface CatalogProduct {
  identifier: string;
  name: string;
  description: string;
  url?: string;
  manufacturer: string;
  isOpenSource: boolean;
  sources?: Array<{
    sourceName: string;
    sourceUrl?: string;
    fetchedAt?: string;
  }>;
}

interface CatalogAlternative {
  identifier: string;
  isSimilarTo: string[];
}

interface StubProduct {
  identifier: string;
  name: string;
  currentSources: string[];
  referencedBy: string[];
  hasUrl: boolean;
  hasDescription: boolean;
}

// === MAIN ===

function exportStubs(): void {
  console.log('Exporting stub products for enrichment...\n');

  // Load products
  const productsData = JSON.parse(fs.readFileSync(PRODUCTS_FILE, 'utf-8'));
  const products: CatalogProduct[] = productsData.itemListElement || [];
  console.log(`Loaded ${products.length} products from catalog`);

  // Load alternatives to find what references each stub
  const alternativesData = JSON.parse(fs.readFileSync(ALTERNATIVES_FILE, 'utf-8'));
  const alternatives: CatalogAlternative[] = alternativesData.itemListElement || [];
  console.log(`Loaded ${alternatives.length} alternatives from catalog`);

  // Build reverse lookup: product ID -> alternatives that reference it
  const referencedByMap = new Map<string, string[]>();
  for (const alt of alternatives) {
    for (const similarId of alt.isSimilarTo) {
      if (!referencedByMap.has(similarId)) {
        referencedByMap.set(similarId, []);
      }
      referencedByMap.get(similarId)!.push(alt.identifier);
    }
  }

  // Identify stub products (only from *-alternatives sources)
  const stubProducts: StubProduct[] = [];
  const sourceBreakdown: Record<string, number> = {};

  for (const product of products) {
    const sources = product.sources || [];
    const sourceNames = sources.map(s => s.sourceName);

    // Check if ALL sources are alternatives sources
    const isStub = sourceNames.length > 0 &&
      sourceNames.every(name => ALTERNATIVES_SOURCES.includes(name));

    if (isStub) {
      // Track source breakdown
      for (const name of sourceNames) {
        sourceBreakdown[name] = (sourceBreakdown[name] || 0) + 1;
      }

      stubProducts.push({
        identifier: product.identifier,
        name: product.name,
        currentSources: sourceNames,
        referencedBy: referencedByMap.get(product.identifier) || [],
        hasUrl: !!product.url,
        hasDescription: !!product.description && !product.description.startsWith('Proprietary software') && !product.description.startsWith('Non-EU product'),
      });
    }
  }

  // Sort by number of references (most referenced first)
  stubProducts.sort((a, b) => b.referencedBy.length - a.referencedBy.length);

  // Write output
  fs.writeFileSync(OUTPUT_FILE, JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: 'Stub Products',
    description: 'Products that need enrichment - only exist as stubs from alternatives data',
    generatedAt: new Date().toISOString(),
    numberOfItems: stubProducts.length,
    sourceBreakdown,
    itemListElement: stubProducts,
  }, null, 2));

  // Print summary
  console.log(`\n--- Summary ---`);
  console.log(`Total stub products: ${stubProducts.length}`);
  console.log(`\nSource breakdown:`);
  for (const [source, count] of Object.entries(sourceBreakdown).sort((a, b) => b[1] - a[1])) {
    console.log(`  - ${source}: ${count}`);
  }

  console.log(`\nHas existing URL: ${stubProducts.filter(s => s.hasUrl).length}`);
  console.log(`Has real description: ${stubProducts.filter(s => s.hasDescription).length}`);
  console.log(`\nTop 10 most referenced stubs:`);
  for (const stub of stubProducts.slice(0, 10)) {
    console.log(`  - ${stub.identifier}: ${stub.referencedBy.length} references`);
  }

  console.log(`\n✓ Written to: ${OUTPUT_FILE}`);
}

// Run
exportStubs();
