/**
 * Vendor Generator
 *
 * Generate and manage vendors from various sources.
 */

import * as fs from 'fs';
import * as path from 'path';
import { CatalogVendor } from '../types';
import { TODAY, extractVendorId, generateVendorName, generateVendorWebsite } from '../helpers';

const CATALOG_DIR = path.join(__dirname, '../../../../../catalog');
const VENDORS_PATH = path.join(CATALOG_DIR, 'software-vendors.json');

// Cloud provider static data
export const CLOUD_PROVIDERS: Record<string, { name: string; url: string; country: string }> = {
  aws: { name: 'Amazon Web Services', url: 'https://aws.amazon.com/', country: 'US' },
  azure: { name: 'Microsoft Azure', url: 'https://azure.microsoft.com/', country: 'US' },
  gcp: { name: 'Google Cloud Platform', url: 'https://cloud.google.com/', country: 'US' },
};

export interface VendorStats {
  curatedCount: number;
  needsReviewCount: number;
  generatedFromEuroStack: number;
  generatedFromSwitching: number;
  generatedFromCNCF: number;
  generatedFromCloudServiceMap: number;
  generatedFromOpenAlternative: number;
  generatedFromWikidata: number;
  updatedVendors: number;
}

/**
 * Load existing vendors from catalog
 */
export function loadExisting(): CatalogVendor[] {
  if (!fs.existsSync(VENDORS_PATH)) {
    console.warn('  - software-vendors.json not found');
    return [];
  }
  const data = JSON.parse(fs.readFileSync(VENDORS_PATH, 'utf-8'));
  return data.itemListElement || [];
}

/**
 * Initialize vendor map with existing vendors
 */
export function initializeVendorMap(existingVendors: CatalogVendor[]): {
  vendorMap: Map<string, CatalogVendor>;
  curatedCount: number;
  needsReviewCount: number;
} {
  const vendorMap = new Map<string, CatalogVendor>();
  let curatedCount = 0;
  let needsReviewCount = 0;

  for (const vendor of existingVendors) {
    vendorMap.set(vendor.identifier, vendor);
    if (vendor._needs_review) {
      needsReviewCount++;
    } else {
      curatedCount++;
    }
  }

  return { vendorMap, curatedCount, needsReviewCount };
}

/**
 * Add or update a vendor in the map
 * Returns true if vendor was added/updated
 */
export function addOrUpdateVendor(
  vendorMap: Map<string, CatalogVendor>,
  vendor: CatalogVendor,
  updateExisting: boolean = false
): 'added' | 'updated' | 'skipped' {
  const existing = vendorMap.get(vendor.identifier);

  if (!existing) {
    vendorMap.set(vendor.identifier, vendor);
    return 'added';
  }

  if (updateExisting && existing._needs_review) {
    // Update vendor that needs review with better data
    existing.url = vendor.url || existing.url;
    existing.addressCountry = vendor.addressCountry !== 'XX' ? vendor.addressCountry : existing.addressCountry;
    existing.dateModified = TODAY;
    return 'updated';
  }

  return 'skipped';
}

/**
 * Generate a vendor from homepage URL
 */
export function generateFromHomepage(homepage: string, countryCode: string = 'XX'): CatalogVendor {
  const vendorId = extractVendorId(homepage);
  return {
    '@type': 'Organization',
    identifier: vendorId,
    name: generateVendorName(vendorId),
    addressCountry: countryCode,
    url: generateVendorWebsite(vendorId, homepage),
    _needs_review: true,
    dateModified: TODAY,
  };
}

/**
 * Generate cloud provider vendor
 */
export function generateCloudProvider(platformId: string): CatalogVendor | null {
  const provider = CLOUD_PROVIDERS[platformId];
  if (!provider) return null;

  return {
    '@type': 'Organization',
    identifier: platformId,
    name: provider.name,
    addressCountry: provider.country,
    url: provider.url,
    _needs_review: false,  // These are well-known
    dateModified: TODAY,
  };
}

/**
 * Generate vendor from manufacturer name (e.g., from Wikidata)
 */
export function generateFromManufacturer(
  name: string,
  country?: string,
  url?: string
): CatalogVendor {
  const vendorId = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

  const vendor: CatalogVendor = {
    '@type': 'Organization',
    identifier: vendorId,
    name,
    addressCountry: country || 'XX',
    _needs_review: true,
    dateModified: TODAY,
  };

  // Only set URL if valid (non-empty)
  if (url) {
    vendor.url = url;
  }

  return vendor;
}

/**
 * Update vendor with enrichment data (e.g., from Wikidata)
 */
export function applyEnrichment(
  vendor: CatalogVendor,
  country?: string,
  url?: string
): boolean {
  if (!vendor._needs_review) return false;

  let updated = false;

  if (country && vendor.addressCountry === 'XX') {
    vendor.addressCountry = country;
    updated = true;
  }

  if (url && !vendor.url) {
    vendor.url = url;
    updated = true;
  }

  if (updated) {
    vendor.dateModified = TODAY;
  }

  return updated;
}

/**
 * Sort vendors by identifier
 */
export function sortVendors(vendors: CatalogVendor[]): CatalogVendor[] {
  return vendors.sort((a, b) => a.identifier.localeCompare(b.identifier));
}
