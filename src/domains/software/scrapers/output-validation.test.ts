/**
 * Scraper Output Validation Tests
 *
 * Validates that all scraper normalized outputs:
 * - Conform to the Software interface structure
 * - Have valid applicationCategory multi-taxonomy format
 * - Have required fields populated
 * - Have valid source provenance
 */

import { describe, it, expect, beforeAll } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import type { Software, ApplicationCategory, SourceProvenance } from '../../../types';

const NORMALIZED_DIR = path.join(__dirname, '../../../../scraped/normalized');

// Scrapers that produce normalized output
// Map from file name to expected source name
const SCRAPERS: { file: string; sourceName: string }[] = [
  { file: 'euro-stack', sourceName: 'euro-stack' },
  { file: 'openalternative', sourceName: 'openalternative' },
  { file: 'cncf-landscape', sourceName: 'cncf-landscape' },
  { file: 'cloud-service-map', sourceName: 'cloud-service-map' },
  { file: 'switching-software', sourceName: 'switching.software' },
  { file: 'sill-france', sourceName: 'sill-france' },
];

// Valid taxonomy keys
const VALID_TAXONOMIES = ['technical', 'developer', 'business', 'platforms', 'publiccode'] as const;

interface ValidationResult {
  valid: boolean;
  errors: string[];
}

function validateSourceProvenance(source: unknown, index: number): string[] {
  const errors: string[] = [];

  if (!source || typeof source !== 'object') {
    return [`sources[${index}]: not an object`];
  }

  const s = source as Record<string, unknown>;

  if (typeof s.sourceName !== 'string' || !s.sourceName) {
    errors.push(`sources[${index}].sourceName: missing or not a string`);
  }

  if (typeof s.sourceUrl !== 'string' || !s.sourceUrl) {
    errors.push(`sources[${index}].sourceUrl: missing or not a string`);
  }

  return errors;
}

function validateApplicationCategory(category: unknown): string[] {
  const errors: string[] = [];

  if (!category || typeof category !== 'object') {
    return ['applicationCategory: not an object'];
  }

  const cat = category as Record<string, unknown>;

  for (const [key, value] of Object.entries(cat)) {
    if (!VALID_TAXONOMIES.includes(key as typeof VALID_TAXONOMIES[number])) {
      errors.push(`applicationCategory.${key}: unknown taxonomy`);
    }

    if (!Array.isArray(value)) {
      errors.push(`applicationCategory.${key}: not an array`);
    } else {
      for (const item of value) {
        if (typeof item !== 'string') {
          errors.push(`applicationCategory.${key}: contains non-string value`);
          break;
        }
      }
    }
  }

  return errors;
}

function validateSoftware(item: unknown, index: number): ValidationResult {
  const errors: string[] = [];

  if (!item || typeof item !== 'object') {
    return { valid: false, errors: [`[${index}]: not an object`] };
  }

  const software = item as Record<string, unknown>;

  // Required fields
  if (typeof software.id !== 'string' || !software.id) {
    errors.push(`[${index}].id: missing or not a string`);
  }

  if (typeof software.name !== 'string' || !software.name) {
    errors.push(`[${index}].name: missing or not a string`);
  }

  // applicationCategory is required and must be an object
  if (software.applicationCategory === undefined) {
    errors.push(`[${index}].applicationCategory: missing`);
  } else {
    errors.push(...validateApplicationCategory(software.applicationCategory).map(e => `[${index}].${e}`));
  }

  // sources is required and must be non-empty array
  if (!Array.isArray(software.sources)) {
    errors.push(`[${index}].sources: missing or not an array`);
  } else if (software.sources.length === 0) {
    errors.push(`[${index}].sources: empty array`);
  } else {
    software.sources.forEach((source, i) => {
      errors.push(...validateSourceProvenance(source, i).map(e => `[${index}].${e}`));
    });
  }

  // Optional fields type checks
  if (software.description !== undefined && typeof software.description !== 'string') {
    errors.push(`[${index}].description: not a string`);
  }

  if (software.homepage !== undefined && typeof software.homepage !== 'string') {
    errors.push(`[${index}].homepage: not a string`);
  }

  if (software.tags !== undefined) {
    if (!Array.isArray(software.tags)) {
      errors.push(`[${index}].tags: not an array`);
    } else {
      for (const tag of software.tags) {
        if (typeof tag !== 'string') {
          errors.push(`[${index}].tags: contains non-string value`);
          break;
        }
      }
    }
  }

  return { valid: errors.length === 0, errors };
}

describe('Scraper Output Validation', () => {
  const scraperData: Map<string, unknown[]> = new Map();

  beforeAll(() => {
    for (const scraper of SCRAPERS) {
      const filePath = path.join(NORMALIZED_DIR, `${scraper.file}.json`);
      if (fs.existsSync(filePath)) {
        const content = fs.readFileSync(filePath, 'utf-8');
        scraperData.set(scraper.file, JSON.parse(content));
      }
    }
  });

  describe('All scrapers produce valid output files', () => {
    for (const scraper of SCRAPERS) {
      it(`${scraper.file}.json exists and is valid JSON`, () => {
        const filePath = path.join(NORMALIZED_DIR, `${scraper.file}.json`);
        expect(fs.existsSync(filePath)).toBe(true);

        const content = fs.readFileSync(filePath, 'utf-8');
        expect(() => JSON.parse(content)).not.toThrow();

        const data = JSON.parse(content);
        expect(Array.isArray(data)).toBe(true);
        expect(data.length).toBeGreaterThan(0);
      });
    }
  });

  describe('All products have required fields', () => {
    for (const scraper of SCRAPERS) {
      it(`${scraper.file}: all products have id, name, applicationCategory, sources`, () => {
        const filePath = path.join(NORMALIZED_DIR, `${scraper.file}.json`);
        if (!fs.existsSync(filePath)) {
          return; // Skip if file doesn't exist
        }

        const data: unknown[] = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
        const allErrors: string[] = [];

        data.forEach((item, index) => {
          const result = validateSoftware(item, index);
          if (!result.valid) {
            allErrors.push(...result.errors.slice(0, 3)); // Limit errors per item
          }
        });

        if (allErrors.length > 0) {
          // Show first 10 errors for debugging
          const sample = allErrors.slice(0, 10);
          expect.fail(`Found ${allErrors.length} validation errors. First 10:\n${sample.join('\n')}`);
        }
      });
    }
  });

  describe('applicationCategory structure', () => {
    for (const scraper of SCRAPERS) {
      it(`${scraper.file}: applicationCategory uses valid taxonomies`, () => {
        const filePath = path.join(NORMALIZED_DIR, `${scraper.file}.json`);
        if (!fs.existsSync(filePath)) {
          return;
        }

        const data = JSON.parse(fs.readFileSync(filePath, 'utf-8')) as Software[];
        const invalidTaxonomies = new Set<string>();

        for (const product of data) {
          if (product.applicationCategory && typeof product.applicationCategory === 'object') {
            for (const key of Object.keys(product.applicationCategory)) {
              if (!VALID_TAXONOMIES.includes(key as typeof VALID_TAXONOMIES[number])) {
                invalidTaxonomies.add(key);
              }
            }
          }
        }

        expect(invalidTaxonomies.size).toBe(0);
      });

      it(`${scraper.file}: category values are string arrays`, () => {
        const filePath = path.join(NORMALIZED_DIR, `${scraper.file}.json`);
        if (!fs.existsSync(filePath)) {
          return;
        }

        const data = JSON.parse(fs.readFileSync(filePath, 'utf-8')) as Software[];

        for (const product of data) {
          if (product.applicationCategory) {
            for (const [taxonomy, values] of Object.entries(product.applicationCategory)) {
              expect(Array.isArray(values)).toBe(true);
              for (const value of values as unknown[]) {
                expect(typeof value).toBe('string');
              }
            }
          }
        }
      });
    }
  });

  describe('Source provenance', () => {
    for (const scraper of SCRAPERS) {
      it(`${scraper.file}: sources have sourceName and sourceUrl`, () => {
        const filePath = path.join(NORMALIZED_DIR, `${scraper.file}.json`);
        if (!fs.existsSync(filePath)) {
          return;
        }

        const data = JSON.parse(fs.readFileSync(filePath, 'utf-8')) as Software[];

        for (const product of data) {
          expect(Array.isArray(product.sources)).toBe(true);
          expect(product.sources.length).toBeGreaterThan(0);

          for (const source of product.sources) {
            expect(typeof source.sourceName).toBe('string');
            expect(source.sourceName.length).toBeGreaterThan(0);
            expect(typeof source.sourceUrl).toBe('string');
            expect(source.sourceUrl.length).toBeGreaterThan(0);
          }
        }
      });

      it(`${scraper.file}: sources have correct sourceName`, () => {
        const filePath = path.join(NORMALIZED_DIR, `${scraper.file}.json`);
        if (!fs.existsSync(filePath)) {
          return;
        }

        const data = JSON.parse(fs.readFileSync(filePath, 'utf-8')) as Software[];

        // Each product should have at least one source matching the expected source name
        for (const product of data) {
          const hasMatchingSource = product.sources.some(
            s => s.sourceName === scraper.sourceName
          );
          expect(hasMatchingSource).toBe(true);
        }
      });
    }
  });

  describe('Category coverage statistics', () => {
    it('calculates category coverage across all scrapers', () => {
      let totalProducts = 0;
      let productsWithCategories = 0;
      const taxonomyCounts: Record<string, number> = {};

      for (const scraper of SCRAPERS) {
        const filePath = path.join(NORMALIZED_DIR, `${scraper.file}.json`);
        if (!fs.existsSync(filePath)) {
          continue;
        }

        const data = JSON.parse(fs.readFileSync(filePath, 'utf-8')) as Software[];

        for (const product of data) {
          totalProducts++;

          if (product.applicationCategory && Object.keys(product.applicationCategory).length > 0) {
            productsWithCategories++;

            for (const taxonomy of Object.keys(product.applicationCategory)) {
              taxonomyCounts[taxonomy] = (taxonomyCounts[taxonomy] || 0) + 1;
            }
          }
        }
      }

      const coveragePercent = (productsWithCategories / totalProducts) * 100;

      console.log('\n--- Category Coverage Statistics ---');
      console.log(`Total products: ${totalProducts}`);
      console.log(`Products with categories: ${productsWithCategories} (${coveragePercent.toFixed(1)}%)`);
      console.log('Taxonomy distribution:');
      for (const [taxonomy, count] of Object.entries(taxonomyCounts).sort((a, b) => b[1] - a[1])) {
        console.log(`  ${taxonomy}: ${count}`);
      }

      // At least 50% of products should have categories
      expect(coveragePercent).toBeGreaterThan(50);
    });
  });
});
