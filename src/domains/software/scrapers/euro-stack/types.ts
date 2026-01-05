// Euro-stack scraper types

export interface EuroStackCategory {
  slug: string;
  name: string;
  description: string;
  solutionCount: number;
}

export interface EuroStackSolutionIndex {
  slug: string;
  categories: string[]; // category slugs
}

export interface EuroStackSolutionDetails {
  slug: string;
  name: string;
  description: string;
  country?: string;
  isOpenSource?: boolean;
  isEuropean?: boolean;
  homepage?: string;
  sourceCode?: string;
  categories: string[];
}

// Alternatives types (from /alternatives/ page)
export interface EuroStackAlternativeIndex {
  slug: string;
  name: string;
  solutionCount: number;
}

export interface EuroStackAlternativeDetails {
  slug: string;
  name: string;
  solutions: string[]; // solution slugs that are alternatives
}

// Normalized output types
export interface NormalizedCategory {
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

export interface NormalizedAlternative {
  id: string;
  name: string;
  solutions: string[]; // solution IDs that are European alternatives
  source: {
    sourceName: string;
    sourceUrl: string;
    fetchedAt: string;
  };
}
