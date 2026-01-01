/**
 * Gap Summary Command
 *
 * Shows gaps that require human action after running the pipeline.
 * Reads from pipeline reports and displays actionable instructions.
 *
 * Usage:
 *   npm run catalog:gaps
 */

import * as fs from 'fs';
import * as path from 'path';

// Directories
const REPORTS_DIR = path.join(__dirname, '../../scraped/reports');
const CATALOG_DIR = path.join(__dirname, '../../catalog');

// Types
interface PipelineReport {
  timestamp: string;
  scrapers: {
    total: number;
    succeeded: number;
    failed: number;
    results: Array<{
      source: string;
      status: 'success' | 'failed';
      products?: number;
      error?: string;
    }>;
  };
  gaps: {
    failedScrapers: Array<{ source: string; error: string }>;
    unmappedCategories: Array<{ name: string; source: string; productCount: number }>;
    unenrichedStubs: string[];
  };
  exitCode: number;
}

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

/**
 * Read latest pipeline report
 */
function readLatestPipelineReport(): PipelineReport | null {
  const latestPath = path.join(REPORTS_DIR, 'pipeline-latest.json');

  if (!fs.existsSync(latestPath)) {
    return null;
  }

  return JSON.parse(fs.readFileSync(latestPath, 'utf-8'));
}

/**
 * Read unmapped categories file
 */
function readUnmappedCategories(): UnmappedCategoriesFile | null {
  const unmappedPath = path.join(__dirname, '../../scraped/normalized/unmapped-categories.json');

  if (!fs.existsSync(unmappedPath)) {
    return null;
  }

  return JSON.parse(fs.readFileSync(unmappedPath, 'utf-8'));
}

/**
 * Print gap summary
 */
function printGapSummary(): void {
  const divider = '═'.repeat(79);
  const thinDivider = '─'.repeat(79);

  console.log('');
  console.log(divider);
  console.log(' GAP SUMMARY - Items requiring human action');
  console.log(divider);

  const report = readLatestPipelineReport();
  const unmappedFile = readUnmappedCategories();

  let hasGaps = false;

  // Failed scrapers
  if (report && report.gaps.failedScrapers.length > 0) {
    hasGaps = true;
    console.log('');
    console.log(' FAILED SCRAPERS:');
    console.log(thinDivider);
    for (const scraper of report.gaps.failedScrapers) {
      const shortError = scraper.error.split('\n')[0].substring(0, 60);
      console.log(`   ${scraper.source.padEnd(25)} ${shortError}`);
    }
    console.log('');
    console.log(' To investigate:');
    console.log('   npm run scrape:run <source>   # Run scraper directly to see full error');
  }

  // Unmapped categories
  const unmappedCategories = unmappedFile?.unmapped || [];
  if (unmappedCategories.length > 0) {
    hasGaps = true;
    console.log('');
    console.log(' UNMAPPED CATEGORIES:');
    console.log(thinDivider);

    // Group by source
    const bySource: Record<string, UnmappedCategory[]> = {};
    for (const cat of unmappedCategories) {
      if (!bySource[cat.source]) {
        bySource[cat.source] = [];
      }
      bySource[cat.source].push(cat);
    }

    for (const [source, cats] of Object.entries(bySource)) {
      console.log(`   [${source}]`);
      for (const cat of cats.slice(0, 5)) {
        console.log(`     - "${cat.category}" (${cat.productCount} products)`);
      }
      if (cats.length > 5) {
        console.log(`     ... and ${cats.length - 5} more`);
      }
    }

    console.log('');
    console.log(' To fix:');
    console.log('   Edit: catalog/canonical-categories.json');
    console.log('   Add mappings for unmapped source categories');
  }

  // Unenriched stubs
  if (report && report.gaps.unenrichedStubs.length > 0) {
    hasGaps = true;
    console.log('');
    console.log(' UNENRICHED STUBS:');
    console.log(thinDivider);
    const stubs = report.gaps.unenrichedStubs;
    for (const stub of stubs.slice(0, 10)) {
      console.log(`   - ${stub}`);
    }
    if (stubs.length > 10) {
      console.log(`   ... and ${stubs.length - 10} more`);
    }
    console.log('');
    console.log(' To fix:');
    console.log('   npm run scrape:wikidata        # Try Wikidata enrichment');
    console.log('   npm run scrape:homepage-meta   # Try homepage meta enrichment');
    console.log('   Or manually edit: catalog/software-products.json');
  }

  // Summary
  console.log('');
  console.log(divider);

  if (!hasGaps) {
    console.log(' No gaps found - all automated tasks completed successfully!');
  } else {
    const failedCount = report?.gaps.failedScrapers.length || 0;
    const unmappedCount = unmappedCategories.length;
    const unenrichedCount = report?.gaps.unenrichedStubs.length || 0;

    const parts: string[] = [];
    if (failedCount > 0) parts.push(`${failedCount} failed scrapers`);
    if (unmappedCount > 0) parts.push(`${unmappedCount} unmapped categories`);
    if (unenrichedCount > 0) parts.push(`${unenrichedCount} unenriched stubs`);

    console.log(` TOTAL: ${parts.join(', ')}`);
  }

  if (report) {
    console.log('');
    console.log(` Last pipeline run: ${report.timestamp}`);
  }

  console.log(divider);
  console.log('');
}

/**
 * Main entry point
 */
async function main(): Promise<void> {
  const args = process.argv.slice(2);

  if (args.includes('--help') || args.includes('-h')) {
    console.log(`
Usage: npm run catalog:gaps

Shows gaps that require human action:
  - Failed scrapers (need investigation)
  - Unmapped categories (need mapping in canonical-categories.json)
  - Unenriched stubs (need manual enrichment or Wikidata/homepage-meta)

Options:
  --help, -h    Show this help
    `);
    return;
  }

  printGapSummary();
}

// Run if executed directly
main().catch((err) => {
  console.error('Error:', err.message);
  process.exit(1);
});
