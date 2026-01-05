/**
 * TypeScript interfaces for CNCF Landscape YAML structure
 */

// Raw YAML structure
// Note: The YAML uses a flat structure where 'category:', 'subcategory:', 'item:'
// are null keys with sibling properties, not nested objects.
export interface LandscapeData {
  landscape: CategoryEntry[];
}

export interface CategoryEntry {
  category: null;  // This is just a marker key
  name: string;
  subcategories: SubcategoryEntry[];
}

export interface SubcategoryEntry {
  subcategory: null;  // This is just a marker key
  name: string;
  items: ItemEntry[];
}

export interface ItemEntry {
  item: null;  // This is just a marker key
  name: string;
  homepage_url?: string;
  repo_url?: string;
  logo?: string;
  description?: string;
  project?: 'sandbox' | 'incubating' | 'graduated' | 'archived';
  twitter?: string;
  crunchbase?: string;
  open_source?: boolean;
  second_path?: string[];
  allow_duplicate_repo?: boolean;
  branch?: string;
  extra?: LandscapeItemExtra;
}

export interface LandscapeItem {
  name: string;
  homepage_url?: string;
  repo_url?: string;
  logo?: string;
  description?: string;
  project?: 'sandbox' | 'incubating' | 'graduated' | 'archived';
  twitter?: string;
  crunchbase?: string;
  open_source?: boolean;
  second_path?: string[];
  allow_duplicate_repo?: boolean;
  branch?: string;
  extra?: LandscapeItemExtra;
}

export interface LandscapeItemExtra {
  lfx_slug?: string;
  accepted?: string;
  incubating?: string;
  graduated?: string;
  archived?: string;
  annual_review_date?: string;
  annual_review_url?: string;
  dev_stats_url?: string;
  blog_url?: string;
  artwork_url?: string;
  slack_url?: string;
  chat_channel?: string;
  clomonitor_name?: string;
  mailing_list_url?: string;
  stack_overflow_url?: string;
  audits?: AuditRecord[];
  summary_business_use_case?: string;
  summary_integration?: string;
  summary_integrations?: string;
  summary_intro_url?: string;
  summary_use_case?: string;
  summary_personas?: string;
  summary_tags?: string;
  summary_release_rate?: string;
}

export interface AuditRecord {
  date: string;
  type: string;
  url: string;
  vendor: string;
}

// Flattened item for processing
export interface FlatLandscapeItem extends LandscapeItem {
  category: string;
  subcategory: string;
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

// Normalized output format
export interface NormalizedCNCFProduct {
  id: string;
  name: string;
  description: string;
  homepage: string;
  repository?: string;
  applicationCategory: ApplicationCategory;
  tags: string[];
  platforms: string[];
  sources: ProductSource[];
  updatedAt: string;
  // Extra fields from CNCF landscape
  maturity?: {
    accepted?: string;
    incubating?: string;
    graduated?: string;
    archived?: string;
  };
  summary?: {
    useCase?: string;
    businessUseCase?: string;
    personas?: string[];
    tags?: string[];
    integrations?: string[];
    releaseRate?: string;
    introUrl?: string;
  };
  audits?: Array<{
    date: string;
    type: string;
    url: string;
    vendor: string;
  }>;
  links?: {
    blog?: string;
    slack?: string;
    devStats?: string;
  };
}

export interface ProductSource {
  sourceName: string;
  sourceUrl: string;
  license: string;
  fetchedAt: string;
}
