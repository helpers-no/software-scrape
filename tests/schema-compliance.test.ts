/**
 * Schema Compliance Tests
 *
 * Validates that data files conform to their JSON schemas:
 * - catalog/canonical-categories.json
 * - catalog/publiccode-mappings.json
 * - Scraper normalized outputs against Software schema
 */

import { describe, it, expect, beforeAll } from 'vitest';
import Ajv from 'ajv';
import addFormats from 'ajv-formats';
import * as fs from 'fs';
import * as path from 'path';

const CATALOG_DIR = path.join(__dirname, '../catalog');
const SCHEMAS_DIR = path.join(CATALOG_DIR, 'schemas');
const NORMALIZED_DIR = path.join(__dirname, '../scraped/normalized');

// Schema files and their corresponding data files
const SCHEMA_DATA_PAIRS: { schema: string; data: string; name: string }[] = [
  {
    schema: 'canonical-categories.schema.json',
    data: 'canonical-categories.json',
    name: 'Canonical Categories',
  },
  {
    schema: 'publiccode-mappings.schema.json',
    data: 'publiccode-mappings.json',
    name: 'Publiccode Mappings',
  },
];

// Scraper output files to validate
const SCRAPER_OUTPUTS = [
  'euro-stack.json',
  'openalternative.json',
  'cncf-landscape.json',
  'cloud-service-map.json',
  'switching-software.json',
  'sill-france.json',
];

// Software array schema based on src/core/schema.ts
// Note: updatedAt/createdAt can be either date or date-time format
// depending on the scraper. We allow additional properties since
// some scrapers include extra fields (rating, stars, etc.)
const SoftwareArraySchema = {
  $id: 'software-array.schema.json',
  type: 'array',
  items: {
    type: 'object',
    properties: {
      id: { type: 'string' },
      name: { type: 'string' },
      description: { type: 'string' },
      homepage: { type: 'string' },
      repository: { type: 'string' },
      applicationCategory: {
        type: 'object',
        properties: {
          technical: { type: 'array', items: { type: 'string' } },
          developer: { type: 'array', items: { type: 'string' } },
          business: { type: 'array', items: { type: 'string' } },
          platforms: { type: 'array', items: { type: 'string' } },
          publiccode: { type: 'array', items: { type: 'string' } },
        },
        additionalProperties: false,
      },
      tags: { type: 'array', items: { type: 'string' } },
      sources: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            sourceName: { type: 'string' },
            sourceUrl: { type: 'string' },
            rawId: { type: 'string' },
            fetchedAt: { type: 'string' },
            license: { type: 'string' },
          },
          required: ['sourceName', 'sourceUrl'],
        },
      },
      createdAt: { type: 'string' },
      updatedAt: { type: 'string' },
    },
    required: ['id', 'name', 'applicationCategory', 'sources'],
    additionalProperties: true,
  },
};

describe('Schema Compliance', () => {
  let ajv: Ajv;

  beforeAll(() => {
    ajv = new Ajv({ allErrors: true, strict: false });
    addFormats(ajv);

    // Pre-compile the software array schema
    ajv.addSchema(SoftwareArraySchema);
  });

  describe('Catalog Data Files', () => {
    for (const pair of SCHEMA_DATA_PAIRS) {
      it(`${pair.name} conforms to schema`, () => {
        const schemaPath = path.join(SCHEMAS_DIR, pair.schema);
        const dataPath = path.join(CATALOG_DIR, pair.data);

        expect(fs.existsSync(schemaPath)).toBe(true);
        expect(fs.existsSync(dataPath)).toBe(true);

        const schema = JSON.parse(fs.readFileSync(schemaPath, 'utf-8'));
        const data = JSON.parse(fs.readFileSync(dataPath, 'utf-8'));

        const validate = ajv.compile(schema);
        const valid = validate(data);

        if (!valid) {
          const errors = validate.errors?.slice(0, 5).map(e =>
            `${e.instancePath}: ${e.message}`
          ).join('\n');
          expect.fail(`Schema validation failed:\n${errors}`);
        }
      });
    }
  });

  describe('Scraper Normalized Outputs', () => {
    for (const output of SCRAPER_OUTPUTS) {
      it(`${output} conforms to Software schema`, () => {
        const dataPath = path.join(NORMALIZED_DIR, output);

        if (!fs.existsSync(dataPath)) {
          console.warn(`Skipping ${output} - file not found`);
          return;
        }

        const data = JSON.parse(fs.readFileSync(dataPath, 'utf-8'));
        const validate = ajv.getSchema('software-array.schema.json');

        if (!validate) {
          expect.fail('Software array schema not found');
          return;
        }

        const valid = validate(data);

        if (!valid) {
          const errors = validate.errors?.slice(0, 10).map(e =>
            `${e.instancePath}: ${e.message}`
          ).join('\n');
          expect.fail(`Schema validation failed for ${output}:\n${errors}`);
        }
      });
    }
  });

  describe('Schema files are valid JSON Schema', () => {
    it('all schema files in catalog/schemas are valid', () => {
      const schemaFiles = fs.readdirSync(SCHEMAS_DIR)
        .filter(f => f.endsWith('.schema.json'));

      expect(schemaFiles.length).toBeGreaterThan(0);

      for (const file of schemaFiles) {
        const filePath = path.join(SCHEMAS_DIR, file);
        const content = fs.readFileSync(filePath, 'utf-8');

        // Should parse as valid JSON
        expect(() => JSON.parse(content)).not.toThrow();

        const schema = JSON.parse(content);

        // Should have $schema property
        expect(schema.$schema).toBeDefined();

        // Should be a valid JSON Schema (can be compiled)
        const validator = new Ajv({ strict: false });
        addFormats(validator);

        expect(() => validator.compile(schema)).not.toThrow();
      }
    });
  });

  describe('Data file integrity', () => {
    it('canonical-categories.json has categories with valid structure', () => {
      const dataPath = path.join(CATALOG_DIR, 'canonical-categories.json');
      const data = JSON.parse(fs.readFileSync(dataPath, 'utf-8'));

      expect(data.categories).toBeDefined();
      expect(typeof data.categories).toBe('object');

      const categories = Object.entries(data.categories);
      expect(categories.length).toBeGreaterThan(0);

      // Check each category has required fields
      for (const [id, category] of categories) {
        const cat = category as { name: string; mappings: object; aliases: string[] };
        expect(cat.name).toBeDefined();
        expect(cat.mappings).toBeDefined();
        expect(Array.isArray(cat.aliases)).toBe(true);
      }
    });

    it('publiccode-mappings.json has valid mappings structure', () => {
      const dataPath = path.join(CATALOG_DIR, 'publiccode-mappings.json');
      const data = JSON.parse(fs.readFileSync(dataPath, 'utf-8'));

      expect(data.mappings).toBeDefined();
      expect(typeof data.mappings).toBe('object');

      const mappings = Object.entries(data.mappings);
      expect(mappings.length).toBeGreaterThan(0);

      // Each mapping should only have valid taxonomy keys
      const validKeys = ['technical', 'developer', 'business', 'platforms'];
      for (const [id, mapping] of mappings) {
        const mapObj = mapping as Record<string, unknown>;
        for (const key of Object.keys(mapObj)) {
          expect(validKeys).toContain(key);
        }
      }
    });
  });
});
