/**
 * Generate Missing Vendors
 *
 * Creates vendor entries for products that still don't have matching vendors.
 * This ensures all products have vendors (even if minimal with _needs_review = true).
 *
 * Usage: npx ts-node src/catalog/generate-vendors.ts
 */

import * as fs from 'fs';
import * as path from 'path';

// === PATHS ===
const CATALOG_DIR = path.join(__dirname, '../../catalog');
const PRODUCTS_FILE = path.join(CATALOG_DIR, 'software-products.json');
const VENDORS_FILE = path.join(CATALOG_DIR, 'software-vendors.json');

const TODAY = new Date().toISOString().split('T')[0];

// === TYPES ===

interface CatalogProduct {
  identifier: string;
  name: string;
  manufacturer: string;
  url?: string;
}

interface CatalogVendor {
  '@type': 'Organization';
  identifier: string;
  name: string;
  addressCountry: string;
  url: string;
  _needs_review?: boolean;
  dateModified: string;
}

// === UTILITY FUNCTIONS ===

/**
 * Convert identifier to display name
 * "dropbox-inc" → "Dropbox Inc"
 * "google" → "Google"
 */
function prettifyName(identifier: string): string {
  return identifier
    .split('-')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

// === MAIN ===

function generateVendors(): void {
  console.log('Generating missing vendors...\n');

  // Load products
  const productsData = JSON.parse(fs.readFileSync(PRODUCTS_FILE, 'utf-8'));
  const products: CatalogProduct[] = productsData.itemListElement || [];
  console.log(`Loaded ${products.length} products`);

  // Load existing vendors
  const vendorsData = JSON.parse(fs.readFileSync(VENDORS_FILE, 'utf-8'));
  const vendors: CatalogVendor[] = vendorsData.itemListElement || [];
  console.log(`Loaded ${vendors.length} existing vendors`);

  // Build vendor lookup
  const vendorMap = new Map<string, CatalogVendor>();
  for (const vendor of vendors) {
    vendorMap.set(vendor.identifier, vendor);
  }

  // Find products with missing vendors
  const missingVendorIds = new Set<string>();
  const productUrlByVendor = new Map<string, string>();

  for (const product of products) {
    const vendorId = product.manufacturer;
    if (!vendorMap.has(vendorId)) {
      missingVendorIds.add(vendorId);
      // Store product URL to use for vendor if available
      if (product.url && !productUrlByVendor.has(vendorId)) {
        productUrlByVendor.set(vendorId, product.url);
      }
    }
  }

  console.log(`\nProducts with missing vendors: ${missingVendorIds.size}`);

  if (missingVendorIds.size === 0) {
    console.log('✓ All products have vendors - nothing to generate');
    return;
  }

  // Generate new vendors
  let generated = 0;
  for (const vendorId of missingVendorIds) {
    const vendorUrl = productUrlByVendor.get(vendorId);
    const newVendor: CatalogVendor = {
      '@type': 'Organization',
      identifier: vendorId,
      name: prettifyName(vendorId),
      addressCountry: 'XX', // Unknown
      url: vendorUrl || '', // Empty string will be filtered out below
      _needs_review: true,
      dateModified: TODAY,
    };

    vendorMap.set(vendorId, newVendor);
    generated++;
  }

  console.log(`Generated ${generated} new vendors`);

  // Sort and write updated vendors (filter out empty URLs)
  const updatedVendors = Array.from(vendorMap.values())
    .map(v => {
      if (v.url === '') {
        const { url, ...rest } = v;
        return rest as CatalogVendor;
      }
      return v;
    })
    .sort((a, b) => a.identifier.localeCompare(b.identifier));

  const output = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: 'Software Vendors',
    description: 'Organizations that publish software products',
    numberOfItems: updatedVendors.length,
    itemListElement: updatedVendors,
  };

  fs.writeFileSync(VENDORS_FILE, JSON.stringify(output, null, 2));

  // Summary
  console.log(`\n--- Summary ---`);
  console.log(`Total vendors: ${updatedVendors.length}`);
  console.log(`  - Curated: ${updatedVendors.filter(v => !v._needs_review).length}`);
  console.log(`  - Needs review: ${updatedVendors.filter(v => v._needs_review).length}`);
  console.log(`  - New (just generated): ${generated}`);
  console.log(`\n✓ Written to: ${VENDORS_FILE}`);
}

// Run
generateVendors();
