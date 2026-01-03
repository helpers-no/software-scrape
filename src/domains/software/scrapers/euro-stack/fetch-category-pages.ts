// Fetch all category pages
// Usage: yarn ts-node-dev --transpile-only src/scrapers/euro-stack/fetch-category-pages.ts

import * as fs from 'fs';
import * as path from 'path';
import { fetchWithRetry } from '../../../../lib';
import { EuroStackCategory } from './types';

const RAW_DIR = path.join(__dirname, '../../../../../scraped/raw/euro-stack');
const CATEGORIES_DIR = path.join(RAW_DIR, 'categories');
const RATE_LIMIT_MS = 1000; // 1 second between requests

async function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function fetchCategoryPages(): Promise<void> {
  // Load categories from Phase 1
  const categoriesPath = path.join(RAW_DIR, 'categories.json');
  const categories: EuroStackCategory[] = JSON.parse(fs.readFileSync(categoriesPath, 'utf-8'));

  // Ensure output directory exists
  if (!fs.existsSync(CATEGORIES_DIR)) {
    fs.mkdirSync(CATEGORIES_DIR, { recursive: true });
  }

  console.log(`Fetching ${categories.length} category pages...`);
  console.log(`Rate limit: ${RATE_LIMIT_MS}ms between requests\n`);

  let fetched = 0;
  let skipped = 0;
  let errors = 0;

  for (const category of categories) {
    const outputPath = path.join(CATEGORIES_DIR, `${category.slug}.html`);

    // Skip if already fetched
    if (fs.existsSync(outputPath)) {
      skipped++;
      continue;
    }

    const url = `https://euro-stack.com/categories/${category.slug}`;

    try {
      console.log(`[${fetched + skipped + errors + 1}/${categories.length}] Fetching ${category.slug}...`);
      const html = await fetchWithRetry(url);
      fs.writeFileSync(outputPath, html);
      fetched++;

      // Rate limiting
      await sleep(RATE_LIMIT_MS);
    } catch (err) {
      console.error(`  ERROR: Failed to fetch ${url}: ${err}`);
      errors++;
    }
  }

  console.log(`\nDone!`);
  console.log(`  Fetched: ${fetched}`);
  console.log(`  Skipped (cached): ${skipped}`);
  console.log(`  Errors: ${errors}`);
}

fetchCategoryPages().catch(console.error);
