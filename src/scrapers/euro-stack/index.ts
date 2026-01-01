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
  console.log(`[euro-stack] ${message}`);
}

// ─────────────────────────────────────────────────────────────────────────────
// Phase 1: Categories
// ─────────────────────────────────────────────────────────────────────────────

async function fetchCategoriesPage(): Promise<void> {
  const outputPath = path.join(RAW_DIR, 'categories.html');
  if (fs.existsSync(outputPath)) {
    log('Categories page already cached');
    return;
  }

  log('Fetching categories page...');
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

  let fetched = 0;
  let skipped = 0;

  for (const category of categories) {
    const outputPath = path.join(CATEGORIES_DIR, `${category.slug}.html`);
    if (fs.existsSync(outputPath)) {
      skipped++;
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

  log(`Category pages: ${fetched} fetched, ${skipped} cached`);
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

  let fetched = 0;
  let skipped = 0;
  let errors = 0;

  for (let i = 0; i < solutions.length; i++) {
    const solution = solutions[i];
    const outputPath = path.join(SOLUTIONS_DIR, `${solution.slug}.html`);

    if (fs.existsSync(outputPath)) {
      skipped++;
      continue;
    }

    const url = `https://euro-stack.com/solutions/${solution.slug}`;
    try {
      if (fetched % 50 === 0) {
        log(`  Fetching solutions: ${i + 1}/${solutions.length}...`);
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

  log(`Solution pages: ${fetched} fetched, ${skipped} cached, ${errors} errors`);
}

function parseSolutionDetails(solutions: EuroStackSolutionIndex[]): EuroStackSolutionDetails[] {
  const details: EuroStackSolutionDetails[] = [];

  for (const indexEntry of solutions) {
    const htmlPath = path.join(SOLUTIONS_DIR, `${indexEntry.slug}.html`);
    if (!fs.existsSync(htmlPath)) continue;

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
    fetchedAt: new Date().toISOString(),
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
    updatedAt: new Date().toISOString(),
  }));
}

function normalizeCategories(categories: EuroStackCategory[]): NormalizedCategory[] {
  const fetchedAt = new Date().toISOString();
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
  const fetchedAt = new Date().toISOString();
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
    log('Alternatives page already cached');
    return;
  }

  log('Fetching alternatives page...');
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

  let fetched = 0;
  let skipped = 0;
  let errors = 0;

  for (let i = 0; i < alternatives.length; i++) {
    const alt = alternatives[i];
    const outputPath = path.join(ALTERNATIVES_DIR, `${alt.slug}.html`);

    if (fs.existsSync(outputPath)) {
      skipped++;
      continue;
    }

    const url = `https://euro-stack.com/alternatives/${alt.slug}`;
    try {
      if (fetched % 20 === 0 && fetched > 0) {
        log(`  Fetching alternatives: ${i + 1}/${alternatives.length}...`);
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

  log(`Alternative pages: ${fetched} fetched, ${skipped} cached, ${errors} errors`);
}

function parseAlternativeDetails(alternatives: EuroStackAlternativeIndex[]): EuroStackAlternativeDetails[] {
  const details: EuroStackAlternativeDetails[] = [];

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

    details.push({
      slug: alt.slug,
      name: alt.name,
      solutions,
    });
  }

  return details;
}

// ─────────────────────────────────────────────────────────────────────────────
// Main entry point
// ─────────────────────────────────────────────────────────────────────────────

export async function run(): Promise<Software[]> {
  log('Starting euro-stack scraper');
  const startTime = Date.now();

  // Phase 1: Categories
  log('Phase 1: Fetching categories...');
  await fetchCategoriesPage();
  const categories = parseCategories();
  log(`  Found ${categories.length} categories`);

  // Save categories cache
  const categoriesRawPath = path.join(RAW_DIR, 'categories.json');
  fs.writeFileSync(categoriesRawPath, JSON.stringify(categories, null, 2));

  // Phase 2: Solution Discovery
  log('Phase 2: Discovering solutions...');
  await fetchCategoryPages(categories);
  const solutionIndex = parseSolutionSlugs(categories);
  log(`  Found ${solutionIndex.length} unique solutions`);

  // Save solution index cache
  const indexPath = path.join(RAW_DIR, 'solutions-unique.json');
  fs.writeFileSync(indexPath, JSON.stringify(solutionIndex, null, 2));

  // Phase 3: Solution Details
  log('Phase 3: Fetching solution details...');
  await fetchSolutionPages(solutionIndex);
  const solutionDetails = parseSolutionDetails(solutionIndex);
  log(`  Parsed ${solutionDetails.length} solutions`);

  // Save details cache
  const detailsPath = path.join(RAW_DIR, 'solutions-complete.json');
  fs.writeFileSync(detailsPath, JSON.stringify(solutionDetails, null, 2));

  // Phase 4: Normalize software
  log('Phase 4: Normalizing software...');
  const normalized = normalize(solutionDetails);

  // Phase 5: Alternatives
  log('Phase 5: Fetching alternatives...');
  await fetchAlternativesPage();
  const alternativesList = parseAlternativesList();
  log(`  Found ${alternativesList.length} alternatives`);

  // Save alternatives index cache
  const altIndexPath = path.join(RAW_DIR, 'alternatives-index.json');
  fs.writeFileSync(altIndexPath, JSON.stringify(alternativesList, null, 2));

  await fetchAlternativePages(alternativesList);
  const alternativeDetails = parseAlternativeDetails(alternativesList);
  log(`  Parsed ${alternativeDetails.length} alternatives`);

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

  const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
  log(`Done! ${elapsed}s`);
  log(`  Software: ${normalized.length} records`);
  log(`  Categories: ${normalizedCategories.length} records`);
  log(`  Alternatives: ${normalizedAlternatives.length} records`);

  // Stats
  const openSource = normalized.filter(s => s.tags?.includes('open-source')).length;
  const european = normalized.filter(s => s.tags?.includes('european')).length;
  log(`  Open Source: ${openSource} (${(openSource/normalized.length*100).toFixed(1)}%)`);
  log(`  European: ${european} (${(european/normalized.length*100).toFixed(1)}%)`);

  // Unmapped categories
  const unmapped = resolver.getUnmapped();
  if (unmapped.length > 0) {
    log(`  Unmapped categories: ${unmapped.length}`);
  }
  resolver.saveUnmappedReport();

  return normalized;
}

export default { run };
