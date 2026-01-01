/**
 * Cloud Service Map Scraper
 *
 * Fetches cloud service equivalents from Google Cloud's comparison page.
 * https://docs.cloud.google.com/docs/get-started/aws-azure-gcp-service-comparison
 *
 * License: Public documentation
 */

import * as fs from 'fs';
import * as path from 'path';
import * as cheerio from 'cheerio';
import { fetchWithRetry } from '../../core/http';
import { CategoryResolver } from '../../utils/resolve-category';
import {
  RawServiceMapping,
  CloudService,
  NormalizedCloudProduct,
  NormalizedCategory,
  NormalizedAlternative,
  ApplicationCategory,
} from './types';

// Initialize centralized category resolver
const resolver = new CategoryResolver();
resolver.setSource('cloud-service-map');

// ─────────────────────────────────────────────────────────────────────────────
// Configuration
// ─────────────────────────────────────────────────────────────────────────────

const SOURCE_URL = 'https://docs.cloud.google.com/docs/get-started/aws-azure-gcp-service-comparison';
const SOURCE_NAME = 'cloud-service-map';
const SOURCE_LICENSE = 'public-docs';

// Directories
const RAW_DIR = path.join(__dirname, '../../../scraped/raw/cloud-service-map');
const NORMALIZED_DIR = path.join(__dirname, '../../../scraped/normalized');

// Cache TTL (24 hours in milliseconds)
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;

// Vendor homepage patterns
const VENDOR_URLS: Record<string, string> = {
  aws: 'https://aws.amazon.com/',
  azure: 'https://azure.microsoft.com/',
  gcp: 'https://cloud.google.com/',
};

// ─────────────────────────────────────────────────────────────────────────────
// Utility functions
// ─────────────────────────────────────────────────────────────────────────────

function ensureDir(dir: string): void {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function log(message: string): void {
  console.log(`[cloud-service-map] ${message}`);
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

// Parse comma-separated or multi-line service names
function parseServiceNames(text: string): string[] {
  if (!text || text.trim() === '' || text.trim().toLowerCase() === 'n/a') {
    return [];
  }

  // Split by comma, newline, or "and"
  return text
    .split(/[,\n]|(?:\s+and\s+)/i)
    .map(s => s.trim())
    .filter(s => s && s.toLowerCase() !== 'n/a' && s !== '-');
}

// ─────────────────────────────────────────────────────────────────────────────
// Phase 1: Fetch HTML
// ─────────────────────────────────────────────────────────────────────────────

async function fetchPage(): Promise<string> {
  ensureDir(RAW_DIR);
  const cachePath = path.join(RAW_DIR, 'comparison.html');

  // Check cache
  if (isCacheValid(cachePath)) {
    log(`Using cached comparison.html (< 24h old)`);
    return fs.readFileSync(cachePath, 'utf-8');
  }

  log(`Fetching comparison page from Google Cloud...`);
  const html = await fetchWithRetry(SOURCE_URL);

  // Cache it
  fs.writeFileSync(cachePath, html, 'utf-8');
  log(`Cached comparison.html (${(html.length / 1024).toFixed(1)} KB)`);

  return html;
}

// ─────────────────────────────────────────────────────────────────────────────
// Phase 2: Parse HTML tables
// ─────────────────────────────────────────────────────────────────────────────

function parseServiceMappings(html: string): RawServiceMapping[] {
  const $ = cheerio.load(html);
  const mappings: RawServiceMapping[] = [];

  // Find all tables on the page
  $('table').each((_, table) => {
    const $table = $(table);

    // Get header row to identify columns
    const headers: string[] = [];
    $table.find('thead tr th, tr:first-child th').each((_, th) => {
      headers.push($(th).text().trim().toLowerCase());
    });

    // If no headers found, try first row
    if (headers.length === 0) {
      $table.find('tr:first-child td').each((_, td) => {
        headers.push($(td).text().trim().toLowerCase());
      });
    }

    // Find column indices based on header text
    const categoryIdx = headers.findIndex(h => h.includes('service category'));
    const serviceTypeIdx = headers.findIndex(h => h.includes('service type'));
    const gcpIdx = headers.findIndex(h => h.includes('google cloud product') && !h.includes('description'));
    const awsIdx = headers.findIndex(h => h.includes('aws'));
    const azureIdx = headers.findIndex(h => h.includes('azure'));

    // Skip tables that don't have the expected structure
    if (gcpIdx === -1 && awsIdx === -1 && azureIdx === -1) {
      return;
    }

    // Parse data rows
    $table.find('tr').each((rowIdx, row) => {
      // Skip header row
      if (rowIdx === 0 && $(row).find('th').length > 0) return;

      const cells: string[] = [];
      $(row).find('td').each((_, cell) => {
        cells.push($(cell).text().trim());
      });

      if (cells.length === 0) return;

      const category = categoryIdx >= 0 && cells[categoryIdx] ? cells[categoryIdx] : 'General';
      const serviceType = serviceTypeIdx >= 0 && cells[serviceTypeIdx] ? cells[serviceTypeIdx] : '';
      const gcp = gcpIdx >= 0 ? parseServiceNames(cells[gcpIdx]) : [];
      const aws = awsIdx >= 0 ? parseServiceNames(cells[awsIdx]) : [];
      const azure = azureIdx >= 0 ? parseServiceNames(cells[azureIdx]) : [];

      // Skip empty rows
      if (gcp.length === 0 && aws.length === 0 && azure.length === 0) {
        return;
      }

      mappings.push({
        serviceType,
        category,
        gcp,
        aws,
        azure,
      });
    });
  });

  log(`Parsed ${mappings.length} service mappings`);
  return mappings;
}

// ─────────────────────────────────────────────────────────────────────────────
// Phase 3: Create products from mappings
// ─────────────────────────────────────────────────────────────────────────────

function createProducts(mappings: RawServiceMapping[]): CloudService[] {
  const services: CloudService[] = [];

  for (const mapping of mappings) {
    // Add GCP services
    for (const name of mapping.gcp) {
      services.push({
        name,
        vendor: 'gcp',
        serviceType: mapping.serviceType,
        category: mapping.category,
      });
    }

    // Add AWS services
    for (const name of mapping.aws) {
      services.push({
        name,
        vendor: 'aws',
        serviceType: mapping.serviceType,
        category: mapping.category,
      });
    }

    // Add Azure services
    for (const name of mapping.azure) {
      services.push({
        name,
        vendor: 'azure',
        serviceType: mapping.serviceType,
        category: mapping.category,
      });
    }
  }

  log(`Created ${services.length} cloud services`);
  return services;
}

// ─────────────────────────────────────────────────────────────────────────────
// Phase 4: Normalize products
// ─────────────────────────────────────────────────────────────────────────────

function normalizeProducts(services: CloudService[]): NormalizedCloudProduct[] {
  const timestamp = getTimestamp();
  const dateStamp = getDateStamp();
  const productMap = new Map<string, NormalizedCloudProduct>();

  for (const service of services) {
    const id = slugify(service.name);

    // Skip if already processed (dedup)
    if (productMap.has(id)) {
      // Merge applicationCategory
      const existing = productMap.get(id)!;
      const sourceCategories = [service.category, service.serviceType].filter(Boolean);
      const newAppCat = resolver.resolve(sourceCategories, id);
      for (const [taxonomy, cats] of Object.entries(newAppCat)) {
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

    // Collect source categories (category and serviceType)
    const sourceCategories = [service.category, service.serviceType].filter(Boolean);
    const applicationCategory = resolver.resolve(sourceCategories, id);

    const product: NormalizedCloudProduct = {
      id,
      name: service.name,
      description: service.serviceType || `${service.vendor.toUpperCase()} cloud service`,
      homepage: VENDOR_URLS[service.vendor] || '',
      applicationCategory,
      tags: ['managed-service', 'cloud', service.vendor],
      platforms: [service.vendor],
      sources: [{
        sourceName: SOURCE_NAME,
        sourceUrl: SOURCE_URL,
        license: SOURCE_LICENSE,
        fetchedAt: timestamp,
      }],
      updatedAt: dateStamp,
    };

    productMap.set(id, product);
  }

  const products = Array.from(productMap.values());
  log(`Normalized to ${products.length} unique products`);
  return products;
}

// ─────────────────────────────────────────────────────────────────────────────
// Phase 5: Create categories
// ─────────────────────────────────────────────────────────────────────────────

function createCategories(mappings: RawServiceMapping[]): NormalizedCategory[] {
  const catCounts = new Map<string, number>();

  for (const mapping of mappings) {
    const count = mapping.gcp.length + mapping.aws.length + mapping.azure.length;
    const existing = catCounts.get(mapping.category) || 0;
    catCounts.set(mapping.category, existing + count);
  }

  const timestamp = getTimestamp();
  const categories: NormalizedCategory[] = [];

  for (const [name, count] of catCounts) {
    categories.push({
      id: slugify(name),
      name,
      parentCategory: 'Cloud Services',
      productCount: count,
      source: {
        sourceName: SOURCE_NAME,
        sourceUrl: SOURCE_URL,
        fetchedAt: timestamp,
      },
    });
  }

  categories.sort((a, b) => a.id.localeCompare(b.id));
  log(`Created ${categories.length} categories`);
  return categories;
}

// ─────────────────────────────────────────────────────────────────────────────
// Phase 6: Create alternatives (service equivalents)
// ─────────────────────────────────────────────────────────────────────────────

function createAlternatives(mappings: RawServiceMapping[]): NormalizedAlternative[] {
  const alternativeMap = new Map<string, Set<string>>();
  const timestamp = getTimestamp();

  for (const mapping of mappings) {
    // Collect all services in this row
    const allServices = [
      ...mapping.gcp,
      ...mapping.aws,
      ...mapping.azure,
    ].map(slugify);

    // Each service is similar to all others in the same row
    for (const serviceId of allServices) {
      if (!alternativeMap.has(serviceId)) {
        alternativeMap.set(serviceId, new Set());
      }
      const alts = alternativeMap.get(serviceId)!;
      for (const otherId of allServices) {
        if (otherId !== serviceId) {
          alts.add(otherId);
        }
      }
    }
  }

  const alternatives: NormalizedAlternative[] = [];

  for (const [id, altsSet] of alternativeMap) {
    if (altsSet.size === 0) continue;

    alternatives.push({
      id,
      name: id, // Will be enriched later if needed
      isSimilarTo: Array.from(altsSet).sort(),
      source: {
        sourceName: SOURCE_NAME,
        sourceUrl: SOURCE_URL,
        fetchedAt: timestamp,
      },
    });
  }

  alternatives.sort((a, b) => a.id.localeCompare(b.id));
  log(`Created ${alternatives.length} alternative mappings`);
  return alternatives;
}

// ─────────────────────────────────────────────────────────────────────────────
// Phase 7: Write output
// ─────────────────────────────────────────────────────────────────────────────

function writeOutput(
  products: NormalizedCloudProduct[],
  categories: NormalizedCategory[],
  alternatives: NormalizedAlternative[]
): void {
  ensureDir(NORMALIZED_DIR);

  const productsPath = path.join(NORMALIZED_DIR, 'cloud-service-map.json');
  fs.writeFileSync(productsPath, JSON.stringify(products, null, 2), 'utf-8');
  log(`Wrote ${products.length} products to ${productsPath}`);

  const categoriesPath = path.join(NORMALIZED_DIR, 'cloud-service-map-categories.json');
  fs.writeFileSync(categoriesPath, JSON.stringify(categories, null, 2), 'utf-8');
  log(`Wrote ${categories.length} categories to ${categoriesPath}`);

  const alternativesPath = path.join(NORMALIZED_DIR, 'cloud-service-map-alternatives.json');
  fs.writeFileSync(alternativesPath, JSON.stringify(alternatives, null, 2), 'utf-8');
  log(`Wrote ${alternatives.length} alternatives to ${alternativesPath}`);
}

// ─────────────────────────────────────────────────────────────────────────────
// Statistics
// ─────────────────────────────────────────────────────────────────────────────

function printStats(
  products: NormalizedCloudProduct[],
  categories: NormalizedCategory[],
  alternatives: NormalizedAlternative[]
): void {
  const awsCount = products.filter(p => p.platforms.includes('aws')).length;
  const azureCount = products.filter(p => p.platforms.includes('azure')).length;
  const gcpCount = products.filter(p => p.platforms.includes('gcp')).length;
  const withCategories = products.filter(p => Object.keys(p.applicationCategory).length > 0).length;

  console.log('\n─────────────────────────────────────────────────────');
  console.log('Cloud Service Map Scraper - Summary');
  console.log('─────────────────────────────────────────────────────');
  console.log(`Total products:      ${products.length}`);
  console.log(`  AWS services:      ${awsCount}`);
  console.log(`  Azure services:    ${azureCount}`);
  console.log(`  GCP services:      ${gcpCount}`);
  console.log(`Categories:          ${categories.length}`);
  console.log(`Alternatives:        ${alternatives.length}`);
  console.log(`With categories:     ${withCategories} (${((withCategories / products.length) * 100).toFixed(1)}%)`);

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

export async function run(): Promise<NormalizedCloudProduct[]> {
  console.log('\n========================================');
  console.log('Cloud Service Map Scraper');
  console.log('========================================\n');

  // Phase 1: Fetch HTML
  const html = await fetchPage();

  // Phase 2: Parse service mappings
  const mappings = parseServiceMappings(html);

  // Phase 3: Create products
  const services = createProducts(mappings);

  // Phase 4: Normalize products
  const products = normalizeProducts(services);

  // Phase 5: Create categories
  const categories = createCategories(mappings);

  // Phase 6: Create alternatives
  const alternatives = createAlternatives(mappings);

  // Phase 7: Write output
  writeOutput(products, categories, alternatives);

  // Print stats
  printStats(products, categories, alternatives);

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
