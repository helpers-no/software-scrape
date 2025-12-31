/**
 * AlternativeTo Product Scraper
 *
 * Fetches detailed product information from AlternativeTo.net for stub products.
 * AlternativeTo has comprehensive data on popular software products.
 *
 * Data available:
 * - Description
 * - Official URL
 * - Tags/Categories
 * - Platform support (Windows, Mac, Linux, Web, etc.)
 * - License type (proprietary/open source)
 *
 * Note: Be respectful of their servers - use rate limiting.
 *
 * Usage:
 *   npm run scrape:alternativeto              # Enrich all stub products
 *   npm run scrape:alternativeto -- --test dropbox  # Test single product
 */

import * as fs from 'fs';
import * as path from 'path';
import axios from 'axios';
import * as cheerio from 'cheerio';

// ─────────────────────────────────────────────────────────────────────────────
// Configuration
// ─────────────────────────────────────────────────────────────────────────────

const BASE_URL = 'https://alternativeto.net';
const USER_AGENT = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
const SOURCE_NAME = 'alternativeto';

// Rate limiting: 2 seconds between requests (be polite)
const RATE_LIMIT_MS = 2000;
const REQUEST_TIMEOUT_MS = 15000;

// Directories
const NORMALIZED_DIR = path.join(__dirname, '../../../scraped/normalized');
const STUBS_FILE = path.join(NORMALIZED_DIR, 'stub-products.json');
const OUTPUT_FILE = path.join(NORMALIZED_DIR, 'alternativeto-products.json');

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

interface StubProduct {
  identifier: string;
  name: string;
}

interface AlternativeToProduct {
  identifier: string;
  name: string;
  description?: string;
  url?: string;
  platforms?: string[];
  tags?: string[];
  isOpenSource: boolean;
  isFree: boolean;
  alternativeToUrl: string;
  fetchedAt: string;
}

// ─────────────────────────────────────────────────────────────────────────────
// Utility functions
// ─────────────────────────────────────────────────────────────────────────────

function log(message: string): void {
  console.log(`[alternativeto] ${message}`);
}

function logError(message: string): void {
  console.error(`[alternativeto] ERROR: ${message}`);
}

async function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function getTimestamp(): string {
  return new Date().toISOString();
}

// Platform mapping from AlternativeTo to our taxonomy
const PLATFORM_MAP: Record<string, string> = {
  'Windows': 'windows',
  'Mac': 'macos',
  'Linux': 'linux',
  'Online': 'web',
  'Web-Based': 'web',
  'Android': 'android',
  'iPhone': 'ios',
  'iPad': 'ios',
  'Chrome OS': 'chromeos',
  'Self-Hosted': 'self-hosted',
  'Browser Extension': 'browser-extension',
};

// ─────────────────────────────────────────────────────────────────────────────
// HTML Fetching and Parsing
// ─────────────────────────────────────────────────────────────────────────────

async function fetchPage(url: string): Promise<string | null> {
  try {
    const response = await axios.get(url, {
      headers: {
        'User-Agent': USER_AGENT,
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
        'Accept-Encoding': 'gzip, deflate, br',
        'Connection': 'keep-alive',
        'Upgrade-Insecure-Requests': '1',
        'Sec-Fetch-Dest': 'document',
        'Sec-Fetch-Mode': 'navigate',
        'Sec-Fetch-Site': 'none',
        'Sec-Fetch-User': '?1',
        'Cache-Control': 'max-age=0',
      },
      timeout: REQUEST_TIMEOUT_MS,
      maxRedirects: 5,
      validateStatus: (status) => status < 400,
    });

    return response.data;
  } catch (error) {
    if (axios.isAxiosError(error)) {
      if (error.response?.status === 404) {
        return null; // Product not found
      }
      if (error.response?.status === 403) {
        logError('Access forbidden - may need to slow down requests');
        return null;
      }
      if (error.response?.status === 429) {
        logError('Rate limited - waiting 60 seconds');
        await sleep(60000);
        return fetchPage(url); // Retry
      }
    }
    return null;
  }
}

function parseProductPage(html: string, identifier: string, pageUrl: string): AlternativeToProduct | null {
  const $ = cheerio.load(html);

  // Check if this is actually a product page
  const appCard = $('[data-testid="app-card"]').first();
  if (!appCard.length) {
    // Try alternative selector
    const mainContent = $('.AppPageHeader, .app-header, [class*="AppInfo"]');
    if (!mainContent.length) {
      return null;
    }
  }

  const product: AlternativeToProduct = {
    identifier,
    name: '',
    isOpenSource: false,
    isFree: false,
    alternativeToUrl: pageUrl,
    fetchedAt: getTimestamp(),
  };

  // Name - try multiple selectors
  product.name = $('h1').first().text().trim()
    || $('[data-testid="app-name"]').text().trim()
    || $('.app-name').text().trim()
    || identifier;

  // Description - try multiple selectors
  const description = $('[data-testid="app-description"]').text().trim()
    || $('.app-description').text().trim()
    || $('meta[name="description"]').attr('content')?.trim()
    || $('meta[property="og:description"]').attr('content')?.trim();

  if (description && description.length > 10 && description.length < 1000) {
    product.description = description;
  }

  // Official URL - look for website link
  const websiteLink = $('a[href*="alternativeto.net/outgoing"]').first();
  if (websiteLink.length) {
    // AlternativeTo uses redirect links, extract the actual URL from the text
    const linkText = websiteLink.text().trim();
    if (linkText.startsWith('http')) {
      product.url = linkText;
    }
  }

  // Also check for direct website link
  const directLink = $('a.website-link, a[rel="nofollow"][href^="http"]').first();
  if (directLink.length && !product.url) {
    const href = directLink.attr('href');
    if (href && !href.includes('alternativeto.net')) {
      product.url = href;
    }
  }

  // Platforms
  const platforms: string[] = [];
  $('[data-testid="platform-badge"], .platform-badge, .platforms span, .tag-platform').each((_, el) => {
    const platform = $(el).text().trim();
    const mapped = PLATFORM_MAP[platform];
    if (mapped && !platforms.includes(mapped)) {
      platforms.push(mapped);
    }
  });
  if (platforms.length > 0) {
    product.platforms = platforms;
  }

  // Tags/Categories
  const tags: string[] = [];
  $('[data-testid="tag"], .tag, .tags a, .category-tag').each((_, el) => {
    const tag = $(el).text().trim().toLowerCase();
    if (tag && tag.length > 1 && tag.length < 50 && !tags.includes(tag)) {
      // Skip platform tags
      if (!PLATFORM_MAP[tag] && !['open source', 'free', 'proprietary', 'freemium'].includes(tag)) {
        tags.push(tag);
      }
    }
  });
  if (tags.length > 0) {
    product.tags = tags.slice(0, 10); // Limit to 10 tags
  }

  // License type
  const pageText = $.text().toLowerCase();
  if (pageText.includes('open source') || pageText.includes('open-source')) {
    product.isOpenSource = true;
  }
  if (pageText.includes('free') && !pageText.includes('freemium')) {
    product.isFree = true;
  }

  // Check meta tags for more reliable info
  const licenseTag = $('[data-testid="license-badge"], .license-badge').text().toLowerCase();
  if (licenseTag.includes('open source')) {
    product.isOpenSource = true;
  }
  if (licenseTag.includes('free')) {
    product.isFree = true;
  }

  return product;
}

// ─────────────────────────────────────────────────────────────────────────────
// Product Enrichment
// ─────────────────────────────────────────────────────────────────────────────

async function enrichProduct(stub: StubProduct): Promise<AlternativeToProduct | null> {
  // Try multiple URL patterns
  const urlPatterns = [
    `${BASE_URL}/software/${stub.identifier}/`,
    `${BASE_URL}/software/${stub.identifier.replace(/-/g, '')}/`,
    `${BASE_URL}/software/${stub.name.toLowerCase().replace(/\s+/g, '-')}/`,
  ];

  for (const url of urlPatterns) {
    log(`  Trying: ${url}`);
    const html = await fetchPage(url);

    if (html) {
      const product = parseProductPage(html, stub.identifier, url);
      if (product && product.description) {
        log(`  ✓ Found: ${product.name}`);
        return product;
      }
    }

    await sleep(RATE_LIMIT_MS);
  }

  log(`  ✗ Not found on AlternativeTo`);
  return null;
}

// ─────────────────────────────────────────────────────────────────────────────
// Main Scraper
// ─────────────────────────────────────────────────────────────────────────────

interface EnrichmentOutput {
  '@context': string;
  '@type': string;
  name: string;
  description: string;
  generatedAt: string;
  numberOfItems: number;
  stats: {
    total: number;
    withDescription: number;
    withUrl: number;
    openSource: number;
    free: number;
  };
  itemListElement: AlternativeToProduct[];
}

async function runScraper(testProduct?: string): Promise<void> {
  log('Starting AlternativeTo product scraper...');

  // Load stub products
  if (!fs.existsSync(STUBS_FILE)) {
    logError(`Stub products file not found: ${STUBS_FILE}`);
    logError('Run "npm run catalog:export-stubs" first.');
    process.exit(1);
  }

  const stubsData = JSON.parse(fs.readFileSync(STUBS_FILE, 'utf-8'));
  let stubs: StubProduct[] = stubsData.itemListElement || [];
  log(`Loaded ${stubs.length} stub products`);

  // If testing single product, filter
  if (testProduct) {
    stubs = stubs.filter(s => s.identifier === testProduct);
    if (stubs.length === 0) {
      logError(`Product "${testProduct}" not found in stub products.`);
      process.exit(1);
    }
    log(`Testing single product: ${testProduct}`);
  }

  // Load existing enrichments (to resume)
  let existingEnrichments: AlternativeToProduct[] = [];
  const existingIds = new Set<string>();

  if (!testProduct && fs.existsSync(OUTPUT_FILE)) {
    const existingData = JSON.parse(fs.readFileSync(OUTPUT_FILE, 'utf-8'));
    existingEnrichments = existingData.itemListElement || [];
    for (const e of existingEnrichments) {
      existingIds.add(e.identifier);
    }
    log(`Found ${existingEnrichments.length} existing enrichments (will skip)`);
  }

  // Filter out already enriched products
  const toProcess = stubs.filter(s => !existingIds.has(s.identifier));
  log(`Processing ${toProcess.length} products...\n`);

  // Process products
  const enrichments: AlternativeToProduct[] = [...existingEnrichments];
  let enriched = 0;
  let failed = 0;

  for (let i = 0; i < toProcess.length; i++) {
    const stub = toProcess[i];
    log(`[${i + 1}/${toProcess.length}] Processing: ${stub.identifier} (${stub.name})`);

    try {
      const result = await enrichProduct(stub);
      if (result) {
        enrichments.push(result);
        enriched++;

        // Save progress periodically (every 10 products)
        if (!testProduct && enriched % 10 === 0) {
          saveOutput(enrichments);
          log(`  Saved progress: ${enrichments.length} enrichments`);
        }
      } else {
        failed++;
      }
    } catch (error) {
      logError(`Failed to enrich ${stub.identifier}: ${error}`);
      failed++;
    }

    // Rate limiting
    await sleep(RATE_LIMIT_MS);
  }

  // Final save
  if (!testProduct) {
    saveOutput(enrichments);
  }

  // Print summary
  log('\n--- Summary ---');
  log(`Total processed: ${toProcess.length}`);
  log(`Enriched: ${enriched}`);
  log(`Failed/Not found: ${failed}`);

  if (testProduct && enrichments.length > existingEnrichments.length) {
    log('\nTest result:');
    console.log(JSON.stringify(enrichments[enrichments.length - 1], null, 2));
  }
}

function saveOutput(enrichments: AlternativeToProduct[]): void {
  const stats = {
    total: enrichments.length,
    withDescription: enrichments.filter(e => e.description).length,
    withUrl: enrichments.filter(e => e.url).length,
    openSource: enrichments.filter(e => e.isOpenSource).length,
    free: enrichments.filter(e => e.isFree).length,
  };

  const output: EnrichmentOutput = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: 'AlternativeTo Product Enrichment',
    description: 'Product data scraped from AlternativeTo.net',
    generatedAt: getTimestamp(),
    numberOfItems: enrichments.length,
    stats,
    itemListElement: enrichments.sort((a, b) => a.identifier.localeCompare(b.identifier)),
  };

  fs.writeFileSync(OUTPUT_FILE, JSON.stringify(output, null, 2));
  log(`✓ Saved to: ${OUTPUT_FILE}`);
}

// ─────────────────────────────────────────────────────────────────────────────
// CLI Entry Point
// ─────────────────────────────────────────────────────────────────────────────

const args = process.argv.slice(2);
let testProduct: string | undefined;

for (let i = 0; i < args.length; i++) {
  if (args[i] === '--test' && args[i + 1]) {
    testProduct = args[i + 1];
    i++;
  }
}

runScraper(testProduct).catch(error => {
  logError(`Fatal error: ${error}`);
  process.exit(1);
});
