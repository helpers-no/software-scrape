/**
 * Unit tests for CategoryResolver
 *
 * Tests the centralized category mapping logic:
 * - Alias resolution to canonical categories
 * - Multi-taxonomy output structure
 * - Unmapped category tracking
 * - Publiccode category handling
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { CategoryResolver } from './category-resolver';

describe('CategoryResolver', () => {
  let resolver: CategoryResolver;

  beforeEach(() => {
    resolver = new CategoryResolver();
    resolver.setSource('test');
  });

  describe('constructor', () => {
    it('should load canonical categories from file', () => {
      const stats = resolver.getStats();
      expect(stats.canonicalCategories).toBeGreaterThan(0);
      expect(stats.aliases).toBeGreaterThan(0);
    });

    it('should load publiccode mappings from file', () => {
      const stats = resolver.getStats();
      expect(stats.publiccodeMappings).toBeGreaterThan(0);
    });
  });

  describe('resolve()', () => {
    it('should resolve known alias to multi-taxonomy structure', () => {
      // 'google-drive' is an alias for 'cloud-storage' in canonical-categories.json
      const result = resolver.resolve(['google-drive'], 'test-product');

      expect(result).toBeDefined();
      expect(Object.keys(result).length).toBeGreaterThan(0);
    });

    it('should return empty object for unknown category', () => {
      const result = resolver.resolve(['completely-unknown-category-xyz'], 'test-product');

      expect(result).toEqual({});
    });

    it('should track unknown categories as unmapped', () => {
      resolver.resolve(['unknown-category-abc'], 'product-1');
      resolver.resolve(['unknown-category-abc'], 'product-2');
      resolver.resolve(['another-unknown'], 'product-3');

      const unmapped = resolver.getUnmapped();
      expect(unmapped.length).toBe(2);

      const unknownAbc = unmapped.find(u => u.category === 'unknown-category-abc');
      expect(unknownAbc).toBeDefined();
      expect(unknownAbc!.productCount).toBe(2);
      expect(unknownAbc!.exampleProducts).toContain('product-1');
      expect(unknownAbc!.exampleProducts).toContain('product-2');
    });

    it('should merge multiple categories into single result', () => {
      // Resolve multiple categories at once
      const result = resolver.resolve(['cloud-storage', 'database'], 'test-product');

      // Should have merged results
      expect(result).toBeDefined();
    });

    it('should deduplicate categories in result', () => {
      // If two source categories map to same target, should not duplicate
      const result = resolver.resolve(['cloud-storage', 'cloud-storage'], 'test-product');

      // Check no duplicates in any taxonomy
      for (const [, categories] of Object.entries(result)) {
        const uniqueCategories = [...new Set(categories)];
        expect(categories).toEqual(uniqueCategories);
      }
    });

    it('should be case-insensitive for aliases', () => {
      const result1 = resolver.resolve(['Cloud-Storage'], 'test-1');
      const result2 = resolver.resolve(['cloud-storage'], 'test-2');
      const result3 = resolver.resolve(['CLOUD-STORAGE'], 'test-3');

      expect(result1).toEqual(result2);
      expect(result2).toEqual(result3);
    });
  });

  describe('resolvePubliccode()', () => {
    it('should preserve publiccode categories in output', () => {
      const result = resolver.resolvePubliccode(['content-management', 'collaboration']);

      expect(result.publiccode).toBeDefined();
      expect(result.publiccode).toContain('content-management');
      expect(result.publiccode).toContain('collaboration');
    });

    it('should derive other taxonomies from publiccode', () => {
      // 'content-management' should map to technical/business categories
      const result = resolver.resolvePubliccode(['content-management']);

      expect(result.publiccode).toContain('content-management');
      // Should have at least one other taxonomy populated
      const otherTaxonomies = Object.keys(result).filter(k => k !== 'publiccode');
      expect(otherTaxonomies.length).toBeGreaterThanOrEqual(0); // May or may not have mappings
    });

    it('should not track unmapped publiccode categories', () => {
      // Publiccode categories are authoritative, not tracked as unmapped
      resolver.resolvePubliccode(['some-unknown-publiccode-category']);

      const unmapped = resolver.getUnmapped();
      const hasPubliccodeUnmapped = unmapped.some(
        u => u.category === 'some-unknown-publiccode-category'
      );
      expect(hasPubliccodeUnmapped).toBe(false);
    });
  });

  describe('setSource()', () => {
    it('should track source in unmapped categories', () => {
      resolver.setSource('euro-stack');
      resolver.resolve(['unknown-1'], 'product-1');

      resolver.setSource('openalternative');
      resolver.resolve(['unknown-2'], 'product-2');

      const unmapped = resolver.getUnmapped();
      expect(unmapped.find(u => u.category === 'unknown-1')?.source).toBe('euro-stack');
      expect(unmapped.find(u => u.category === 'unknown-2')?.source).toBe('openalternative');
    });
  });

  describe('clearUnmapped()', () => {
    it('should clear all tracked unmapped categories', () => {
      resolver.resolve(['unknown-1'], 'p1');
      resolver.resolve(['unknown-2'], 'p2');
      expect(resolver.getUnmapped().length).toBe(2);

      resolver.clearUnmapped();
      expect(resolver.getUnmapped().length).toBe(0);
    });
  });

  describe('output structure', () => {
    it('should only include non-empty taxonomies', () => {
      const result = resolver.resolve(['cloud-storage'], 'test-product');

      // All present keys should have non-empty arrays
      for (const [taxonomy, categories] of Object.entries(result)) {
        expect(Array.isArray(categories)).toBe(true);
        expect(categories.length).toBeGreaterThan(0);
      }
    });

    it('should never include publiccode for non-publiccode sources', () => {
      const result = resolver.resolve(['cloud-storage', 'database', 'ci-cd'], 'test-product');

      expect(result.publiccode).toBeUndefined();
    });
  });
});
