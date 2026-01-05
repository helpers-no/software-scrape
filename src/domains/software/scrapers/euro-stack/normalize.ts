// Normalize euro-stack data to Software interface
// Usage: yarn ts-node-dev --transpile-only src/scrapers/euro-stack/normalize.ts

import * as fs from 'fs';
import * as path from 'path';
import { Software, SourceProvenance } from '../../../../types';
import { CategoryResolver } from '../../lib/category-resolver';
import { EuroStackSolutionDetails } from './types';

const RAW_DIR = path.join(__dirname, '../../../../../scraped/raw/euro-stack');
const NORMALIZED_DIR = path.join(__dirname, '../../../../../scraped/normalized');

// Initialize centralized category resolver
const resolver = new CategoryResolver();
resolver.setSource('euro-stack');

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
    applicationCategory: resolver.resolve(solution.categories, solution.slug),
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

  // Category distribution by taxonomy
  const taxonomyCount: Record<string, Record<string, number>> = {};
  for (const s of normalized) {
    for (const [taxonomy, categories] of Object.entries(s.applicationCategory)) {
      if (!taxonomyCount[taxonomy]) taxonomyCount[taxonomy] = {};
      for (const cat of categories as string[]) {
        taxonomyCount[taxonomy][cat] = (taxonomyCount[taxonomy][cat] || 0) + 1;
      }
    }
  }

  console.log(`\nCategory distribution by taxonomy:`);
  for (const [taxonomy, cats] of Object.entries(taxonomyCount)) {
    const total = Object.values(cats).reduce((a, b) => a + b, 0);
    console.log(`  ${taxonomy}: ${Object.keys(cats).length} categories, ${total} assignments`);
  }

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

  // Save unmapped categories report
  const unmapped = resolver.getUnmapped();
  if (unmapped.length > 0) {
    console.log(`\nUnmapped categories: ${unmapped.length}`);
    unmapped.forEach(u => console.log(`  ${u.category}: ${u.productCount} products`));
  }
  resolver.saveUnmappedReport();

  // Show sample
  console.log(`\nSample record:`);
  console.log(JSON.stringify(normalized[0], null, 2));
}

normalize();
