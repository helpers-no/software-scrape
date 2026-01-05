/**
 * CNCF Landscape Source Types
 *
 * Types for the CNCF Landscape normalized data format.
 */

export interface CNCFProduct {
  id: string;
  name: string;
  description: string;
  homepage: string;
  repository?: string;
  categories: string[];
  tags: string[];
  platforms: string[];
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
    license: string;
    fetchedAt: string;
  }>;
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

export interface CNCFData {
  products: CNCFProduct[];
}
