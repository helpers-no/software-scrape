import fs from 'fs/promises';
import path from 'path';
import { getScraper, listScrapers } from './core/registry';
import { Software } from './core/schema';
import { sanitizeObject } from './utils/sanitize-text';

const DATA_DIR = path.join(process.cwd(), 'scraped', 'normalized');

async function ensureDataDir() {
  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
  } catch (err) {
    // ignore if already exists
  }
}

async function scrapeSource(sourceName: string, outputPath?: string) {
  console.log(`Scraping "${sourceName}"...`);
  const run = await getScraper(sourceName);
  const results = await run();

  // Sanitize text to remove problematic Unicode characters (LS, PS)
  const sanitizedResults = sanitizeObject(results);

  const outPath = outputPath || path.join(DATA_DIR, `${sourceName}.json`);
  await ensureDataDir();
  await fs.writeFile(outPath, JSON.stringify(sanitizedResults, null, 2));
  console.log(`✓ Saved ${sanitizedResults.length} records to ${outPath}`);
}

async function scrapeAll() {
  const scrapers = listScrapers().filter((s) => s.status === 'implemented');
  console.log(`Running ${scrapers.length} implemented scraper(s)...`);
  for (const scraper of scrapers) {
    try {
      await scrapeSource(scraper.name);
    } catch (err) {
      console.error(`✗ Failed: ${scraper.name} - ${(err as Error).message}`);
    }
  }
}

async function listAvailable() {
  const scrapers = listScrapers();
  console.log('\nAvailable Scrapers:');
  console.log('-------------------');
  scrapers.forEach((s) => {
    console.log(`  ${s.name.padEnd(20)} [${s.status}] ${s.description || ''}`);
  });
}

async function main() {
  const args = process.argv.slice(2);

  if (args.length === 0 || args[0] === '--help' || args[0] === '-h') {
    console.log(`
Usage: npm run scrape [command] [options]

Commands:
  scrape <source>       Run a specific scraper (e.g., "euro-stack")
  scrape --all          Run all implemented scrapers
  scrape --list         List available scrapers
  scrape --help         Show this help

Examples:
  npm run scrape euro-stack
  npm run scrape -- --all
  npm run scrape -- --list
    `);
    return;
  }

  const cmd = args[0];

  try {
    if (cmd === '--list') {
      listAvailable();
    } else if (cmd === '--all') {
      await scrapeAll();
    } else {
      // Assume it's a scraper name
      await scrapeSource(cmd);
    }
  } catch (err) {
    console.error('Error:', (err as Error).message);
    process.exit(1);
  }
}

main();
