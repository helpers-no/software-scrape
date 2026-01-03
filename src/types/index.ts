/**
 * Type Definitions
 *
 * Centralized type exports for all domains.
 */

// Common types (shared across domains)
export { SourceProvenance, BaseEntity } from './common';

// Software domain types
export {
  ApplicationCategory,
  Software,
  Relationship,
  RelationshipType,
  SoftwareJsonSchema,
} from './software';
