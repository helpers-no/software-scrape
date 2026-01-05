/**
 * Law Domain Types
 *
 * Types for regulations, directives, and compliance requirements.
 *
 * TODO: Define types when implementing law domain
 */

import { SourceProvenance } from './common';

/**
 * Law/Regulation entity.
 * Represents a law, regulation, directive, or compliance requirement.
 */
export interface Law {
  id: string;
  name: string;
  shortName?: string;
  description?: string;
  url?: string;
  jurisdiction?: {
    type: 'eu' | 'national' | 'regional';
    country?: string;
  };
  status?: 'proposed' | 'adopted' | 'in_force' | 'repealed';
  effectiveDate?: string;
  topics?: string[];
  sources: SourceProvenance[];
}

/**
 * Compliance requirement entity.
 */
export interface ComplianceRequirement {
  id: string;
  lawId: string;
  description: string;
  applicableTo?: string[];
  sources: SourceProvenance[];
}
