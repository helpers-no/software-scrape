/**
 * CNCF Landscape Scraper
 *
 * Fetches cloud-native software from the CNCF Landscape YAML file.
 * https://github.com/cncf/landscape
 *
 * License: Apache 2.0 (code) + CC-BY-4.0 (data) - Fully legal with attribution
 *
 * Unlike HTML scrapers, this one simply fetches and parses the YAML file.
 */

import * as fs from 'fs';
import * as path from 'path';
import * as yaml from 'js-yaml';
import { fetchWithRetry } from '../../core/http';
import { CategoryResolver } from '../../utils/resolve-category';
import {
  LandscapeData,
  CategoryEntry,
  SubcategoryEntry,
  ItemEntry,
  FlatLandscapeItem,
  NormalizedCNCFProduct,
  ApplicationCategory,
} from './types';

// Initialize centralized category resolver
const resolver = new CategoryResolver();
resolver.setSource('cncf-landscape');

// ─────────────────────────────────────────────────────────────────────────────
// Configuration
// ─────────────────────────────────────────────────────────────────────────────

const LANDSCAPE_URL = 'https://raw.githubusercontent.com/cncf/landscape/master/landscape.yml';
const SOURCE_NAME = 'cncf-landscape';
const SOURCE_LICENSE = 'CC-BY-4.0';
const LANDSCAPE_SITE_URL = 'https://landscape.cncf.io';

// Directories
const RAW_DIR = path.join(__dirname, '../../../scraped/raw/cncf-landscape');
const NORMALIZED_DIR = path.join(__dirname, '../../../scraped/normalized');

// Cache TTL (24 hours in milliseconds)
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;

// Categories to skip (membership, certifications - not actual products)
const SKIP_CATEGORIES = [
  'CNCF Members',
];

const SKIP_SUBCATEGORIES = [
  'Platinum',
  'Gold',
  'Silver',
  'Academic',
  'Nonprofit',
  'End User Supporter',
  'End User',
  'Kubernetes Certified Service Provider',
  'Kubernetes Training Partner',
  'Certified CNFs',
];

// ─────────────────────────────────────────────────────────────────────────────
// Utility functions
// ─────────────────────────────────────────────────────────────────────────────

function ensureDir(dir: string): void {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function log(message: string): void {
  console.log(`[cncf-landscape] ${message}`);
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

function isCacheValid(filePath: string): boolean {
  if (!fs.existsSync(filePath)) return false;
  const stats = fs.statSync(filePath);
  const age = Date.now() - stats.mtimeMs;
  return age < CACHE_TTL_MS;
}

// ─────────────────────────────────────────────────────────────────────────────
// Phase 1: Fetch YAML
// ─────────────────────────────────────────────────────────────────────────────

async function fetchLandscapeYaml(): Promise<string> {
  ensureDir(RAW_DIR);
  const cachePath = path.join(RAW_DIR, 'landscape.yml');

  // Check cache
  if (isCacheValid(cachePath)) {
    log(`Using cached landscape.yml (< 24h old)`);
    return fs.readFileSync(cachePath, 'utf-8');
  }

  log(`Fetching landscape.yml from GitHub...`);
  const yamlText = await fetchWithRetry(LANDSCAPE_URL);

  // Cache it
  fs.writeFileSync(cachePath, yamlText, 'utf-8');
  log(`Cached landscape.yml (${(yamlText.length / 1024).toFixed(1)} KB)`);

  return yamlText;
}

// ─────────────────────────────────────────────────────────────────────────────
// Phase 2: Parse and flatten YAML
// ─────────────────────────────────────────────────────────────────────────────

function parseLandscape(yamlText: string): LandscapeData {
  log(`Parsing YAML...`);
  const data = yaml.load(yamlText) as LandscapeData;
  return data;
}

function flattenLandscape(data: LandscapeData): FlatLandscapeItem[] {
  const items: FlatLandscapeItem[] = [];

  for (const catEntry of data.landscape) {
    const categoryName = catEntry.name;

    // Skip membership categories
    if (SKIP_CATEGORIES.includes(categoryName)) {
      continue;
    }

    if (!catEntry.subcategories) continue;

    for (const subEntry of catEntry.subcategories) {
      const subcategoryName = subEntry.name;

      // Skip certification/membership subcategories
      if (SKIP_SUBCATEGORIES.includes(subcategoryName)) {
        continue;
      }

      if (!subEntry.items) continue;

      for (const itemEntry of subEntry.items) {
        // ItemEntry has the item properties directly (with null 'item' marker)
        items.push({
          name: itemEntry.name,
          homepage_url: itemEntry.homepage_url,
          repo_url: itemEntry.repo_url,
          description: itemEntry.description,
          project: itemEntry.project,
          crunchbase: itemEntry.crunchbase,
          open_source: itemEntry.open_source,
          second_path: itemEntry.second_path,
          extra: itemEntry.extra,
          category: categoryName,
          subcategory: subcategoryName,
        });
      }
    }
  }

  log(`Flattened ${items.length} items from landscape`);
  return items;
}

// ─────────────────────────────────────────────────────────────────────────────
// Phase 3: Filter items
// ─────────────────────────────────────────────────────────────────────────────

function shouldInclude(item: FlatLandscapeItem): boolean {
  // Must have at least a homepage or repo
  if (!item.homepage_url && !item.repo_url) {
    return false;
  }

  // Skip archived CNCF projects
  if (item.project === 'archived') {
    return false;
  }

  return true;
}

function filterItems(items: FlatLandscapeItem[]): FlatLandscapeItem[] {
  const filtered = items.filter(shouldInclude);
  log(`Filtered to ${filtered.length} items (excluded ${items.length - filtered.length})`);
  return filtered;
}

// ─────────────────────────────────────────────────────────────────────────────
// Phase 4: Normalize to output schema
// ─────────────────────────────────────────────────────────────────────────────

function getProjectTag(project?: string): string | null {
  switch (project) {
    case 'graduated':
      return 'cncf-graduated';
    case 'incubating':
      return 'cncf-incubating';
    case 'sandbox':
      return 'cncf-sandbox';
    default:
      return null;
  }
}

function buildItemUrl(category: string, subcategory: string, itemId: string): string {
  const categorySlug = slugify(category);
  const subcategorySlug = slugify(subcategory);
  return `${LANDSCAPE_SITE_URL}/?item=${categorySlug}--${subcategorySlug}--${itemId}`;
}

function normalizeItem(item: FlatLandscapeItem): NormalizedCNCFProduct {
  const id = slugify(item.name);
  const tags: string[] = [];

  // Add CNCF project status tag
  const projectTag = getProjectTag(item.project);
  if (projectTag) {
    tags.push(projectTag);
  }

  // Determine if open source
  const isOpenSource = item.open_source === true || !!item.repo_url || !!item.project;
  if (isOpenSource) {
    tags.push('open-source');
  }

  // Collect all source categories for resolution
  const sourceCategories: string[] = [item.subcategory];

  // Handle second_path (additional categories)
  if (item.second_path) {
    for (const secondPath of item.second_path) {
      // second_path format is "Category / Subcategory"
      const parts = secondPath.split('/').map(s => s.trim());
      if (parts.length >= 2) {
        const subcat = parts[parts.length - 1];
        if (!sourceCategories.includes(subcat)) {
          sourceCategories.push(subcat);
        }
      }
    }
  }

  // Resolve categories using centralized resolver
  const applicationCategory = resolver.resolve(sourceCategories, id);

  // Build item-specific URL
  const itemUrl = buildItemUrl(item.category, item.subcategory, id);

  // Extract extra fields
  const extra = item.extra;

  // Use summary_use_case as description if available, otherwise fall back to description
  const description = extra?.summary_use_case || item.description || '';

  // Build result with extra fields
  const result: NormalizedCNCFProduct = {
    id,
    name: item.name,
    description,
    homepage: item.homepage_url || '',
    repository: item.repo_url,
    applicationCategory,
    tags,
    platforms: [],
    sources: [
      {
        sourceName: SOURCE_NAME,
        sourceUrl: itemUrl,
        license: SOURCE_LICENSE,
        fetchedAt: getTimestamp(),
      },
    ],
    updatedAt: getDateStamp(),
  };

  // Add maturity dates if available
  if (extra?.accepted || extra?.incubating || extra?.graduated || extra?.archived) {
    result.maturity = {};
    if (extra.accepted) result.maturity.accepted = extra.accepted;
    if (extra.incubating) result.maturity.incubating = extra.incubating;
    if (extra.graduated) result.maturity.graduated = extra.graduated;
    if (extra.archived) result.maturity.archived = extra.archived;
  }

  // Add summary fields if available
  if (extra?.summary_use_case || extra?.summary_business_use_case || extra?.summary_personas ||
      extra?.summary_tags || extra?.summary_integration || extra?.summary_integrations ||
      extra?.summary_release_rate || extra?.summary_intro_url) {
    result.summary = {};
    if (extra.summary_use_case) result.summary.useCase = extra.summary_use_case;
    if (extra.summary_business_use_case) result.summary.businessUseCase = extra.summary_business_use_case;
    if (extra.summary_personas) {
      result.summary.personas = extra.summary_personas.split(',').map(s => s.trim());
    }
    if (extra.summary_tags) {
      result.summary.tags = extra.summary_tags.split(',').map(s => s.trim());
    }
    if (extra.summary_integration || extra.summary_integrations) {
      const integrations = extra.summary_integration || extra.summary_integrations || '';
      result.summary.integrations = integrations.split(',').map(s => s.trim());
    }
    if (extra.summary_release_rate) result.summary.releaseRate = extra.summary_release_rate;
    if (extra.summary_intro_url) result.summary.introUrl = extra.summary_intro_url;
  }

  // Add audits if available
  if (extra?.audits && extra.audits.length > 0) {
    result.audits = extra.audits;
  }

  // Add links if available
  if (extra?.blog_url || extra?.slack_url || extra?.dev_stats_url) {
    result.links = {};
    if (extra.blog_url) result.links.blog = extra.blog_url;
    if (extra.slack_url) result.links.slack = extra.slack_url;
    if (extra.dev_stats_url) result.links.devStats = extra.dev_stats_url;
  }

  return result;
}

function normalizeItems(items: FlatLandscapeItem[]): NormalizedCNCFProduct[] {
  log(`Normalizing ${items.length} items...`);

  const normalized = items.map(normalizeItem);

  // Deduplicate by ID (some items appear in multiple subcategories)
  const byId = new Map<string, NormalizedCNCFProduct>();
  for (const product of normalized) {
    const existing = byId.get(product.id);
    if (existing) {
      // Merge applicationCategory (multi-taxonomy structure)
      for (const [taxonomy, cats] of Object.entries(product.applicationCategory)) {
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
      // Merge tags
      for (const tag of product.tags) {
        if (!existing.tags.includes(tag)) {
          existing.tags.push(tag);
        }
      }
    } else {
      byId.set(product.id, product);
    }
  }

  const deduped = Array.from(byId.values());
  log(`Deduplicated to ${deduped.length} unique products`);

  return deduped;
}

// ─────────────────────────────────────────────────────────────────────────────
// Phase 5: Write output
// ─────────────────────────────────────────────────────────────────────────────

interface NormalizedCategory {
  id: string;
  name: string;
  parentCategory: string;
  productCount: number;
  source: {
    sourceName: string;
    sourceUrl: string;
    fetchedAt: string;
  };
}

function extractCategories(items: FlatLandscapeItem[]): NormalizedCategory[] {
  const categoryMap = new Map<string, { name: string; parent: string; count: number }>();

  for (const item of items) {
    const key = item.subcategory;
    const existing = categoryMap.get(key);
    if (existing) {
      existing.count++;
    } else {
      categoryMap.set(key, {
        name: item.subcategory,
        parent: item.category,
        count: 1,
      });
    }
  }

  const timestamp = getTimestamp();
  return Array.from(categoryMap.entries()).map(([id, data]) => ({
    id: slugify(id),
    name: data.name,
    parentCategory: data.parent,
    productCount: data.count,
    source: {
      sourceName: SOURCE_NAME,
      sourceUrl: LANDSCAPE_SITE_URL,
      fetchedAt: timestamp,
    },
  })).sort((a, b) => a.id.localeCompare(b.id));
}

function writeOutput(products: NormalizedCNCFProduct[], categories: NormalizedCategory[]): void {
  ensureDir(NORMALIZED_DIR);

  const productsPath = path.join(NORMALIZED_DIR, 'cncf-landscape.json');
  fs.writeFileSync(productsPath, JSON.stringify(products, null, 2), 'utf-8');
  log(`Wrote ${products.length} products to ${productsPath}`);

  const categoriesPath = path.join(NORMALIZED_DIR, 'cncf-landscape-categories.json');
  fs.writeFileSync(categoriesPath, JSON.stringify(categories, null, 2), 'utf-8');
  log(`Wrote ${categories.length} categories to ${categoriesPath}`);
}

// ─────────────────────────────────────────────────────────────────────────────
// Statistics
// ─────────────────────────────────────────────────────────────────────────────

function printStats(products: NormalizedCNCFProduct[]): void {
  const cncfGraduated = products.filter(p => p.tags.includes('cncf-graduated')).length;
  const cncfIncubating = products.filter(p => p.tags.includes('cncf-incubating')).length;
  const cncfSandbox = products.filter(p => p.tags.includes('cncf-sandbox')).length;
  const withRepo = products.filter(p => p.repository).length;
  const withDescription = products.filter(p => p.description).length;
  const withCategories = products.filter(p => Object.keys(p.applicationCategory).length > 0).length;

  console.log('\n─────────────────────────────────────────────────────');
  console.log('CNCF Landscape Scraper - Summary');
  console.log('─────────────────────────────────────────────────────');
  console.log(`Total products:      ${products.length}`);
  console.log(`CNCF Graduated:      ${cncfGraduated}`);
  console.log(`CNCF Incubating:     ${cncfIncubating}`);
  console.log(`CNCF Sandbox:        ${cncfSandbox}`);
  console.log(`With repository:     ${withRepo} (${((withRepo / products.length) * 100).toFixed(1)}%)`);
  console.log(`With description:    ${withDescription} (${((withDescription / products.length) * 100).toFixed(1)}%)`);
  console.log(`With categories:     ${withCategories} (${((withCategories / products.length) * 100).toFixed(1)}%)`);

  // Category distribution by taxonomy
  const taxonomyCount: Record<string, Record<string, number>> = {};
  for (const p of products) {
    for (const [taxonomy, categories] of Object.entries(p.applicationCategory)) {
      if (!taxonomyCount[taxonomy]) taxonomyCount[taxonomy] = {};
      for (const cat of categories as string[]) {
        taxonomyCount[taxonomy][cat] = (taxonomyCount[taxonomy][cat] || 0) + 1;
      }
    }
  }

  console.log('Category distribution by taxonomy:');
  for (const [taxonomy, cats] of Object.entries(taxonomyCount)) {
    const total = Object.values(cats).reduce((a, b) => a + b, 0);
    console.log(`  ${taxonomy}: ${Object.keys(cats).length} categories, ${total} assignments`);
  }

  console.log('─────────────────────────────────────────────────────\n');
}

// ─────────────────────────────────────────────────────────────────────────────
// Main entry point
// ─────────────────────────────────────────────────────────────────────────────

export async function run(): Promise<NormalizedCNCFProduct[]> {
  console.log('\n========================================');
  console.log('CNCF Landscape Scraper');
  console.log('========================================\n');

  // Phase 1: Fetch YAML
  const yamlText = await fetchLandscapeYaml();

  // Phase 2: Parse and flatten
  const landscape = parseLandscape(yamlText);
  const flatItems = flattenLandscape(landscape);

  // Phase 3: Filter
  const filtered = filterItems(flatItems);

  // Phase 4: Normalize
  const products = normalizeItems(filtered);

  // Extract categories from filtered items
  const categories = extractCategories(filtered);

  // Phase 5: Write output
  writeOutput(products, categories);

  // Print stats
  printStats(products);

  // Unmapped categories
  const unmapped = resolver.getUnmapped();
  if (unmapped.length > 0) {
    log(`Unmapped categories: ${unmapped.length}`);
    unmapped.forEach(u => log(`  ${u.category}: ${u.productCount} products`));
  }
  resolver.saveUnmappedReport();

  return products;
}

// Run if executed directly
if (require.main === module) {
  run()
    .then(() => {
      console.log('Done!');
      process.exit(0);
    })
    .catch((error) => {
      console.error('Error:', error);
      process.exit(1);
    });
}
