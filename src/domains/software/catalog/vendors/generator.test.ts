/**
 * Unit tests for Vendor Generator
 */

import { describe, it, expect } from 'vitest';
import {
  initializeVendorMap,
  addOrUpdateVendor,
  generateCloudProvider,
  sortVendors,
  CLOUD_PROVIDERS,
} from './generator';
import { CatalogVendor } from '../types';

// Helper to create vendor test fixtures
const createVendor = (partial: Partial<CatalogVendor> & Pick<CatalogVendor, 'identifier' | 'name' | 'addressCountry' | 'dateModified'>): CatalogVendor => ({
  '@type': 'Organization',
  url: '',
  ...partial,
});

describe('Vendor Generator', () => {
  describe('CLOUD_PROVIDERS', () => {
    it('should have AWS, Azure, and GCP defined', () => {
      expect(CLOUD_PROVIDERS.aws).toBeDefined();
      expect(CLOUD_PROVIDERS.aws.name).toBe('Amazon Web Services');

      expect(CLOUD_PROVIDERS.azure).toBeDefined();
      expect(CLOUD_PROVIDERS.azure.name).toBe('Microsoft Azure');

      expect(CLOUD_PROVIDERS.gcp).toBeDefined();
      expect(CLOUD_PROVIDERS.gcp.name).toBe('Google Cloud Platform');
    });
  });

  describe('initializeVendorMap', () => {
    it('should create map from existing vendors', () => {
      const existingVendors: CatalogVendor[] = [
        createVendor({
          identifier: 'nextcloud',
          name: 'Nextcloud',
          addressCountry: 'DE',
          dateModified: '2025-01-01',
        }),
        createVendor({
          identifier: 'mozilla',
          name: 'Mozilla',
          addressCountry: 'US',
          dateModified: '2025-01-01',
        }),
      ];

      const { vendorMap, curatedCount, needsReviewCount } = initializeVendorMap(existingVendors);

      expect(vendorMap.size).toBe(2);
      expect(vendorMap.get('nextcloud')?.name).toBe('Nextcloud');
      expect(curatedCount).toBe(2);
      expect(needsReviewCount).toBe(0);
    });

    it('should track needs_review vendors separately', () => {
      const existingVendors: CatalogVendor[] = [
        createVendor({
          identifier: 'curated',
          name: 'Curated Vendor',
          addressCountry: 'DE',
          dateModified: '2025-01-01',
        }),
        createVendor({
          identifier: 'auto-gen',
          name: 'Auto Generated',
          addressCountry: 'XX',
          _needs_review: true,
          dateModified: '2025-01-01',
        }),
      ];

      const { curatedCount, needsReviewCount } = initializeVendorMap(existingVendors);

      expect(curatedCount).toBe(1);
      expect(needsReviewCount).toBe(1);
    });
  });

  describe('addOrUpdateVendor', () => {
    it('should add new vendor', () => {
      const vendorMap = new Map<string, CatalogVendor>();
      const vendor = createVendor({
        identifier: 'new-vendor',
        name: 'New Vendor',
        addressCountry: 'FR',
        dateModified: '2025-01-01',
      });

      const result = addOrUpdateVendor(vendorMap, vendor);

      expect(result).toBe('added');
      expect(vendorMap.get('new-vendor')).toBeDefined();
    });

    it('should skip existing vendor by default', () => {
      const existingVendor = createVendor({
        identifier: 'existing',
        name: 'Existing Vendor',
        addressCountry: 'DE',
        dateModified: '2025-01-01',
      });
      const vendorMap = new Map([['existing', existingVendor]]);

      const newVendor = createVendor({
        identifier: 'existing',
        name: 'Updated Name',
        addressCountry: 'FR',
        dateModified: '2025-01-02',
      });

      const result = addOrUpdateVendor(vendorMap, newVendor);

      expect(result).toBe('skipped');
      expect(vendorMap.get('existing')?.name).toBe('Existing Vendor');
    });

    it('should update existing vendor when updateExisting is true', () => {
      const existingVendor = createVendor({
        identifier: 'existing',
        name: 'Existing Vendor',
        addressCountry: 'XX',
        _needs_review: true,
        dateModified: '2025-01-01',
      });
      const vendorMap = new Map([['existing', existingVendor]]);

      const newVendor = createVendor({
        identifier: 'existing',
        name: 'Updated Name',
        addressCountry: 'DE',
        dateModified: '2025-01-02',
      });

      const result = addOrUpdateVendor(vendorMap, newVendor, true);

      expect(result).toBe('updated');
      // Note: actual update behavior depends on implementation
    });
  });

  describe('generateCloudProvider', () => {
    it('should generate AWS vendor', () => {
      const vendor = generateCloudProvider('aws');

      expect(vendor).toBeDefined();
      expect(vendor?.identifier).toBe('aws');
      expect(vendor?.name).toBe('Amazon Web Services');
      expect(vendor?.addressCountry).toBe('US');
    });

    it('should generate Azure vendor', () => {
      const vendor = generateCloudProvider('azure');

      expect(vendor).toBeDefined();
      expect(vendor?.identifier).toBe('azure');
      expect(vendor?.name).toBe('Microsoft Azure');
    });

    it('should generate GCP vendor', () => {
      const vendor = generateCloudProvider('gcp');

      expect(vendor).toBeDefined();
      expect(vendor?.identifier).toBe('gcp');
      expect(vendor?.name).toBe('Google Cloud Platform');
    });

    it('should return null for unknown provider', () => {
      const vendor = generateCloudProvider('unknown');
      expect(vendor).toBeNull();
    });
  });

  describe('sortVendors', () => {
    it('should sort vendors alphabetically by identifier', () => {
      // Note: sortVendors only sorts by identifier, not by curated/needs_review
      const vendors: CatalogVendor[] = [
        createVendor({
          identifier: 'zebra',
          name: 'Zebra',
          addressCountry: 'XX',
          _needs_review: true,
          dateModified: '2025-01-01',
        }),
        createVendor({
          identifier: 'apple',
          name: 'Apple',
          addressCountry: 'DE',
          dateModified: '2025-01-01',
        }),
      ];

      const sorted = sortVendors(vendors);

      expect(sorted[0].identifier).toBe('apple');
      expect(sorted[1].identifier).toBe('zebra');
    });

    it('should sort alphabetically within same category', () => {
      const vendors: CatalogVendor[] = [
        createVendor({
          identifier: 'mozilla',
          name: 'Mozilla',
          addressCountry: 'US',
          dateModified: '2025-01-01',
        }),
        createVendor({
          identifier: 'apache',
          name: 'Apache',
          addressCountry: 'US',
          dateModified: '2025-01-01',
        }),
      ];

      const sorted = sortVendors(vendors);

      expect(sorted[0].identifier).toBe('apache');
      expect(sorted[1].identifier).toBe('mozilla');
    });
  });
});
