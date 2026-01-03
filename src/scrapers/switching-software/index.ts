/**
 * Switching.software Scraper
 *
 * Scrapes ethical software alternatives from https://switching.software/
 * A community-maintained directory of privacy-conscious alternatives.
 *
 * License: CC-BY-SA 4.0 (descriptions can be used with attribution)
 *
 * The scraper works in phases:
 * 1. Fetch index page and extract all /replace/ URLs
 * 2. Fetch each replace page and extract alternative software entries
 * 3. Deduplicate and normalize to output format
 */

import * as fs from 'fs';
import * as path from 'path';
import * as cheerio from 'cheerio';
import { fetchWithRetry } from '../../core/http';
import { CategoryResolver } from '../../utils/resolve-category';
import { printScraperSummary, createLogger, ensureDir, sleep, slugify, getTimestamp, getDateStamp } from '../../utils/scraper-summary';
import {
  SwitchingSoftwareReplacePage,
  SwitchingSoftwareAlternative,
  NormalizedProduct,
  NormalizedAlternative,
  ApplicationCategory,
  PLATFORM_KEYWORDS,
  OPEN_SOURCE_KEYWORDS,
  SELF_HOSTED_KEYWORDS,
} from './types';

// Initialize centralized category resolver
const resolver = new CategoryResolver();
resolver.setSource('switching-software');

// ─────────────────────────────────────────────────────────────────────────────
// Configuration
// ─────────────────────────────────────────────────────────────────────────────

const BASE_URL = 'https://switching.software';
const SOURCE_NAME = 'switching.software';
const SOURCE_LICENSE = 'CC-BY-SA-4.0';

// Directories
const RAW_DIR = path.join(__dirname, '../../../scraped/raw/switching-software');
const NORMALIZED_DIR = path.join(__dirname, '../../../scraped/normalized');

// Rate limiting (be polite)
const RATE_LIMIT_MS = 1000;

// Logger
const log = createLogger('switching-software');

// ─────────────────────────────────────────────────────────────────────────────
// Platform and tag detection
// ─────────────────────────────────────────────────────────────────────────────

function detectPlatforms(text: string): string[] {
  const lowerText = text.toLowerCase();
  const platforms: string[] = [];

  for (const [platform, keywords] of Object.entries(PLATFORM_KEYWORDS)) {
    if (keywords.some(kw => lowerText.includes(kw))) {
      platforms.push(platform);
    }
  }

  return platforms;
}

function detectOpenSource(text: string): boolean {
  const lowerText = text.toLowerCase();
  return OPEN_SOURCE_KEYWORDS.some(kw => lowerText.includes(kw));
}

function detectSelfHosted(text: string): boolean {
  const lowerText = text.toLowerCase();
  return SELF_HOSTED_KEYWORDS.some(kw => lowerText.includes(kw));
}

// ─────────────────────────────────────────────────────────────────────────────
// Phase 1: Fetch and parse index page
// ─────────────────────────────────────────────────────────────────────────────

async function fetchIndexPage(): Promise<void> {
  const outputPath = path.join(RAW_DIR, 'index.html');
  if (fs.existsSync(outputPath)) {
    log(`  Using cached ${outputPath}`);
    return;
  }

  log('  Fetching index page...');
  const html = await fetchWithRetry(BASE_URL);
  ensureDir(RAW_DIR);
  fs.writeFileSync(outputPath, html);
}

function parseReplaceUrls(): string[] {
  const htmlPath = path.join(RAW_DIR, 'index.html');
  const html = fs.readFileSync(htmlPath, 'utf-8');
  const $ = cheerio.load(html);

  const urls: string[] = [];

  $('a[href*="/replace/"]').each((_, el) => {
    const href = $(el).attr('href');
    if (href) {
      // Extract the slug from the URL
      const match = href.match(/\/replace\/([^/]+)/);
      if (match) {
        const slug = match[1];
        // Avoid duplicates
        if (!urls.includes(slug)) {
          urls.push(slug);
        }
      }
    }
  });

  // Log is now in run() as part of Phase 2
  return urls;
}

// ─────────────────────────────────────────────────────────────────────────────
// Phase 2: Fetch and parse replace pages
// ─────────────────────────────────────────────────────────────────────────────

async function fetchReplacePage(slug: string): Promise<void> {
  const outputPath = path.join(RAW_DIR, 'replace', `${slug}.html`);
  if (fs.existsSync(outputPath)) {
    return; // Already cached
  }

  const url = `${BASE_URL}/replace/${slug}/`;
  const html = await fetchWithRetry(url);
  ensureDir(path.join(RAW_DIR, 'replace'));
  fs.writeFileSync(outputPath, html);
}

function parseReplacePage(slug: string): SwitchingSoftwareReplacePage {
  const htmlPath = path.join(RAW_DIR, 'replace', `${slug}.html`);
  const html = fs.readFileSync(htmlPath, 'utf-8');
  const $ = cheerio.load(html);

  // Get page title (the proprietary product name)
  const pageTitle = $('h1').first().text().trim().replace(/^Bye,\s*/i, '') || slug;

  const alternatives: SwitchingSoftwareAlternative[] = [];

  // The site uses <section class="entry"> for each alternative
  // Each entry has <h3 class="entry-title"> for the name
  $('section.entry').each((_, section) => {
    const $section = $(section);
    const name = $section.find('h3.entry-title').first().text().trim();

    if (!name) {
      return;
    }

    // Get all paragraphs for description
    const contentParts: string[] = [];
    $section.find('p').each((_, p) => {
      const text = $(p).text().trim();
      if (text) {
        contentParts.push(text);
      }
    });

    // Get first 2-3 paragraphs as description (max 500 chars)
    const description = contentParts.slice(0, 3).join(' ').substring(0, 500);

    // Find main website link - look in infobox first, then paragraphs
    let website: string | undefined;

    // Try to find project website in infobox
    $section.find('.infobox a[href^="http"]').each((_, link) => {
      const href = $(link).attr('href');
      const text = $(link).text().toLowerCase();
      if (href && !website) {
        // Skip app store links
        if (href.includes('f-droid.org') ||
            href.includes('play.google.com') ||
            href.includes('apps.apple.com') ||
            href.includes('github.com/ether/etherpad') ||
            href.includes('fossbytes.com') ||
            href.includes('web.archive.org')) {
          return;
        }
        website = href;
      }
    });

    // If no website found in infobox, try first external link in paragraphs
    if (!website) {
      $section.find('p a[href^="http"]').each((_, link) => {
        const href = $(link).attr('href');
        if (href && !website) {
          if (href.includes('switching.software') ||
              href.includes('f-droid.org') ||
              href.includes('play.google.com') ||
              href.includes('apps.apple.com')) {
            return;
          }
          website = href;
        }
      });
    }

    // Detect platforms, open source, self-hosted from full text
    const fullText = contentParts.join(' ') + ' ' + $section.find('.infobox').text();
    const platforms = detectPlatforms(fullText);
    const isOpenSource = detectOpenSource(fullText);
    const isSelfHosted = detectSelfHosted(fullText);

    if (name && description) {
      alternatives.push({
        name,
        description,
        website,
        platforms,
        isOpenSource: isOpenSource || undefined,
        isSelfHosted: isSelfHosted || undefined,
      });
    }
  });

  return {
    slug,
    name: pageTitle,
    url: `${BASE_URL}/replace/${slug}/`,
    alternatives,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Phase 3: Normalize and deduplicate
// ─────────────────────────────────────────────────────────────────────────────

function normalizeProducts(replacePages: SwitchingSoftwareReplacePage[]): {
  products: NormalizedProduct[];
  alternatives: NormalizedAlternative[];
} {
  const productMap = new Map<string, NormalizedProduct>();
  const alternativesList: NormalizedAlternative[] = [];
  const timestamp = getTimestamp();
  const dateStamp = getDateStamp();

  for (const page of replacePages) {
    const solutionIds: string[] = [];

    for (const alt of page.alternatives) {
      const id = slugify(alt.name);
      solutionIds.push(id);

      // Check if product already exists (may appear on multiple pages)
      const existing = productMap.get(id);
      if (existing) {
        // Merge: add this source URL if not already present
        const sourceExists = existing.sources.some(
          s => s.sourceUrl === page.url
        );
        if (!sourceExists) {
          existing.sources.push({
            sourceName: SOURCE_NAME,
            sourceUrl: page.url,
            license: SOURCE_LICENSE,
            fetchedAt: timestamp,
          });
        }
        // Merge platforms
        for (const platform of alt.platforms) {
          if (!existing.platforms.includes(platform)) {
            existing.platforms.push(platform);
          }
        }
        // Merge applicationCategory from this page
        const pageCategory = resolver.resolve([page.slug], id);
        for (const [taxonomy, cats] of Object.entries(pageCategory)) {
          const key = taxonomy as keyof ApplicationCategory;
          if (!existing.applicationCategory[key]) {
            existing.applicationCategory[key] = [];
          }
          for (const cat of cats as string[]) {
            if (!existing.applicationCategory[key]!.includes(cat)) {
              existing.applicationCategory[key]!.push(cat);
            }
          }
        }
        continue;
      }

      // Build tags
      const tags: string[] = [];
      if (alt.isOpenSource) tags.push('open-source');
      if (alt.isSelfHosted) tags.push('self-hosted');

      // Resolve category from the page slug (e.g., "google-drive" -> cloud-storage)
      const applicationCategory = resolver.resolve([page.slug], id);

      // Create new product
      const product: NormalizedProduct = {
        id,
        name: alt.name,
        description: alt.description,
        homepage: alt.website,
        applicationCategory,
        tags,
        platforms: alt.platforms,
        sources: [{
          sourceName: SOURCE_NAME,
          sourceUrl: page.url,
          license: SOURCE_LICENSE,
          fetchedAt: timestamp,
        }],
        updatedAt: dateStamp,
      };

      productMap.set(id, product);
    }

    // Create alternative mapping (proprietary product → ethical alternatives)
    if (solutionIds.length > 0) {
      alternativesList.push({
        id: page.slug,
        name: page.name,
        solutions: solutionIds,
        source: {
          sourceName: SOURCE_NAME,
          sourceUrl: page.url,
          fetchedAt: timestamp,
        },
      });
    }
  }

  return {
    products: Array.from(productMap.values()),
    alternatives: alternativesList,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Main scraper function
// ─────────────────────────────────────────────────────────────────────────────

export async function run(): Promise<any[]> {
  const startTime = Date.now();
  log('Starting switching.software scraper');

  // Phase 1: Discover proprietary software (what needs replacing)
  log('Phase 1: Discovering proprietary software');
  await fetchIndexPage();
  const replaceSlugs = parseReplaceUrls();

  // Phase 2: Fetch replacement pages (one per proprietary product)
  log('Phase 2: Fetching replacement pages');

  // Count cached vs to-fetch
  const cachedCount = replaceSlugs.filter(slug =>
    fs.existsSync(path.join(RAW_DIR, 'replace', `${slug}.html`))
  ).length;
  const toFetchCount = replaceSlugs.length - cachedCount;

  if (toFetchCount === 0) {
    log(`  All ${cachedCount} pages cached`);
  } else {
    log(`  ${cachedCount} cached, ${toFetchCount} to fetch`);
  }

  let fetched = 0;
  for (const slug of replaceSlugs) {
    const outputPath = path.join(RAW_DIR, 'replace', `${slug}.html`);
    const needsFetch = !fs.existsSync(outputPath);

    await fetchReplacePage(slug);
    fetched++;

    if (needsFetch) {
      log(`    Fetched: ${slug}`);
      await sleep(RATE_LIMIT_MS);
    }
  }

  // Phase 3: Parse alternatives (open source replacements for each)
  log('Phase 3: Parsing alternatives');
  log(`  Parsing ${replaceSlugs.length} pages...`);
  const replacePages: SwitchingSoftwareReplacePage[] = [];
  for (const slug of replaceSlugs) {
    try {
      const page = parseReplacePage(slug);
      replacePages.push(page);
      log(`  Parsed: ${slug} (${page.alternatives.length} alternatives)`);
    } catch (err) {
      log(`  Error parsing ${slug}: ${err}`);
    }
  }

  // Phase 4: Normalize data (convert to standard schema)
  log('Phase 4: Normalizing data');
  const { products, alternatives } = normalizeProducts(replacePages);

  // Phase 5: Write output
  ensureDir(NORMALIZED_DIR);

  const productsPath = path.join(NORMALIZED_DIR, 'switching-software.json');
  fs.writeFileSync(productsPath, JSON.stringify(products, null, 2));
  log(`Wrote ${products.length} products to ${productsPath}`);

  const alternativesPath = path.join(NORMALIZED_DIR, 'switching-software-alternatives.json');
  fs.writeFileSync(alternativesPath, JSON.stringify(alternatives, null, 2));
  log(`Wrote ${alternatives.length} alternative mappings to ${alternativesPath}`);

  // Gather stats for summary
  const duration = Date.now() - startTime;
  const openSource = products.filter(p => p.tags.includes('open-source')).length;
  const selfHosted = products.filter(p => p.tags.includes('self-hosted')).length;

  // Platform distribution
  const platformCounts: Record<string, number> = {};
  for (const p of products) {
    for (const platform of p.platforms) {
      platformCounts[platform] = (platformCounts[platform] || 0) + 1;
    }
  }

  // Category distribution by taxonomy
  const taxonomyCount: Record<string, { categories: number; assignments: number }> = {};
  for (const p of products) {
    for (const [taxonomy, categories] of Object.entries(p.applicationCategory)) {
      if (!taxonomyCount[taxonomy]) taxonomyCount[taxonomy] = { categories: 0, assignments: 0 };
      taxonomyCount[taxonomy].assignments += (categories as string[]).length;
    }
  }
  // Count unique categories per taxonomy
  const uniqueCats: Record<string, Set<string>> = {};
  for (const p of products) {
    for (const [taxonomy, categories] of Object.entries(p.applicationCategory)) {
      if (!uniqueCats[taxonomy]) uniqueCats[taxonomy] = new Set();
      for (const cat of categories as string[]) {
        uniqueCats[taxonomy].add(cat);
      }
    }
  }
  for (const [taxonomy, cats] of Object.entries(uniqueCats)) {
    if (taxonomyCount[taxonomy]) {
      taxonomyCount[taxonomy].categories = cats.size;
    }
  }

  const unmapped = resolver.getUnmapped();

  // Print standardized summary
  printScraperSummary({
    source: 'switching-software',
    duration,
    products: products.length,
    alternatives: alternatives.length,
    openSource,
    selfHosted,
    customStats: {
      'Replace Pages': replacePages.length,
    },
    platforms: platformCounts,
    taxonomyDistribution: {
      technical: taxonomyCount['technical'],
      developer: taxonomyCount['developer'],
      business: taxonomyCount['business'],
    },
    unmappedCategories: unmapped.map(u => ({ category: u.category, count: u.productCount })),
  });

  resolver.saveUnmappedReport();

  return products;
}

// Run if called directly
if (require.main === module) {
  run().catch(console.error);
}
