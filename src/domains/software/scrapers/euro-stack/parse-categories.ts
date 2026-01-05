// Parse categories from raw HTML
// Usage: npx ts-node src/scrapers/euro-stack/parse-categories.ts

import * as fs from 'fs';
import * as path from 'path';
import * as cheerio from 'cheerio';
import { EuroStackCategory } from './types';

const RAW_DIR = path.join(__dirname, '../../../../../scraped/raw/euro-stack');

function parseCategories(): EuroStackCategory[] {
  const htmlPath = path.join(RAW_DIR, 'categories.html');
  const html = fs.readFileSync(htmlPath, 'utf-8');
  const $ = cheerio.load(html);

  const categories: EuroStackCategory[] = [];

  // Each category is in an <li> with class containing "col-span-1"
  $('li.col-span-1').each((_, el) => {
    const $el = $(el);

    // Get link to category
    const $link = $el.find('a[href*="/categories/"]').first();
    const href = $link.attr('href') || '';

    // Extract slug from URL
    const match = href.match(/\/categories\/([^/]+)/);
    if (!match) return;
    const slug = match[1];

    // Get name from h3
    const name = $el.find('h3').text().trim();
    if (!name) return;

    // Get description from p with text-neutral-600 class
    const description = $el.find('p.text-neutral-600').text().trim();

    // Get solution count from text containing "solutions"
    const fullText = $el.text();
    const countMatch = fullText.match(/(\d+)\s+solutions?/);
    const solutionCount = countMatch ? parseInt(countMatch[1], 10) : 0;

    categories.push({
      slug,
      name,
      description,
      solutionCount,
    });
  });

  return categories;
}

// Main
const categories = parseCategories();

// Save to JSON
const outputPath = path.join(RAW_DIR, 'categories.json');
fs.writeFileSync(outputPath, JSON.stringify(categories, null, 2));

// Summary
console.log(`\nParsed ${categories.length} categories`);
console.log(`Total solutions: ${categories.reduce((sum, c) => sum + c.solutionCount, 0)}`);
console.log(`\nSaved to: ${outputPath}`);

// Show first few
console.log('\nFirst 5 categories:');
categories.slice(0, 5).forEach(c => {
  console.log(`  - ${c.name} (${c.slug}): ${c.solutionCount} solutions`);
});
