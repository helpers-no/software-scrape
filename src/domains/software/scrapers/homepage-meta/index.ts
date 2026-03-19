/**
 * Homepage Meta Scraper
 *
 * Scrapes meta descriptions from product homepages as fallback enrichment.
 * Extracts: title, meta description, og:description, og:image
 *
 * URL patterns tried:
 * 1. Wikidata URL (if available from wikidata-enrichment.json)
 * 2. https://{identifier}.com
 * 3. https://www.{identifier}.com
 * 4. https://{identifier}.io
 *
 * Usage:
 *   npm run scrape:homepage-meta              # Enrich all stub products
 *   npm run scrape:homepage-meta -- --test dropbox  # Test single product
 */

import * as fs from 'fs';
import * as path from 'path';
import axios from 'axios';
import * as cheerio from 'cheerio';

// ─────────────────────────────────────────────────────────────────────────────
// Configuration
// ─────────────────────────────────────────────────────────────────────────────

const USER_AGENT = 'Mozilla/5.0 (compatible; SoftwareScrape/1.0; +https://github.com/helpers-no/software-scrape)';
const SOURCE_NAME = 'homepage-meta';

// Rate limiting: 500ms between requests
const RATE_LIMIT_MS = 500;
const REQUEST_TIMEOUT_MS = 10000;

// Directories
const NORMALIZED_DIR = path.join(__dirname, '../../../../../scraped/normalized');
const STUBS_FILE = path.join(NORMALIZED_DIR, 'stub-products.json');
const WIKIDATA_FILE = path.join(NORMALIZED_DIR, 'wikidata-enrichment.json');
const OUTPUT_FILE = path.join(NORMALIZED_DIR, 'homepage-meta.json');

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

interface StubProduct {
  identifier: string;
  name: string;
}

interface WikidataEnrichment {
  identifier: string;
  url?: string;
}

interface HomepageMeta {
  identifier: string;
  url: string;
  title?: string;
  description?: string;
  ogDescription?: string;
  ogImage?: string;
  fetchedAt: string;
}

// ─────────────────────────────────────────────────────────────────────────────
// Utility functions
// ─────────────────────────────────────────────────────────────────────────────

function log(message: string): void {
  console.log(`[homepage-meta] ${message}`);
}

function logError(message: string): void {
  console.error(`[homepage-meta] ERROR: ${message}`);
}

async function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function getTimestamp(): string {
  return new Date().toISOString();
}

// Known URL patterns for common products
const KNOWN_URL_PATTERNS: Record<string, string> = {
  'google-drive': 'https://drive.google.com',
  'google-docs': 'https://docs.google.com',
  'google-sheets': 'https://sheets.google.com',
  'google-meet': 'https://meet.google.com',
  'google-calendar': 'https://calendar.google.com',
  'google-photos': 'https://photos.google.com',
  'google-maps': 'https://maps.google.com',
  'google-analytics': 'https://analytics.google.com',
  'google-ads': 'https://ads.google.com',
  'google-workspace': 'https://workspace.google.com',
  'microsoft-365': 'https://www.microsoft.com/microsoft-365',
  'microsoft-teams': 'https://www.microsoft.com/microsoft-teams',
  'microsoft-word': 'https://www.microsoft.com/microsoft-365/word',
  'microsoft-excel': 'https://www.microsoft.com/microsoft-365/excel',
  'microsoft-powerpoint': 'https://www.microsoft.com/microsoft-365/powerpoint',
  'microsoft-outlook': 'https://www.microsoft.com/microsoft-365/outlook',
  'microsoft-onedrive': 'https://www.microsoft.com/microsoft-365/onedrive',
  'aws-s3': 'https://aws.amazon.com/s3/',
  'aws-ec2': 'https://aws.amazon.com/ec2/',
  'aws-lambda': 'https://aws.amazon.com/lambda/',
  'aws-rds': 'https://aws.amazon.com/rds/',
  'azure-devops': 'https://azure.microsoft.com/products/devops',
  'azure-functions': 'https://azure.microsoft.com/products/functions',
  'gcp-compute': 'https://cloud.google.com/compute',
  'gcp-storage': 'https://cloud.google.com/storage',
  'adobe-photoshop': 'https://www.adobe.com/products/photoshop.html',
  'adobe-illustrator': 'https://www.adobe.com/products/illustrator.html',
  'adobe-premiere': 'https://www.adobe.com/products/premiere.html',
  'adobe-acrobat': 'https://www.adobe.com/acrobat.html',
  'salesforce': 'https://www.salesforce.com',
  'hubspot': 'https://www.hubspot.com',
  'mailchimp': 'https://mailchimp.com',
  'intercom': 'https://www.intercom.com',
  'zendesk': 'https://www.zendesk.com',
  'shopify': 'https://www.shopify.com',
  'stripe': 'https://stripe.com',
  'twilio': 'https://www.twilio.com',
  'sendgrid': 'https://sendgrid.com',
  'heroku': 'https://www.heroku.com',
  'vercel': 'https://vercel.com',
  'netlify': 'https://www.netlify.com',
  'cloudflare': 'https://www.cloudflare.com',
  'datadog': 'https://www.datadoghq.com',
  'splunk': 'https://www.splunk.com',
  'pagerduty': 'https://www.pagerduty.com',
  'okta': 'https://www.okta.com',
  'auth0': 'https://auth0.com',
  'tableau': 'https://www.tableau.com',
  'power-bi': 'https://powerbi.microsoft.com',
  'looker': 'https://looker.com',
  'mixpanel': 'https://mixpanel.com',
  'amplitude': 'https://amplitude.com',
  'segment': 'https://segment.com',
  'airtable': 'https://www.airtable.com',
  'monday': 'https://monday.com',
  'asana': 'https://asana.com',
  'trello': 'https://trello.com',
  'jira': 'https://www.atlassian.com/software/jira',
  'confluence': 'https://www.atlassian.com/software/confluence',
  'bitbucket': 'https://bitbucket.org',
  'figma': 'https://www.figma.com',
  'sketch': 'https://www.sketch.com',
  'invision': 'https://www.invisionapp.com',
  'canva': 'https://www.canva.com',
  'miro': 'https://miro.com',
  'notion': 'https://www.notion.so',
  'evernote': 'https://evernote.com',
  'todoist': 'https://todoist.com',
  '1password': 'https://1password.com',
  'lastpass': 'https://www.lastpass.com',
  'dashlane': 'https://www.dashlane.com',
  'zoom': 'https://zoom.us',
  'webex': 'https://www.webex.com',
  'discord': 'https://discord.com',
  'whatsapp': 'https://www.whatsapp.com',
  'telegram': 'https://telegram.org',
  'instagram': 'https://www.instagram.com',
  'facebook': 'https://www.facebook.com',
  'twitter': 'https://twitter.com',
  'linkedin': 'https://www.linkedin.com',
  'tiktok': 'https://www.tiktok.com',
  'youtube': 'https://www.youtube.com',
  'spotify': 'https://www.spotify.com',
  'netflix': 'https://www.netflix.com',
  'amazon-prime': 'https://www.amazon.com/prime',
  'hulu': 'https://www.hulu.com',
  'disney-plus': 'https://www.disneyplus.com',
};

/**
 * Generate URL candidates for a product identifier
 */
function generateUrlCandidates(identifier: string, wikidataUrl?: string): string[] {
  const urls: string[] = [];

  // 1. Wikidata URL (highest priority)
  if (wikidataUrl) {
    urls.push(wikidataUrl);
  }

  // 2. Known URL pattern
  if (KNOWN_URL_PATTERNS[identifier]) {
    urls.push(KNOWN_URL_PATTERNS[identifier]);
  }

  // 3. Standard patterns
  const baseName = identifier.replace(/-/g, '');
  urls.push(`https://${identifier}.com`);
  urls.push(`https://www.${identifier}.com`);
  urls.push(`https://${baseName}.com`);
  urls.push(`https://${identifier}.io`);
  urls.push(`https://${identifier}.co`);
  urls.push(`https://${identifier}.app`);

  // Deduplicate
  return [...new Set(urls)];
}

// ─────────────────────────────────────────────────────────────────────────────
// HTML Extraction
// ─────────────────────────────────────────────────────────────────────────────

async function fetchHomepage(url: string): Promise<string | null> {
  try {
    const response = await axios.get(url, {
      headers: {
        'User-Agent': USER_AGENT,
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.5',
      },
      timeout: REQUEST_TIMEOUT_MS,
      maxRedirects: 5,
      validateStatus: (status) => status < 400,
    });

    return response.data;
  } catch (error) {
    if (axios.isAxiosError(error)) {
      // Silent fail for common errors
      if (error.code === 'ENOTFOUND' || error.code === 'ECONNREFUSED') {
        return null;
      }
      if (error.response?.status === 403 || error.response?.status === 404) {
        return null;
      }
    }
    return null;
  }
}

function extractMeta(html: string, url: string): Omit<HomepageMeta, 'identifier' | 'fetchedAt'> {
  const $ = cheerio.load(html);

  const meta: Omit<HomepageMeta, 'identifier' | 'fetchedAt'> = {
    url,
  };

  // Title
  const title = $('title').text().trim();
  if (title && title.length > 0 && title.length < 200) {
    meta.title = title;
  }

  // Meta description
  const metaDesc = $('meta[name="description"]').attr('content')?.trim();
  if (metaDesc && metaDesc.length > 10 && metaDesc.length < 500) {
    meta.description = metaDesc;
  }

  // OpenGraph description (often better quality)
  const ogDesc = $('meta[property="og:description"]').attr('content')?.trim();
  if (ogDesc && ogDesc.length > 10 && ogDesc.length < 500) {
    meta.ogDescription = ogDesc;
  }

  // OpenGraph image
  const ogImage = $('meta[property="og:image"]').attr('content')?.trim();
  if (ogImage && ogImage.startsWith('http')) {
    meta.ogImage = ogImage;
  }

  return meta;
}

// ─────────────────────────────────────────────────────────────────────────────
// Product Enrichment
// ─────────────────────────────────────────────────────────────────────────────

async function enrichProduct(
  stub: StubProduct,
  wikidataUrl?: string
): Promise<HomepageMeta | null> {
  const urls = generateUrlCandidates(stub.identifier, wikidataUrl);
  log(`  Trying ${urls.length} URLs...`);

  for (const url of urls) {
    const html = await fetchHomepage(url);
    if (html) {
      const meta = extractMeta(html, url);

      // Check if we got useful data
      if (meta.description || meta.ogDescription) {
        log(`  ✓ Found at: ${url}`);
        return {
          identifier: stub.identifier,
          ...meta,
          fetchedAt: getTimestamp(),
        };
      }
    }

    await sleep(RATE_LIMIT_MS);
  }

  log(`  ✗ No useful meta found`);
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
    withOgDescription: number;
    withTitle: number;
  };
  itemListElement: HomepageMeta[];
}

async function runScraper(testProduct?: string): Promise<void> {
  log('Starting homepage meta scraper...');

  // Load stub products
  if (!fs.existsSync(STUBS_FILE)) {
    logError(`Stub products file not found: ${STUBS_FILE}`);
    logError('Run "npm run catalog:export-stubs" first.');
    process.exit(1);
  }

  const stubsData = JSON.parse(fs.readFileSync(STUBS_FILE, 'utf-8'));
  let stubs: StubProduct[] = stubsData.itemListElement || [];
  log(`Loaded ${stubs.length} stub products`);

  // Load Wikidata enrichments for URL hints
  const wikidataUrls = new Map<string, string>();
  if (fs.existsSync(WIKIDATA_FILE)) {
    const wikidataData = JSON.parse(fs.readFileSync(WIKIDATA_FILE, 'utf-8'));
    const enrichments: WikidataEnrichment[] = wikidataData.itemListElement || [];
    for (const e of enrichments) {
      if (e.url) {
        wikidataUrls.set(e.identifier, e.url);
      }
    }
    log(`Loaded ${wikidataUrls.size} URLs from Wikidata enrichment`);
  }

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
  let existingEnrichments: HomepageMeta[] = [];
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
  const enrichments: HomepageMeta[] = [...existingEnrichments];
  let enriched = 0;
  let failed = 0;

  for (let i = 0; i < toProcess.length; i++) {
    const stub = toProcess[i];
    log(`[${i + 1}/${toProcess.length}] Processing: ${stub.identifier}`);

    try {
      const wikidataUrl = wikidataUrls.get(stub.identifier);
      const result = await enrichProduct(stub, wikidataUrl);
      if (result) {
        enrichments.push(result);
        enriched++;

        // Save progress periodically (every 20 products)
        if (!testProduct && enriched % 20 === 0) {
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

function saveOutput(enrichments: HomepageMeta[]): void {
  const stats = {
    total: enrichments.length,
    withDescription: enrichments.filter(e => e.description).length,
    withOgDescription: enrichments.filter(e => e.ogDescription).length,
    withTitle: enrichments.filter(e => e.title).length,
  };

  const output: EnrichmentOutput = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: 'Homepage Meta Enrichment',
    description: 'Product meta descriptions scraped from homepages',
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
