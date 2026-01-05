/**
 * Unit tests for Switching.software Transformer
 */

import { describe, it, expect } from 'vitest';
import {
  transformProduct,
  transformAlternative,
  createProprietaryStub,
  TransformDependencies,
} from './transformer';
import { SwitchingProduct, SwitchingAlternative } from './types';

const mockDeps: TransformDependencies = {
  mapProductId: (id: string) => id,
  mapCategory: (cat: string) => cat,
};

// Helper to create switching product test fixtures
const createSwitchingProduct = (partial: Partial<SwitchingProduct> & Pick<SwitchingProduct, 'id' | 'name'>): SwitchingProduct => ({
  description: '',
  homepage: '',
  categories: [],
  tags: [],
  applicationCategory: { technical: [] },
  sources: [{
    sourceName: 'switching-software',
    sourceUrl: 'https://switching.software',
    rawId: partial.id,
    fetchedAt: '2025-01-01T00:00:00Z',
  }],
  updatedAt: '2025-01-01T00:00:00Z',
  ...partial,
});

describe('Switching.software Transformer', () => {
  describe('transformProduct', () => {
    const baseProduct = createSwitchingProduct({
      id: 'signal',
      name: 'Signal',
      description: 'Encrypted messaging app',
      homepage: 'https://signal.org',
      tags: ['open-source', 'privacy'],
      applicationCategory: {
        technical: ['messaging'],
      },
    });

    it('should transform basic product fields', () => {
      const result = transformProduct(baseProduct, mockDeps);

      expect(result['@type']).toBe('SoftwareApplication');
      expect(result.identifier).toBe('signal');
      expect(result.name).toBe('Signal');
    });

    it('should mark products as open source when tagged', () => {
      const result = transformProduct(baseProduct, mockDeps);
      expect(result.isOpenSource).toBe(true);

      // Without open-source tag
      const closedProduct = createSwitchingProduct({
        ...baseProduct,
        tags: ['privacy'],
      });
      const closedResult = transformProduct(closedProduct, mockDeps);
      expect(closedResult.isOpenSource).toBe(false);
    });

    it('should copy source provenance', () => {
      const result = transformProduct(baseProduct, mockDeps);

      expect(result.sources).toBeDefined();
      expect(result.sources!.length).toBeGreaterThanOrEqual(1);
      expect(result.sources![0].sourceName).toBe('switching-software');
    });
  });

  describe('transformAlternative', () => {
    const alternative: SwitchingAlternative = {
      id: 'whatsapp',
      name: 'WhatsApp',
      solutions: ['signal', 'element', 'session'],
      source: {
        sourceName: 'switching-software',
        sourceUrl: 'https://switching.software',
        fetchedAt: '2025-01-01T00:00:00Z',
      },
    };

    it('should transform alternative structure', () => {
      const result = transformAlternative(alternative, mockDeps);

      expect(result.identifier).toBe('whatsapp');
      expect(result.isSimilarTo).toEqual(['signal', 'element', 'session']);
    });
  });

  describe('createProprietaryStub', () => {
    const alternative: SwitchingAlternative = {
      id: 'whatsapp',
      name: 'WhatsApp',
      solutions: ['signal'],
      source: {
        sourceName: 'switching-software',
        sourceUrl: 'https://switching.software',
        fetchedAt: '2025-01-01T00:00:00Z',
      },
    };

    it('should create stub for proprietary product', () => {
      const result = createProprietaryStub(alternative, mockDeps);

      expect(result['@type']).toBe('SoftwareApplication');
      expect(result.identifier).toBe('whatsapp');
      expect(result.name).toBe('WhatsApp');
    });

    it('should mark stub as not open source', () => {
      const result = createProprietaryStub(alternative, mockDeps);
      expect(result.isOpenSource).toBe(false);
    });

    it('should have generated description', () => {
      const result = createProprietaryStub(alternative, mockDeps);
      expect(result.description).toContain('Proprietary');
    });
  });
});
