/**
 * Unit tests for Euro-Stack Transformer
 */

import { describe, it, expect } from 'vitest';
import {
  transformProduct,
  generateVendor,
  transformAlternative,
  createNonEuProduct,
  transformCategory,
  TransformDependencies,
} from './transformer';
import { EuroStackProduct, EuroStackAlternative, EuroStackCategory } from './types';

// Mock dependencies - identity functions for most tests
const mockDeps: TransformDependencies = {
  mapProductId: (id: string) => id,
  mapCategory: (cat: string) => cat,
  mapCategoryId: (id: string) => id,
};

describe('Euro-Stack Transformer', () => {
  describe('transformProduct', () => {
    const baseProduct: EuroStackProduct = {
      id: 'nextcloud',
      name: 'Nextcloud',
      description: 'Self-hosted file sync and share',
      homepage: 'https://nextcloud.com',
      tags: ['open-source', 'eu-hq-de'],
      categories: ['cloud-storage'],
      applicationCategory: {
        technical: ['cloud-storage'],
        business: ['productivity'],
      },
      sources: [{
        sourceName: 'euro-stack',
        sourceUrl: 'https://euro-stack.com/nextcloud',
        rawId: 'nextcloud',
        fetchedAt: '2025-01-01T00:00:00Z',
      }],
      updatedAt: '2025-01-01T00:00:00Z',
    };

    it('should transform basic product fields', () => {
      const result = transformProduct(baseProduct, mockDeps);

      expect(result['@type']).toBe('SoftwareApplication');
      expect(result.identifier).toBe('nextcloud');
      expect(result.name).toBe('Nextcloud');
      expect(result.description).toBe('Self-hosted file sync and share');
      expect(result.url).toBe('https://nextcloud.com');
    });

    it('should detect open source from tags', () => {
      const result = transformProduct(baseProduct, mockDeps);
      expect(result.isOpenSource).toBe(true);

      const closedProduct = { ...baseProduct, tags: ['eu-hq-de'] };
      const closedResult = transformProduct(closedProduct, mockDeps);
      expect(closedResult.isOpenSource).toBe(false);
    });

    it('should extract vendor ID from homepage', () => {
      const result = transformProduct(baseProduct, mockDeps);
      // extractVendorId returns domain without TLD: 'nextcloud' from 'nextcloud.com'
      expect(result.manufacturer).toBe('nextcloud');
    });

    it('should preserve applicationCategory from normalized data', () => {
      const result = transformProduct(baseProduct, mockDeps);

      expect(result.applicationCategory).toEqual({
        technical: ['cloud-storage'],
        business: ['productivity'],
      });
    });

    it('should copy source provenance', () => {
      const result = transformProduct(baseProduct, mockDeps);

      expect(result.sources).toBeDefined();
      expect(result.sources!).toHaveLength(1);
      expect(result.sources![0].sourceName).toBe('euro-stack');
      expect(result.sources![0].sourceUrl).toBe('https://euro-stack.com/nextcloud');
    });

    it('should use mapProductId for identifier', () => {
      const depsWithMapping: TransformDependencies = {
        ...mockDeps,
        mapProductId: (id) => id === 'nextcloud' ? 'nextcloud-hub' : id,
      };

      const result = transformProduct(baseProduct, depsWithMapping);
      expect(result.identifier).toBe('nextcloud-hub');
    });

    it('should add repository for open source products', () => {
      const githubProduct: EuroStackProduct = {
        ...baseProduct,
        homepage: 'https://github.com/nextcloud/server',
      };

      const result = transformProduct(githubProduct, mockDeps);
      expect(result.repository?.url).toBe('https://github.com/nextcloud/server');
    });

    it('should set description source attribution', () => {
      const result = transformProduct(baseProduct, mockDeps);

      expect(result.descriptionSource).toBeDefined();
      expect(result.descriptionSource?.sourceName).toBe('euro-stack');
      expect(result.descriptionSource?.license).toBe('verify');
    });
  });

  describe('generateVendor', () => {
    const product: EuroStackProduct = {
      id: 'nextcloud',
      name: 'Nextcloud',
      description: 'File sync and share',
      homepage: 'https://nextcloud.com',
      tags: ['eu-hq-de'],
      categories: [],
      sources: [{
        sourceName: 'euro-stack',
        sourceUrl: 'https://euro-stack.com',
        fetchedAt: '2025-01-01T00:00:00Z',
      }],
      updatedAt: '2025-01-01T00:00:00Z',
    };

    it('should generate vendor with correct type', () => {
      const result = generateVendor(product);
      expect(result['@type']).toBe('Organization');
    });

    it('should extract vendor ID from homepage', () => {
      const result = generateVendor(product);
      // extractVendorId returns domain without TLD
      expect(result.identifier).toBe('nextcloud');
    });

    it('should extract country from tags or TLD', () => {
      // With country: tag prefix
      const productWithCountry: EuroStackProduct = {
        ...product,
        tags: ['country:de'],
        categories: [],
        updatedAt: '2025-01-01T00:00:00Z',
      };
      const result = generateVendor(productWithCountry);
      expect(result.addressCountry).toBe('DE');

      // Without country tag, falls back to TLD or XX
      const productNoCountry: EuroStackProduct = {
        ...product,
        tags: [],
        categories: [],
        updatedAt: '2025-01-01T00:00:00Z',
      };
      const resultNoCountry = generateVendor(productNoCountry);
      // .com TLD doesn't map to a country, so returns XX
      expect(resultNoCountry.addressCountry).toBe('XX');
    });

    it('should mark vendor as needs review', () => {
      const result = generateVendor(product);
      expect(result._needs_review).toBe(true);
    });

    it('should generate vendor URL', () => {
      const result = generateVendor(product);
      expect(result.url).toBe('https://nextcloud.com');
    });
  });

  describe('transformAlternative', () => {
    const alternative: EuroStackAlternative = {
      id: 'google-drive',
      name: 'Google Drive',
      solutions: ['nextcloud', 'owncloud', 'seafile'],
      source: {
        sourceName: 'euro-stack',
        sourceUrl: 'https://euro-stack.com/alternatives/google-drive',
        fetchedAt: '2025-01-01T00:00:00Z',
      },
    };

    it('should transform alternative with correct structure', () => {
      const result = transformAlternative(alternative, mockDeps);

      expect(result.identifier).toBe('google-drive');
      expect(result.isSimilarTo).toEqual(['nextcloud', 'owncloud', 'seafile']);
    });

    it('should copy source provenance', () => {
      const result = transformAlternative(alternative, mockDeps);

      expect(result.sources).toHaveLength(1);
      expect(result.sources[0].sourceName).toBe('euro-stack');
    });

    it('should use mapProductId for all IDs', () => {
      const depsWithMapping: TransformDependencies = {
        ...mockDeps,
        mapProductId: (id) => `mapped-${id}`,
      };

      const result = transformAlternative(alternative, depsWithMapping);

      expect(result.identifier).toBe('mapped-google-drive');
      expect(result.isSimilarTo).toEqual([
        'mapped-nextcloud',
        'mapped-owncloud',
        'mapped-seafile',
      ]);
    });
  });

  describe('createNonEuProduct', () => {
    const alternative: EuroStackAlternative = {
      id: 'dropbox',
      name: 'Dropbox',
      solutions: ['nextcloud'],
      source: {
        sourceName: 'euro-stack',
        sourceUrl: 'https://euro-stack.com/alternatives/dropbox',
        fetchedAt: '2025-01-01T00:00:00Z',
      },
    };

    it('should create stub product with correct type', () => {
      const result = createNonEuProduct(alternative, mockDeps);

      expect(result['@type']).toBe('SoftwareApplication');
      expect(result.identifier).toBe('dropbox');
      expect(result.name).toBe('Dropbox');
    });

    it('should mark as not open source', () => {
      const result = createNonEuProduct(alternative, mockDeps);
      expect(result.isOpenSource).toBe(false);
    });

    it('should have auto-generated description', () => {
      const result = createNonEuProduct(alternative, mockDeps);

      expect(result.description).toContain('Non-EU product');
      expect(result.descriptionSource?.sourceName).toBe('generated');
      expect(result.descriptionSource?.license).toBe('none');
    });

    it('should set manufacturer as unknown', () => {
      const result = createNonEuProduct(alternative, mockDeps);
      expect(result.manufacturer).toBe('unknown');
    });
  });

  describe('transformCategory', () => {
    const category: EuroStackCategory = {
      id: 'cloud-storage',
      name: 'Cloud Storage',
      description: 'File storage and synchronization services',
      solutionCount: 10,
      source: {
        sourceName: 'euro-stack',
        sourceUrl: 'https://euro-stack.com',
        fetchedAt: '2025-01-01T00:00:00Z',
      },
    };

    it('should transform category with correct type', () => {
      const result = transformCategory(category, mockDeps);

      expect(result).not.toBeNull();
      expect(result!['@type']).toBe('DefinedTerm');
      expect(result!.termCode).toBe('cloud-storage');
      expect(result!.name).toBe('Cloud Storage');
    });

    it('should skip category when mapCategoryId returns null', () => {
      const depsWithSkip: TransformDependencies = {
        ...mockDeps,
        mapCategoryId: () => null,
      };

      const result = transformCategory(category, depsWithSkip);
      expect(result).toBeNull();
    });

    it('should use mapped category ID', () => {
      const depsWithMapping: TransformDependencies = {
        ...mockDeps,
        mapCategoryId: (id) => `mapped-${id}`,
      };

      const result = transformCategory(category, depsWithMapping);
      expect(result!.termCode).toBe('mapped-cloud-storage');
    });
  });
});
