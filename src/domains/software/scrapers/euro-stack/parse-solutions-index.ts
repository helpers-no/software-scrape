// Parse solution links from all category pages and create deduplicated index
// Usage: yarn ts-node-dev --transpile-only src/scrapers/euro-stack/parse-solutions-index.ts

import * as fs from 'fs';
import * as path from 'path';
import * as cheerio from 'cheerio';
import { EuroStackCategory, EuroStackSolutionIndex } from './types';

const RAW_DIR = path.join(__dirname, '../../../../../scraped/raw/euro-stack');
const CATEGORIES_DIR = path.join(RAW_DIR, 'categories');

interface SolutionCategoryMap {
  [slug: string]: string[]; // solution slug -> category slugs
}

function parseCategoryPage(categorySlug: string): string[] {
  const htmlPath = path.join(CATEGORIES_DIR, `${categorySlug}.html`);
  if (!fs.existsSync(htmlPath)) {
    console.warn(`  Warning: Missing HTML file for category ${categorySlug}`);
    return [];
  }

  const html = fs.readFileSync(htmlPath, 'utf-8');
  const $ = cheerio.load(html);

  const solutionSlugs: string[] = [];

  // Find all links to solutions in list items
  $('li.col-span-1 a[href*="/solutions/"]').each((_, el) => {
    const href = $(el).attr('href') || '';
    const match = href.match(/\/solutions\/([^/]+)/);
    if (match) {
      const slug = match[1];
      // Skip icon URLs
      if (!slug.endsWith('/icon')) {
        solutionSlugs.push(slug);
      }
    }
  });

  return [...new Set(solutionSlugs)]; // Dedupe within category
}

function buildSolutionIndex(): void {
  // Load categories
  const categoriesPath = path.join(RAW_DIR, 'categories.json');
  const categories: EuroStackCategory[] = JSON.parse(fs.readFileSync(categoriesPath, 'utf-8'));

  console.log(`Parsing solutions from ${categories.length} category pages...\n`);

  const solutionCategories: SolutionCategoryMap = {};
  let totalLinks = 0;

  for (const category of categories) {
    const solutionSlugs = parseCategoryPage(category.slug);
    console.log(`  ${category.slug}: ${solutionSlugs.length} solutions`);
    totalLinks += solutionSlugs.length;

    for (const slug of solutionSlugs) {
      if (!solutionCategories[slug]) {
        solutionCategories[slug] = [];
      }
      solutionCategories[slug].push(category.slug);
    }
  }

  // Build unique solutions list
  const uniqueSolutions: EuroStackSolutionIndex[] = Object.entries(solutionCategories)
    .map(([slug, cats]) => ({
      slug,
      categories: cats.sort(),
    }))
    .sort((a, b) => a.slug.localeCompare(b.slug));

  // Save raw index (all links with categories)
  const indexPath = path.join(RAW_DIR, 'solution-index.json');
  fs.writeFileSync(indexPath, JSON.stringify(solutionCategories, null, 2));

  // Save deduplicated list
  const uniquePath = path.join(RAW_DIR, 'solutions-unique.json');
  fs.writeFileSync(uniquePath, JSON.stringify(uniqueSolutions, null, 2));

  // Summary
  console.log(`\n${'─'.repeat(50)}`);
  console.log(`Total solution links: ${totalLinks}`);
  console.log(`Unique solutions: ${uniqueSolutions.length}`);
  console.log(`Duplicates removed: ${totalLinks - uniqueSolutions.length}`);
  console.log(`\nSaved to:`);
  console.log(`  ${indexPath}`);
  console.log(`  ${uniquePath}`);

  // Show solutions in most categories
  const multiCategory = uniqueSolutions
    .filter(s => s.categories.length > 3)
    .sort((a, b) => b.categories.length - a.categories.length)
    .slice(0, 10);

  if (multiCategory.length > 0) {
    console.log(`\nSolutions in most categories:`);
    multiCategory.forEach(s => {
      console.log(`  ${s.slug}: ${s.categories.length} categories`);
    });
  }
}

buildSolutionIndex();
