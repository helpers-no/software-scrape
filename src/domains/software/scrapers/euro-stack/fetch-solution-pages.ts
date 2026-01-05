// Fetch all solution pages
// Usage: yarn ts-node-dev --transpile-only src/scrapers/euro-stack/fetch-solution-pages.ts

import * as fs from 'fs';
import * as path from 'path';
import { fetchWithRetry } from '../../../../lib';
import { EuroStackSolutionIndex } from './types';

const RAW_DIR = path.join(__dirname, '../../../../../scraped/raw/euro-stack');
const SOLUTIONS_DIR = path.join(RAW_DIR, 'solutions');
const RATE_LIMIT_MS = 500; // 500ms between requests (faster since we have many)

async function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function fetchSolutionPages(): Promise<void> {
  // Load solutions from Phase 2
  const solutionsPath = path.join(RAW_DIR, 'solutions-unique.json');
  const solutions: EuroStackSolutionIndex[] = JSON.parse(fs.readFileSync(solutionsPath, 'utf-8'));

  // Ensure output directory exists
  if (!fs.existsSync(SOLUTIONS_DIR)) {
    fs.mkdirSync(SOLUTIONS_DIR, { recursive: true });
  }

  console.log(`Fetching ${solutions.length} solution pages...`);
  console.log(`Rate limit: ${RATE_LIMIT_MS}ms between requests`);
  console.log(`Estimated time: ~${Math.ceil(solutions.length * RATE_LIMIT_MS / 60000)} minutes\n`);

  let fetched = 0;
  let skipped = 0;
  let errors = 0;
  const errorLog: string[] = [];

  const startTime = Date.now();

  for (let i = 0; i < solutions.length; i++) {
    const solution = solutions[i];
    const outputPath = path.join(SOLUTIONS_DIR, `${solution.slug}.html`);

    // Skip if already fetched
    if (fs.existsSync(outputPath)) {
      skipped++;
      continue;
    }

    const url = `https://euro-stack.com/solutions/${solution.slug}`;

    try {
      // Progress every 50 items
      if ((fetched + errors) % 50 === 0 || fetched + skipped + errors === 0) {
        const elapsed = (Date.now() - startTime) / 1000;
        const remaining = solutions.length - (fetched + skipped + errors);
        const eta = remaining > 0 && fetched > 0
          ? Math.ceil((elapsed / fetched) * remaining / 60)
          : '?';
        console.log(`[${i + 1}/${solutions.length}] Fetching ${solution.slug}... (ETA: ${eta} min)`);
      }

      const html = await fetchWithRetry(url);
      fs.writeFileSync(outputPath, html);
      fetched++;

      // Rate limiting
      await sleep(RATE_LIMIT_MS);
    } catch (err) {
      const errMsg = `Failed to fetch ${solution.slug}: ${err}`;
      console.error(`  ERROR: ${errMsg}`);
      errorLog.push(errMsg);
      errors++;
    }
  }

  // Save error log
  if (errorLog.length > 0) {
    const errorLogPath = path.join(RAW_DIR, 'errors.log');
    fs.writeFileSync(errorLogPath, errorLog.join('\n'));
    console.log(`\nErrors saved to: ${errorLogPath}`);
  }

  const totalTime = Math.ceil((Date.now() - startTime) / 1000);
  console.log(`\nDone in ${totalTime}s!`);
  console.log(`  Fetched: ${fetched}`);
  console.log(`  Skipped (cached): ${skipped}`);
  console.log(`  Errors: ${errors}`);
}

fetchSolutionPages().catch(console.error);
