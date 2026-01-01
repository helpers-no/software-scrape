/**
 * Pipeline Orchestrator
 *
 * Runs the full automated pipeline:
 * 1. Scrape all implemented sources (or a single source)
 * 2. Build catalog (merge, deduplicate, generate vendors)
 * 3. Run enrichment (Wikidata, homepage-meta)
 * 4. Generate output to data/software/
 * 5. Generate reports (per-scraper and aggregate)
 *
 * Non-blocking: continues on errors, reports all issues at end.
 *
 * Usage:
 *   npm run pipeline              # Run all implemented sources
 *   npm run pipeline sill-france  # Run single source
 */

import * as fs from 'fs';
import * as path from 'path';
import { execSync, spawn } from 'child_process';
import { generateReport, saveReport, printReport } from './scraper-report';

// Directories
const ROOT_DIR = path.join(__dirname, '../..');
const CATALOG_DIR = path.join(ROOT_DIR, 'catalog');
const REPORTS_DIR = path.join(ROOT_DIR, 'scraped/reports');

// Types
interface SourceConfig {
  identifier: string;
  name: string;
  status: string;
}

interface ScraperResult {
  source: string;
  status: 'success' | 'failed';
  products?: number;
  duration?: number;
  error?: string;
}

interface PipelineReport {
  $schema: string;
  timestamp: string;
  duration: number;
  scrapers: {
    total: number;
    succeeded: number;
    failed: number;
    results: ScraperResult[];
  };
  catalog?: {
    totalProducts: number;
    newProducts: number;
    mergedProducts: number;
    stubsCreated: number;
    vendorsGenerated: number;
  };
  enrichment?: {
    wikidata: { enriched: number; total: number };
    homepageMeta: { enriched: number; total: number };
  };
  gaps: {
    failedScrapers: Array<{ source: string; error: string }>;
    unmappedCategories: Array<{ name: string; source: string; productCount: number }>;
    unenrichedStubs: string[];
  };
  exitCode: number;
}

/**
 * Get implemented sources from software-sources.json
 */
function getImplementedSources(): SourceConfig[] {
  const sourcesPath = path.join(CATALOG_DIR, 'software-sources.json');
  const data = JSON.parse(fs.readFileSync(sourcesPath, 'utf-8'));

  return data.itemListElement
    .filter((item: any) => item.status === 'implemented')
    .map((item: any) => ({
      identifier: item.identifier,
      name: item.name,
      status: item.status,
    }));
}

/**
 * Run a single scraper
 */
async function runScraper(source: string): Promise<ScraperResult> {
  const startTime = Date.now();

  return new Promise((resolve) => {
    console.log(`  [${source}] Starting...`);

    const child = spawn('npm', ['run', 'scrape:run', source], {
      cwd: ROOT_DIR,
      stdio: ['ignore', 'pipe', 'pipe'],
      shell: true,
    });

    let stdout = '';
    let stderr = '';

    child.stdout?.on('data', (data) => {
      stdout += data.toString();
    });

    child.stderr?.on('data', (data) => {
      stderr += data.toString();
    });

    child.on('close', (code) => {
      const duration = Date.now() - startTime;

      if (code === 0) {
        // Try to get product count from output
        const match = stdout.match(/Saved (\d+) records/);
        const products = match ? parseInt(match[1], 10) : undefined;

        console.log(`  [${source}] Done (${(duration / 1000).toFixed(1)}s)${products ? ` - ${products} products` : ''}`);

        resolve({
          source,
          status: 'success',
          products,
          duration,
        });
      } else {
        const error = stderr.trim() || `Exit code ${code}`;
        console.log(`  [${source}] FAILED: ${error.split('\n')[0]}`);

        resolve({
          source,
          status: 'failed',
          duration,
          error,
        });
      }
    });

    // Timeout after 15 minutes (Wikidata queries can be slow)
    setTimeout(() => {
      child.kill();
      resolve({
        source,
        status: 'failed',
        duration: Date.now() - startTime,
        error: 'Timeout after 15 minutes',
      });
    }, 15 * 60 * 1000);
  });
}

/**
 * Run npm command and return output
 */
function runCommand(command: string, description: string): { success: boolean; output: string } {
  console.log(`\n${description}...`);

  try {
    const output = execSync(command, {
      cwd: ROOT_DIR,
      encoding: 'utf-8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    return { success: true, output };
  } catch (err: any) {
    return { success: false, output: err.message };
  }
}

/**
 * Collect unmapped categories from all scraper reports
 */
function collectUnmappedCategories(): Array<{ name: string; source: string; productCount: number }> {
  const unmappedPath = path.join(ROOT_DIR, 'scraped/normalized/unmapped-categories.json');

  if (!fs.existsSync(unmappedPath)) {
    return [];
  }

  const data = JSON.parse(fs.readFileSync(unmappedPath, 'utf-8'));
  return data.unmapped.map((item: any) => ({
    name: item.category,
    source: item.source,
    productCount: item.productCount,
  }));
}

/**
 * Print pipeline summary
 */
function printPipelineSummary(report: PipelineReport): void {
  const divider = '═'.repeat(79);

  console.log('');
  console.log(divider);
  console.log(` PIPELINE ${report.exitCode === 0 ? 'COMPLETE' : 'COMPLETE (with issues)'} - ${(report.duration / 1000).toFixed(1)}s`);
  console.log(divider);
  console.log('');

  // Scrapers
  console.log(` SCRAPERS: ${report.scrapers.succeeded}/${report.scrapers.total} succeeded`);

  // Catalog
  if (report.catalog) {
    console.log(` CATALOG: ${report.catalog.totalProducts} products (+${report.catalog.newProducts} new)`);
  }

  // Gaps
  const gaps = report.gaps;
  const issues: string[] = [];

  if (gaps.failedScrapers.length > 0) {
    issues.push(`${gaps.failedScrapers.length} scrapers failed`);
  }
  if (gaps.unmappedCategories.length > 0) {
    issues.push(`${gaps.unmappedCategories.length} unmapped categories`);
  }
  if (gaps.unenrichedStubs.length > 0) {
    issues.push(`${gaps.unenrichedStubs.length} unenriched stubs`);
  }

  if (issues.length > 0) {
    console.log('');
    console.log(' ISSUES (human review needed):');
    for (const issue of issues) {
      console.log(`   - ${issue}`);
    }
    console.log('');
    console.log(' Run: npm run catalog:gaps    (see details)');
  } else {
    console.log('');
    console.log(' No issues - all automated tasks completed successfully!');
  }

  console.log('');
  console.log(divider);
  console.log('');
}

/**
 * Save pipeline report
 */
function savePipelineReport(report: PipelineReport): string {
  if (!fs.existsSync(REPORTS_DIR)) {
    fs.mkdirSync(REPORTS_DIR, { recursive: true });
  }

  const timestamp = report.timestamp.replace(/[:.]/g, '-').replace('Z', '');
  const filename = `pipeline-${timestamp}.json`;
  const filepath = path.join(REPORTS_DIR, filename);

  fs.writeFileSync(filepath, JSON.stringify(report, null, 2));

  // Update latest symlink
  const latestPath = path.join(REPORTS_DIR, 'pipeline-latest.json');
  if (fs.existsSync(latestPath)) {
    fs.unlinkSync(latestPath);
  }
  fs.symlinkSync(filename, latestPath);

  return filepath;
}

/**
 * Main pipeline function
 */
async function runPipeline(singleSource?: string): Promise<void> {
  const startTime = Date.now();
  const timestamp = new Date().toISOString();

  console.log('');
  console.log('═'.repeat(79));
  console.log(` PIPELINE START - ${timestamp}`);
  console.log('═'.repeat(79));

  // Get sources to run
  let sources: SourceConfig[];
  if (singleSource) {
    sources = [{ identifier: singleSource, name: singleSource, status: 'implemented' }];
    console.log(`\nRunning single source: ${singleSource}`);
  } else {
    sources = getImplementedSources();
    console.log(`\nFound ${sources.length} implemented sources`);
  }

  // Run scrapers
  console.log('\nRunning scrapers...');
  const scraperResults: ScraperResult[] = [];

  for (const source of sources) {
    const result = await runScraper(source.identifier);
    scraperResults.push(result);

    // Generate per-scraper report
    if (result.status === 'success') {
      const report = generateReport(source.identifier, {
        duration: result.duration,
        status: 'success',
      });
      saveReport(report);
    } else {
      const report = generateReport(source.identifier, {
        duration: result.duration,
        status: 'failed',
        error: result.error,
      });
      saveReport(report);
    }
  }

  // Build catalog
  const buildResult = runCommand('npm run catalog:build', 'Building catalog');

  // Generate output
  const outputResult = runCommand('npm run catalog:output', 'Generating output');

  // Read build stats (written by build-catalog.ts)
  const buildStatsPath = path.join(REPORTS_DIR, 'build-stats.json');
  let catalogStats: PipelineReport['catalog'] | undefined;
  if (fs.existsSync(buildStatsPath)) {
    const buildStats = JSON.parse(fs.readFileSync(buildStatsPath, 'utf-8'));
    catalogStats = {
      totalProducts: buildStats.totalProducts,
      newProducts: buildStats.newProducts,
      mergedProducts: buildStats.mergedProducts,
      stubsCreated: buildStats.stubsCreated,
      vendorsGenerated: buildStats.vendorsGenerated,
    };
  }

  // TODO: Run enrichment (Wikidata, homepage-meta) - skip for now, can be slow
  // For now, we'll skip enrichment in the pipeline and let users run it manually

  // Collect gaps
  const failedScrapers = scraperResults
    .filter((r) => r.status === 'failed')
    .map((r) => ({ source: r.source, error: r.error || 'Unknown error' }));

  const unmappedCategories = collectUnmappedCategories();

  // Create pipeline report
  const duration = Date.now() - startTime;
  const succeeded = scraperResults.filter((r) => r.status === 'success').length;
  const hasIssues = failedScrapers.length > 0 || unmappedCategories.length > 0;

  const pipelineReport: PipelineReport = {
    $schema: '../catalog/schemas/pipeline-report.schema.json',
    timestamp,
    duration,
    scrapers: {
      total: scraperResults.length,
      succeeded,
      failed: scraperResults.length - succeeded,
      results: scraperResults,
    },
    catalog: catalogStats,
    gaps: {
      failedScrapers,
      unmappedCategories,
      unenrichedStubs: [], // TODO: populate after enrichment
    },
    exitCode: hasIssues ? 1 : 0,
  };

  // Save and print report
  const reportPath = savePipelineReport(pipelineReport);
  printPipelineSummary(pipelineReport);

  console.log(` Report: ${reportPath}`);

  // Exit with appropriate code
  process.exit(pipelineReport.exitCode);
}

/**
 * Main entry point
 */
async function main(): Promise<void> {
  const args = process.argv.slice(2);

  if (args.includes('--help') || args.includes('-h')) {
    console.log(`
Usage: npm run pipeline [source]

Run the full automated pipeline:
  1. Scrape all implemented sources (or a single source)
  2. Build catalog (merge, deduplicate, generate vendors)
  3. Generate output to data/software/
  4. Generate reports (per-scraper and aggregate)

Examples:
  npm run pipeline              # Run all implemented sources
  npm run pipeline sill-france  # Run single source

Exit codes:
  0 = All tasks completed successfully
  1 = Completed but has issues for human review
    `);
    return;
  }

  const singleSource = args[0];
  await runPipeline(singleSource);
}

// Run if executed directly
main().catch((err) => {
  console.error('Pipeline error:', err.message);
  process.exit(1);
});
