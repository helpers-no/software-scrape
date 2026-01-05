/**
 * SILL France Source Types
 *
 * SILL (Socle Interministériel de Logiciels Libres) - French government
 * recommended open-source software catalog.
 */

export interface SILLProduct {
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

export interface SILLAlternative {
  id: string;
  name: string;
  solutions: string[];
  source: {
    sourceName: string;
    sourceUrl: string;
    fetchedAt: string;
  };
}

export interface SILLData {
  products: SILLProduct[];
  alternatives: SILLAlternative[];
}
