/**
 * Homepage Meta Enrichment
 *
 * Load and apply homepage meta enrichments to products.
 */

import * as fs from 'fs';
import * as path from 'path';
import { HomepageMetaEnrichment, CatalogProduct } from '../types';

const NORMALIZED_DIR = path.join(__dirname, '../../../../../scraped/normalized');
const HOMEPAGE_META_PATH = path.join(NORMALIZED_DIR, 'homepage-meta.json');

/**
 * Load homepage meta enrichments
 */
export function load(): HomepageMetaEnrichment[] {
  if (!fs.existsSync(HOMEPAGE_META_PATH)) {
    console.warn('  - homepage-meta.json not found');
    return [];
  }
  const data = JSON.parse(fs.readFileSync(HOMEPAGE_META_PATH, 'utf-8'));
  const enrichments = data.itemListElement || [];
  console.log(`  - Homepage meta enrichments: ${enrichments.length}`);
  return enrichments;
}

/**
 * Build lookup map for homepage meta enrichments
 */
export function buildLookup(enrichments: HomepageMetaEnrichment[]): Map<string, HomepageMetaEnrichment> {
  const lookup = new Map<string, HomepageMetaEnrichment>();
  for (const e of enrichments) {
    lookup.set(e.identifier, e);
  }
  return lookup;
}

export interface ApplyEnrichmentResult {
  enrichedUrl: boolean;
  enrichedDescription: boolean;
  enrichedImage: boolean;
  addedSource: boolean;
}

/**
 * Apply homepage meta enrichment to a single product
 * Returns what was enriched for statistics.
 */
export function applyToProduct(
  product: CatalogProduct,
  homepage: HomepageMetaEnrichment | undefined
): ApplyEnrichmentResult {
  const result: ApplyEnrichmentResult = {
    enrichedUrl: false,
    enrichedDescription: false,
    enrichedImage: false,
    addedSource: false,
  };

  if (!homepage) return result;

  // Enrich URL (only if product doesn't have one)
  if (!product.url && homepage.url) {
    product.url = homepage.url;
    result.enrichedUrl = true;
  }

  // Enrich image (from ogImage)
  if (!product.image && homepage.ogImage) {
    product.image = homepage.ogImage;
    result.enrichedImage = true;
  }

  // Enrich description (only if product has placeholder/stub description)
  const isStubDescription = product.description?.startsWith('Proprietary software') ||
                            product.description?.startsWith('Non-EU product') ||
                            !product.description;

  if (isStubDescription && (homepage.description || homepage.ogDescription)) {
    product.description = homepage.description || homepage.ogDescription || '';
    product.descriptionSource = {
      sourceName: 'homepage-meta',
      sourceUrl: homepage.url,
      license: 'verify',
      fetchedAt: homepage.fetchedAt,
    };
    result.enrichedDescription = true;
  }

  return result;
}

/**
 * Add homepage-meta as a source if enrichment was applied
 */
export function addAsSource(product: CatalogProduct, homepage: HomepageMetaEnrichment): boolean {
  product.sources = product.sources || [];
  const hasHomepageSource = product.sources.some(s => s.sourceName === 'homepage-meta');
  if (!hasHomepageSource) {
    product.sources.push({
      sourceName: 'homepage-meta',
      sourceUrl: homepage.url,
      fetchedAt: homepage.fetchedAt,
    });
    return true;
  }
  return false;
}
