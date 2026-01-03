// Switching.software scraper types

/**
 * Raw scraped data from a /replace/ page
 */
export interface SwitchingSoftwareReplacePage {
  slug: string;           // e.g., "google-drive"
  name: string;           // e.g., "Google Drive & Docs"
  url: string;            // Full URL
  alternatives: SwitchingSoftwareAlternative[];
}

/**
 * Individual alternative software entry from a replace page
 */
export interface SwitchingSoftwareAlternative {
  name: string;
  description: string;
  website?: string;
  platforms: string[];    // ["windows", "macos", "linux", "android", "ios", "web"]
  isOpenSource?: boolean;
  isSelfHosted?: boolean;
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

/**
 * Normalized product for output
 */
export interface NormalizedProduct {
  id: string;
  name: string;
  description: string;
  homepage?: string;
  applicationCategory: ApplicationCategory;
  tags: string[];
  platforms: string[];
  sources: Array<{
    sourceName: string;
    sourceUrl: string;
    license: string;
    fetchedAt: string;
  }>;
  updatedAt: string;
}

/**
 * Normalized alternative mapping for output
 */
export interface NormalizedAlternative {
  id: string;
  name: string;
  solutions: string[];
  source: {
    sourceName: string;
    sourceUrl: string;
    fetchedAt: string;
  };
}

/**
 * Platform keywords to detect from description text
 */
export const PLATFORM_KEYWORDS: Record<string, string[]> = {
  windows: ['windows', 'win32', 'win64'],
  macos: ['macos', 'mac os', 'mac', 'osx', 'os x', 'apple'],
  linux: ['linux', 'ubuntu', 'debian', 'fedora', 'arch'],
  android: ['android', 'f-droid', 'google play', 'play store'],
  ios: ['ios', 'iphone', 'ipad', 'app store', 'apple store'],
  web: ['browser', 'web-based', 'web based', 'online', 'webapp', 'web app', 'browser-based'],
};

/**
 * Keywords indicating open source status
 */
export const OPEN_SOURCE_KEYWORDS = [
  'open source',
  'open-source',
  'opensource',
  'libre',
  'free software',
  'foss',
  'floss',
  'gpl',
  'mit license',
  'apache license',
  'bsd license',
];

/**
 * Keywords indicating self-hosted capability
 */
export const SELF_HOSTED_KEYWORDS = [
  'self-hosted',
  'self hosted',
  'selfhosted',
  'host your own',
  'run your own',
  'own server',
  'your own server',
];
