/**
 * OpenAlternative Scraper
 *
 * Scrapes open-source software alternatives from https://openalternative.co/
 * A curated directory of open-source alternatives to proprietary software.
 *
 * License: VERIFY - No explicit license found on site
 *
 * The scraper works in phases:
 * 1. Fetch sitemap to get all tool URLs
 * 2. Fetch each tool page and extract product data
 * 3. Fetch /alternatives page to get proprietary → open source mappings
 * 4. Normalize and deduplicate
 */

import * as fs from 'fs';
import * as path from 'path';
import * as cheerio from 'cheerio';
import { fetchWithRetry } from '../../core/http';
import { CategoryResolver } from '../../utils/resolve-category';
import {
  OpenAlternativeToolPage,
  NormalizedProduct,
  NormalizedAlternative,
  NormalizedCategory,
  ApplicationCategory,
  LICENSE_TAGS,
} from './types';

// Initialize centralized category resolver
const resolver = new CategoryResolver();
resolver.setSource('openalternative');

// ─────────────────────────────────────────────────────────────────────────────
// Configuration
// ─────────────────────────────────────────────────────────────────────────────

const BASE_URL = 'https://openalternative.co';
const SOURCE_NAME = 'openalternative';
const SOURCE_LICENSE = 'verify'; // License needs verification

// Directories
const RAW_DIR = path.join(__dirname, '../../../scraped/raw/openalternative');
const NORMALIZED_DIR = path.join(__dirname, '../../../scraped/normalized');

// Rate limiting (be polite - 500ms between requests)
const RATE_LIMIT_MS = 500;

// ─────────────────────────────────────────────────────────────────────────────
// Utility functions
// ─────────────────────────────────────────────────────────────────────────────

function ensureDir(dir: string): void {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

async function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function log(message: string): void {
  console.log(`[openalternative] ${message}`);
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function getTimestamp(): string {
  return new Date().toISOString();
}

function getDateStamp(): string {
  return new Date().toISOString().split('T')[0];
}

/**
 * Parse relative time strings like "11 hours ago" or "4 years" into ISO date.
 *
 * Uses date precision convention:
 * - Day != 01: Exact date known
 * - Day == 01: Approximate date (month precision - display as "Month Year")
 *
 * Examples:
 * - "11 hours ago" → "2025-12-30" (exact, within same day)
 * - "2 days ago" → "2025-12-28" (exact day)
 * - "3 months ago" → "2025-10-01" (month precision, day=01)
 * - "4 years ago" → "2021-12-01" (month precision, day=01)
 *
 * @param relativeTime - String like "11 hours ago", "4 years", "2 days ago"
 * @param referenceDate - The date to calculate from (usually fetch timestamp)
 * @returns ISO date string (YYYY-MM-DD) or undefined if parsing fails
 */
function parseRelativeTime(relativeTime: string, referenceDate: Date): string | undefined {
  if (!relativeTime) return undefined;

  const text = relativeTime.toLowerCase().trim();

  // Match patterns like "11 hours ago", "4 years", "2 days ago", "1 month ago"
  const match = text.match(/(\d+)\s*(hour|day|week|month|year)s?\s*(ago)?/);
  if (!match) return undefined;

  const amount = parseInt(match[1], 10);
  const unit = match[2];

  const date = new Date(referenceDate);

  switch (unit) {
    case 'hour':
      // Hours - exact date (same day)
      date.setHours(date.getHours() - amount);
      return date.toISOString().split('T')[0];

    case 'day':
      // Days - exact date
      date.setDate(date.getDate() - amount);
      return date.toISOString().split('T')[0];

    case 'week':
      // Weeks - exact date
      date.setDate(date.getDate() - (amount * 7));
      return date.toISOString().split('T')[0];

    case 'month':
      // Months - approximate, use day=01 to indicate month precision
      date.setMonth(date.getMonth() - amount);
      const yearMonth = date.toISOString().split('T')[0].slice(0, 7); // YYYY-MM
      return `${yearMonth}-01`;

    case 'year':
      // Years - approximate, we know the month but not day, use day=01
      date.setFullYear(date.getFullYear() - amount);
      const yearMonth2 = date.toISOString().split('T')[0].slice(0, 7); // YYYY-MM
      return `${yearMonth2}-01`;

    default:
      return undefined;
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Phase 1: Fetch sitemap and extract tool URLs
// ─────────────────────────────────────────────────────────────────────────────

async function fetchSitemap(): Promise<string[]> {
  const sitemapPath = path.join(RAW_DIR, 'sitemap-0.xml');

  if (!fs.existsSync(sitemapPath)) {
    log('Fetching sitemap...');
    ensureDir(RAW_DIR);
    const xml = await fetchWithRetry(`${BASE_URL}/sitemap-0.xml`);
    fs.writeFileSync(sitemapPath, xml);
  }

  const xml = fs.readFileSync(sitemapPath, 'utf-8');
  const $ = cheerio.load(xml, { xmlMode: true });

  const toolSlugs: string[] = [];
  $('url > loc').each((_, el) => {
    const url = $(el).text();
    // Extract tool slug from URL like https://openalternative.co/nextcloud
    const match = url.match(/openalternative\.co\/([a-z0-9-]+)$/);
    if (match) {
      const slug = match[1];
      // Skip non-tool pages
      if (!['categories', 'alternatives', 'stacks', 'tags', 'licenses',
            'about', 'advertise', 'submit', 'blog', 'rss', 'self-hosted',
            'latest', 'coming-soon', 'discounts', 'sponsor'].includes(slug)) {
        toolSlugs.push(slug);
      }
    }
  });

  log(`Found ${toolSlugs.length} tool URLs in sitemap`);
  return toolSlugs;
}

// ─────────────────────────────────────────────────────────────────────────────
// Phase 2: Fetch and parse tool pages
// ─────────────────────────────────────────────────────────────────────────────

async function fetchToolPage(slug: string): Promise<string | null> {
  const outputPath = path.join(RAW_DIR, 'tools', `${slug}.html`);

  if (fs.existsSync(outputPath)) {
    return fs.readFileSync(outputPath, 'utf-8');
  }

  try {
    const url = `${BASE_URL}/${slug}`;
    const html = await fetchWithRetry(url);
    ensureDir(path.join(RAW_DIR, 'tools'));
    fs.writeFileSync(outputPath, html);
    return html;
  } catch (err) {
    log(`  Error fetching ${slug}: ${err}`);
    return null;
  }
}

function parseToolPage(slug: string, html: string): OpenAlternativeToolPage | null {
  const $ = cheerio.load(html);

  // Extract name from h1
  const name = $('h1').first().text().trim();
  if (!name) {
    return null;
  }

  // Extract description from meta description
  const description = $('meta[name="description"]').attr('content') || '';

  // Extract website URL (main CTA link)
  let website: string | undefined;
  $('a[href*="?utm_source=openalternative"]').each((_, el) => {
    const href = $(el).attr('href');
    if (href && !website) {
      // Remove UTM params
      website = href.split('?')[0];
    }
  });

  // Extract repository URL
  let repository: string | undefined;
  $('a[href*="github.com/"]').each((_, el) => {
    const href = $(el).attr('href');
    if (href && !repository && !href.includes('github.com/topics')) {
      repository = href;
    }
  });

  // Extract license from /licenses/ link
  let license: string | undefined;
  $('a[href*="/licenses/"]').each((_, el) => {
    const href = $(el).attr('href');
    if (href) {
      const match = href.match(/\/licenses\/([a-z0-9-]+)/);
      if (match) {
        license = match[1];
      }
    }
  });

  // Extract categories from the "Categories:" section only
  // HTML structure: <strong>Categories:</strong><div><a>...</a><a>...</a></div>
  const categories: string[] = [];
  $('strong:contains("Categories:")').first().next('div').find('a[href*="/categories/"]').each((_, link) => {
    const href = $(link).attr('href');
    if (href) {
      const match = href.match(/\/categories\/(.+)/);
      if (match) {
        const fullPath = match[1];
        const lastSegment = fullPath.split('/').pop();
        if (lastSegment && !categories.includes(lastSegment)) {
          categories.push(lastSegment);
        }
      }
    }
  });

  // Extract tags from the "Tags:" section
  // HTML structure: <h4>Tags:</h4><div><a href="/tags/...">...</a></div>
  const tags: string[] = [];
  $('h4:contains("Tags:")').next('div').find('a[href^="/tags/"]').each((_, link) => {
    const href = $(link).attr('href');
    if (href) {
      const match = href.match(/\/tags\/([a-z0-9-]+)/);
      if (match && !tags.includes(match[1])) {
        tags.push(match[1]);
      }
    }
  });

  // Extract "alternative to" products from the specific section
  // HTML structure: <p>Open Source Alternative to:</p><div><a href="/alternatives/...">...</a></div>
  const alternativeTo: string[] = [];
  $('p:contains("Open Source Alternative to")').next('div').find('a[href^="/alternatives/"]').each((_, link) => {
    const href = $(link).attr('href');
    if (href) {
      const match = href.match(/\/alternatives\/([a-z0-9-]+)/);
      if (match) {
        const altSlug = match[1];
        if (!alternativeTo.includes(altSlug)) {
          alternativeTo.push(altSlug);
        }
      }
    }
  });

  // Extract "Built with" tech stack
  // HTML structure: <strong>Built with:</strong><div><a href="/stacks/...">...</a></div>
  const builtWith: string[] = [];
  $('strong:contains("Built with:")').next('div').find('a[href^="/stacks/"]').each((_, link) => {
    const href = $(link).attr('href');
    if (href) {
      const match = href.match(/\/stacks\/([a-z0-9.-]+)/);
      if (match && !builtWith.includes(match[1])) {
        builtWith.push(match[1]);
      }
    }
  });

  // === Extract GitHub stats from hidden S:1 div ===
  let stars: number | undefined;
  let forks: number | undefined;
  let lastCommit: string | undefined;
  let repositoryAge: string | undefined;

  const s1Content = $('div#S\\:1').html() || '';
  if (s1Content) {
    const starsMatch = s1Content.match(/Stars<\/span>.*?<span[^>]*>([0-9,]+)<\/span>/);
    const forksMatch = s1Content.match(/Forks<\/span>.*?<span[^>]*>([0-9,]+)<\/span>/);
    const commitMatch = s1Content.match(/Last commit<\/span>.*?<span[^>]*[^>]*>([^<]+)<\/span>/);
    const ageMatch = s1Content.match(/Repository age<\/span>.*?<span[^>]*[^>]*>([^<]+)<\/span>/);

    if (starsMatch) stars = parseInt(starsMatch[1].replace(/,/g, ''), 10);
    if (forksMatch) forks = parseInt(forksMatch[1].replace(/,/g, ''), 10);
    if (commitMatch) lastCommit = commitMatch[1].trim();
    if (ageMatch) repositoryAge = ageMatch[1].trim();
  }

  // === Extract similar alternatives from hidden S:4 div ===
  const similarAlternatives: string[] = [];
  const s4Content = $('div#S\\:4').html() || '';
  if (s4Content) {
    // Match href="/slug" patterns for tool links
    const toolLinks = s4Content.match(/href="\/([a-z0-9-]+)"[^>]*>.*?<h3/g) || [];
    for (const match of toolLinks) {
      const slugMatch = match.match(/href="\/([a-z0-9-]+)"/);
      if (slugMatch && slugMatch[1] !== slug && !similarAlternatives.includes(slugMatch[1])) {
        // Filter out non-tool slugs
        const toolSlug = slugMatch[1];
        if (!['categories', 'alternatives', 'stacks', 'tags', 'licenses', 'advertise', 'submit'].includes(toolSlug)) {
          similarAlternatives.push(toolSlug);
        }
      }
    }
  }

  // === Extract JSON-LD structured data ===
  let rating: number | undefined;
  let ratingCount: number | undefined;
  let operatingSystem: string | undefined;
  let softwareVersion: string | undefined;
  let applicationCategory: string | undefined;

  $('script[type="application/ld+json"]').each((_, el) => {
    try {
      const jsonText = $(el).html();
      if (jsonText) {
        const data = JSON.parse(jsonText);
        const graph = data['@graph'] || [data];
        for (const item of graph) {
          if (item['@type'] === 'SoftwareApplication') {
            if (item.aggregateRating) {
              rating = parseFloat(item.aggregateRating.ratingValue);
              ratingCount = parseInt(item.aggregateRating.ratingCount, 10);
            }
            operatingSystem = item.operatingSystem;
            softwareVersion = item.softwareVersion;
            applicationCategory = item.applicationCategory;
            break;
          }
        }
      }
    } catch (e) {
      // Ignore JSON parse errors
    }
  });

  // Check for self-hosted: look for the text "self-hosted" in the description
  // or check if the product has a /self-hosted tag in the page
  let isSelfHosted = false;
  if (description.toLowerCase().includes('self-hosted') || description.toLowerCase().includes('self hosted')) {
    isSelfHosted = true;
  }
  // Also check tags
  if (tags.includes('self-hosting') || tags.includes('self-hosted')) {
    isSelfHosted = true;
  }

  return {
    slug,
    name,
    description,
    website,
    repository,
    license,
    categories,
    tags,
    alternativeTo,
    builtWith,
    stars,
    forks,
    lastCommit,
    repositoryAge,
    similarAlternatives,
    rating,
    ratingCount,
    operatingSystem,
    softwareVersion,
    applicationCategory,
    isSelfHosted,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Phase 3: Fetch alternatives listing
// ─────────────────────────────────────────────────────────────────────────────

async function fetchAlternativesListing(): Promise<Map<string, string[]>> {
  const alternativesMap = new Map<string, string[]>();
  const listingPath = path.join(RAW_DIR, 'alternatives-listing.html');

  // Fetch the alternatives index page
  if (!fs.existsSync(listingPath)) {
    log('Fetching alternatives listing...');
    const html = await fetchWithRetry(`${BASE_URL}/alternatives`);
    fs.writeFileSync(listingPath, html);
  }

  // We'll build the alternatives map from individual tool pages instead
  // since each tool page lists what it's an alternative to
  return alternativesMap;
}

// ─────────────────────────────────────────────────────────────────────────────
// Phase 4: Fetch categories
// ─────────────────────────────────────────────────────────────────────────────

async function fetchCategories(): Promise<NormalizedCategory[]> {
  const categoriesPath = path.join(RAW_DIR, 'categories.html');

  if (!fs.existsSync(categoriesPath)) {
    log('Fetching categories page...');
    const html = await fetchWithRetry(`${BASE_URL}/categories`);
    fs.writeFileSync(categoriesPath, html);
  }

  const html = fs.readFileSync(categoriesPath, 'utf-8');
  const $ = cheerio.load(html);
  const timestamp = getTimestamp();

  const categories: NormalizedCategory[] = [];
  const seen = new Set<string>();

  // Extract categories from links
  $('a[href*="/categories/"]').each((_, el) => {
    const href = $(el).attr('href');
    const text = $(el).text().trim();

    if (href && text) {
      const match = href.match(/\/categories\/(.+)/);
      if (match) {
        const fullPath = match[1];
        const segments = fullPath.split('/');
        const id = segments[segments.length - 1];

        if (!seen.has(id)) {
          seen.add(id);

          // Extract product count if available (e.g., "40 options")
          const countMatch = text.match(/(\d+)\s*(?:options?|tools?)/i);
          const productCount = countMatch ? parseInt(countMatch[1], 10) : 0;

          // Determine parent category
          const parentSlug = segments.length > 1 ? segments[segments.length - 2] : undefined;

          // Clean name (remove count suffix)
          const name = text.replace(/\s*\(\d+\s*(?:options?|tools?)\)/i, '').trim();

          categories.push({
            id,
            name: name || id.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase()),
            parentCategory: parentSlug,
            productCount,
            source: {
              sourceName: SOURCE_NAME,
              sourceUrl: `${BASE_URL}${href}`,
              fetchedAt: timestamp,
            },
          });
        }
      }
    }
  });

  return categories;
}

// ─────────────────────────────────────────────────────────────────────────────
// Phase 5: Normalize and output
// ─────────────────────────────────────────────────────────────────────────────

function normalizeProducts(tools: OpenAlternativeToolPage[]): {
  products: NormalizedProduct[];
  alternatives: NormalizedAlternative[];
} {
  const timestamp = getTimestamp();
  const dateStamp = getDateStamp();

  // Build alternatives map: proprietary product → [open source alternatives]
  const alternativesMap = new Map<string, Set<string>>();

  const products: NormalizedProduct[] = tools.map(tool => {
    // Build tags - start with scraped tags from page
    const tags: string[] = [...tool.tags];
    if (tool.license) {
      const licenseTag = LICENSE_TAGS[tool.license.toLowerCase()] || tool.license.toLowerCase();
      if (!tags.includes(licenseTag)) {
        tags.push(licenseTag);
      }
    }
    if (tool.isSelfHosted && !tags.includes('self-hosted')) {
      tags.push('self-hosted');
    }
    if (!tags.includes('open-source')) {
      tags.push('open-source'); // All products on OpenAlternative are open source
    }

    // Parse operating system into platforms
    const platforms: string[] = [];
    if (tool.operatingSystem) {
      const osMap: Record<string, string> = {
        'windows': 'windows',
        'macos': 'macos',
        'linux': 'linux',
        'web': 'web',
        'android': 'android',
        'ios': 'ios',
      };
      for (const os of tool.operatingSystem.split(',').map(s => s.trim().toLowerCase())) {
        const platform = osMap[os];
        if (platform && !platforms.includes(platform)) {
          platforms.push(platform);
        }
      }
    }

    // Track alternatives
    for (const altTo of tool.alternativeTo) {
      if (!alternativesMap.has(altTo)) {
        alternativesMap.set(altTo, new Set());
      }
      alternativesMap.get(altTo)!.add(tool.slug);
    }

    // Calculate dates from relative time strings
    const referenceDate = new Date(timestamp);
    const lastCommitDate = tool.lastCommit
      ? parseRelativeTime(tool.lastCommit, referenceDate)
      : undefined;
    const firstCommitDate = tool.repositoryAge
      ? parseRelativeTime(tool.repositoryAge, referenceDate)
      : undefined;

    // Resolve categories using centralized resolver
    const applicationCategory = resolver.resolve(tool.categories, tool.slug);

    return {
      id: tool.slug,
      name: tool.name,
      description: tool.description,
      homepage: tool.website,
      repository: tool.repository,
      applicationCategory,
      tags,
      platforms,
      builtWith: tool.builtWith.length > 0 ? tool.builtWith : undefined,
      stars: tool.stars,
      forks: tool.forks,
      lastCommitDate,
      firstCommitDate,
      similarTo: tool.similarAlternatives.length > 0 ? tool.similarAlternatives : undefined,
      alternativeTo: tool.alternativeTo.length > 0 ? tool.alternativeTo : undefined,
      rating: tool.rating,
      ratingCount: tool.ratingCount,
      sources: [{
        sourceName: SOURCE_NAME,
        sourceUrl: `${BASE_URL}/${tool.slug}`,
        rawId: tool.slug,
        license: SOURCE_LICENSE,
        fetchedAt: timestamp,
      }],
      updatedAt: dateStamp,
    };
  });

  // Convert alternatives map to array
  const alternatives: NormalizedAlternative[] = Array.from(alternativesMap.entries())
    .filter(([_, solutions]) => solutions.size > 0)
    .map(([proprietaryId, solutions]) => ({
      id: proprietaryId,
      name: proprietaryId.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase()),
      solutions: Array.from(solutions).sort(),
      source: {
        sourceName: SOURCE_NAME,
        sourceUrl: `${BASE_URL}/alternatives/${proprietaryId}`,
        fetchedAt: timestamp,
      },
    }))
    .sort((a, b) => a.id.localeCompare(b.id));

  return { products, alternatives };
}

// ─────────────────────────────────────────────────────────────────────────────
// Main scraper function
// ─────────────────────────────────────────────────────────────────────────────

export async function run(): Promise<any[]> {
  log('Starting OpenAlternative scraper...');

  // Phase 1: Get tool URLs from sitemap
  const toolSlugs = await fetchSitemap();

  // Phase 2: Fetch and parse all tool pages
  log(`Fetching ${toolSlugs.length} tool pages...`);
  const tools: OpenAlternativeToolPage[] = [];
  let fetched = 0;
  let errors = 0;

  for (const slug of toolSlugs) {
    const outputPath = path.join(RAW_DIR, 'tools', `${slug}.html`);
    const needsFetch = !fs.existsSync(outputPath);

    const html = await fetchToolPage(slug);
    fetched++;

    if (html) {
      const tool = parseToolPage(slug, html);
      if (tool) {
        tools.push(tool);
      }
    } else {
      errors++;
    }

    if (needsFetch) {
      if (fetched % 50 === 0) {
        log(`  Progress: ${fetched}/${toolSlugs.length} (${tools.length} parsed, ${errors} errors)`);
      }
      await sleep(RATE_LIMIT_MS);
    }
  }

  log(`Parsed ${tools.length} tools (${errors} errors)`);

  // Phase 3: Fetch categories
  const categories = await fetchCategories();
  log(`Found ${categories.length} categories`);

  // Phase 4: Normalize
  log('Normalizing data...');
  const { products, alternatives } = normalizeProducts(tools);

  // Phase 5: Write output
  ensureDir(NORMALIZED_DIR);

  const productsPath = path.join(NORMALIZED_DIR, 'openalternative.json');
  fs.writeFileSync(productsPath, JSON.stringify(products, null, 2));
  log(`Wrote ${products.length} products to ${productsPath}`);

  const categoriesPath = path.join(NORMALIZED_DIR, 'openalternative-categories.json');
  fs.writeFileSync(categoriesPath, JSON.stringify(categories, null, 2));
  log(`Wrote ${categories.length} categories to ${categoriesPath}`);

  const alternativesPath = path.join(NORMALIZED_DIR, 'openalternative-alternatives.json');
  fs.writeFileSync(alternativesPath, JSON.stringify(alternatives, null, 2));
  log(`Wrote ${alternatives.length} alternative mappings to ${alternativesPath}`);

  // Summary
  log('');
  log('=== Summary ===');
  log(`Tools scraped: ${tools.length}`);
  log(`Products output: ${products.length}`);
  log(`Categories: ${categories.length}`);
  log(`Alternative mappings: ${alternatives.length}`);
  log(`Products with repository: ${products.filter(p => p.repository).length}`);
  log(`Products with license: ${products.filter(p => p.tags.some(t => LICENSE_TAGS[t] || t.includes('-'))).length}`);
  log(`Self-hosted products: ${products.filter(p => p.tags.includes('self-hosted')).length}`);
  log(`Products with GitHub stats: ${products.filter(p => p.stars !== undefined).length}`);
  log(`Products with ratings: ${products.filter(p => p.rating !== undefined).length}`);
  log(`Products with similar alternatives: ${products.filter(p => p.similarTo && p.similarTo.length > 0).length}`);
  log(`Products with alternativeTo: ${products.filter(p => p.alternativeTo && p.alternativeTo.length > 0).length}`);
  log(`Products with built-with info: ${products.filter(p => p.builtWith && p.builtWith.length > 0).length}`);
  log(`Products with platforms: ${products.filter(p => p.platforms.length > 0).length}`);
  log(`Products with categories: ${products.filter(p => Object.keys(p.applicationCategory).length > 0).length}`);

  // Category distribution by taxonomy
  const taxonomyCount: Record<string, Record<string, number>> = {};
  for (const p of products) {
    for (const [taxonomy, cats] of Object.entries(p.applicationCategory)) {
      if (!taxonomyCount[taxonomy]) taxonomyCount[taxonomy] = {};
      for (const cat of cats as string[]) {
        taxonomyCount[taxonomy][cat] = (taxonomyCount[taxonomy][cat] || 0) + 1;
      }
    }
  }
  log('');
  log('Category distribution by taxonomy:');
  for (const [taxonomy, cats] of Object.entries(taxonomyCount)) {
    const total = Object.values(cats).reduce((a, b) => a + b, 0);
    log(`  ${taxonomy}: ${Object.keys(cats).length} categories, ${total} assignments`);
  }

  // Unmapped categories
  const unmapped = resolver.getUnmapped();
  if (unmapped.length > 0) {
    log(`Unmapped categories: ${unmapped.length}`);
    unmapped.slice(0, 20).forEach(u => log(`  ${u.category}: ${u.productCount} products`));
    if (unmapped.length > 20) {
      log(`  ... and ${unmapped.length - 20} more`);
    }
  }
  resolver.saveUnmappedReport();

  return products;
}

// Run if called directly
if (require.main === module) {
  run().catch(console.error);
}
