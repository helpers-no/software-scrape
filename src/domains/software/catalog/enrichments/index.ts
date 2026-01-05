/**
 * Enrichments Index
 *
 * Re-export all enrichment modules and provide unified enrichment function.
 */

export * as wikidata from './wikidata';
export * as homepageMeta from './homepage-meta';
export * as webSearch from './web-search';

import * as wikidataModule from './wikidata';
import * as homepageMetaModule from './homepage-meta';
import * as webSearchModule from './web-search';
import {
  CatalogProduct,
  CatalogVendor,
  WikidataEnrichment,
  HomepageMetaEnrichment,
  WebSearchEnrichment,
} from '../types';
import { TODAY } from '../helpers';

export interface EnrichmentStats {
  enrichedWithWikidata: number;
  enrichedWithHomepageMeta: number;
  enrichedWithWebSearch: number;
  enrichedUrl: number;
  enrichedDescription: number;
  enrichedImage: number;
}

export interface EnrichmentData {
  wikidataLookup: Map<string, WikidataEnrichment>;
  homepageMetaLookup: Map<string, HomepageMetaEnrichment>;
  webSearchLookup: Map<string, WebSearchEnrichment>;
  wikidataEnrichments: WikidataEnrichment[];
}

/**
 * Load all enrichment data
 */
export function loadAll(): EnrichmentData {
  console.log('\nLoading enrichments...');

  const wikidataData = wikidataModule.load();
  const homepageMetaData = homepageMetaModule.load();
  const webSearchData = webSearchModule.load();

  return {
    wikidataLookup: wikidataModule.buildProductLookup(wikidataData.products),
    homepageMetaLookup: homepageMetaModule.buildLookup(homepageMetaData),
    webSearchLookup: webSearchModule.buildLookup(webSearchData),
    wikidataEnrichments: wikidataData.products,
  };
}

/**
 * Apply all enrichments to products (priority: Wikidata > Homepage Meta > Web Search)
 */
export function applyToProducts(
  productMap: Map<string, CatalogProduct>,
  data: EnrichmentData
): EnrichmentStats {
  console.log('\nApplying enrichments to products...');

  const stats: EnrichmentStats = {
    enrichedWithWikidata: 0,
    enrichedWithHomepageMeta: 0,
    enrichedWithWebSearch: 0,
    enrichedUrl: 0,
    enrichedDescription: 0,
    enrichedImage: 0,
  };

  for (const [identifier, product] of productMap) {
    const wikidata = data.wikidataLookup.get(identifier);
    const homepage = data.homepageMetaLookup.get(identifier);
    const webSearch = data.webSearchLookup.get(identifier);

    let enrichmentSource: 'wikidata' | 'homepage-meta' | 'web-search' | null = null;

    // Apply Wikidata enrichment first (highest priority)
    const wikidataResult = wikidataModule.applyToProduct(product, wikidata);
    if (wikidataResult.enrichedUrl) {
      stats.enrichedUrl++;
      enrichmentSource = 'wikidata';
    }
    if (wikidataResult.enrichedDescription) {
      stats.enrichedDescription++;
      enrichmentSource = enrichmentSource || 'wikidata';
    }

    // Apply Homepage Meta enrichment (second priority)
    // Only enrich URL/description if not already enriched by Wikidata
    if (!wikidataResult.enrichedUrl) {
      const homepageResult = homepageMetaModule.applyToProduct(product, homepage);
      if (homepageResult.enrichedUrl) {
        stats.enrichedUrl++;
        enrichmentSource = enrichmentSource || 'homepage-meta';
      }
      if (homepageResult.enrichedDescription && !wikidataResult.enrichedDescription) {
        stats.enrichedDescription++;
        enrichmentSource = enrichmentSource || 'homepage-meta';
      }
      if (homepageResult.enrichedImage) {
        stats.enrichedImage++;
      }
    } else {
      // Still try to get image from homepage meta
      if (!product.image && homepage?.ogImage) {
        product.image = homepage.ogImage;
        stats.enrichedImage++;
      }
    }

    // Apply Web Search enrichment (lowest priority fallback)
    if (!product.url || !product.description) {
      const webSearchResult = webSearchModule.applyToProduct(product, webSearch);
      if (webSearchResult.enrichedUrl && !wikidataResult.enrichedUrl) {
        stats.enrichedUrl++;
        enrichmentSource = enrichmentSource || 'web-search';
      }
      if (webSearchResult.enrichedDescription && !wikidataResult.enrichedDescription) {
        stats.enrichedDescription++;
        enrichmentSource = enrichmentSource || 'web-search';
      }
    }

    // Add sources based on which enrichment was primary
    if (wikidata && enrichmentSource === 'wikidata') {
      if (wikidataModule.addAsSource(product, wikidata)) {
        stats.enrichedWithWikidata++;
      }
    } else if (homepage && enrichmentSource === 'homepage-meta') {
      if (homepageMetaModule.addAsSource(product, homepage)) {
        stats.enrichedWithHomepageMeta++;
      }
    } else if (webSearch && enrichmentSource === 'web-search') {
      if (webSearchModule.addAsSource(product, webSearch)) {
        stats.enrichedWithWebSearch++;
      }
    }
  }

  console.log(`  - Enriched with Wikidata: ${stats.enrichedWithWikidata}`);
  console.log(`  - Enriched with Homepage Meta: ${stats.enrichedWithHomepageMeta}`);
  console.log(`  - Enriched with Web Search: ${stats.enrichedWithWebSearch}`);
  console.log(`  - URLs added: ${stats.enrichedUrl}`);
  console.log(`  - Descriptions added: ${stats.enrichedDescription}`);
  console.log(`  - Images added: ${stats.enrichedImage}`);

  return stats;
}

/**
 * Generate vendors from Wikidata manufacturer data
 */
export function generateVendorsFromWikidata(
  wikidataEnrichments: WikidataEnrichment[],
  vendorMap: Map<string, CatalogVendor>
): number {
  let generatedCount = 0;

  for (const wikidata of wikidataEnrichments) {
    const vendor = wikidataModule.generateVendorFromManufacturer(wikidata, TODAY);
    if (!vendor) continue;

    const existing = vendorMap.get(vendor.identifier);
    if (!existing) {
      vendorMap.set(vendor.identifier, vendor);
      generatedCount++;
    } else {
      // Update existing vendor with better data from Wikidata
      if (wikidata.manufacturer?.country && existing.addressCountry === 'XX') {
        existing.addressCountry = wikidata.manufacturer.country;
      }
      if (wikidata.manufacturer?.url && !existing.url) {
        existing.url = wikidata.manufacturer.url;
      }
    }
  }

  return generatedCount;
}

/**
 * Apply vendor enrichments from Wikidata
 */
export function applyToVendors(
  vendorMap: Map<string, CatalogVendor>
): number {
  console.log('\nApplying vendor enrichments...');

  const vendorEnrichments = wikidataModule.loadVendorEnrichments();
  console.log(`  - Loaded ${vendorEnrichments.length} Wikidata vendor enrichments`);

  const lookup = wikidataModule.buildVendorLookup(vendorEnrichments);
  let enrichedCount = 0;

  for (const [vendorId, vendor] of vendorMap) {
    // Only try to enrich vendors with unknown country
    if (vendor.addressCountry !== 'XX') continue;

    const enrichment = lookup.get(vendorId);
    if (wikidataModule.applyToVendor(vendor, enrichment)) {
      enrichedCount++;
    }
  }

  console.log(`  - Enriched vendors from Wikidata: ${enrichedCount}`);
  return enrichedCount;
}
