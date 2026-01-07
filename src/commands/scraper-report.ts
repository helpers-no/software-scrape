/**
 * Scraper Report Generator
 *
 * Generates a JSON report after running a scraper.
 * Reports include: products scraped, new/merged counts, and gaps.
 *
 * Usage:
 *   npx ts-node src/catalog/scraper-report.ts <source>
 *   npm run scrape:report <source>
 */

import * as fs from 'fs';
import * as path from 'path';
import { SourcesUpdater } from '../catalog/sources-updater';

// Directories
const NORMALIZED_DIR = path.join(__dirname, '../../scraped/normalized');
const REPORTS_DIR = path.join(__dirname, '../../scraped/reports');
const CATALOG_DIR = path.join(__dirname, '../../catalog');

// Types
interface ScraperReport {
  $schema: string;
  source: string;
  timestamp: string;
  duration?: number;
  status: 'success' | 'failed';
  error?: string;
  products: {
    scraped: number;
    new?: number;
    merged?: number;
    stubs?: number;
  };
  gaps: {
    unmappedCategories: Array<{
      name: string;
      productCount: number;
    }>;
    stubsNeedingEnrichment?: number;
  };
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

interface Product {
  id?: string;
  identifier?: string;
  name: string;
  sources: Array<{ sourceName: string }>;
}

/**
 * Get unmapped categories for a specific source
 */
function getUnmappedCategories(source: string): Array<{ name: string; productCount: number }> {
  const unmappedPath = path.join(NORMALIZED_DIR, 'unmapped-categories.json');

  if (!fs.existsSync(unmappedPath)) {
    return [];
  }

  const data: UnmappedCategoriesFile = JSON.parse(fs.readFileSync(unmappedPath, 'utf-8'));

  return data.unmapped
    .filter((item) => item.source === source)
    .map((item) => ({
      name: item.category,
      productCount: item.productCount,
    }));
}

/**
 * Count products from scraper output
 */
function countProducts(source: string): number {
  const outputPath = path.join(NORMALIZED_DIR, `${source}.json`);

  if (!fs.existsSync(outputPath)) {
    return 0;
  }

  const products: Product[] = JSON.parse(fs.readFileSync(outputPath, 'utf-8'));
  return products.length;
}

/**
 * Calculate new vs merged products by comparing with catalog
 */
function calculateMergeStats(
  source: string
): { new: number; merged: number; stubs: number } | null {
  const catalogPath = path.join(CATALOG_DIR, 'software-products.json');
  const outputPath = path.join(NORMALIZED_DIR, `${source}.json`);
  const alternativesPath = path.join(NORMALIZED_DIR, `${source}-alternatives.json`);

  if (!fs.existsSync(catalogPath) || !fs.existsSync(outputPath)) {
    return null;
  }

  const catalogData = JSON.parse(fs.readFileSync(catalogPath, 'utf-8'));
  const catalogProducts: Product[] = catalogData.itemListElement || [];
  const scraperProducts: Product[] = JSON.parse(fs.readFileSync(outputPath, 'utf-8'));

  // Build set of existing product IDs (before this scraper)
  const existingIds = new Set<string>();
  for (const product of catalogProducts) {
    // Check if product existed from OTHER sources
    const otherSources = product.sources?.filter((s) => s.sourceName !== source) || [];
    if (otherSources.length > 0) {
      existingIds.add(product.identifier || product.id || '');
    }
  }

  // Count new vs merged
  let newCount = 0;
  let mergedCount = 0;
  for (const product of scraperProducts) {
    if (existingIds.has(product.identifier || product.id || '')) {
      mergedCount++;
    } else {
      newCount++;
    }
  }

  // Count stubs from alternatives - only those that don't already exist from other sources
  let stubCount = 0;
  if (fs.existsSync(alternativesPath)) {
    const alternatives = JSON.parse(fs.readFileSync(alternativesPath, 'utf-8'));

    // Build set of products that exist from sources OTHER than this source's alternatives
    const alternativesSourceName = `${source}-alternatives`;
    const existingFromOtherSources = new Set<string>();
    for (const product of catalogProducts) {
      const otherSources = product.sources?.filter(
        (s: { sourceName: string }) => s.sourceName !== alternativesSourceName
      ) || [];
      if (otherSources.length > 0) {
        // Use identifier (catalog format) not id
        existingFromOtherSources.add(product.identifier || product.id || '');
      }
    }

    // Count alternatives that don't exist from other sources (actual stubs)
    for (const alt of alternatives) {
      if (!existingFromOtherSources.has(alt.id)) {
        stubCount++;
      }
    }
  }

  return { new: newCount, merged: mergedCount, stubs: stubCount };
}

/**
 * Generate report for a source
 */
export function generateReport(
  source: string,
  options: { duration?: number; status?: 'success' | 'failed'; error?: string } = {}
): ScraperReport {
  const timestamp = new Date().toISOString();
  const productCount = countProducts(source);
  const mergeStats = calculateMergeStats(source);
  const unmappedCategories = getUnmappedCategories(source);

  const report: ScraperReport = {
    $schema: '../catalog/schemas/scraper-report.schema.json',
    source,
    timestamp,
    status: options.status || 'success',
    products: {
      scraped: productCount,
      ...(mergeStats && {
        new: mergeStats.new,
        merged: mergeStats.merged,
        stubs: mergeStats.stubs,
      }),
    },
    gaps: {
      unmappedCategories,
      ...(mergeStats?.stubs && mergeStats.stubs > 0 && {
        stubsNeedingEnrichment: mergeStats.stubs,
      }),
    },
  };

  if (options.duration) {
    report.duration = options.duration;
  }

  if (options.error) {
    report.error = options.error;
  }

  return report;
}

/**
 * Update sources.json with report statistics
 * Called after scraper completes to track operation stats
 */
export function updateSourcesFromReport(report: ScraperReport): boolean {
  const sourcesPath = path.join(CATALOG_DIR, 'sources.json');

  // Only update if sources.json exists
  if (!fs.existsSync(sourcesPath)) {
    return false;
  }

  try {
    const updater = new SourcesUpdater(sourcesPath);
    updater.loadSources();

    const source = report.source;

    // Update normalize operation with product stats
    if (report.status === 'success') {
      updater.setOperationSuccess(source, 'normalize', {
        productsValid: report.products.scraped,
        result: `${source}.json`,
      });

      // Update merge operation if we have merge stats
      if (report.products.new !== undefined || report.products.merged !== undefined) {
        updater.setOperationSuccess(source, 'merge', {
          productsNew: report.products.new || 0,
          productsMerged: report.products.merged || 0,
        });
      }

      // Update referencedProducts operation if we have stubs
      if (report.products.stubs !== undefined && report.products.stubs > 0) {
        updater.setOperationSuccess(source, 'referencedProducts', {
          extracted: report.products.stubs,
          created: report.products.stubs, // All stubs are new by definition
        });
      }

      // Update mapCategories operation if we have category data
      const unmappedCount = report.gaps.unmappedCategories.length;
      if (unmappedCount > 0) {
        // We know unmapped count, estimate total from normalized file
        const categoriesPath = path.join(NORMALIZED_DIR, `${source}-categories.json`);
        let totalCategories = unmappedCount;
        if (fs.existsSync(categoriesPath)) {
          const categories = JSON.parse(fs.readFileSync(categoriesPath, 'utf-8'));
          totalCategories = Array.isArray(categories) ? categories.length : unmappedCount;
        }

        updater.setOperationSuccess(source, 'mapCategories', {
          categoriesTotal: totalCategories,
          categoriesMapped: totalCategories - unmappedCount,
          categoriesUnmapped: unmappedCount,
          result: `${source}-categories.json`,
        });
      }

      // Update domain info with product count
      updater.updateSoftwareCatalogInfo(source, {
        productCount: report.products.scraped,
      });
    } else {
      // Report failed status
      updater.setOperationFailed(source, 'normalize', report.error || 'Unknown error');
    }

    updater.saveSources();
    return true;
  } catch (err) {
    console.warn(`Warning: Could not update sources.json: ${err}`);
    return false;
  }
}

/**
 * Save report to file
 */
export function saveReport(report: ScraperReport): string {
  // Ensure reports directory exists
  if (!fs.existsSync(REPORTS_DIR)) {
    fs.mkdirSync(REPORTS_DIR, { recursive: true });
  }

  // Generate filename with timestamp
  const timestamp = report.timestamp.replace(/[:.]/g, '-').replace('Z', '');
  const filename = `${report.source}-${timestamp}.json`;
  const filepath = path.join(REPORTS_DIR, filename);

  // Save report
  fs.writeFileSync(filepath, JSON.stringify(report, null, 2));

  // Update latest symlink
  const latestPath = path.join(REPORTS_DIR, `${report.source}-latest.json`);
  if (fs.existsSync(latestPath)) {
    fs.unlinkSync(latestPath);
  }
  fs.symlinkSync(filename, latestPath);

  return filepath;
}

/**
 * Print report to console
 */
export function printReport(report: ScraperReport): void {
  const divider = '═'.repeat(79);
  const thinDivider = '─'.repeat(79);

  console.log('');
  console.log(divider);
  console.log(` SCRAPER REPORT - ${report.source}`);
  console.log(divider);
  console.log('');

  // Products
  const p = report.products;
  const parts = [`${p.scraped} scraped`];
  if (p.new !== undefined) parts.push(`${p.new} new`);
  if (p.merged !== undefined) parts.push(`${p.merged} merged`);
  if (p.stubs !== undefined) parts.push(`${p.stubs} stubs`);
  console.log(` PRODUCTS: ${parts.join(', ')}`);

  // Gaps
  const gaps = report.gaps;
  const gapParts: string[] = [];
  if (gaps.unmappedCategories.length > 0) {
    gapParts.push(`${gaps.unmappedCategories.length} unmapped categories`);
  }
  if (gaps.stubsNeedingEnrichment && gaps.stubsNeedingEnrichment > 0) {
    gapParts.push(`${gaps.stubsNeedingEnrichment} stubs need enrichment`);
  }

  if (gapParts.length > 0) {
    console.log(` GAPS: ${gapParts.join(', ')}`);
  } else {
    console.log(` GAPS: none`);
  }

  // Duration
  if (report.duration) {
    const seconds = (report.duration / 1000).toFixed(1);
    console.log(` DURATION: ${seconds}s`);
  }

  console.log('');
  console.log(divider);
  console.log('');
}

/**
 * Main CLI entry point
 */
async function main(): Promise<void> {
  const args = process.argv.slice(2);

  if (args.length === 0) {
    console.error('Usage: npx ts-node src/catalog/scraper-report.ts <source>');
    console.error('Example: npx ts-node src/catalog/scraper-report.ts sill-france');
    process.exit(1);
  }

  const source = args[0];
  const outputPath = path.join(NORMALIZED_DIR, `${source}.json`);

  if (!fs.existsSync(outputPath)) {
    console.error(`Error: No output file found for source '${source}'`);
    console.error(`Expected: ${outputPath}`);
    process.exit(1);
  }

  console.log(`Generating report for ${source}...`);

  const report = generateReport(source);
  const filepath = saveReport(report);

  printReport(report);

  console.log(` Report saved: ${filepath}`);
}

// Run if executed directly
if (require.main === module) {
  main().catch((err) => {
    console.error('Error:', err.message);
    process.exit(1);
  });
}
