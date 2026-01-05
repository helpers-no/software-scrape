/**
 * Catalog Types
 *
 * Shared type definitions for the software catalog output.
 * Source-specific input types live in each source folder.
 */

// === SHARED SUB-TYPES ===

export interface DescriptionSource {
  sourceName: string;
  sourceUrl?: string;
  license?: string;
  fetchedAt?: string;
}

export interface ApplicationCategory {
  technical?: string[];
  developer?: string[];
  business?: string[];
  platforms?: string[];
  publiccode?: string[];
}

export interface MaturityInfo {
  level: 1 | 2 | 3;              // 1=experimental, 2=incubating, 3=stable
  source?: {
    name: string;
    level?: string;              // Original terminology (e.g., 'graduated')
    date?: string;               // When this level was reached
  };
}

export interface LinkInfo {
  type: 'blog' | 'chat' | 'documentation' | 'video' | 'statistics' | 'repository' | 'social' | 'other';
  url: string;
  label?: string;
}

export interface RepositoryInfo {
  url: string;
  stars?: number;
  forks?: number;
  // Date precision convention for lastCommitDate and firstCommitDate:
  // - Day != 01: Exact date (e.g., "2025-12-30" means exactly Dec 30, 2025)
  // - Day == 01: Month precision (e.g., "2025-10-01" means "October 2025")
  // Display layer should interpret day=01 as approximate and show "Month Year".
  lastCommitDate?: string;     // ISO date of last commit
  firstCommitDate?: string;    // ISO date of first commit (repo creation)
  statsUpdatedAt?: string;     // ISO timestamp when stats were fetched
}

export interface SourceInfo {
  sourceName: string;
  sourceUrl?: string;
  rawId?: string;
  fetchedAt?: string;
}

// === CATALOG OUTPUT TYPES ===

export interface CatalogProduct {
  '@type'?: 'SoftwareApplication';
  identifier: string;
  name: string;
  description: string;
  descriptionSource?: DescriptionSource;
  url?: string;
  image?: string;                  // Product logo/image URL (from ogImage)
  manufacturer: string;
  applicationCategory?: ApplicationCategory;
  isOpenSource: boolean;
  selfHostable?: boolean;
  maturity?: MaturityInfo;
  targetAudience?: string[];       // Normalized job roles (from CNCF personas)
  tags?: string[];                 // Technology tags
  links?: LinkInfo[];
  dataPortability?: 'none' | 'partial' | 'full';
  repository?: RepositoryInfo;
  sources?: SourceInfo[];
  dateModified: string;
}

export interface CatalogVendor {
  '@type'?: 'Organization';
  identifier: string;
  name: string;
  addressCountry: string;
  url?: string;
  description?: string;
  _needs_review?: boolean;
  dateModified: string;
}

export interface CatalogAlternative {
  identifier: string;
  isSimilarTo: string[];
  sources: Array<{
    sourceName: string;
    sourceUrl?: string;
    fetchedAt?: string;
  }>;
  dateModified: string;
}

export interface CatalogCategory {
  '@type'?: 'DefinedTerm';
  termCode: string;
  name: string;
  description: string;
  dateModified: string;
}

// === ENRICHED OUTPUT TYPE (Schema.org aligned) ===

export interface EnrichedProduct {
  '@type': 'SoftwareApplication';
  identifier: string;
  name: string;
  description: string;
  descriptionSource?: DescriptionSource;
  url?: string;
  image?: string;
  applicationCategory?: string[];
  isOpenSource: boolean;
  maturity?: MaturityInfo;
  targetAudience?: string[];
  tags?: string[];
  links?: Array<{
    type: string;
    url: string;
    label?: string;
  }>;
  manufacturer?: {
    '@type': 'Organization';
    identifier: string;
    name: string;
    url: string;
    address?: {
      '@type': 'PostalAddress';
      addressCountry: string;
    };
  };
  isSimilarTo?: string[];        // Products this can replace
  isAlternativeFor?: string[];   // Products that list this as alternative
  repository?: RepositoryInfo;
  sourceCount: number;           // Number of catalogs this product appears in
  sources?: SourceInfo[];
  dateModified: string;
}

// === ENRICHMENT TYPES ===

export interface WikidataEnrichment {
  identifier: string;
  wikidataId: string;
  name: string;
  description?: string;
  url?: string;
  country?: string;
  license?: string;
  isOpenSource?: boolean;
  manufacturer?: {
    wikidataId?: string;
    name: string;
    country?: string;
    url?: string;
  };
  fetchedAt: string;
}

export interface HomepageMetaEnrichment {
  identifier: string;
  url: string;
  title?: string;
  description?: string;
  ogDescription?: string;
  ogImage?: string;
  fetchedAt: string;
}

export interface WebSearchEnrichment {
  identifier: string;
  name: string;
  url?: string;
  description?: string;
  source: string;
  fetchedAt: string;
}

export interface VendorEnrichment {
  identifier: string;
  wikidataId?: string;
  name: string;
  country?: string;
  url?: string;
  description?: string;
  _notFound?: boolean;
  fetchedAt?: string;
}
