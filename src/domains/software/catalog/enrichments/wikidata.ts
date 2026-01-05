/**
 * Wikidata Enrichment
 *
 * Load and apply Wikidata enrichments to products.
 */

import * as fs from 'fs';
import * as path from 'path';
import { WikidataEnrichment, VendorEnrichment, CatalogProduct, CatalogVendor } from '../types';

const NORMALIZED_DIR = path.join(__dirname, '../../../../../scraped/normalized');
const WIKIDATA_ENRICHMENT_PATH = path.join(NORMALIZED_DIR, 'wikidata-enrichment.json');
const WIKIDATA_VENDOR_ENRICHMENT_PATH = path.join(NORMALIZED_DIR, 'wikidata-vendor-enrichment.json');

export interface WikidataData {
  products: WikidataEnrichment[];
  vendors: VendorEnrichment[];
}

/**
 * Load Wikidata product enrichments
 */
export function loadProductEnrichments(): WikidataEnrichment[] {
  if (!fs.existsSync(WIKIDATA_ENRICHMENT_PATH)) {
    console.warn('  - wikidata-enrichment.json not found');
    return [];
  }
  const data = JSON.parse(fs.readFileSync(WIKIDATA_ENRICHMENT_PATH, 'utf-8'));
  return data.itemListElement || [];
}

/**
 * Load Wikidata vendor enrichments
 */
export function loadVendorEnrichments(): VendorEnrichment[] {
  if (!fs.existsSync(WIKIDATA_VENDOR_ENRICHMENT_PATH)) {
    console.warn('  - wikidata-vendor-enrichment.json not found');
    return [];
  }
  const data = JSON.parse(fs.readFileSync(WIKIDATA_VENDOR_ENRICHMENT_PATH, 'utf-8'));
  // Filter out not-found entries
  return (data.itemListElement || []).filter((e: VendorEnrichment) => !e._notFound && e.country);
}

/**
 * Load all Wikidata data
 */
export function load(): WikidataData {
  const products = loadProductEnrichments();
  const vendors = loadVendorEnrichments();

  console.log(`  - Wikidata product enrichments: ${products.length}`);
  console.log(`  - Wikidata vendor enrichments: ${vendors.length}`);

  return { products, vendors };
}

/**
 * Build lookup map for product enrichments
 */
export function buildProductLookup(enrichments: WikidataEnrichment[]): Map<string, WikidataEnrichment> {
  const lookup = new Map<string, WikidataEnrichment>();
  for (const e of enrichments) {
    lookup.set(e.identifier, e);
  }
  return lookup;
}

/**
 * Build lookup map for vendor enrichments
 */
export function buildVendorLookup(enrichments: VendorEnrichment[]): Map<string, VendorEnrichment> {
  const lookup = new Map<string, VendorEnrichment>();
  for (const e of enrichments) {
    lookup.set(e.identifier, e);
  }
  return lookup;
}

export interface ApplyProductEnrichmentResult {
  enrichedUrl: boolean;
  enrichedDescription: boolean;
  enrichedOpenSource: boolean;
  addedSource: boolean;
}

/**
 * Apply Wikidata enrichment to a single product
 * Returns what was enriched for statistics.
 */
export function applyToProduct(
  product: CatalogProduct,
  wikidata: WikidataEnrichment | undefined
): ApplyProductEnrichmentResult {
  const result: ApplyProductEnrichmentResult = {
    enrichedUrl: false,
    enrichedDescription: false,
    enrichedOpenSource: false,
    addedSource: false,
  };

  if (!wikidata) return result;

  // Enrich URL (only if product doesn't have one)
  if (!product.url && wikidata.url) {
    product.url = wikidata.url;
    result.enrichedUrl = true;
  }

  // Enrich description (only if product has placeholder/stub description)
  const isStubDescription = product.description?.startsWith('Proprietary software') ||
                            product.description?.startsWith('Non-EU product') ||
                            !product.description;

  if (isStubDescription && wikidata.description) {
    product.description = wikidata.description;
    product.descriptionSource = {
      sourceName: 'wikidata',
      sourceUrl: `https://www.wikidata.org/wiki/${wikidata.wikidataId}`,
      license: 'CC0',
      fetchedAt: wikidata.fetchedAt,
    };
    result.enrichedDescription = true;
  }

  // Update isOpenSource from Wikidata
  if (wikidata.isOpenSource === true) {
    product.isOpenSource = true;
    result.enrichedOpenSource = true;
  }

  return result;
}

/**
 * Add Wikidata as a source if enrichment was applied
 */
export function addAsSource(product: CatalogProduct, wikidata: WikidataEnrichment): boolean {
  product.sources = product.sources || [];
  const hasWikidataSource = product.sources.some(s => s.sourceName === 'wikidata');
  if (!hasWikidataSource) {
    product.sources.push({
      sourceName: 'wikidata',
      sourceUrl: `https://www.wikidata.org/wiki/${wikidata.wikidataId}`,
      fetchedAt: wikidata.fetchedAt,
    });
    return true;
  }
  return false;
}

/**
 * Apply Wikidata vendor enrichment
 */
export function applyToVendor(
  vendor: CatalogVendor,
  enrichment: VendorEnrichment | undefined
): boolean {
  if (!enrichment?.country) return false;

  vendor.addressCountry = enrichment.country;
  if (enrichment.url && !vendor.url) {
    vendor.url = enrichment.url;
  }
  return true;
}

/**
 * Generate a vendor from Wikidata manufacturer data
 */
export function generateVendorFromManufacturer(
  wikidata: WikidataEnrichment,
  dateModified: string
): CatalogVendor | null {
  if (!wikidata.manufacturer) return null;

  const vendorId = wikidata.manufacturer.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

  return {
    '@type': 'Organization',
    identifier: vendorId,
    name: wikidata.manufacturer.name,
    addressCountry: wikidata.manufacturer.country || 'XX',
    url: wikidata.manufacturer.url || '',
    _needs_review: true,
    dateModified,
  };
}
