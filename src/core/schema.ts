/**
 * Schema Re-exports (Backward Compatibility)
 *
 * This file re-exports types from src/types/ for backward compatibility.
 * New code should import directly from '../types' or '../types/software'.
 *
 * @deprecated Import from '../types' instead
 */

export {
  SourceProvenance,
  ApplicationCategory,
  Software,
  Relationship,
  RelationshipType,
  SoftwareJsonSchema,
} from '../types';
