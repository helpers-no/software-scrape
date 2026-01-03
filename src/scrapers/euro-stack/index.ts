/**
 * Euro-Stack Scraper
 *
 * Scrapes software solutions from https://euro-stack.com/
 * A directory of European-made and European-supported digital solutions.
 *
 * The scraper works in phases:
 * 1. Fetch categories page and parse category list
 * 2. Fetch all category pages and extract solution slugs
 * 3. Fetch all solution detail pages
 * 4. Parse solution details and normalize to Software interface
 *
 * Raw data is cached in scraped/raw/euro-stack/ to enable resumable runs.
 */

import * as fs from 'fs';
import * as path from 'path';
import * as cheerio from 'cheerio';
import { fetchWithRetry } from '../../core/http';
import { Software, SourceProvenance } from '../../core/schema';
import { CategoryResolver } from '../../utils/resolve-category';
import { printScraperSummary, createLogger, ensureDir, sleep, getTimestamp, getDateStamp } from '../../utils/scraper-summary';
import {
  EuroStackCategory,
  EuroStackSolutionIndex,
  EuroStackSolutionDetails,
  EuroStackAlternativeIndex,
  EuroStackAlternativeDetails,
  NormalizedCategory,
  NormalizedAlternative,
} from './types';

// Initialize centralized category resolver
const resolver = new CategoryResolver();
resolver.setSource('euro-stack');

// Directories
const RAW_DIR = path.join(__dirname, '../../../scraped/raw/euro-stack');
const NORMALIZED_DIR = path.join(__dirname, '../../../scraped/normalized');
const CATEGORIES_DIR = path.join(RAW_DIR, 'categories');
const SOLUTIONS_DIR = path.join(RAW_DIR, 'solutions');
const ALTERNATIVES_DIR = path.join(RAW_DIR, 'alternatives');

// Rate limiting
const RATE_LIMIT_MS = 500;

// Logger
const log = createLogger('euro-stack');

// ─────────────────────────────────────────────────────────────────────────────
// Phase 1: Categories
// ─────────────────────────────────────────────────────────────────────────────

async function fetchCategoriesPage(): Promise<void> {
  const outputPath = path.join(RAW_DIR, 'categories.html');
  if (fs.existsSync(outputPath)) {
    log(`  Using cached ${outputPath}`);
    return;
  }

  log('  Fetching categories page...');
  const html = await fetchWithRetry('https://euro-stack.com/categories/');
  ensureDir(RAW_DIR);
  fs.writeFileSync(outputPath, html);
}

function parseCategories(): EuroStackCategory[] {
  const htmlPath = path.join(RAW_DIR, 'categories.html');
  const html = fs.readFileSync(htmlPath, 'utf-8');
  const $ = cheerio.load(html);

  const categories: EuroStackCategory[] = [];

  $('li.col-span-1').each((_, el) => {
    const $el = $(el);
    const $link = $el.find('a[href*="/categories/"]').first();
    const href = $link.attr('href') || '';

    const match = href.match(/\/categories\/([^/]+)/);
    if (!match) return;
    const slug = match[1];

    const name = $el.find('h3').text().trim();
    if (!name) return;

    const description = $el.find('p.text-neutral-600').text().trim();
    const fullText = $el.text();
    const countMatch = fullText.match(/(\d+)\s+solutions?/);
    const solutionCount = countMatch ? parseInt(countMatch[1], 10) : 0;

    categories.push({ slug, name, description, solutionCount });
  });

  return categories;
}

// ─────────────────────────────────────────────────────────────────────────────
// Phase 2: Solution Discovery
// ─────────────────────────────────────────────────────────────────────────────

async function fetchCategoryPages(categories: EuroStackCategory[]): Promise<void> {
  ensureDir(CATEGORIES_DIR);

  // Count cached upfront
  const cachedCount = categories.filter(c =>
    fs.existsSync(path.join(CATEGORIES_DIR, `${c.slug}.html`))
  ).length;
  const toFetchCount = categories.length - cachedCount;

  if (toFetchCount === 0) {
    log(`  All ${cachedCount} category pages cached`);
    return;
  }

  log(`  ${cachedCount} cached, ${toFetchCount} to fetch`);

  let fetched = 0;

  for (const category of categories) {
    const outputPath = path.join(CATEGORIES_DIR, `${category.slug}.html`);
    if (fs.existsSync(outputPath)) {
      continue;
    }

    const url = `https://euro-stack.com/categories/${category.slug}`;
    try {
      const html = await fetchWithRetry(url);
      fs.writeFileSync(outputPath, html);
      fetched++;
      await sleep(RATE_LIMIT_MS);
    } catch (err) {
      log(`  ERROR fetching ${category.slug}: ${err}`);
    }
  }

  log(`  Fetched ${fetched} category pages`);
}

function parseSolutionSlugs(categories: EuroStackCategory[]): EuroStackSolutionIndex[] {
  const solutionCategories: Record<string, string[]> = {};

  for (const category of categories) {
    const htmlPath = path.join(CATEGORIES_DIR, `${category.slug}.html`);
    if (!fs.existsSync(htmlPath)) continue;

    const html = fs.readFileSync(htmlPath, 'utf-8');
    const $ = cheerio.load(html);

    $('li.col-span-1 a[href*="/solutions/"]').each((_, el) => {
      const href = $(el).attr('href') || '';
      const match = href.match(/\/solutions\/([^/]+)/);
      if (match) {
        const slug = match[1];
        if (!solutionCategories[slug]) {
          solutionCategories[slug] = [];
        }
        if (!solutionCategories[slug].includes(category.slug)) {
          solutionCategories[slug].push(category.slug);
        }
      }
    });
  }

  return Object.entries(solutionCategories)
    .map(([slug, cats]) => ({ slug, categories: cats.sort() }))
    .sort((a, b) => a.slug.localeCompare(b.slug));
}

// ─────────────────────────────────────────────────────────────────────────────
// Phase 3: Solution Details
// ─────────────────────────────────────────────────────────────────────────────

async function fetchSolutionPages(solutions: EuroStackSolutionIndex[]): Promise<void> {
  ensureDir(SOLUTIONS_DIR);

  // Count cached upfront
  const cachedCount = solutions.filter(s =>
    fs.existsSync(path.join(SOLUTIONS_DIR, `${s.slug}.html`))
  ).length;
  const toFetchCount = solutions.length - cachedCount;

  if (toFetchCount === 0) {
    log(`  All ${cachedCount} product pages cached`);
    return;
  }

  log(`  ${cachedCount} cached, ${toFetchCount} to fetch`);

  let fetched = 0;
  let errors = 0;

  for (let i = 0; i < solutions.length; i++) {
    const solution = solutions[i];
    const outputPath = path.join(SOLUTIONS_DIR, `${solution.slug}.html`);

    if (fs.existsSync(outputPath)) {
      continue;
    }

    const url = `https://euro-stack.com/solutions/${solution.slug}`;
    try {
      if (fetched % 50 === 0 && fetched > 0) {
        log(`  Fetching products: ${fetched}/${toFetchCount}...`);
      }
      const html = await fetchWithRetry(url);
      fs.writeFileSync(outputPath, html);
      fetched++;
      await sleep(RATE_LIMIT_MS);
    } catch (err) {
      log(`  ERROR fetching ${solution.slug}: ${err}`);
      errors++;
    }
  }

  log(`  Fetched ${fetched} product pages (${errors} errors)`);
}

function parseSolutionDetails(solutions: EuroStackSolutionIndex[]): EuroStackSolutionDetails[] {
  const details: EuroStackSolutionDetails[] = [];
  const total = solutions.length;
  let processed = 0;
  const progressInterval = total < 100 ? 10 : 100;

  log(`  Parsing ${total} products...`);

  for (const indexEntry of solutions) {
    const htmlPath = path.join(SOLUTIONS_DIR, `${indexEntry.slug}.html`);
    if (!fs.existsSync(htmlPath)) {
      processed++;
      continue;
    }

    const html = fs.readFileSync(htmlPath, 'utf-8');
    const $ = cheerio.load(html);

    const name = $('h1').first().text().trim();
    if (!name) continue;

    const description = $('meta[name="description"]').attr('content')?.trim()
      || $('p.italic').first().text().trim()
      || '';

    let isOpenSource: boolean | undefined;
    let isEuropean: boolean | undefined;
    let country: string | undefined;

    $('dt.text-gray-500').each((_, el) => {
      const label = $(el).text().trim();
      const value = $(el).next('dd').text().trim();

      switch (label) {
        case 'Open Source':
          isOpenSource = value.includes('✅');
          break;
        case 'European':
          isEuropean = value.includes('✅');
          break;
        case 'Country':
          country = value || undefined;
          break;
      }
    });

    let homepage: string | undefined;
    let sourceCode: string | undefined;

    $('ul li').each((_, el) => {
      const text = $(el).text().trim();
      const link = $(el).find('a').attr('href');

      if (text.startsWith('Home:') && link) {
        homepage = link;
      } else if (text.startsWith('Source code:') && link) {
        sourceCode = link;
      }
    });

    details.push({
      slug: indexEntry.slug,
      name,
      description,
      country,
      isOpenSource,
      isEuropean,
      homepage,
      sourceCode,
      categories: indexEntry.categories,
    });

    processed++;
    // Show progress (every 10 for small sets, every 100 for large)
    if (processed % progressInterval === 0) {
      log(`  Progress: ${processed}/${total} (${details.length} parsed)`);
    }
  }

  return details;
}

// ─────────────────────────────────────────────────────────────────────────────
// Phase 4: Normalization
// ─────────────────────────────────────────────────────────────────────────────

function buildTags(solution: EuroStackSolutionDetails): string[] {
  const tags: string[] = [];
  if (solution.country) tags.push(`country:${solution.country}`);
  if (solution.isOpenSource) tags.push('open-source');
  if (solution.isEuropean) tags.push('european');
  return tags;
}

function buildProvenance(solution: EuroStackSolutionDetails): SourceProvenance {
  return {
    sourceName: 'euro-stack',
    sourceUrl: `https://euro-stack.com/solutions/${solution.slug}`,
    rawId: solution.slug,
    fetchedAt: getTimestamp(),
  };
}

function normalize(details: EuroStackSolutionDetails[]): Software[] {
  return details.map(solution => ({
    id: solution.slug,
    name: solution.name,
    description: solution.description || undefined,
    homepage: solution.homepage || undefined,
    applicationCategory: resolver.resolve(solution.categories, solution.slug),
    tags: buildTags(solution),
    sources: [buildProvenance(solution)],
    updatedAt: getTimestamp(),
  }));
}

function normalizeCategories(categories: EuroStackCategory[]): NormalizedCategory[] {
  const fetchedAt = getTimestamp();
  return categories.map(cat => ({
    id: cat.slug,
    name: cat.name,
    description: cat.description,
    solutionCount: cat.solutionCount,
    source: {
      sourceName: 'euro-stack',
      sourceUrl: `https://euro-stack.com/categories/${cat.slug}`,
      fetchedAt,
    },
  }));
}

function normalizeAlternatives(alternatives: EuroStackAlternativeDetails[]): NormalizedAlternative[] {
  const fetchedAt = getTimestamp();
  return alternatives.map(alt => ({
    id: alt.slug,
    name: alt.name,
    solutions: alt.solutions,
    source: {
      sourceName: 'euro-stack',
      sourceUrl: `https://euro-stack.com/alternatives/${alt.slug}`,
      fetchedAt,
    },
  }));
}

// ─────────────────────────────────────────────────────────────────────────────
// Phase 5: Alternatives
// ─────────────────────────────────────────────────────────────────────────────

async function fetchAlternativesPage(): Promise<void> {
  const outputPath = path.join(RAW_DIR, 'alternatives.html');
  if (fs.existsSync(outputPath)) {
    log(`  Using cached ${outputPath}`);
    return;
  }

  log('  Fetching replacements page...');
  const html = await fetchWithRetry('https://euro-stack.com/alternatives/');
  ensureDir(RAW_DIR);
  fs.writeFileSync(outputPath, html);
}

function parseAlternativesList(): EuroStackAlternativeIndex[] {
  const htmlPath = path.join(RAW_DIR, 'alternatives.html');
  const html = fs.readFileSync(htmlPath, 'utf-8');
  const $ = cheerio.load(html);

  const alternatives: EuroStackAlternativeIndex[] = [];

  $('li.col-span-1').each((_, el) => {
    const $el = $(el);
    const $link = $el.find('a[href*="/alternatives/"]').first();
    const href = $link.attr('href') || '';

    const match = href.match(/\/alternatives\/([^/]+)/);
    if (!match) return;
    const slug = match[1];

    const name = $el.find('h3').text().trim();
    if (!name) return;

    const fullText = $el.text();
    const countMatch = fullText.match(/(\d+)\s+solutions?/);
    const solutionCount = countMatch ? parseInt(countMatch[1], 10) : 0;

    alternatives.push({ slug, name, solutionCount });
  });

  return alternatives;
}

async function fetchAlternativePages(alternatives: EuroStackAlternativeIndex[]): Promise<void> {
  ensureDir(ALTERNATIVES_DIR);

  // Count cached upfront
  const cachedCount = alternatives.filter(a =>
    fs.existsSync(path.join(ALTERNATIVES_DIR, `${a.slug}.html`))
  ).length;
  const toFetchCount = alternatives.length - cachedCount;

  if (toFetchCount === 0) {
    log(`  All ${cachedCount} mapping pages cached`);
    return;
  }

  log(`  ${cachedCount} cached, ${toFetchCount} to fetch`);

  let fetched = 0;
  let errors = 0;

  for (let i = 0; i < alternatives.length; i++) {
    const alt = alternatives[i];
    const outputPath = path.join(ALTERNATIVES_DIR, `${alt.slug}.html`);

    if (fs.existsSync(outputPath)) {
      continue;
    }

    const url = `https://euro-stack.com/alternatives/${alt.slug}`;
    try {
      if (fetched % 20 === 0 && fetched > 0) {
        log(`  Fetching mappings: ${fetched}/${toFetchCount}...`);
      }
      const html = await fetchWithRetry(url);
      fs.writeFileSync(outputPath, html);
      fetched++;
      await sleep(RATE_LIMIT_MS);
    } catch (err) {
      log(`  ERROR fetching ${alt.slug}: ${err}`);
      errors++;
    }
  }

  log(`  Fetched ${fetched} mapping pages (${errors} errors)`);
}

function parseAlternativeDetails(
  alternatives: EuroStackAlternativeIndex[],
  solutionCategoryMap: Map<string, string[]>
): EuroStackAlternativeDetails[] {
  const details: EuroStackAlternativeDetails[] = [];
  log('  Parsing replacement mappings...');

  for (const alt of alternatives) {
    const htmlPath = path.join(ALTERNATIVES_DIR, `${alt.slug}.html`);
    if (!fs.existsSync(htmlPath)) continue;

    const html = fs.readFileSync(htmlPath, 'utf-8');
    const $ = cheerio.load(html);

    const solutions: string[] = [];

    // Find all links to solutions
    $('a[href*="/solutions/"]').each((_, el) => {
      const href = $(el).attr('href') || '';
      const match = href.match(/\/solutions\/([^/]+)/);
      if (match) {
        const slug = match[1];
        // Skip icon URLs and duplicates
        if (!slug.endsWith('/icon') && !solutions.includes(slug)) {
          solutions.push(slug);
        }
      }
    });

    // Count unique categories across all solutions for this alternative
    const uniqueCategories = new Set<string>();
    for (const solutionSlug of solutions) {
      const categories = solutionCategoryMap.get(solutionSlug) || [];
      categories.forEach(cat => uniqueCategories.add(cat));
    }

    details.push({
      slug: alt.slug,
      name: alt.name,
      solutions,
    });

    log(`  Parsed: ${alt.name} (${solutions.length} alternatives, ${uniqueCategories.size} categories)`);
  }

  return details;
}

// ─────────────────────────────────────────────────────────────────────────────
// Main entry point
// ─────────────────────────────────────────────────────────────────────────────

export async function run(): Promise<Software[]> {
  log('Starting euro-stack scraper');
  const startTime = Date.now();

  // Phase 1: Discover categories (what types of software exist)
  log('Phase 1: Discovering categories');
  await fetchCategoriesPage();
  const categories = parseCategories();
  log(`  Found ${categories.length} categories`);

  // Save categories cache
  const categoriesRawPath = path.join(RAW_DIR, 'categories.json');
  fs.writeFileSync(categoriesRawPath, JSON.stringify(categories, null, 2));

  // Phase 2: Find products (open source software in each category)
  log('Phase 2: Finding products');
  await fetchCategoryPages(categories);
  const solutionIndex = parseSolutionSlugs(categories);
  log(`  Found ${solutionIndex.length} products`);

  // Save solution index cache
  const indexPath = path.join(RAW_DIR, 'solutions-unique.json');
  fs.writeFileSync(indexPath, JSON.stringify(solutionIndex, null, 2));

  // Phase 3: Get product details (name, description, homepage, license)
  log('Phase 3: Fetching product details');
  await fetchSolutionPages(solutionIndex);
  const solutionDetails = parseSolutionDetails(solutionIndex);
  log(`  Parsed ${solutionDetails.length} products`);

  // Save details cache
  const detailsPath = path.join(RAW_DIR, 'solutions-complete.json');
  fs.writeFileSync(detailsPath, JSON.stringify(solutionDetails, null, 2));

  // Phase 4: Normalize data (convert to standard schema)
  log('Phase 4: Normalizing data');
  const normalized = normalize(solutionDetails);

  // Phase 5: Map replacements (proprietary software → open source alternatives)
  log('Phase 5: Mapping replacements');
  await fetchAlternativesPage();
  const alternativesList = parseAlternativesList();
  log(`  Found ${alternativesList.length} proprietary products to map`);

  // Save alternatives index cache
  const altIndexPath = path.join(RAW_DIR, 'alternatives-index.json');
  fs.writeFileSync(altIndexPath, JSON.stringify(alternativesList, null, 2));

  await fetchAlternativePages(alternativesList);

  // Build map of solution slug -> categories for logging
  const solutionCategoryMap = new Map<string, string[]>();
  for (const solution of solutionDetails) {
    solutionCategoryMap.set(solution.slug, solution.categories);
  }

  const alternativeDetails = parseAlternativeDetails(alternativesList, solutionCategoryMap);

  // Save alternatives details cache
  const altDetailsPath = path.join(RAW_DIR, 'alternatives-complete.json');
  fs.writeFileSync(altDetailsPath, JSON.stringify(alternativeDetails, null, 2));

  // Normalize categories and alternatives
  const normalizedCategories = normalizeCategories(categories);
  const normalizedAlternatives = normalizeAlternatives(alternativeDetails);

  // Save all normalized outputs
  ensureDir(NORMALIZED_DIR);

  const softwarePath = path.join(NORMALIZED_DIR, 'euro-stack.json');
  fs.writeFileSync(softwarePath, JSON.stringify(normalized, null, 2));

  const categoriesPath = path.join(NORMALIZED_DIR, 'euro-stack-categories.json');
  fs.writeFileSync(categoriesPath, JSON.stringify(normalizedCategories, null, 2));

  const alternativesPath = path.join(NORMALIZED_DIR, 'euro-stack-alternatives.json');
  fs.writeFileSync(alternativesPath, JSON.stringify(normalizedAlternatives, null, 2));

  const duration = Date.now() - startTime;

  // Gather stats for summary
  const openSource = normalized.filter(s => s.tags?.includes('open-source')).length;
  const european = normalized.filter(s => s.tags?.includes('european')).length;
  const unmapped = resolver.getUnmapped();

  // Print standardized summary
  printScraperSummary({
    source: 'euro-stack',
    duration,
    products: normalized.length,
    categories: normalizedCategories.length,
    alternatives: normalizedAlternatives.length,
    openSource,
    customStats: {
      'European': european,
    },
    unmappedCategories: unmapped.map(u => ({ category: u.category, count: u.productCount })),
  });

  resolver.saveUnmappedReport();

  return normalized;
}

export default { run };
