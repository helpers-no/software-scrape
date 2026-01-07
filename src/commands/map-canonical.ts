/**
 * Interactive Canonical Product Mapping
 *
 * Interactively review duplicate product suggestions and approve/reject them.
 *
 * Usage:
 *   npm run catalog:map-canonical
 */

import * as fs from 'fs';
import * as path from 'path';
import * as readline from 'readline';

const CATALOG_DIR = path.join(__dirname, '../../catalog');
const PRODUCTS_FILE = path.join(CATALOG_DIR, 'software-products.json');
const CANONICAL_FILE = path.join(CATALOG_DIR, 'canonical-products.json');
const REJECTED_FILE = path.join(CATALOG_DIR, 'canonical-rejected.json');

interface Product {
  identifier: string;
  name: string;
  url?: string;
  description?: string;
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

interface Suggestion {
  canonicalId: string;
  name: string;
  aliases: string[];
  reason: string;
  products: Product[];
}

interface RejectedEntry {
  ids: string[];
  reason: string;
  rejectedAt: string;
}

interface RejectedRegistry {
  $comment: string;
  rejected: RejectedEntry[];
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
      const uniqueIds = new Set(group.map((p) => p.identifier));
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
      const uniqueIds = new Set(group.map((p) => p.identifier));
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
    const normalized = product.name.toLowerCase().replace(/[^a-z0-9]/g, '');

    const existing = groups.get(normalized) || [];
    existing.push(product);
    groups.set(normalized, existing);
  }

  const duplicates: DuplicateGroup[] = [];
  for (const [, group] of groups) {
    if (group.length > 1) {
      const uniqueIds = new Set(group.map((p) => p.identifier));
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
  const sourceCounts = products.map((p) => ({
    id: p.identifier,
    count: p.sources?.length || 0,
    length: p.identifier.length,
  }));

  sourceCounts.sort((a, b) => {
    if (b.count !== a.count) return b.count - a.count;
    return b.length - a.length;
  });

  return sourceCounts[0].id;
}

function isAlreadyMapped(id: string, canonical: CanonicalRegistry): boolean {
  if (canonical.products[id]) return true;

  for (const entry of Object.values(canonical.products)) {
    if (entry.aliases.includes(id)) return true;
  }

  return false;
}

function isRejected(ids: string[], rejected: RejectedRegistry): boolean {
  const idSet = new Set(ids.sort());
  for (const entry of rejected.rejected) {
    const entrySet = new Set(entry.ids.sort());
    if (idSet.size === entrySet.size && [...idSet].every((id) => entrySet.has(id))) {
      return true;
    }
  }
  return false;
}

function loadRejected(): RejectedRegistry {
  if (fs.existsSync(REJECTED_FILE)) {
    return JSON.parse(fs.readFileSync(REJECTED_FILE, 'utf-8'));
  }
  return {
    $comment: 'Product pairs that were reviewed and rejected as not being duplicates.',
    rejected: [],
  };
}

function saveRejected(rejected: RejectedRegistry): void {
  fs.writeFileSync(REJECTED_FILE, JSON.stringify(rejected, null, 2) + '\n');
}

function findSuggestions(
  products: Product[],
  canonical: CanonicalRegistry,
  rejected: RejectedRegistry
): Suggestion[] {
  const byNormalizedId = findDuplicatesByNormalizedId(products);
  const byUrl = findDuplicatesByUrl(products);
  const byName = findDuplicatesByName(products);

  const allDuplicates = new Map<string, DuplicateGroup>();
  for (const group of [...byNormalizedId, ...byUrl, ...byName]) {
    const key = group.products
      .map((p) => p.identifier)
      .sort()
      .join('|');
    if (!allDuplicates.has(key)) {
      allDuplicates.set(key, group);
    }
  }

  const newSuggestions: Suggestion[] = [];

  for (const group of allDuplicates.values()) {
    const ids = group.products.map((p) => p.identifier);
    const unmappedIds = ids.filter((id) => !isAlreadyMapped(id, canonical));

    if (unmappedIds.length === 0) continue;

    if (unmappedIds.length === ids.length) {
      const canonicalId = selectCanonicalId(group.products);
      const canonicalProduct = group.products.find(
        (p) => p.identifier === canonicalId
      );
      const aliases = ids.filter((id) => id !== canonicalId);

      newSuggestions.push({
        canonicalId,
        name: canonicalProduct?.name || canonicalId,
        aliases,
        reason: group.reason,
        products: group.products,
      });
    } else {
      for (const id of ids) {
        if (canonical.products[id]) {
          const newAliases = unmappedIds.filter((uid) => uid !== id);
          if (newAliases.length > 0) {
            newSuggestions.push({
              canonicalId: id,
              name: canonical.products[id].name,
              aliases: newAliases,
              reason: `${group.reason} (extend existing)`,
              products: group.products,
            });
          }
          break;
        }
        for (const [canId, entry] of Object.entries(canonical.products)) {
          if (entry.aliases.includes(id)) {
            const newAliases = unmappedIds.filter(
              (uid) => !entry.aliases.includes(uid)
            );
            if (newAliases.length > 0) {
              newSuggestions.push({
                canonicalId: canId,
                name: entry.name,
                aliases: newAliases,
                reason: `${group.reason} (extend existing)`,
                products: group.products,
              });
            }
            break;
          }
        }
      }
    }
  }

  // Dedupe by canonical ID
  const suggestionsByCanonical = new Map<string, Suggestion>();
  for (const suggestion of newSuggestions) {
    const existing = suggestionsByCanonical.get(suggestion.canonicalId);
    if (existing) {
      for (const alias of suggestion.aliases) {
        if (!existing.aliases.includes(alias)) {
          existing.aliases.push(alias);
        }
      }
    } else {
      suggestionsByCanonical.set(suggestion.canonicalId, suggestion);
    }
  }

  // Filter out rejected suggestions
  const filtered = Array.from(suggestionsByCanonical.values()).filter(
    (suggestion) => {
      const ids = suggestion.products.map((p) => p.identifier);
      return !isRejected(ids, rejected);
    }
  );

  return filtered;
}

function getSourceNames(product: Product): string {
  if (!product.sources || product.sources.length === 0) return 'unknown';
  return product.sources.map((s) => s.sourceName).join(', ');
}

function truncate(str: string, maxLen: number): string {
  if (str.length <= maxLen) return str;
  return str.substring(0, maxLen - 3) + '...';
}

async function askQuestion(
  rl: readline.Interface,
  question: string
): Promise<string> {
  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      resolve(answer.trim().toLowerCase());
    });
  });
}

function printSuggestion(
  suggestion: Suggestion,
  index: number,
  total: number,
  canonical: CanonicalRegistry
): void {
  const divider = '─'.repeat(70);
  console.log('\n' + divider);
  console.log(`  Suggestion ${index + 1}/${total}: ${suggestion.reason}`);
  console.log(divider);

  // Check if this extends an existing entry or creates a new one
  const isExtending = !!canonical.products[suggestion.canonicalId];
  if (isExtending) {
    console.log('\n  ** EXTENDING EXISTING canonical entry **');
    const existing = canonical.products[suggestion.canonicalId];
    console.log(`     Current aliases: [${existing.aliases.map((a) => `"${a}"`).join(', ')}]`);
  } else {
    console.log('\n  ** NEW - none of these products are in canonical registry yet **');
  }

  console.log('\n  Products involved:\n');

  for (let i = 0; i < suggestion.products.length; i++) {
    const p = suggestion.products[i];
    const isCanonical = p.identifier === suggestion.canonicalId;
    const marker = isCanonical ? ' [CANONICAL]' : ' [alias]';
    const num = i + 1;

    console.log(`  ${num}. ${p.identifier}${marker}`);
    console.log(`     Name: ${p.name}`);
    if (p.url) console.log(`     URL: ${truncate(p.url, 65)}`);
    if (p.description) console.log(`     Desc: ${truncate(p.description, 120)}`);
    console.log(`     Sources: ${getSourceNames(p)}`);
    console.log('');
  }

  console.log(`  Proposed mapping:`);
  console.log(`    canonical: "${suggestion.canonicalId}"`);
  console.log(`    aliases:   [${suggestion.aliases.map((a) => `"${a}"`).join(', ')}]`);
  console.log('');
}

async function main(): Promise<void> {
  console.log('\n  Interactive Canonical Product Mapping');
  console.log('  ────────────────────────────────────────────────────────────────');
  console.log('  This tool finds DUPLICATE products that are not yet mapped in');
  console.log('  canonical-products.json. For each duplicate group, you decide');
  console.log('  whether to merge them (and which ID becomes canonical).\n');

  if (!fs.existsSync(PRODUCTS_FILE)) {
    console.error('Error: catalog/software-products.json not found');
    console.error('Run npm run catalog:build first');
    process.exit(1);
  }

  // Load existing canonical registry
  let canonical: CanonicalRegistry = {
    $schema: './schemas/canonical-products.schema.json',
    $comment:
      'Canonical product IDs and their aliases. Single source of truth for product ID mappings.',
    products: {},
  };

  if (fs.existsSync(CANONICAL_FILE)) {
    canonical = JSON.parse(fs.readFileSync(CANONICAL_FILE, 'utf-8'));
    console.log(
      `  Existing canonical registry: ${Object.keys(canonical.products).length} products`
    );
  } else {
    console.log('  No existing canonical registry - will create new one');
  }

  // Load rejected registry
  const rejected = loadRejected();
  if (rejected.rejected.length > 0) {
    console.log(`  Previously rejected: ${rejected.rejected.length} pairs`);
  }

  // Load catalog
  const data = JSON.parse(fs.readFileSync(PRODUCTS_FILE, 'utf-8'));
  const products: Product[] = data.itemListElement || [];
  console.log(`  Catalog products: ${products.length}`);

  // Find suggestions
  const suggestions = findSuggestions(products, canonical, rejected);

  if (suggestions.length === 0) {
    console.log('\n  No new suggestions - canonical registry is up to date!');
    return;
  }

  console.log(`  Found ${suggestions.length} new suggestions to review\n`);

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  let approved = 0;
  let rejectedCount = 0;
  let skipped = 0;
  let modified = false;

  console.log('  Commands:');
  console.log('    y/yes    - Approve this mapping as shown');
  console.log('    r/reject - Reject (not duplicates)');
  console.log('    s/skip   - Skip for later');
  console.log('    swap     - Show options, then type number');
  console.log('    1, 2...  - Approve with product N as canonical');
  console.log('    q/quit   - Save and exit');
  console.log('    ?/help   - Show help');

  for (let i = 0; i < suggestions.length; i++) {
    const suggestion = suggestions[i];

    printSuggestion(suggestion, i, suggestions.length, canonical);

    let decided = false;
    while (!decided) {
      const answer = await askQuestion(rl, '  Action [y/r/s/swap N/q/?]: ');

      if (answer === 'y' || answer === 'yes') {
        // Show confirmation
        console.log(`\n  Will create mapping:`);
        console.log(`    canonical: "${suggestion.canonicalId}" ("${suggestion.name}")`);
        console.log(`    aliases:   [${suggestion.aliases.map((a) => `"${a}"`).join(', ')}]`);
        const confirm = await askQuestion(rl, '  Confirm? [y/n]: ');
        if (confirm === 'y' || confirm === 'yes') {
          if (canonical.products[suggestion.canonicalId]) {
            const existing = canonical.products[suggestion.canonicalId];
            for (const alias of suggestion.aliases) {
              if (!existing.aliases.includes(alias)) {
                existing.aliases.push(alias);
              }
            }
          } else {
            canonical.products[suggestion.canonicalId] = {
              name: suggestion.name,
              aliases: suggestion.aliases,
            };
          }
          console.log(`  --> Approved: ${suggestion.canonicalId}\n`);
          approved++;
          modified = true;
          decided = true;
        } else {
          console.log('  --> Cancelled\n');
        }
      } else if (answer === 'r' || answer === 'reject') {
        // Add to rejected list
        const ids = suggestion.products.map((p) => p.identifier);
        rejected.rejected.push({
          ids,
          reason: suggestion.reason,
          rejectedAt: new Date().toISOString(),
        });
        console.log('  --> Rejected (will not appear again)\n');
        rejectedCount++;
        modified = true;
        decided = true;
      } else if (answer === 's' || answer === 'skip') {
        console.log('  --> Skipped for later\n');
        skipped++;
        decided = true;
      } else if (answer === 'swap' || answer.startsWith('swap ')) {
        const numStr = answer === 'swap' ? '' : answer.substring(5).trim();
        if (numStr === '') {
          console.log(`  Which product should be canonical? (1-${suggestion.products.length})`);
          for (let j = 0; j < suggestion.products.length; j++) {
            console.log(`    ${j + 1}. ${suggestion.products[j].identifier} - "${suggestion.products[j].name}"`);
          }
          continue;
        }
        const num = parseInt(numStr, 10);
        if (isNaN(num) || num < 1 || num > suggestion.products.length) {
          console.log(
            `  Invalid number. Choose 1-${suggestion.products.length}`
          );
        } else {
          const newCanonical = suggestion.products[num - 1];
          const newAliases = suggestion.products
            .filter((p) => p.identifier !== newCanonical.identifier)
            .map((p) => p.identifier);

          // Show confirmation
          console.log(`\n  Will create mapping:`);
          console.log(`    canonical: "${newCanonical.identifier}" ("${newCanonical.name}")`);
          console.log(`    aliases:   [${newAliases.map((a) => `"${a}"`).join(', ')}]`);
          const confirm = await askQuestion(rl, '  Confirm? [y/n]: ');
          if (confirm === 'y' || confirm === 'yes') {
            if (canonical.products[newCanonical.identifier]) {
              const existing = canonical.products[newCanonical.identifier];
              for (const alias of newAliases) {
                if (!existing.aliases.includes(alias)) {
                  existing.aliases.push(alias);
                }
              }
            } else {
              canonical.products[newCanonical.identifier] = {
                name: newCanonical.name,
                aliases: newAliases,
              };
            }
            console.log(`  --> Approved: "${newCanonical.identifier}"\n`);
            approved++;
            modified = true;
            decided = true;
          } else {
            console.log('  --> Cancelled\n');
          }
        }
      } else if (answer === 'q' || answer === 'quit') {
        console.log('\n  Saving and exiting...');
        decided = true;
        i = suggestions.length; // Exit outer loop
      } else if (answer === '?' || answer === 'help') {
        console.log('\n  Commands:');
        console.log('    y/yes    - Approve this mapping as shown');
        console.log('    r/reject - Reject (not duplicates)');
        console.log('    s/skip   - Skip for later review');
        console.log('    swap     - Show options, then type number');
        console.log('    swap N   - Use product N as canonical');
        console.log('    1, 2...  - Shortcut: approve with product N as canonical');
        console.log('    q/quit   - Save changes and exit');
        console.log('');
      } else {
        // Check if it's just a number (shortcut for swap N + approve)
        const num = parseInt(answer, 10);
        if (!isNaN(num) && num >= 1 && num <= suggestion.products.length) {
          const newCanonical = suggestion.products[num - 1];
          const newAliases = suggestion.products
            .filter((p) => p.identifier !== newCanonical.identifier)
            .map((p) => p.identifier);

          // Show confirmation
          console.log(`\n  Will create mapping:`);
          console.log(`    canonical: "${newCanonical.identifier}" ("${newCanonical.name}")`);
          console.log(`    aliases:   [${newAliases.map((a) => `"${a}"`).join(', ')}]`);
          const confirm = await askQuestion(rl, '  Confirm? [y/n]: ');
          if (confirm === 'y' || confirm === 'yes') {
            if (canonical.products[newCanonical.identifier]) {
              const existing = canonical.products[newCanonical.identifier];
              for (const alias of newAliases) {
                if (!existing.aliases.includes(alias)) {
                  existing.aliases.push(alias);
                }
              }
            } else {
              canonical.products[newCanonical.identifier] = {
                name: newCanonical.name,
                aliases: newAliases,
              };
            }
            console.log(`  --> Approved: "${newCanonical.identifier}"\n`);
            approved++;
            modified = true;
            decided = true;
          } else {
            console.log('  --> Cancelled\n');
          }
        } else {
          console.log('  Unknown command. Type ? for help.');
        }
      }
    }
  }

  rl.close();

  // Save if modified
  if (modified) {
    // Save canonical registry
    const sortedProducts: Record<string, CanonicalEntry> = {};
    for (const key of Object.keys(canonical.products).sort()) {
      sortedProducts[key] = canonical.products[key];
    }
    canonical.products = sortedProducts;
    fs.writeFileSync(CANONICAL_FILE, JSON.stringify(canonical, null, 2) + '\n');

    // Save rejected registry
    saveRejected(rejected);

    console.log(`\n  Saved to ${CANONICAL_FILE}`);
    if (rejectedCount > 0) {
      console.log(`  Saved ${rejectedCount} rejections to ${REJECTED_FILE}`);
    }
  }

  // Summary
  const divider = '═'.repeat(70);
  console.log('\n' + divider);
  console.log('  Summary');
  console.log(divider);
  console.log(`  Approved: ${approved}`);
  console.log(`  Rejected: ${rejectedCount}`);
  console.log(`  Skipped:  ${skipped}`);
  console.log(`  Total:    ${Object.keys(canonical.products).length} canonical products`);
  console.log(`  Total rejected pairs: ${rejected.rejected.length}`);
  console.log('');

  if (approved > 0) {
    console.log('  Next steps:');
    console.log('  1. Review changes: git diff catalog/canonical-products.json');
    console.log('  2. Rebuild catalog: npm run catalog:build');
    console.log('  3. Check duplicates: npm run catalog:check-duplicates');
    console.log('');
  }
}

main().catch((err) => {
  console.error('Error:', err.message);
  process.exit(1);
});
