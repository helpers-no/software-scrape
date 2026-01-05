/**
 * Suggest Canonical Product Mappings
 *
 * Analyzes the catalog for NEW duplicate products that aren't yet
 * in canonical-products.json and suggests additions.
 *
 * Usage:
 *   npm run catalog:suggest-canonical          # Print suggestions
 *   npm run catalog:suggest-canonical -- --apply   # Apply to file
 *
 * This is safe to run - it only ADDS new entries, never removes or overwrites.
 */

import * as fs from 'fs';
import * as path from 'path';

const CATALOG_DIR = path.join(__dirname, '../../catalog');
const PRODUCTS_FILE = path.join(CATALOG_DIR, 'software-products.json');
const CANONICAL_FILE = path.join(CATALOG_DIR, 'canonical-products.json');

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

interface CanonicalRegistry {
  $schema: string;
  $comment: string;
  products: Record<string, CanonicalEntry>;
}

interface DuplicateGroup {
  products: Product[];
  reason: string;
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

// Generic vendor URLs that should be skipped
const GENERIC_VENDOR_URLS = [
  'aws.amazon.com',
  'azure.microsoft.com',
  'cloud.google.com',
  'console.cloud.google.com',
  'portal.azure.com',
];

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

function findDuplicatesByUrl(products: Product[]): DuplicateGroup[] {
  const groups = new Map<string, Product[]>();

  for (const product of products) {
    if (!product.url) continue;

    const normalized = product.url
      .toLowerCase()
      .replace(/^https?:\/\//, '')
      .replace(/^www\./, '')
      .replace(/\/$/, '');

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

function selectCanonicalId(products: Product[]): string {
  // Prefer longer, more descriptive IDs
  // Prefer IDs that appear in more sources
  const sourceCounts = products.map(p => ({
    id: p.identifier,
    count: p.sources?.length || 0,
    length: p.identifier.length,
  }));

  // Sort by source count (desc), then by length (desc)
  sourceCounts.sort((a, b) => {
    if (b.count !== a.count) return b.count - a.count;
    return b.length - a.length;
  });

  return sourceCounts[0].id;
}

function isAlreadyMapped(
  id: string,
  canonical: CanonicalRegistry
): boolean {
  // Check if ID is a canonical ID
  if (canonical.products[id]) return true;

  // Check if ID is an alias
  for (const entry of Object.values(canonical.products)) {
    if (entry.aliases.includes(id)) return true;
  }

  return false;
}

function main(): void {
  const applyFlag = process.argv.includes('--apply');

  console.log('Suggesting canonical product mappings...\n');

  if (!fs.existsSync(PRODUCTS_FILE)) {
    console.error('Error: catalog/software-products.json not found');
    console.error('Run npm run catalog:build first');
    process.exit(1);
  }

  // Load existing canonical registry
  let canonical: CanonicalRegistry = {
    $schema: './schemas/canonical-products.schema.json',
    $comment: 'Canonical product IDs and their aliases. Single source of truth for product ID mappings.',
    products: {},
  };

  if (fs.existsSync(CANONICAL_FILE)) {
    canonical = JSON.parse(fs.readFileSync(CANONICAL_FILE, 'utf-8'));
    console.log(`Existing canonical registry: ${Object.keys(canonical.products).length} products`);
  } else {
    console.log('No existing canonical registry found - will create new one');
  }

  // Load catalog
  const data = JSON.parse(fs.readFileSync(PRODUCTS_FILE, 'utf-8'));
  const products: Product[] = data.itemListElement || [];
  console.log(`Catalog products: ${products.length}\n`);

  // Find all duplicates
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

  // Filter to only NEW duplicates (not already in canonical registry)
  const newSuggestions: Array<{
    canonicalId: string;
    name: string;
    aliases: string[];
    reason: string;
  }> = [];

  for (const group of allDuplicates.values()) {
    const ids = group.products.map(p => p.identifier);

    // Check if ALL ids in this group are already mapped
    const unmappedIds = ids.filter(id => !isAlreadyMapped(id, canonical));

    if (unmappedIds.length === 0) {
      // All already mapped
      continue;
    }

    if (unmappedIds.length === ids.length) {
      // None are mapped - suggest new entry
      const canonicalId = selectCanonicalId(group.products);
      const canonicalProduct = group.products.find(p => p.identifier === canonicalId);
      const aliases = ids.filter(id => id !== canonicalId);

      newSuggestions.push({
        canonicalId,
        name: canonicalProduct?.name || canonicalId,
        aliases,
        reason: group.reason,
      });
    } else {
      // Some are mapped, some aren't - suggest adding aliases to existing entry
      // Find which canonical ID these should map to
      for (const id of ids) {
        if (canonical.products[id]) {
          // This is a canonical ID - add unmapped as aliases
          const newAliases = unmappedIds.filter(uid => uid !== id);
          if (newAliases.length > 0) {
            newSuggestions.push({
              canonicalId: id,
              name: canonical.products[id].name,
              aliases: newAliases,
              reason: `${group.reason} (extend existing)`,
            });
          }
          break;
        }
        // Check if it's an alias
        for (const [canId, entry] of Object.entries(canonical.products)) {
          if (entry.aliases.includes(id)) {
            const newAliases = unmappedIds.filter(uid => !entry.aliases.includes(uid));
            if (newAliases.length > 0) {
              newSuggestions.push({
                canonicalId: canId,
                name: entry.name,
                aliases: newAliases,
                reason: `${group.reason} (extend existing)`,
              });
            }
            break;
          }
        }
      }
    }
  }

  // Dedupe suggestions by canonical ID
  const suggestionsByCanonical = new Map<string, typeof newSuggestions[0]>();
  for (const suggestion of newSuggestions) {
    const existing = suggestionsByCanonical.get(suggestion.canonicalId);
    if (existing) {
      // Merge aliases
      for (const alias of suggestion.aliases) {
        if (!existing.aliases.includes(alias)) {
          existing.aliases.push(alias);
        }
      }
    } else {
      suggestionsByCanonical.set(suggestion.canonicalId, suggestion);
    }
  }

  const finalSuggestions = Array.from(suggestionsByCanonical.values());

  if (finalSuggestions.length === 0) {
    console.log('No new suggestions - canonical registry is up to date!');
    return;
  }

  console.log(`Found ${finalSuggestions.length} new suggestions:\n`);
  console.log('─'.repeat(60));

  // Build the JSON to add
  const toAdd: Record<string, CanonicalEntry> = {};

  for (const suggestion of finalSuggestions) {
    console.log(`\n${suggestion.canonicalId}:`);
    console.log(`  name: "${suggestion.name}"`);
    console.log(`  aliases: [${suggestion.aliases.map(a => `"${a}"`).join(', ')}]`);
    console.log(`  reason: ${suggestion.reason}`);

    // Check if extending existing or new
    if (canonical.products[suggestion.canonicalId]) {
      // Extend existing
      const existing = canonical.products[suggestion.canonicalId];
      toAdd[suggestion.canonicalId] = {
        name: existing.name,
        aliases: [...existing.aliases, ...suggestion.aliases],
        note: existing.note,
      };
    } else {
      // New entry
      toAdd[suggestion.canonicalId] = {
        name: suggestion.name,
        aliases: suggestion.aliases,
        note: 'Added by suggest-canonical',
      };
    }
  }

  console.log('\n' + '─'.repeat(60));

  if (applyFlag) {
    // Merge into canonical registry
    for (const [id, entry] of Object.entries(toAdd)) {
      canonical.products[id] = entry;
    }

    // Sort by canonical ID
    const sortedProducts: Record<string, CanonicalEntry> = {};
    for (const key of Object.keys(canonical.products).sort()) {
      sortedProducts[key] = canonical.products[key];
    }
    canonical.products = sortedProducts;

    fs.writeFileSync(CANONICAL_FILE, JSON.stringify(canonical, null, 2));

    console.log(`\n✓ Applied ${finalSuggestions.length} suggestions to ${CANONICAL_FILE}`);
    console.log('\nNext steps:');
    console.log('1. Review the changes: git diff catalog/canonical-products.json');
    console.log('2. Run: npm run catalog:build');
    console.log('3. Run: npm run catalog:check-duplicates');
  } else {
    console.log('\nTo apply these suggestions, run:');
    console.log('  npm run catalog:suggest-canonical -- --apply');
    console.log('\nOr manually copy the entries above to canonical-products.json');

    // Also output as JSON for easy copy-paste
    console.log('\n─'.repeat(60));
    console.log('JSON to add:\n');
    console.log(JSON.stringify(toAdd, null, 2));
  }
}

main();
