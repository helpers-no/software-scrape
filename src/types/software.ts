/**
 * Software Domain Types
 *
 * Types for software products, categories, and relationships.
 */

import { SourceProvenance } from './common';

/**
 * Multi-taxonomy category structure.
 * Products can have categories in multiple taxonomies.
 * publiccode is only set for products from government sources (SILL, opencode.de).
 */
export interface ApplicationCategory {
  technical?: string[];   // From software-taxonomy-technical.json
  developer?: string[];   // From software-taxonomy-developer.json
  business?: string[];    // From software-taxonomy-business.json
  platforms?: string[];   // From software-taxonomy-platforms.json
  publiccode?: string[];  // From software-taxonomy-publiccode.json (government sources only)
}

/**
 * Software product entity.
 * Represents a software tool, service, or application.
 */
export interface Software {
  id: string;                              // Canonical ID (e.g., slug)
  name: string;
  description?: string;
  homepage?: string;
  applicationCategory: ApplicationCategory; // Multi-taxonomy categories
  tags?: string[];
  sources: SourceProvenance[];
  createdAt?: string;
  updatedAt?: string;
}

/**
 * Relationship types between software products.
 */
export type RelationshipType = 'alternative' | 'integration' | 'fork' | 'related';

/**
 * Relationship between two software products.
 */
export interface Relationship {
  id: string;
  sourceId: string;
  targetId: string;
  type: RelationshipType;
  metadata?: Record<string, unknown>;
}

/**
 * JSON Schema for Software validation (partial).
 * Used for runtime validation of scraped data.
 */
export const SoftwareJsonSchema = {
  $id: 'https://example.com/schemas/software.json',
  type: 'object',
  properties: {
    id: { type: 'string' },
    name: { type: 'string' },
    description: { type: 'string' },
    homepage: { type: 'string', format: 'uri' },
    applicationCategory: {
      type: 'object',
      properties: {
        technical: { type: 'array', items: { type: 'string' } },
        developer: { type: 'array', items: { type: 'string' } },
        business: { type: 'array', items: { type: 'string' } },
        platforms: { type: 'array', items: { type: 'string' } },
        publiccode: { type: 'array', items: { type: 'string' } }
      }
    },
    tags: { type: 'array', items: { type: 'string' } },
    sources: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          sourceName: { type: 'string' },
          sourceUrl: { type: 'string', format: 'uri' },
          rawId: { type: 'string' },
          fetchedAt: { type: 'string', format: 'date-time' }
        },
        required: ['sourceName', 'sourceUrl']
      }
    }
  },
  required: ['id', 'name', 'applicationCategory', 'sources']
} as const;
