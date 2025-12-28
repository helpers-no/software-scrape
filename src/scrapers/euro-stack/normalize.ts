// Normalize euro-stack data to Software interface
// Usage: yarn ts-node-dev --transpile-only src/scrapers/euro-stack/normalize.ts

import * as fs from 'fs';
import * as path from 'path';
import { Software, SourceProvenance } from '../../core/schema';
import { EuroStackSolutionDetails } from './types';

const RAW_DIR = path.join(__dirname, '../../../scraped/raw/euro-stack');
const NORMALIZED_DIR = path.join(__dirname, '../../../scraped/normalized');
const SCRAPER_DIR = __dirname;

// Category mapping: euro-stack slug -> taxonomy ID
const categoryMap: Record<string, string> = JSON.parse(
  fs.readFileSync(path.join(SCRAPER_DIR, 'euro-stack-category-map.json'), 'utf-8')
);

function mapCategory(euroStackCategory: string): string {
  return categoryMap[euroStackCategory] || euroStackCategory;
}

function buildTags(solution: EuroStackSolutionDetails): string[] {
  const tags: string[] = [];

  // Country tag
  if (solution.country) {
    tags.push(`country:${solution.country}`);
  }

  // Open source tag
  if (solution.isOpenSource) {
    tags.push('open-source');
  }

  // European tag
  if (solution.isEuropean) {
    tags.push('european');
  }

  return tags;
}

function buildProvenance(solution: EuroStackSolutionDetails): SourceProvenance {
  return {
    sourceName: 'euro-stack',
    sourceUrl: `https://euro-stack.com/solutions/${solution.slug}`,
    rawId: solution.slug,
    fetchedAt: new Date().toISOString(),
  };
}

function normalize(): void {
  // Load complete solutions
  const solutionsPath = path.join(RAW_DIR, 'solutions-complete.json');
  const solutions: EuroStackSolutionDetails[] = JSON.parse(fs.readFileSync(solutionsPath, 'utf-8'));

  console.log(`Normalizing ${solutions.length} solutions...\n`);

  const normalized: Software[] = solutions.map(solution => ({
    id: solution.slug,
    name: solution.name,
    description: solution.description || undefined,
    homepage: solution.homepage || undefined,
    categories: solution.categories.map(mapCategory),
    tags: buildTags(solution),
    sources: [buildProvenance(solution)],
    updatedAt: new Date().toISOString(),
  }));

  // Ensure output directory exists
  if (!fs.existsSync(NORMALIZED_DIR)) {
    fs.mkdirSync(NORMALIZED_DIR, { recursive: true });
  }

  // Save normalized output
  const outputPath = path.join(NORMALIZED_DIR, 'euro-stack.json');
  fs.writeFileSync(outputPath, JSON.stringify(normalized, null, 2));

  console.log(`Saved to: ${outputPath}`);
  console.log(`Total records: ${normalized.length}`);

  // Category distribution
  const categoryCount: Record<string, number> = {};
  for (const s of normalized) {
    for (const cat of s.categories) {
      categoryCount[cat] = (categoryCount[cat] || 0) + 1;
    }
  }

  const topCategories = Object.entries(categoryCount)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10);

  console.log(`\nTop categories (mapped):`);
  topCategories.forEach(([cat, count]) => {
    console.log(`  ${cat}: ${count}`);
  });

  // Tag distribution
  const tagCount: Record<string, number> = {};
  for (const s of normalized) {
    for (const tag of s.tags || []) {
      tagCount[tag] = (tagCount[tag] || 0) + 1;
    }
  }

  console.log(`\nTag distribution:`);
  Object.entries(tagCount)
    .sort((a, b) => b[1] - a[1])
    .forEach(([tag, count]) => {
      if (!tag.startsWith('country:')) {
        console.log(`  ${tag}: ${count}`);
      }
    });

  // Show sample
  console.log(`\nSample record:`);
  console.log(JSON.stringify(normalized[0], null, 2));
}

normalize();
