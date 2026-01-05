/**
 * Unit tests for Cloud Service Map Transformer
 */

import { describe, it, expect } from 'vitest';
import { transformProduct, transformAlternative, TransformDependencies } from './transformer';
import { CloudServiceMapProduct, CloudServiceMapAlternative } from './types';

const mockDeps: TransformDependencies = {
  mapProductId: (id: string) => id,
};

describe('Cloud Service Map Transformer', () => {
  describe('transformProduct', () => {
    const baseProduct: CloudServiceMapProduct = {
      id: 'aws-s3',
      name: 'Amazon S3',
      description: 'Object storage service',
      homepage: 'https://aws.amazon.com/s3',
      categories: ['Storage'],
      tags: ['aws', 'storage', 'object-storage'],
      platforms: ['aws'],
      applicationCategory: {
        technical: ['cloud-storage'],
      },
      sources: [{
        sourceName: 'cloud-service-map',
        sourceUrl: 'https://comparecloud.in',
        license: 'CC-BY-4.0',
        fetchedAt: '2025-01-01T00:00:00Z',
      }],
      updatedAt: '2025-01-01T00:00:00Z',
    };

    it('should transform basic product fields', () => {
      const result = transformProduct(baseProduct, mockDeps);

      expect(result['@type']).toBe('SoftwareApplication');
      expect(result.identifier).toBe('aws-s3');
      expect(result.name).toBe('Amazon S3');
    });

    it('should mark cloud services as not open source', () => {
      const result = transformProduct(baseProduct, mockDeps);
      expect(result.isOpenSource).toBe(false);
    });

    it('should set manufacturer from platforms', () => {
      const result = transformProduct(baseProduct, mockDeps);
      expect(result.manufacturer).toBe('aws');
    });

    it('should copy source provenance', () => {
      const result = transformProduct(baseProduct, mockDeps);
      expect(result.sources).toBeDefined();
      expect(result.sources![0].sourceName).toBe('cloud-service-map');
    });
  });

  describe('transformAlternative', () => {
    const alternative: CloudServiceMapAlternative = {
      id: 'object-storage',
      name: 'Object Storage',
      isSimilarTo: ['aws-s3', 'azure-blob-storage', 'gcp-cloud-storage'],
      source: {
        sourceName: 'cloud-service-map',
        sourceUrl: 'https://comparecloud.in',
        fetchedAt: '2025-01-01T00:00:00Z',
      },
    };

    it('should create alternative linking cloud services', () => {
      const result = transformAlternative(alternative, mockDeps);

      expect(result.identifier).toBe('object-storage');
      expect(result.isSimilarTo).toContain('aws-s3');
      expect(result.isSimilarTo).toContain('azure-blob-storage');
    });

    it('should use mapProductId for service IDs', () => {
      const depsWithMapping: TransformDependencies = {
        mapProductId: (id) => `mapped-${id}`,
      };

      const result = transformAlternative(alternative, depsWithMapping);
      expect(result.identifier).toBe('mapped-object-storage');
    });
  });
});
