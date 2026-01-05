/**
 * Euro-Stack Source Types
 *
 * Types for the euro-stack normalized data format.
 */

export interface EuroStackProduct {
  id: string;
  name: string;
  description: string;
  homepage: string;
  categories: string[];
  tags?: string[];
  applicationCategory?: {
    technical?: string[];
    developer?: string[];
    business?: string[];
    platforms?: string[];
    publiccode?: string[];
  };
  sources: Array<{
    sourceName: string;
    sourceUrl: string;
    rawId?: string;
    fetchedAt: string;
  }>;
  updatedAt: string;
}

export interface EuroStackAlternative {
  id: string;
  name: string;
  solutions: string[];
  source: {
    sourceName: string;
    sourceUrl: string;
    fetchedAt: string;
  };
}

export interface EuroStackCategory {
  id: string;
  name: string;
  description: string;
  solutionCount: number;
  source: {
    sourceName: string;
    sourceUrl: string;
    fetchedAt: string;
  };
}

export interface EuroStackData {
  products: EuroStackProduct[];
  alternatives: EuroStackAlternative[];
  categories: EuroStackCategory[];
}
