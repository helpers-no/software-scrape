/**
 * Cloud Service Map Source Types
 */

export interface CloudServiceMapProduct {
  id: string;
  name: string;
  description: string;
  homepage: string;
  categories: string[];
  tags: string[];
  platforms: string[];
  applicationCategory?: {
    technical?: string[];
    developer?: string[];
    business?: string[];
    platforms?: string[];
  };
  sources: Array<{
    sourceName: string;
    sourceUrl: string;
    license: string;
    fetchedAt: string;
  }>;
  updatedAt: string;
}

export interface CloudServiceMapAlternative {
  id: string;
  name: string;
  isSimilarTo: string[];
  source: {
    sourceName: string;
    sourceUrl: string;
    fetchedAt: string;
  };
}

export interface CloudServiceMapData {
  products: CloudServiceMapProduct[];
  alternatives: CloudServiceMapAlternative[];
}
