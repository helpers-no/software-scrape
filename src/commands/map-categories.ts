/**
 * Interactive Category Mapping
 *
 * Interactively map unmapped source categories to canonical categories.
 *
 * Usage:
 *   npm run catalog:map-categories
 */

import * as fs from 'fs';
import * as path from 'path';
import * as readline from 'readline';

const CATALOG_DIR = path.join(__dirname, '../../catalog');
const NORMALIZED_DIR = path.join(__dirname, '../../scraped/normalized');
const CANONICAL_FILE = path.join(CATALOG_DIR, 'canonical-categories.json');
const UNMAPPED_FILE = path.join(NORMALIZED_DIR, 'unmapped-categories.json');
const REJECTED_FILE = path.join(CATALOG_DIR, 'category-rejected.json');
const PRODUCTS_FILE = path.join(CATALOG_DIR, 'software-products.json');

interface UnmappedCategory {
  category: string;
  source: string;
  productCount: number;
  exampleProducts: string[];
}

interface UnmappedCategoriesFile {
  generatedAt: string;
  summary: {
    totalUnmapped: number;
    bySource: Record<string, number>;
  };
  unmapped: UnmappedCategory[];
}

interface CanonicalCategory {
  name: string;
  mappings: Record<string, string[]>;
  aliases: string[];
}

interface CanonicalCategoriesFile {
  $schema: string;
  $comment: string;
  categories: Record<string, CanonicalCategory>;
}

interface RejectedEntry {
  category: string;
  source: string;
  rejectedAt: string;
  reason?: string;
}

interface RejectedRegistry {
  $comment: string;
  rejected: RejectedEntry[];
}

interface Product {
  identifier: string;
  name: string;
  description?: string;
}

interface ProductCatalog {
  itemListElement: Product[];
}

function loadUnmapped(): UnmappedCategory[] {
  if (!fs.existsSync(UNMAPPED_FILE)) {
    return [];
  }
  const data: UnmappedCategoriesFile = JSON.parse(fs.readFileSync(UNMAPPED_FILE, 'utf-8'));
  return data.unmapped;
}

function loadProducts(): Map<string, Product> {
  const productMap = new Map<string, Product>();
  if (!fs.existsSync(PRODUCTS_FILE)) {
    return productMap;
  }
  const data: ProductCatalog = JSON.parse(fs.readFileSync(PRODUCTS_FILE, 'utf-8'));
  for (const product of data.itemListElement || []) {
    productMap.set(product.identifier, product);
  }
  return productMap;
}

function loadCanonical(): CanonicalCategoriesFile {
  if (fs.existsSync(CANONICAL_FILE)) {
    return JSON.parse(fs.readFileSync(CANONICAL_FILE, 'utf-8'));
  }
  return {
    $schema: './schemas/canonical-categories.schema.json',
    $comment: 'Maps source category aliases to our taxonomies.',
    categories: {},
  };
}

function saveCanonical(data: CanonicalCategoriesFile): void {
  // Sort categories alphabetically
  const sorted: Record<string, CanonicalCategory> = {};
  for (const key of Object.keys(data.categories).sort()) {
    sorted[key] = data.categories[key];
  }
  data.categories = sorted;
  fs.writeFileSync(CANONICAL_FILE, JSON.stringify(data, null, 2) + '\n');
}

function loadRejected(): RejectedRegistry {
  if (fs.existsSync(REJECTED_FILE)) {
    return JSON.parse(fs.readFileSync(REJECTED_FILE, 'utf-8'));
  }
  return {
    $comment: 'Source categories that were reviewed and rejected (not valid categories).',
    rejected: [],
  };
}

function saveRejected(data: RejectedRegistry): void {
  fs.writeFileSync(REJECTED_FILE, JSON.stringify(data, null, 2) + '\n');
}

function isRejected(category: string, source: string, rejected: RejectedRegistry): boolean {
  return rejected.rejected.some(
    (r) => r.category === category && r.source === source
  );
}

function isAlreadyMapped(category: string, canonical: CanonicalCategoriesFile): boolean {
  // Check if category is a canonical key
  if (canonical.categories[category]) {
    return true;
  }
  // Check if category is an alias
  for (const entry of Object.values(canonical.categories)) {
    if (entry.aliases.includes(category)) {
      return true;
    }
  }
  return false;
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

async function askQuestionRaw(
  rl: readline.Interface,
  question: string
): Promise<string> {
  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      resolve(answer.trim());
    });
  });
}

function printUnmappedCategory(
  item: UnmappedCategory,
  index: number,
  total: number,
  productMap: Map<string, Product>
): void {
  const divider = '─'.repeat(70);
  console.log('\n' + divider);
  console.log(`  Unmapped ${index + 1}/${total}`);
  console.log(divider);

  console.log(`\n  Category: "${item.category}"`);
  console.log(`  Source:   ${item.source}`);
  console.log(`  Products: ${item.productCount}`);
  console.log(`\n  Example products:`);

  for (const productId of item.exampleProducts.slice(0, 5)) {
    const product = productMap.get(productId);
    if (product) {
      console.log(`    - ${product.name} (${productId})`);
      if (product.description) {
        console.log(`      ${truncate(product.description, 80)}`);
      }
    } else {
      console.log(`    - ${productId}`);
    }
  }
  console.log('');
}

function searchCanonical(
  query: string,
  canonical: CanonicalCategoriesFile
): Array<{ id: string; name: string; score: number }> {
  const results: Array<{ id: string; name: string; score: number }> = [];
  const queryLower = query.toLowerCase();
  const queryWords = queryLower.split(/[-_\s]+/);

  for (const [id, entry] of Object.entries(canonical.categories)) {
    let score = 0;

    // Exact match on ID or alias
    if (id === queryLower) score += 100;
    if (entry.aliases.some((a) => a.toLowerCase() === queryLower)) score += 90;

    // Partial match on ID
    if (id.includes(queryLower)) score += 50;

    // Partial match on name
    if (entry.name.toLowerCase().includes(queryLower)) score += 40;

    // Word matching
    for (const word of queryWords) {
      if (word.length < 3) continue;
      if (id.includes(word)) score += 10;
      if (entry.name.toLowerCase().includes(word)) score += 10;
      if (entry.aliases.some((a) => a.toLowerCase().includes(word))) score += 5;
    }

    if (score > 0) {
      results.push({ id, name: entry.name, score });
    }
  }

  // Sort by score descending
  results.sort((a, b) => b.score - a.score);
  return results.slice(0, 10);
}

function printCanonicalList(
  canonical: CanonicalCategoriesFile,
  filter?: string
): void {
  let entries = Object.entries(canonical.categories);

  if (filter) {
    const results = searchCanonical(filter, canonical);
    console.log(`\n  Matching "${filter}":\n`);
    for (let i = 0; i < results.length; i++) {
      console.log(`    ${(i + 1).toString().padStart(2)}. ${results[i].id} - "${results[i].name}"`);
    }
    if (results.length === 0) {
      console.log('    No matches found');
    }
  } else {
    console.log(`\n  All canonical categories (${entries.length}):\n`);
    entries = entries.sort((a, b) => a[0].localeCompare(b[0]));
    for (const [id, entry] of entries) {
      console.log(`    ${id} - "${entry.name}"`);
    }
  }
  console.log('');
}

async function main(): Promise<void> {
  console.log('\n  Interactive Category Mapping');
  console.log('  ────────────────────────────────────────────────────────────────');
  console.log('  This tool maps unmapped source categories to canonical categories.');
  console.log('  For each unmapped category, you can add it as an alias to an');
  console.log('  existing canonical category or create a new one.\n');

  // Load data
  const unmapped = loadUnmapped();
  const canonical = loadCanonical();
  const rejected = loadRejected();
  const productMap = loadProducts();

  console.log(`  Canonical categories: ${Object.keys(canonical.categories).length}`);
  console.log(`  Unmapped categories: ${unmapped.length}`);
  console.log(`  Products loaded: ${productMap.size}`);
  if (rejected.rejected.length > 0) {
    console.log(`  Previously rejected: ${rejected.rejected.length}`);
  }

  // Filter out already mapped and rejected
  const toProcess = unmapped.filter(
    (item) =>
      !isAlreadyMapped(item.category, canonical) &&
      !isRejected(item.category, item.source, rejected)
  );

  if (toProcess.length === 0) {
    console.log('\n  No unmapped categories to process!');
    return;
  }

  console.log(`  To process: ${toProcess.length}\n`);

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  let mapped = 0;
  let rejectedCount = 0;
  let skipped = 0;
  let modified = false;

  console.log('  Commands:');
  console.log('    <number>     - Add as alias to that canonical category');
  console.log('    s/search X   - Search for canonical category matching X');
  console.log('    l/list       - List all canonical categories');
  console.log('    n/new        - Create new canonical category');
  console.log('    r/reject     - Reject (not a valid category)');
  console.log('    skip         - Skip for later');
  console.log('    q/quit       - Save and exit');
  console.log('    ?/help       - Show help');

  for (let i = 0; i < toProcess.length; i++) {
    const item = toProcess[i];

    printUnmappedCategory(item, i, toProcess.length, productMap);

    // Show suggested matches
    const suggestions = searchCanonical(item.category, canonical);
    if (suggestions.length > 0) {
      console.log('  Suggested matches:');
      for (let j = 0; j < Math.min(5, suggestions.length); j++) {
        console.log(`    ${j + 1}. ${suggestions[j].id} - "${suggestions[j].name}"`);
      }
      console.log('');
    }

    let decided = false;
    let currentSuggestions = suggestions;

    while (!decided) {
      const answer = await askQuestion(rl, '  Action [1-5/s/l/n/r/skip/q/?]: ');

      // Number - select from suggestions
      const num = parseInt(answer, 10);
      if (!isNaN(num) && num >= 1 && num <= currentSuggestions.length) {
        const selected = currentSuggestions[num - 1];

        console.log(`\n  Will add "${item.category}" as alias to:`);
        console.log(`    canonical: "${selected.id}" ("${selected.name}")`);
        const confirm = await askQuestion(rl, '  Confirm? [y/n]: ');

        if (confirm === 'y' || confirm === 'yes') {
          canonical.categories[selected.id].aliases.push(item.category);
          console.log(`  --> Added alias to "${selected.id}"\n`);
          mapped++;
          modified = true;
          decided = true;
        } else {
          console.log('  --> Cancelled\n');
        }
      } else if (answer === 's' || answer.startsWith('search ')) {
        const query = answer === 's' ? item.category : answer.substring(7).trim();
        currentSuggestions = searchCanonical(query, canonical);
        printCanonicalList(canonical, query);
      } else if (answer === 'l' || answer === 'list') {
        printCanonicalList(canonical);
      } else if (answer === 'n' || answer === 'new') {
        console.log('\n  Create new canonical category:');
        const newId = await askQuestionRaw(rl, '    ID (lowercase-with-dashes): ');
        if (!newId) {
          console.log('  --> Cancelled\n');
          continue;
        }
        const newName = await askQuestionRaw(rl, `    Display name [${newId}]: `);

        console.log(`\n  Will create new category:`);
        console.log(`    ID: "${newId}"`);
        console.log(`    Name: "${newName || newId}"`);
        console.log(`    Alias: "${item.category}"`);
        const confirm = await askQuestion(rl, '  Confirm? [y/n]: ');

        if (confirm === 'y' || confirm === 'yes') {
          canonical.categories[newId] = {
            name: newName || newId,
            mappings: {
              technical: [newId],
            },
            aliases: [item.category],
          };
          console.log(`  --> Created "${newId}" with alias "${item.category}"\n`);
          mapped++;
          modified = true;
          decided = true;
        } else {
          console.log('  --> Cancelled\n');
        }
      } else if (answer === 'r' || answer === 'reject') {
        rejected.rejected.push({
          category: item.category,
          source: item.source,
          rejectedAt: new Date().toISOString(),
        });
        console.log('  --> Rejected (will not appear again)\n');
        rejectedCount++;
        modified = true;
        decided = true;
      } else if (answer === 'skip') {
        console.log('  --> Skipped for later\n');
        skipped++;
        decided = true;
      } else if (answer === 'q' || answer === 'quit') {
        console.log('\n  Saving and exiting...');
        decided = true;
        i = toProcess.length; // Exit outer loop
      } else if (answer === '?' || answer === 'help') {
        console.log('\n  Commands:');
        console.log('    <number>     - Add as alias to that canonical category');
        console.log('    s/search X   - Search for canonical category matching X');
        console.log('    l/list       - List all canonical categories');
        console.log('    n/new        - Create new canonical category');
        console.log('    r/reject     - Reject (not a valid category)');
        console.log('    skip         - Skip for later');
        console.log('    q/quit       - Save and exit');
        console.log('');
      } else {
        console.log('  Unknown command. Type ? for help.');
      }
    }
  }

  rl.close();

  // Save if modified
  if (modified) {
    saveCanonical(canonical);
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
  console.log(`  Mapped:   ${mapped}`);
  console.log(`  Rejected: ${rejectedCount}`);
  console.log(`  Skipped:  ${skipped}`);
  console.log(`  Total canonical categories: ${Object.keys(canonical.categories).length}`);
  console.log(`  Total rejected: ${rejected.rejected.length}`);
  console.log('');

  if (mapped > 0) {
    console.log('  Next steps:');
    console.log('  1. Review changes: git diff catalog/canonical-categories.json');
    console.log('  2. Rebuild catalog: npm run catalog:build');
    console.log('  3. Check gaps: npm run catalog:gaps');
    console.log('');
  }
}

main().catch((err) => {
  console.error('Error:', err.message);
  process.exit(1);
});
