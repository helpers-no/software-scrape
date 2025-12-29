/**
 * Check for potential duplicate products across scrapers
 *
 * Detects products that might be the same but have different IDs.
 * Run after adding a new scraper or periodically to find duplicates.
 *
 * Usage: npx ts-node src/catalog/check-duplicates.ts
 */

import * as fs from 'fs';
import * as path from 'path';

const CATALOG_DIR = path.join(__dirname, '../../catalog');
const PRODUCTS_FILE = path.join(CATALOG_DIR, 'software-products.json');

interface Product {
  identifier: string;
  name: string;
  url?: string;
  sources?: Array<{ sourceName: string }>;
}

interface DuplicateGroup {
  products: Product[];
  reason: string;
}

// Common name variations to normalize
const NORMALIZE_PATTERNS: [RegExp, string][] = [
  [/^amazon-/i, 'aws-'],
  [/^aws-simple-storage-service/i, 'aws-s3'],
  [/^aws-elastic-compute-cloud/i, 'aws-ec2'],
  [/^amazon-relational-database-service/i, 'aws-rds'],
  [/^amazon-elastic-kubernetes-service/i, 'aws-eks'],
  [/^amazon-elastic-container-service/i, 'aws-ecs'],
  [/^google-cloud-/i, 'gcp-'],
  [/^azure-/i, 'azure-'],
  [/^microsoft-/i, 'ms-'],
  [/-database$/i, '-db'],
  [/-service$/i, ''],
  [/-platform$/i, ''],
];

function normalizeId(id: string): string {
  let normalized = id.toLowerCase();
  for (const [pattern, replacement] of NORMALIZE_PATTERNS) {
    normalized = normalized.replace(pattern, replacement);
  }
  return normalized;
}

function getSourceName(product: Product): string {
  if (!product.sources || product.sources.length === 0) return 'unknown';
  return product.sources[0].sourceName;
}

function findDuplicatesByNormalizedId(products: Product[]): DuplicateGroup[] {
  const groups = new Map<string, Product[]>();

  for (const product of products) {
    const normalized = normalizeId(product.identifier);
    const existing = groups.get(normalized) || [];
    existing.push(product);
    groups.set(normalized, existing);
  }

  const duplicates: DuplicateGroup[] = [];
  for (const [normalizedId, group] of groups) {
    if (group.length > 1) {
      // Check if they're actually different IDs
      const uniqueIds = new Set(group.map(p => p.identifier));
      if (uniqueIds.size > 1) {
        duplicates.push({
          products: group,
          reason: `Normalized to "${normalizedId}"`,
        });
      }
    }
  }

  return duplicates;
}

// Generic vendor URLs that should be skipped (too many services share them)
const GENERIC_VENDOR_URLS = [
  'aws.amazon.com',
  'azure.microsoft.com',
  'cloud.google.com',
  'console.cloud.google.com',
  'portal.azure.com',
];

function findDuplicatesByUrl(products: Product[]): DuplicateGroup[] {
  const groups = new Map<string, Product[]>();

  for (const product of products) {
    if (!product.url) continue;

    // Normalize URL (remove protocol, www, trailing slash)
    const normalized = product.url
      .toLowerCase()
      .replace(/^https?:\/\//, '')
      .replace(/^www\./, '')
      .replace(/\/$/, '');

    // Skip generic vendor URLs (too many false positives)
    if (GENERIC_VENDOR_URLS.includes(normalized)) continue;

    const existing = groups.get(normalized) || [];
    existing.push(product);
    groups.set(normalized, existing);
  }

  const duplicates: DuplicateGroup[] = [];
  for (const [url, group] of groups) {
    if (group.length > 1) {
      const uniqueIds = new Set(group.map(p => p.identifier));
      if (uniqueIds.size > 1) {
        duplicates.push({
          products: group,
          reason: `Same URL: ${url}`,
        });
      }
    }
  }

  return duplicates;
}

function findDuplicatesByName(products: Product[]): DuplicateGroup[] {
  const groups = new Map<string, Product[]>();

  for (const product of products) {
    // Normalize name for comparison
    const normalized = product.name
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '');

    const existing = groups.get(normalized) || [];
    existing.push(product);
    groups.set(normalized, existing);
  }

  const duplicates: DuplicateGroup[] = [];
  for (const [name, group] of groups) {
    if (group.length > 1) {
      const uniqueIds = new Set(group.map(p => p.identifier));
      if (uniqueIds.size > 1) {
        duplicates.push({
          products: group,
          reason: `Same normalized name`,
        });
      }
    }
  }

  return duplicates;
}

function printDuplicateGroup(group: DuplicateGroup, index: number): void {
  console.log(`\n${index}. ${group.reason}`);
  console.log('─'.repeat(50));

  for (const product of group.products) {
    const source = getSourceName(product);
    console.log(`   ${product.identifier}`);
    console.log(`      name: "${product.name}"`);
    console.log(`      source: ${source}`);
    if (product.url) {
      console.log(`      url: ${product.url}`);
    }
  }

  // Suggest which mapping file to update
  const sources = [...new Set(group.products.map(getSourceName))];
  if (sources.length > 1) {
    console.log(`\n   → Update mapping in one of:`);
    for (const source of sources) {
      if (source !== 'unknown') {
        console.log(`      src/scrapers/${source}/${source}-product-map.json`);
      }
    }
  }
}

function main(): void {
  console.log('Checking for potential duplicate products...\n');

  if (!fs.existsSync(PRODUCTS_FILE)) {
    console.error('Error: catalog/software-products.json not found');
    console.error('Run npm run catalog:build first');
    process.exit(1);
  }

  const data = JSON.parse(fs.readFileSync(PRODUCTS_FILE, 'utf-8'));
  const products: Product[] = data.itemListElement || [];

  console.log(`Total products in catalog: ${products.length}\n`);

  // Find duplicates using different methods
  const byNormalizedId = findDuplicatesByNormalizedId(products);
  const byUrl = findDuplicatesByUrl(products);
  const byName = findDuplicatesByName(products);

  // Combine and dedupe
  const allDuplicates = new Map<string, DuplicateGroup>();

  for (const group of [...byNormalizedId, ...byUrl, ...byName]) {
    const key = group.products.map(p => p.identifier).sort().join('|');
    if (!allDuplicates.has(key)) {
      allDuplicates.set(key, group);
    }
  }

  const duplicateGroups = Array.from(allDuplicates.values());

  if (duplicateGroups.length === 0) {
    console.log('No potential duplicates found.');
    return;
  }

  console.log(`Found ${duplicateGroups.length} potential duplicate groups:\n`);
  console.log('═'.repeat(60));

  let index = 1;
  for (const group of duplicateGroups) {
    printDuplicateGroup(group, index++);
  }

  console.log('\n' + '═'.repeat(60));
  console.log(`\nSummary: ${duplicateGroups.length} potential duplicate groups found`);
  console.log('\nTo fix duplicates:');
  console.log('1. Review each group above');
  console.log('2. Decide which ID should be canonical');
  console.log('3. Add mapping to the appropriate *-product-map.json file');
  console.log('4. Run: npm run catalog:build');
  console.log('5. Run: npm run catalog:check-duplicates (to verify)');
}

main();
