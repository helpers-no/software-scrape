/**
 * Pipeline Orchestrator
 *
 * Runs the full automated pipeline:
 * 1. Scrape all implemented sources (or a single source)
 * 2. Build catalog (merge, deduplicate, generate vendors)
 * 3. Run enrichment (Wikidata, homepage-meta) - optional, can be slow
 * 4. Rebuild catalog with enrichments
 * 5. Check for duplicates (suggest-canonical)
 * 6. Generate output to data/software/
 * 7. Validate output (catalog:validate, data:validate)
 * 8. Generate reports (per-scraper and aggregate)
 *
 * Non-blocking: continues on errors, reports all issues at end.
 *
 * Usage:
 *   npm run pipeline                    # Full pipeline (with enrichment)
 *   npm run pipeline -- --quick         # Skip enrichment (faster)
 *   npm run pipeline sill-france        # Single source (full)
 *   npm run pipeline sill-france --quick # Single source (quick)
 */

import * as fs from 'fs';
import * as path from 'path';
import { execSync, spawn } from 'child_process';
import { generateReport, saveReport, printReport } from '../commands/scraper-report';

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
  mode: 'full' | 'quick';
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
    skipped: boolean;
    wikidata?: { enriched: number; total: number };
    webSearch?: { enriched: number; total: number };
    homepageMeta?: { enriched: number; total: number };
  };
  duplicates?: {
    checked: boolean;
    suggestionsFound: number;
  };
  validation: {
    catalogValid: boolean;
    dataValid: boolean;
    errors: string[];
  };
  gaps: {
    failedScrapers: Array<{ source: string; error: string }>;
    unmappedCategories: Array<{ name: string; source: string; productCount: number }>;
    unenrichedStubs: string[];
    duplicateSuggestions: number;
    validationErrors: string[];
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

    const child = spawn('npm', ['run', 'scrape', source], {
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
  console.log(` PIPELINE ${report.exitCode === 0 ? 'COMPLETE' : 'COMPLETE (with issues)'} - ${(report.duration / 1000).toFixed(1)}s [${report.mode.toUpperCase()}]`);
  console.log(divider);
  console.log('');

  // Scrapers
  console.log(` SCRAPERS: ${report.scrapers.succeeded}/${report.scrapers.total} succeeded`);

  // Catalog
  if (report.catalog) {
    console.log(` CATALOG: ${report.catalog.totalProducts} products (+${report.catalog.newProducts} new)`);
  }

  // Enrichment
  if (report.enrichment) {
    if (report.enrichment.skipped) {
      console.log(` ENRICHMENT: skipped (--quick mode)`);
    } else {
      const wikiStats = report.enrichment.wikidata
        ? `${report.enrichment.wikidata.enriched}/${report.enrichment.wikidata.total}`
        : 'N/A';
      const metaStats = report.enrichment.homepageMeta
        ? `${report.enrichment.homepageMeta.enriched}/${report.enrichment.homepageMeta.total}`
        : 'N/A';
      console.log(` ENRICHMENT: Wikidata ${wikiStats}, Homepage ${metaStats}`);
    }
  }

  // Validation
  if (report.validation) {
    const validIcon = report.validation.catalogValid && report.validation.dataValid ? '✓' : '✗';
    console.log(` VALIDATION: ${validIcon} catalog=${report.validation.catalogValid ? 'valid' : 'INVALID'}, data=${report.validation.dataValid ? 'valid' : 'INVALID'}`);
  }

  // Duplicates
  if (report.duplicates && report.duplicates.suggestionsFound > 0) {
    console.log(` DUPLICATES: ${report.duplicates.suggestionsFound} new suggestions found`);
  }

  // Gaps/Issues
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
  if (gaps.duplicateSuggestions > 0) {
    issues.push(`${gaps.duplicateSuggestions} duplicate suggestions (run: npm run catalog:suggest-canonical -- --apply)`);
  }
  if (gaps.validationErrors.length > 0) {
    issues.push(`${gaps.validationErrors.length} validation errors`);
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
async function runPipeline(singleSource?: string, quickMode: boolean = false): Promise<void> {
  const startTime = Date.now();
  const timestamp = new Date().toISOString();

  console.log('');
  console.log('═'.repeat(79));
  console.log(` PIPELINE START - ${timestamp} [${quickMode ? 'QUICK' : 'FULL'}]`);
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

  // Build catalog (first pass - creates stubs)
  const buildResult = runCommand('npm run catalog:build', 'Building catalog (pass 1)');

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

  // Enrichment (optional - can be slow)
  let enrichmentStats: PipelineReport['enrichment'] = { skipped: quickMode };
  if (!quickMode) {
    console.log('\nRunning enrichment (use --quick to skip)...');

    // Export stubs first
    runCommand('npm run catalog:export-stubs', '  Exporting stubs');

    // Wikidata enrichment
    const wikidataResult = runCommand('npm run scrape:wikidata', '  Enriching from Wikidata');
    if (wikidataResult.success) {
      const match = wikidataResult.output.match(/Enriched: (\d+)\/(\d+)/);
      if (match) {
        enrichmentStats.wikidata = { enriched: parseInt(match[1]), total: parseInt(match[2]) };
      }
    }

    // Web search enrichment (for products not found in Wikidata)
    const webSearchResult = runCommand('npm run scrape:wikidata:web-search', '  Web search enrichment (fallback)');
    if (webSearchResult.success) {
      const match = webSearchResult.output.match(/Pass 2 web search enrichment: (\d+)/);
      if (match) {
        enrichmentStats.webSearch = { enriched: parseInt(match[1]), total: parseInt(match[1]) };
      }
    }

    // Homepage meta enrichment
    const homepageResult = runCommand('npm run scrape:homepage-meta', '  Enriching from homepage meta');
    if (homepageResult.success) {
      const match = homepageResult.output.match(/Enriched: (\d+)\/(\d+)/);
      if (match) {
        enrichmentStats.homepageMeta = { enriched: parseInt(match[1]), total: parseInt(match[2]) };
      }
    }

    // Rebuild catalog with enrichments
    runCommand('npm run catalog:build', 'Building catalog (pass 2 - with enrichments)');
  } else {
    console.log('\nSkipping enrichment (--quick mode)');
  }

  // Check for duplicates
  console.log('\nChecking for duplicates...');
  let duplicateStats: PipelineReport['duplicates'] = { checked: true, suggestionsFound: 0 };
  const duplicateResult = runCommand('npm run catalog:suggest-canonical', '  Running duplicate detection');
  if (duplicateResult.success) {
    const match = duplicateResult.output.match(/Found (\d+) new suggestion/);
    if (match) {
      duplicateStats.suggestionsFound = parseInt(match[1]);
    }
  }

  // Generate output
  const outputResult = runCommand('npm run catalog:output', 'Generating output');

  // Validate
  console.log('\nValidating output...');
  const validationErrors: string[] = [];

  const catalogValidResult = runCommand('npm run catalog:validate', '  Validating catalog');
  const catalogValid = catalogValidResult.success;
  if (!catalogValid) {
    validationErrors.push(`Catalog validation failed: ${catalogValidResult.output.split('\n')[0]}`);
  }

  const dataValidResult = runCommand('npm run data:validate', '  Validating data output');
  const dataValid = dataValidResult.success;
  if (!dataValid) {
    validationErrors.push(`Data validation failed: ${dataValidResult.output.split('\n')[0]}`);
  }

  // Collect gaps
  const failedScrapers = scraperResults
    .filter((r) => r.status === 'failed')
    .map((r) => ({ source: r.source, error: r.error || 'Unknown error' }));

  const unmappedCategories = collectUnmappedCategories();

  // Create pipeline report
  const duration = Date.now() - startTime;
  const succeeded = scraperResults.filter((r) => r.status === 'success').length;
  const hasIssues = failedScrapers.length > 0 ||
                    unmappedCategories.length > 0 ||
                    duplicateStats.suggestionsFound > 0 ||
                    validationErrors.length > 0;

  const pipelineReport: PipelineReport = {
    $schema: '../catalog/schemas/pipeline-report.schema.json',
    timestamp,
    duration,
    mode: quickMode ? 'quick' : 'full',
    scrapers: {
      total: scraperResults.length,
      succeeded,
      failed: scraperResults.length - succeeded,
      results: scraperResults,
    },
    catalog: catalogStats,
    enrichment: enrichmentStats,
    duplicates: duplicateStats,
    validation: {
      catalogValid,
      dataValid,
      errors: validationErrors,
    },
    gaps: {
      failedScrapers,
      unmappedCategories,
      unenrichedStubs: [], // Could be populated from stub-products.json
      duplicateSuggestions: duplicateStats.suggestionsFound,
      validationErrors,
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
Usage: npm run pipeline [source] [--quick]

Run the full automated pipeline:
  1. Scrape all implemented sources (or a single source)
  2. Build catalog (merge, deduplicate, generate vendors)
  3. Run enrichment - Wikidata, homepage-meta (unless --quick)
  4. Rebuild catalog with enrichments (unless --quick)
  5. Check for duplicates (suggest-canonical)
  6. Generate output to data/software/
  7. Validate output (catalog:validate, data:validate)
  8. Generate reports (per-scraper and aggregate)

Options:
  --quick    Skip enrichment step (faster, but stubs won't be enriched)

Examples:
  npm run pipeline                     # Full pipeline with enrichment
  npm run pipeline -- --quick          # Skip enrichment (faster)
  npm run pipeline sill-france         # Single source, full pipeline
  npm run pipeline sill-france --quick # Single source, skip enrichment

Exit codes:
  0 = All tasks completed successfully
  1 = Completed but has issues for human review (duplicates, unmapped categories, etc.)
    `);
    return;
  }

  const quickMode = args.includes('--quick');
  const nonFlagArgs = args.filter(a => !a.startsWith('--'));
  const singleSource = nonFlagArgs[0];

  await runPipeline(singleSource, quickMode);
}

// Run if executed directly
main().catch((err) => {
  console.error('Pipeline error:', err.message);
  process.exit(1);
});
