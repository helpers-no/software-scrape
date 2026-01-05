/**
 * Unit tests for SILL France Transformer
 */

import { describe, it, expect } from 'vitest';
import { transformProduct, transformAlternative, TransformDependencies } from './transformer';
import { SILLProduct, SILLAlternative } from './types';

const mockDeps: TransformDependencies = {
  mapProductId: (id: string) => id,
};

describe('SILL France Transformer', () => {
  describe('transformProduct', () => {
    const baseProduct: SILLProduct = {
      id: 'libreoffice',
      name: 'LibreOffice',
      description: 'Suite bureautique libre',
      homepage: 'https://libreoffice.org',
      categories: [],
      applicationCategory: {
        publiccode: ['office-suite'],
        technical: ['productivity'],
      },
      sources: [{
        sourceName: 'sill-france',
        sourceUrl: 'https://code.gouv.fr/sill',
        rawId: 'libreoffice',
        fetchedAt: '2025-01-01T00:00:00Z',
      }],
      updatedAt: '2025-01-01T00:00:00Z',
    };

    it('should transform basic product fields', () => {
      const result = transformProduct(baseProduct, mockDeps);

      expect(result['@type']).toBe('SoftwareApplication');
      expect(result.identifier).toBe('libreoffice');
      expect(result.name).toBe('LibreOffice');
    });

    it('should mark SILL products as open source', () => {
      const result = transformProduct(baseProduct, mockDeps);
      expect(result.isOpenSource).toBe(true);
    });

    it('should preserve publiccode category', () => {
      const result = transformProduct(baseProduct, mockDeps);
      expect(result.applicationCategory?.publiccode).toContain('office-suite');
    });

    it('should copy source provenance', () => {
      const result = transformProduct(baseProduct, mockDeps);
      expect(result.sources).toBeDefined();
      expect(result.sources![0].sourceName).toBe('sill-france');
    });
  });

  describe('transformAlternative', () => {
    const alternative: SILLAlternative = {
      id: 'microsoft-office',
      name: 'Microsoft Office',
      solutions: ['libreoffice', 'onlyoffice'],
      source: {
        sourceName: 'sill-france',
        sourceUrl: 'https://code.gouv.fr/sill',
        fetchedAt: '2025-01-01T00:00:00Z',
      },
    };

    it('should transform alternative structure', () => {
      const result = transformAlternative(alternative, mockDeps);

      expect(result.identifier).toBe('microsoft-office');
      expect(result.isSimilarTo).toEqual(['libreoffice', 'onlyoffice']);
    });

    it('should use mapProductId for all IDs', () => {
      const depsWithMapping: TransformDependencies = {
        mapProductId: (id) => `mapped-${id}`,
      };

      const result = transformAlternative(alternative, depsWithMapping);
      expect(result.identifier).toBe('mapped-microsoft-office');
      expect(result.isSimilarTo).toContain('mapped-libreoffice');
    });
  });
});
