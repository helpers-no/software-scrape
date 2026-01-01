// OpenAlternative scraper types

/**
 * Raw tool data scraped from a tool page
 */
export interface OpenAlternativeToolPage {
  slug: string;
  name: string;
  description: string;
  website?: string;
  repository?: string;
  license?: string;
  categories: string[];
  tags: string[];           // Tag slugs (python, workflow-automation, etc.)
  alternativeTo: string[];  // Proprietary products this replaces
  builtWith: string[];      // Tech stack slugs (docker, github.actions, etc.)

  // GitHub stats (from hidden S:1 div)
  stars?: number;
  forks?: number;
  lastCommit?: string;      // e.g., "8 hours ago"
  repositoryAge?: string;   // e.g., "4 years"

  // Similar open source alternatives (from hidden S:4 div)
  similarAlternatives: string[];  // Slugs of similar OS tools

  // JSON-LD structured data
  rating?: number;          // e.g., 4.6
  ratingCount?: number;     // e.g., 731
  operatingSystem?: string; // e.g., "Windows, macOS, Linux, Web"
  softwareVersion?: string; // e.g., "2025.12"
  applicationCategory?: string; // e.g., "DeveloperApplication"

  isSelfHosted?: boolean;
}

/**
 * Raw alternative page (proprietary product with open source alternatives)
 */
export interface OpenAlternativeAlternativePage {
  slug: string;
  name: string;
  alternatives: string[];  // Tool slugs
}

/**
 * Raw category from categories page
 */
export interface OpenAlternativeCategory {
  slug: string;
  name: string;
  parentSlug?: string;
  productCount: number;
}

/**
 * Multi-taxonomy category structure
 */
export interface ApplicationCategory {
  technical?: string[];
  developer?: string[];
  business?: string[];
  platforms?: string[];
  publiccode?: string[];
}

/**
 * Normalized product for output
 */
export interface NormalizedProduct {
  id: string;
  name: string;
  description: string;
  homepage?: string;
  repository?: string;
  applicationCategory: ApplicationCategory;
  tags: string[];
  platforms: string[];
  builtWith?: string[];      // Tech stack

  // GitHub stats
  stars?: number;
  forks?: number;
  lastCommitDate?: string;    // ISO date calculated from "11 hours ago"
  firstCommitDate?: string;   // ISO date calculated from "4 years" repo age

  // Similar open source alternatives
  similarTo?: string[];

  // Proprietary products this replaces
  alternativeTo?: string[];

  // Ratings
  rating?: number;
  ratingCount?: number;

  sources: Array<{
    sourceName: string;
    sourceUrl: string;
    rawId?: string;
    license: string;
    fetchedAt: string;
  }>;
  updatedAt: string;
}

/**
 * Normalized category for output
 */
export interface NormalizedCategory {
  id: string;
  name: string;
  parentCategory?: string;
  productCount: number;
  source: {
    sourceName: string;
    sourceUrl: string;
    fetchedAt: string;
  };
}

/**
 * Normalized alternative mapping for output
 */
export interface NormalizedAlternative {
  id: string;
  name: string;
  solutions: string[];
  source: {
    sourceName: string;
    sourceUrl: string;
    fetchedAt: string;
  };
}

/**
 * License slug to tag mapping
 */
export const LICENSE_TAGS: Record<string, string> = {
  'agpl-3.0': 'agpl-3.0',
  'gpl-3.0': 'gpl-3.0',
  'gpl-2.0': 'gpl-2.0',
  'lgpl-3.0': 'lgpl-3.0',
  'lgpl-2.1': 'lgpl-2.1',
  'mit': 'mit',
  'apache-2.0': 'apache-2.0',
  'bsd-3-clause': 'bsd-3-clause',
  'bsd-2-clause': 'bsd-2-clause',
  'mpl-2.0': 'mpl-2.0',
  'isc': 'isc',
  'unlicense': 'unlicense',
  'cc0-1.0': 'cc0',
  'wtfpl': 'wtfpl',
  'artistic-2.0': 'artistic-2.0',
  'elastic-2.0': 'elastic-2.0',
  'sspl-1.0': 'sspl',
  'bsl-1.1': 'bsl',
};
