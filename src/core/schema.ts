export interface SourceProvenance {
  sourceName: string; // e.g., "euro-stack"
  sourceUrl: string;  // page URL where record was found
  rawId?: string;     // id used by the source (if any)
  fetchedAt?: string; // ISO timestamp
}

export interface Software {
  id: string; // canonical id (e.g., slug)
  name: string;
  description?: string;
  homepage?: string;
  categories: string[];
  tags?: string[];
  sources: SourceProvenance[];
  createdAt?: string;
  updatedAt?: string;
}

export type RelationshipType = 'alternative' | 'integration' | 'fork' | 'related';

export interface Relationship {
  id: string;
  sourceId: string;
  targetId: string;
  type: RelationshipType;
  metadata?: Record<string, unknown>;
}

// Example JSON Schema (partial) for validation / reference
export const SoftwareJsonSchema = {
  $id: 'https://example.com/schemas/software.json',
  type: 'object',
  properties: {
    id: { type: 'string' },
    name: { type: 'string' },
    description: { type: 'string' },
    homepage: { type: 'string', format: 'uri' },
    categories: { type: 'array', items: { type: 'string' } },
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
  required: ['id', 'name', 'categories', 'sources']
} as const;
