/**
 * Switching.software Source Types
 */

export interface SwitchingProduct {
  id: string;
  name: string;
  description: string;
  homepage: string;
  categories: string[];
  tags?: string[];
  platforms?: string[];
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
}

export interface SwitchingAlternative {
  id: string;
  name: string;
  solutions: string[];
  source: {
    sourceName: string;
    sourceUrl: string;
    fetchedAt: string;
  };
}

export interface SwitchingData {
  products: SwitchingProduct[];
  alternatives: SwitchingAlternative[];
}
