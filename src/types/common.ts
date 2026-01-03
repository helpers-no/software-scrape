/**
 * Common Types
 *
 * Shared types used across all domains (software, datacenters, events, etc.)
 */

/**
 * Source provenance tracks where data came from.
 * Used to attribute data to original sources and track freshness.
 */
export interface SourceProvenance {
  sourceName: string;   // e.g., "euro-stack", "sill-france"
  sourceUrl: string;    // Page URL where record was found
  rawId?: string;       // ID used by the source (if any)
  license?: string;     // License of the source data (e.g., "Etalab-2.0")
  fetchedAt?: string;   // ISO timestamp when data was fetched
}

/**
 * Base entity interface for all domain objects.
 * Provides common fields for identification and tracking.
 */
export interface BaseEntity {
  id: string;           // Canonical ID (kebab-case slug)
  name: string;         // Display name
  description?: string; // Human-readable description
  sources: SourceProvenance[];
  createdAt?: string;   // ISO date when first added
  updatedAt?: string;   // ISO date when last updated
}
