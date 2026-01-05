/**
 * Software Domain
 *
 * Entry point for the software domain.
 * Exports scrapers, utilities, and types for software products.
 */

// Domain-specific utilities
export { CategoryResolver } from './lib/category-resolver';
export { loadCanonicalLookup, CanonicalLookup } from './lib/canonical-lookup';

// Scraper registry
export { scraperRegistry, getScraper, listScrapers } from './registry';

// Re-export types from central types
export type {
  Software,
  ApplicationCategory,
  Relationship,
  RelationshipType,
} from '../../types/software';
