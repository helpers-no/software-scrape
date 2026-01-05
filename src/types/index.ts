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

// Datacenter domain types (stub)
export { Datacenter, CloudProvider } from './datacenter';

// Event domain types (stub)
export { Event, EventOrganizer } from './event';

// Law domain types (stub)
export { Law, ComplianceRequirement } from './law';

// Media domain types (stub)
export { MediaSource, ThoughtLeader } from './media';
