/**
 * Datacenter Domain Types
 *
 * Types for datacenters, cloud providers, and colocation facilities.
 *
 * TODO: Define types when implementing datacenter domain
 */

import { SourceProvenance } from './common';

/**
 * Datacenter entity.
 * Represents a datacenter, cloud region, or colocation facility.
 */
export interface Datacenter {
  id: string;
  name: string;
  description?: string;
  provider?: string;
  location?: {
    country: string;
    city?: string;
    coordinates?: {
      latitude: number;
      longitude: number;
    };
  };
  certifications?: string[];
  sources: SourceProvenance[];
}

/**
 * Cloud provider entity.
 */
export interface CloudProvider {
  id: string;
  name: string;
  headquarters?: string;
  isEuropean?: boolean;
  isSovereign?: boolean;
  sources: SourceProvenance[];
}
