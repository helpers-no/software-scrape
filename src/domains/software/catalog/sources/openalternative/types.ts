/**
 * OpenAlternative Source Types
 */

export interface OpenAlternativeProduct {
  id: string;
  name: string;
  description: string;
  homepage: string;
  repository?: string;
  categories: string[];
  tags?: string[];
  applicationCategory?: {
    technical?: string[];
    developer?: string[];
    business?: string[];
    platforms?: string[];
  };
  sources: Array<{
    sourceName: string;
    sourceUrl: string;
    rawId?: string;
    fetchedAt: string;
  }>;
  updatedAt: string;
  // OpenAlternative specific - alternatives embedded in product
  alternatives?: string[];
}

export interface OpenAlternativeAlternative {
  id: string;
  name: string;
  solutions: string[];
  source: {
    sourceName: string;
    sourceUrl: string;
    fetchedAt: string;
  };
}

export interface OpenAlternativeData {
  products: OpenAlternativeProduct[];
  alternatives: OpenAlternativeAlternative[];
}
