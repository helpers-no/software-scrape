/**
 * Unit tests for CNCF Landscape Transformer
 */

import { describe, it, expect } from 'vitest';
import { transformProduct, TransformDependencies } from './transformer';
import { CNCFProduct } from './types';

const mockDeps: TransformDependencies = {
  mapProductId: (id: string) => id,
};

// Helper to create CNCF product test fixtures
const createCNCFProduct = (partial: Partial<CNCFProduct> & Pick<CNCFProduct, 'id' | 'name'>): CNCFProduct => ({
  description: '',
  homepage: '',
  categories: [],
  tags: [],
  platforms: [],
  applicationCategory: { technical: [] },
  sources: [{
    sourceName: 'cncf-landscape',
    sourceUrl: 'https://landscape.cncf.io',
    license: 'Apache-2.0',
    fetchedAt: '2025-01-01T00:00:00Z',
  }],
  updatedAt: '2025-01-01T00:00:00Z',
  ...partial,
});

describe('CNCF Landscape Transformer', () => {
  describe('transformProduct', () => {
    const baseProduct = createCNCFProduct({
      id: 'kubernetes',
      name: 'Kubernetes',
      description: 'Container orchestration platform',
      homepage: 'https://kubernetes.io',
      repository: 'https://github.com/kubernetes/kubernetes',
      categories: ['Scheduling & Orchestration'],
      tags: ['open-source', 'cncf-graduated'],
      platforms: ['linux', 'kubernetes'],
      maturity: {
        graduated: '2018-03-06',
      },
      applicationCategory: {
        technical: ['container-orchestration'],
      },
      sources: [{
        sourceName: 'cncf-landscape',
        sourceUrl: 'https://landscape.cncf.io',
        license: 'Apache-2.0',
        fetchedAt: '2025-01-01T00:00:00Z',
      }],
    });

    it('should transform basic product fields', () => {
      const result = transformProduct(baseProduct, mockDeps);

      expect(result['@type']).toBe('SoftwareApplication');
      expect(result.identifier).toBe('kubernetes');
      expect(result.name).toBe('Kubernetes');
      expect(result.url).toBe('https://kubernetes.io');
    });

    it('should mark CNCF products as open source when tagged', () => {
      const result = transformProduct(baseProduct, mockDeps);
      expect(result.isOpenSource).toBe(true);

      // Without open-source tag but with repo
      const noTag = createCNCFProduct({
        ...baseProduct,
        tags: ['cncf-graduated'],
      });
      const resultNoTag = transformProduct(noTag, mockDeps);
      expect(resultNoTag.isOpenSource).toBe(true); // Has repository
    });

    it('should include repository URL', () => {
      const result = transformProduct(baseProduct, mockDeps);
      expect(result.repository?.url).toBe('https://github.com/kubernetes/kubernetes');
    });

    it('should map CNCF maturity status', () => {
      const result = transformProduct(baseProduct, mockDeps);
      // Maturity is an object with level and source info
      expect(result.maturity).toEqual({
        level: 3, // graduated
        source: {
          name: 'cncf',
          level: 'graduated',
          date: '2018-03-06',
        },
      });

      const incubating = createCNCFProduct({
        ...baseProduct,
        maturity: { incubating: '2020-01-01' },
      });
      const incubatingResult = transformProduct(incubating, mockDeps);
      expect(incubatingResult.maturity?.source?.level).toBe('incubating');
    });

    it('should copy source provenance', () => {
      const result = transformProduct(baseProduct, mockDeps);

      expect(result.sources).toBeDefined();
      expect(result.sources!.length).toBeGreaterThanOrEqual(1);
      expect(result.sources![0].sourceName).toBe('cncf-landscape');
    });
  });
});
