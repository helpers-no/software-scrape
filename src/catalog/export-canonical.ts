/**
 * Export Canonical Products Registry
 *
 * ⚠️  WARNING: This script OVERWRITES canonical-products.json!
 *
 * This is a BOOTSTRAP tool for generating an initial canonical registry.
 * Only use this when:
 * - Setting up a new project
 * - You want to regenerate from scratch (losing manual edits)
 *
 * For incremental updates, use: npm run catalog:suggest-canonical
 *
 * Usage: npx ts-node src/catalog/export-canonical.ts
 */

import * as fs from 'fs';
import * as path from 'path';

const CATALOG_DIR = path.join(__dirname, '../../catalog');
const PRODUCTS_FILE = path.join(CATALOG_DIR, 'software-products.json');
const OUTPUT_FILE = path.join(CATALOG_DIR, 'canonical-products.json');

interface Product {
  identifier: string;
  name: string;
  url?: string;
  sources?: Array<{ sourceName: string }>;
}

interface CanonicalEntry {
  name: string;
  aliases: string[];
  note?: string;
}

// Patterns to normalize IDs for comparison
const NORMALIZE_PATTERNS: [RegExp, string][] = [
  [/^amazon-/i, 'aws-'],
  [/^aws-simple-storage-service/i, 'aws-s3'],
  [/^aws-elastic-compute-cloud/i, 'aws-ec2'],
  [/^amazon-relational-database-service/i, 'aws-rds'],
  [/^amazon-elastic-kubernetes-service/i, 'aws-eks'],
  [/^amazon-elastic-container-service/i, 'aws-ecs'],
  [/^google-cloud-/i, 'gcp-'],
  [/^microsoft-/i, 'ms-'],
  [/-database$/i, '-db'],
  [/-service$/i, ''],
  [/-platform$/i, ''],
];

// Known canonical IDs - these are preferred over aliases
const PREFERRED_CANONICALS: Record<string, string> = {
  // AWS services - prefer aws- prefix
  'amazon-appflow': 'aws-appflow',
  'amazon-cognito': 'aws-cognito',
  'amazon-connect': 'aws-connect',
  'amazon-eventbridge': 'aws-eventbridge',
  'amazon-ec2-instance-connect': 'aws-ec2-instance-connect',
  'amazon-identity': 'aws-identity',
  // Microsoft - prefer full name
  'ms-teams': 'microsoft-teams',
  'ms-office': 'microsoft-office',
  'ms-azure': 'azure',
  // Common abbreviations - prefer full name
  'pg': 'postgresql',
  'postgres': 'postgresql',
  'k8s': 'kubernetes',
  'tf': 'terraform',
};

function normalizeId(id: string): string {
  let normalized = id.toLowerCase();
  for (const [pattern, replacement] of NORMALIZE_PATTERNS) {
    normalized = normalized.replace(pattern, replacement);
  }
  return normalized;
}

function selectCanonicalId(products: Product[]): string {
  // Check if any product ID is a known preferred canonical
  for (const product of products) {
    const preferred = PREFERRED_CANONICALS[product.identifier];
    if (preferred) {
      // Check if the preferred ID exists in the group
      const hasPreferred = products.some(p => p.identifier === preferred);
      if (hasPreferred) {
        return preferred;
      }
    }
  }

  // Check if any product ID is the target of a preferred mapping
  for (const product of products) {
    const isPreferred = Object.values(PREFERRED_CANONICALS).includes(product.identifier);
    if (isPreferred) {
      return product.identifier;
    }
  }

  // Prefer IDs that appear in more sources
  const sourceCounts = products.map(p => ({
    id: p.identifier,
    count: p.sources?.length || 0,
  }));
  sourceCounts.sort((a, b) => b.count - a.count);
  if (sourceCounts[0].count > sourceCounts[1]?.count) {
    return sourceCounts[0].id;
  }

  // Prefer longer, more descriptive IDs
  const sorted = [...products].sort((a, b) => b.identifier.length - a.identifier.length);
  return sorted[0].identifier;
}

function findDuplicatesByNormalizedId(products: Product[]): Map<string, Product[]> {
  const groups = new Map<string, Product[]>();

  for (const product of products) {
    const normalized = normalizeId(product.identifier);
    const existing = groups.get(normalized) || [];
    existing.push(product);
    groups.set(normalized, existing);
  }

  // Filter to only groups with multiple unique IDs
  const duplicates = new Map<string, Product[]>();
  for (const [normalizedId, group] of groups) {
    const uniqueIds = new Set(group.map(p => p.identifier));
    if (uniqueIds.size > 1) {
      duplicates.set(normalizedId, group);
    }
  }

  return duplicates;
}

function main(): void {
  console.log('════════════════════════════════════════════════════════════');
  console.log('⚠️  WARNING: This will OVERWRITE canonical-products.json!');
  console.log('════════════════════════════════════════════════════════════');
  console.log('');
  console.log('This is a BOOTSTRAP tool. For incremental updates, use:');
  console.log('  npm run catalog:suggest-canonical');
  console.log('');

  if (fs.existsSync(OUTPUT_FILE)) {
    const existing = JSON.parse(fs.readFileSync(OUTPUT_FILE, 'utf-8'));
    const existingCount = Object.keys(existing.products || {}).length;
    console.error(`ERROR: ${OUTPUT_FILE} already exists!`);
    console.error(`       Contains ${existingCount} products.`);
    console.error('');
    console.error('To regenerate from scratch:');
    console.error('  1. Rename or delete the existing file first');
    console.error('  2. Run this command again');
    console.error('');
    console.error('For incremental updates (recommended):');
    console.error('  npm run catalog:suggest-canonical');
    process.exit(1);
  }

  if (!fs.existsSync(PRODUCTS_FILE)) {
    console.error('Error: catalog/software-products.json not found');
    console.error('Run npm run catalog:build first');
    process.exit(1);
  }

  const data = JSON.parse(fs.readFileSync(PRODUCTS_FILE, 'utf-8'));
  const products: Product[] = data.itemListElement || [];

  console.log(`Total products in catalog: ${products.length}\n`);

  // Find duplicates by normalized ID
  const duplicates = findDuplicatesByNormalizedId(products);

  console.log(`Found ${duplicates.size} duplicate groups\n`);

  // Build canonical registry
  const canonicalProducts: Record<string, CanonicalEntry> = {};

  for (const [normalizedId, group] of duplicates) {
    const canonicalId = selectCanonicalId(group);
    const aliases = group
      .map(p => p.identifier)
      .filter(id => id !== canonicalId);

    // Find the best name (from the canonical product)
    const canonicalProduct = group.find(p => p.identifier === canonicalId);
    const name = canonicalProduct?.name || canonicalId;

    canonicalProducts[canonicalId] = {
      name,
      aliases,
      note: `Normalized from: ${normalizedId}`,
    };

    console.log(`${canonicalId}:`);
    console.log(`  name: ${name}`);
    console.log(`  aliases: ${aliases.join(', ')}`);
    console.log('');
  }

  // Also add known preferred mappings that weren't found as duplicates
  for (const [alias, canonical] of Object.entries(PREFERRED_CANONICALS)) {
    if (!canonicalProducts[canonical]) {
      // Check if the canonical ID exists in the catalog
      const canonicalProduct = products.find(p => p.identifier === canonical);
      const aliasProduct = products.find(p => p.identifier === alias);

      if (canonicalProduct && aliasProduct) {
        canonicalProducts[canonical] = {
          name: canonicalProduct.name,
          aliases: [alias],
          note: 'Preferred naming convention',
        };
        console.log(`${canonical} (preferred):`);
        console.log(`  name: ${canonicalProduct.name}`);
        console.log(`  aliases: ${alias}`);
        console.log('');
      } else if (aliasProduct && !canonicalProduct) {
        // Alias exists but canonical doesn't - create canonical entry
        canonicalProducts[canonical] = {
          name: aliasProduct.name,
          aliases: [alias],
          note: 'Preferred naming convention (canonical ID not yet in catalog)',
        };
        console.log(`${canonical} (preferred, new):`);
        console.log(`  name: ${aliasProduct.name}`);
        console.log(`  aliases: ${alias}`);
        console.log('');
      }
    } else {
      // Add alias to existing entry if not already there
      if (!canonicalProducts[canonical].aliases.includes(alias)) {
        canonicalProducts[canonical].aliases.push(alias);
      }
    }
  }

  // Write output
  const output = {
    $schema: './schemas/canonical-products.schema.json',
    $comment: 'Canonical product IDs and their aliases. Generated by export-canonical.ts',
    products: canonicalProducts,
  };

  // Sort by canonical ID
  const sortedProducts: Record<string, CanonicalEntry> = {};
  for (const key of Object.keys(output.products).sort()) {
    sortedProducts[key] = output.products[key];
  }
  output.products = sortedProducts;

  fs.writeFileSync(OUTPUT_FILE, JSON.stringify(output, null, 2));

  console.log('─'.repeat(50));
  console.log(`\nWritten to: ${OUTPUT_FILE}`);
  console.log(`Total canonical products: ${Object.keys(canonicalProducts).length}`);
  console.log(`Total aliases: ${Object.values(canonicalProducts).reduce((sum, p) => sum + p.aliases.length, 0)}`);
  console.log('\nNext steps:');
  console.log('1. Review canonical-products.json');
  console.log('2. Adjust canonical IDs and aliases as needed');
  console.log('3. Run: npm run catalog:build');
  console.log('4. Run: npm run catalog:check-duplicates');
}

main();
