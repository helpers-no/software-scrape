/**
 * Unit tests for OpenAlternative Transformer
 */

import { describe, it, expect } from 'vitest';
import { transformProduct, transformAlternative, TransformDependencies } from './transformer';
import { OpenAlternativeProduct, OpenAlternativeAlternative } from './types';

const mockDeps: TransformDependencies = {
  mapProductId: (id: string) => id,
  mapCategory: (cat: string) => cat,
};

// Helper to create openalternative product test fixtures
const createOpenAlternativeProduct = (partial: Partial<OpenAlternativeProduct> & Pick<OpenAlternativeProduct, 'id' | 'name'>): OpenAlternativeProduct => ({
  description: '',
  homepage: '',
  categories: [],
  tags: [],
  applicationCategory: { technical: [] },
  sources: [{
    sourceName: 'openalternative',
    sourceUrl: 'https://openalternative.co',
    rawId: partial.id,
    fetchedAt: '2025-01-01T00:00:00Z',
  }],
  updatedAt: '2025-01-01T00:00:00Z',
  ...partial,
});

describe('OpenAlternative Transformer', () => {
  describe('transformProduct', () => {
    const baseProduct = createOpenAlternativeProduct({
      id: 'plausible',
      name: 'Plausible Analytics',
      description: 'Privacy-friendly Google Analytics alternative',
      homepage: 'https://plausible.io',
      repository: 'https://github.com/plausible/analytics',
      tags: ['open-source', 'privacy'],
      applicationCategory: {
        technical: ['analytics'],
      },
    });

    it('should transform basic product fields', () => {
      const result = transformProduct(baseProduct, mockDeps);

      expect(result['@type']).toBe('SoftwareApplication');
      expect(result.identifier).toBe('plausible');
      expect(result.name).toBe('Plausible Analytics');
    });

    it('should mark as open source when tagged', () => {
      const result = transformProduct(baseProduct, mockDeps);
      expect(result.isOpenSource).toBe(true);

      // Without open-source tag
      const closedProduct = createOpenAlternativeProduct({
        ...baseProduct,
        tags: ['privacy'],
      });
      const closedResult = transformProduct(closedProduct, mockDeps);
      expect(closedResult.isOpenSource).toBe(false);
    });

    it('should include repository URL', () => {
      const result = transformProduct(baseProduct, mockDeps);
      expect(result.repository?.url).toBe('https://github.com/plausible/analytics');
    });

    it('should preserve applicationCategory', () => {
      const result = transformProduct(baseProduct, mockDeps);
      expect(result.applicationCategory?.technical).toContain('analytics');
    });
  });

  describe('transformAlternative', () => {
    const alternative: OpenAlternativeAlternative = {
      id: 'google-analytics',
      name: 'Google Analytics',
      solutions: ['plausible', 'matomo', 'umami'],
      source: {
        sourceName: 'openalternative',
        sourceUrl: 'https://openalternative.co',
        fetchedAt: '2025-01-01T00:00:00Z',
      },
    };

    it('should transform alternative structure', () => {
      const result = transformAlternative(alternative, mockDeps);

      expect(result.identifier).toBe('google-analytics');
      expect(result.isSimilarTo).toEqual(['plausible', 'matomo', 'umami']);
    });
  });
});
