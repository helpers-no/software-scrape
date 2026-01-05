/**
 * TypeScript interfaces for Cloud Service Map scraper
 */

// Raw data from HTML table
export interface RawServiceMapping {
  serviceType: string;
  category: string;
  gcp: string[];
  aws: string[];
  azure: string[];
}

// Parsed service with vendor info
export interface CloudService {
  name: string;
  vendor: 'aws' | 'azure' | 'gcp';
  serviceType: string;
  category: string;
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
export interface NormalizedCloudProduct {
  id: string;
  name: string;
  description: string;
  homepage: string;
  applicationCategory: ApplicationCategory;
  tags: string[];
  platforms: string[];
  sources: ProductSource[];
  updatedAt: string;
}

export interface ProductSource {
  sourceName: string;
  sourceUrl: string;
  license: string;
  fetchedAt: string;
}

export interface NormalizedCategory {
  id: string;
  name: string;
  parentCategory: string;
  productCount: number;
  source: {
    sourceName: string;
    sourceUrl: string;
    fetchedAt: string;
  };
}

export interface NormalizedAlternative {
  id: string;
  name: string;
  isSimilarTo: string[];
  source: {
    sourceName: string;
    sourceUrl: string;
    fetchedAt: string;
  };
}
