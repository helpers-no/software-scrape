/**
 * SILL France Scraper Types
 *
 * Type definitions for the SILL (Socle Interministériel de Logiciels Libres)
 * French government open source software catalog API.
 *
 * API: https://code.gouv.fr/sill/api/catalogi.json
 */

/**
 * Operating system support flags
 */
export interface SillOsSupport {
  ios: boolean;
  mac: boolean;
  linux: boolean;
  android: boolean;
  windows: boolean;
}

/**
 * Software type classification
 */
export interface SillSoftwareType {
  os: SillOsSupport;
  type: 'desktop/mobile' | 'stack' | 'cloud';
}

/**
 * Localized string (can be a string or object with language keys)
 */
export type LocalizedString = string | { en?: string; fr?: string };

/**
 * Reference to external software (for alternatives)
 */
export interface SillExternalSoftware {
  externalId: string;  // Wikidata Q-ID (e.g., "Q1146121")
  externalDataOrigin?: 'wikidata' | 'comptoir-du-libre';
  sourceSlug?: string;  // Alternative to externalDataOrigin
  label: LocalizedString;  // Human-readable name (e.g., "WinRAR" or { en: "...", fr: "..." })
  description?: LocalizedString;
  isLibreSoftware?: boolean;
}

/**
 * Raw SILL API item structure
 */
export interface SillRawItem {
  name: string;
  description?: string;
  license?: string;
  keywords?: string[];
  softwareType?: SillSoftwareType;
  websiteUrl?: string;
  sourceUrl?: string;
  documentationUrl?: string;
  categories?: string[];
  externalId?: string;  // Wikidata Q-ID of this software
  externalDataOrigin?: 'wikidata' | 'comptoir-du-libre';
  similarExternalSoftwares?: SillExternalSoftware[];
  similarCount?: number;
}

/**
 * Normalized software output
 */
export interface NormalizedSoftware {
  id: string;
  name: string;
  description?: string;
  homepage?: string;
  repository?: string;
  applicationCategory: {
    technical: string[];
    developer: string[];
    business: string[];
    platforms: string[];
    publiccode: string[];
  };
  tags: string[];
  license?: string;
  sources: Array<{
    sourceName: string;
    sourceUrl: string;
    rawId: string;
    license: string;
    fetchedAt: string;
  }>;
  updatedAt: string;
}

/**
 * Normalized category output
 */
export interface NormalizedCategory {
  id: string;
  name: string;
  productCount: number;
  source: {
    sourceName: string;
    sourceUrl: string;
    fetchedAt: string;
  };
}

/**
 * Normalized alternative output
 */
export interface NormalizedAlternative {
  id: string;
  name: string;
  wikidataId?: string;
  solutions: string[];
  source: {
    sourceName: string;
    sourceUrl: string;
    fetchedAt: string;
  };
}
