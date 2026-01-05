/**
 * Unit tests for Enrichments
 */

import { describe, it, expect } from 'vitest';
import * as wikidata from './wikidata';
import * as homepageMeta from './homepage-meta';
import * as webSearch from './web-search';
import { CatalogProduct, WikidataEnrichment, HomepageMetaEnrichment, WebSearchEnrichment } from '../types';

// Helper to create partial test fixtures
const createProduct = (partial: Partial<CatalogProduct> & Pick<CatalogProduct, 'identifier' | 'name' | 'isOpenSource' | 'dateModified'>): CatalogProduct => ({
  '@type': 'SoftwareApplication',
  description: '',
  manufacturer: 'test-vendor',
  sources: [],
  ...partial,
});

const createWikidataEnrichment = (partial: Partial<WikidataEnrichment> & Pick<WikidataEnrichment, 'identifier' | 'wikidataId' | 'name'>): WikidataEnrichment => ({
  fetchedAt: '2025-01-01T00:00:00Z',
  ...partial,
});

const createHomepageMetaEnrichment = (partial: Partial<HomepageMetaEnrichment> & Pick<HomepageMetaEnrichment, 'identifier'>): HomepageMetaEnrichment => ({
  url: 'https://example.com',
  fetchedAt: '2025-01-01T00:00:00Z',
  ...partial,
});

const createWebSearchEnrichment = (partial: Partial<WebSearchEnrichment> & Pick<WebSearchEnrichment, 'identifier' | 'name'>): WebSearchEnrichment => ({
  source: 'web-search',
  fetchedAt: '2025-01-01T00:00:00Z',
  ...partial,
});

describe('Enrichments', () => {
  describe('Wikidata', () => {
    describe('buildProductLookup', () => {
      it('should create lookup map by identifier', () => {
        const products: WikidataEnrichment[] = [
          createWikidataEnrichment({ identifier: 'nextcloud', wikidataId: 'Q25894772', name: 'Nextcloud' }),
          createWikidataEnrichment({ identifier: 'libreoffice', wikidataId: 'Q10135', name: 'LibreOffice' }),
        ];

        const lookup = wikidata.buildProductLookup(products);

        expect(lookup.get('nextcloud')).toBeDefined();
        expect(lookup.get('nextcloud')?.wikidataId).toBe('Q25894772');
        expect(lookup.get('libreoffice')?.name).toBe('LibreOffice');
      });
    });

    describe('applyToProduct', () => {
      it('should enrich product URL from Wikidata', () => {
        const product = createProduct({
          identifier: 'nextcloud',
          name: 'Nextcloud',
          isOpenSource: true,
          dateModified: '2025-01-01',
        });

        const enrichment = createWikidataEnrichment({
          identifier: 'nextcloud',
          wikidataId: 'Q25894772',
          name: 'Nextcloud',
          url: 'https://nextcloud.com',
        });

        const result = wikidata.applyToProduct(product, enrichment);

        expect(result.enrichedUrl).toBe(true);
        expect(product.url).toBe('https://nextcloud.com');
      });

      it('should enrich product description from Wikidata', () => {
        const product = createProduct({
          identifier: 'nextcloud',
          name: 'Nextcloud',
          isOpenSource: true,
          dateModified: '2025-01-01',
        });

        const enrichment = createWikidataEnrichment({
          identifier: 'nextcloud',
          wikidataId: 'Q25894772',
          name: 'Nextcloud',
          description: 'Suite of client–server software for file hosting',
        });

        const result = wikidata.applyToProduct(product, enrichment);

        expect(result.enrichedDescription).toBe(true);
        expect(product.description).toBe('Suite of client–server software for file hosting');
      });

      it('should not overwrite existing URL', () => {
        const product = createProduct({
          identifier: 'nextcloud',
          name: 'Nextcloud',
          url: 'https://existing-url.com',
          isOpenSource: true,
          dateModified: '2025-01-01',
        });

        const enrichment = createWikidataEnrichment({
          identifier: 'nextcloud',
          wikidataId: 'Q25894772',
          name: 'Nextcloud',
          url: 'https://nextcloud.com',
        });

        const result = wikidata.applyToProduct(product, enrichment);

        expect(result.enrichedUrl).toBe(false);
        expect(product.url).toBe('https://existing-url.com');
      });
    });
  });

  describe('Homepage Meta', () => {
    describe('buildLookup', () => {
      it('should create lookup map by identifier', () => {
        const data: HomepageMetaEnrichment[] = [
          createHomepageMetaEnrichment({ identifier: 'signal', ogImage: 'https://signal.org/image.png' }),
          createHomepageMetaEnrichment({ identifier: 'firefox', ogImage: 'https://firefox.com/logo.png', ogDescription: 'Browser' }),
        ];

        const lookup = homepageMeta.buildLookup(data);

        expect(lookup.get('signal')?.ogImage).toBe('https://signal.org/image.png');
        expect(lookup.get('firefox')?.ogDescription).toBe('Browser');
      });
    });

    describe('applyToProduct', () => {
      it('should add image from homepage meta', () => {
        const product = createProduct({
          identifier: 'signal',
          name: 'Signal',
          isOpenSource: true,
          dateModified: '2025-01-01',
        });

        const enrichment = createHomepageMetaEnrichment({
          identifier: 'signal',
          ogImage: 'https://signal.org/og-image.png',
        });

        const result = homepageMeta.applyToProduct(product, enrichment);

        expect(result.enrichedImage).toBe(true);
        expect(product.image).toBe('https://signal.org/og-image.png');
      });
    });
  });

  describe('Web Search', () => {
    describe('buildLookup', () => {
      it('should create lookup map by identifier', () => {
        const data: WebSearchEnrichment[] = [
          createWebSearchEnrichment({ identifier: 'obscure-tool', name: 'Obscure Tool', url: 'https://obscure-tool.io', description: 'A tool' }),
        ];

        const lookup = webSearch.buildLookup(data);

        expect(lookup.get('obscure-tool')?.url).toBe('https://obscure-tool.io');
      });
    });

    describe('applyToProduct', () => {
      it('should add URL from web search as fallback', () => {
        const product = createProduct({
          identifier: 'obscure-tool',
          name: 'Obscure Tool',
          isOpenSource: false,
          dateModified: '2025-01-01',
        });

        const enrichment = createWebSearchEnrichment({
          identifier: 'obscure-tool',
          name: 'Obscure Tool',
          url: 'https://obscure-tool.io',
        });

        const result = webSearch.applyToProduct(product, enrichment);

        expect(result.enrichedUrl).toBe(true);
        expect(product.url).toBe('https://obscure-tool.io');
      });
    });
  });
});
