/**
 * Web Search Enrichment
 *
 * Load and apply web search enrichments to products.
 * This is a fallback for products not found in Wikidata or homepage meta.
 */

import * as fs from 'fs';
import * as path from 'path';
import { WebSearchEnrichment, CatalogProduct } from '../types';

const NORMALIZED_DIR = path.join(__dirname, '../../../../../scraped/normalized');
const WEB_SEARCH_PATH = path.join(NORMALIZED_DIR, 'web-search-enrichment.json');

/**
 * Load web search enrichments
 */
export function load(): WebSearchEnrichment[] {
  if (!fs.existsSync(WEB_SEARCH_PATH)) {
    console.warn('  - web-search-enrichment.json not found');
    return [];
  }
  const data = JSON.parse(fs.readFileSync(WEB_SEARCH_PATH, 'utf-8'));
  const enrichments = data.itemListElement || [];
  console.log(`  - Web search enrichments: ${enrichments.length}`);
  return enrichments;
}

/**
 * Build lookup map for web search enrichments
 */
export function buildLookup(enrichments: WebSearchEnrichment[]): Map<string, WebSearchEnrichment> {
  const lookup = new Map<string, WebSearchEnrichment>();
  for (const e of enrichments) {
    lookup.set(e.identifier, e);
  }
  return lookup;
}

export interface ApplyEnrichmentResult {
  enrichedUrl: boolean;
  enrichedDescription: boolean;
  addedSource: boolean;
}

/**
 * Apply web search enrichment to a single product
 * Returns what was enriched for statistics.
 */
export function applyToProduct(
  product: CatalogProduct,
  webSearch: WebSearchEnrichment | undefined
): ApplyEnrichmentResult {
  const result: ApplyEnrichmentResult = {
    enrichedUrl: false,
    enrichedDescription: false,
    addedSource: false,
  };

  if (!webSearch) return result;

  // Enrich URL (only if product doesn't have one)
  if (!product.url && webSearch.url) {
    product.url = webSearch.url;
    result.enrichedUrl = true;
  }

  // Enrich description (only if product has placeholder/stub description)
  const isStubDescription = product.description?.startsWith('Proprietary software') ||
                            product.description?.startsWith('Non-EU product') ||
                            !product.description;

  if (isStubDescription && webSearch.description) {
    product.description = webSearch.description;
    product.descriptionSource = {
      sourceName: 'web-search',
      sourceUrl: webSearch.url || '',
      license: 'verify',
      fetchedAt: webSearch.fetchedAt,
    };
    result.enrichedDescription = true;
  }

  return result;
}

/**
 * Add web-search as a source if enrichment was applied
 */
export function addAsSource(product: CatalogProduct, webSearch: WebSearchEnrichment): boolean {
  product.sources = product.sources || [];
  const hasWebSearchSource = product.sources.some(s => s.sourceName === 'web-search');
  if (!hasWebSearchSource) {
    product.sources.push({
      sourceName: 'web-search',
      sourceUrl: webSearch.url || '',
      fetchedAt: webSearch.fetchedAt,
    });
    return true;
  }
  return false;
}
