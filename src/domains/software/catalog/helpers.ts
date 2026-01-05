/**
 * Catalog Helper Functions
 *
 * Shared utility functions for catalog building.
 * Pure functions that don't depend on external data.
 */

import { ApplicationCategory } from './types';

// === CONSTANTS ===

/** Today's date in ISO format (YYYY-MM-DD) */
export const TODAY = new Date().toISOString().split('T')[0];

/** TLD to country code mapping for vendor country inference */
export const TLD_TO_COUNTRY: Record<string, string> = {
  'de': 'DE', 'fr': 'FR', 'uk': 'GB', 'nl': 'NL', 'se': 'SE', 'ch': 'CH',
  'at': 'AT', 'be': 'BE', 'dk': 'DK', 'fi': 'FI', 'ie': 'IE', 'it': 'IT',
  'es': 'ES', 'pt': 'PT', 'pl': 'PL', 'cz': 'CZ', 'no': 'NO', 'jp': 'JP',
  'cn': 'CN', 'in': 'IN', 'br': 'BR', 'mx': 'MX', 'ru': 'RU', 'kr': 'KR',
  'il': 'IL', 'sg': 'SG', 'hk': 'HK', 'tw': 'TW', 'nz': 'NZ', 'za': 'ZA',
  'ee': 'EE', 'lv': 'LV', 'lt': 'LT', 'ua': 'UA', 'ro': 'RO', 'bg': 'BG',
  'hu': 'HU', 'gr': 'GR', 'hr': 'HR', 'si': 'SI', 'sk': 'SK', 'lu': 'LU',
  'au': 'AU', 'ca': 'CA',
};

/** Country TLD to ISO code mapping (includes two-part TLDs) */
export const TLD_COUNTRY_MAP: Record<string, string> = {
  'at': 'AT', 'be': 'BE', 'bg': 'BG', 'ch': 'CH', 'cz': 'CZ',
  'de': 'DE', 'dk': 'DK', 'ee': 'EE', 'es': 'ES', 'fi': 'FI',
  'fr': 'FR', 'gr': 'GR', 'hr': 'HR', 'hu': 'HU', 'ie': 'IE',
  'it': 'IT', 'lt': 'LT', 'lu': 'LU', 'lv': 'LV', 'nl': 'NL',
  'no': 'NO', 'pl': 'PL', 'pt': 'PT', 'ro': 'RO', 'se': 'SE',
  'si': 'SI', 'sk': 'SK', 'ua': 'UA', 'uk': 'GB', 'co.uk': 'GB',
};

/** Country code to name mapping */
export const COUNTRY_NAMES: Record<string, string> = {
  'AT': 'Austria',
  'AU': 'Australia',
  'BE': 'Belgium',
  'BG': 'Bulgaria',
  'BR': 'Brazil',
  'CA': 'Canada',
  'CH': 'Switzerland',
  'CN': 'China',
  'CZ': 'Czech Republic',
  'DE': 'Germany',
  'DK': 'Denmark',
  'EE': 'Estonia',
  'ES': 'Spain',
  'FI': 'Finland',
  'FR': 'France',
  'GB': 'United Kingdom',
  'GR': 'Greece',
  'HK': 'Hong Kong',
  'HR': 'Croatia',
  'HU': 'Hungary',
  'IE': 'Ireland',
  'IL': 'Israel',
  'IN': 'India',
  'IT': 'Italy',
  'JP': 'Japan',
  'KR': 'South Korea',
  'LT': 'Lithuania',
  'LU': 'Luxembourg',
  'LV': 'Latvia',
  'MX': 'Mexico',
  'NL': 'Netherlands',
  'NO': 'Norway',
  'NZ': 'New Zealand',
  'PL': 'Poland',
  'PT': 'Portugal',
  'RO': 'Romania',
  'RU': 'Russia',
  'SE': 'Sweden',
  'SG': 'Singapore',
  'SI': 'Slovenia',
  'SK': 'Slovakia',
  'TW': 'Taiwan',
  'UA': 'Ukraine',
  'US': 'USA',
  'XX': 'Unknown',
  'ZA': 'South Africa',
};

// === COUNTRY EXTRACTION ===

/**
 * Infer country from URL TLD
 */
export function inferCountryFromTLD(url: string | undefined): string | undefined {
  if (!url) return undefined;
  try {
    const hostname = new URL(url).hostname;
    const parts = hostname.split('.');
    const tld = parts[parts.length - 1];
    return TLD_TO_COUNTRY[tld];
  } catch {
    return undefined;
  }
}

/**
 * Extract country code from URL TLD (more comprehensive)
 */
export function extractCountryFromUrl(url: string): string | null {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();

    const parts = host.split('.');
    if (parts.length >= 2) {
      // Try two-part TLD first (e.g., co.uk)
      const twoPartTld = parts.slice(-2).join('.');
      if (TLD_COUNTRY_MAP[twoPartTld]) {
        return TLD_COUNTRY_MAP[twoPartTld];
      }
      // Try single TLD
      const tld = parts[parts.length - 1];
      if (TLD_COUNTRY_MAP[tld]) {
        return TLD_COUNTRY_MAP[tld];
      }
    }
  } catch {
    // Invalid URL
  }
  return null;
}

/**
 * Extract country code from tags or URL
 */
export function extractCountry(tags?: string[], homepage?: string): string {
  // First check tags
  if (tags) {
    for (const tag of tags) {
      if (tag.startsWith('country:')) {
        return tag.replace('country:', '').toUpperCase();
      }
    }
  }

  // Then try to extract from homepage URL TLD
  if (homepage) {
    const countryFromUrl = extractCountryFromUrl(homepage);
    if (countryFromUrl) {
      return countryFromUrl;
    }
  }

  return 'XX';
}

// === VENDOR EXTRACTION ===

/**
 * Extract vendor ID from homepage URL
 */
export function extractVendorId(homepage: string): string {
  try {
    const url = new URL(homepage);
    let host = url.hostname.replace(/^www\./, '');

    // Handle GitHub URLs
    if (host === 'github.com') {
      const parts = url.pathname.split('/').filter(Boolean);
      if (parts.length > 0) {
        return parts[0].toLowerCase();
      }
    }

    // Handle GitLab URLs
    if (host === 'gitlab.com') {
      const parts = url.pathname.split('/').filter(Boolean);
      if (parts.length > 0) {
        return parts[0].toLowerCase();
      }
    }

    // Extract domain name without TLD
    const parts = host.split('.');
    if (parts.length >= 2) {
      // Return the main domain part (e.g., "nextcloud" from "nextcloud.com")
      return parts[parts.length - 2].toLowerCase();
    }

    return host.toLowerCase();
  } catch {
    return 'unknown';
  }
}

/**
 * Generate vendor name from ID
 */
export function generateVendorName(vendorId: string): string {
  return vendorId
    .split('-')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

/**
 * Generate vendor website from ID and product homepage
 */
export function generateVendorWebsite(vendorId: string, homepage: string): string {
  try {
    const url = new URL(homepage);
    const host = url.hostname;

    // For GitHub/GitLab, include the user/org path
    if (host === 'github.com' || host === 'gitlab.com') {
      const parts = url.pathname.split('/').filter(Boolean);
      if (parts.length > 0) {
        return `${url.protocol}//${host}/${parts[0]}`;
      }
    }

    return `${url.protocol}//${host}`;
  } catch {
    return `https://${vendorId}.com`;
  }
}

// === PRODUCT HELPERS ===

/**
 * Check if product is open source from tags
 */
export function isOpenSource(tags?: string[]): boolean {
  if (!tags) return false;
  return tags.includes('open-source');
}

/**
 * Merge applicationCategory from source into target, preserving all taxonomies
 */
export function mergeApplicationCategory(
  target: ApplicationCategory | undefined,
  source: { [key: string]: string[] } | undefined
): ApplicationCategory | undefined {
  if (!source) return target;

  const result = { ...target } as { [key: string]: string[] };

  for (const [taxonomy, categories] of Object.entries(source)) {
    if (!categories || categories.length === 0) continue;

    const existing = result[taxonomy] || [];
    const newCats = categories.filter(c => c !== '_skip' && !existing.includes(c));
    if (newCats.length > 0) {
      result[taxonomy] = [...existing, ...newCats];
    }
  }

  return result as ApplicationCategory;
}

// === TARGET AUDIENCE ===

/** Target audience normalization mapping (CNCF personas → normalized) */
export const TARGET_AUDIENCE_MAP: Record<string, string> = {
  // Platform Engineers
  'Platform Engineers': 'platform-engineer',
  'Platform engineers': 'platform-engineer',
  'platform engineers': 'platform-engineer',
  'Platform engineering': 'platform-engineer',
  'Platform teams': 'platform-engineer',
  'Platform Architect': 'platform-engineer',
  // Developers
  'Developers': 'developer',
  'developers': 'developer',
  'Developers.': 'developer',
  'Application Developer': 'developer',
  'Application Developers': 'developer',
  'Backend Engineers': 'developer',
  'Cloud Developers': 'developer',
  'Python Developers': 'developer',
  'Machine Learning Developers': 'developer',
  'Engineers': 'developer',
  // SREs
  'SREs': 'sre',
  'SRE': 'sre',
  'SRE Engineers': 'sre',
  'SRE/ DevOps Engineers': 'sre',
  'Developers and SRE/DevOps Engineers': 'sre',
  // DevOps
  'DevOps Engineers': 'devops',
  'DevOps Engineer': 'devops',
  'DevOps engineers': 'devops',
  'DevOps': 'devops',
  'DevOps practitioners': 'devops',
  'DevOps Practitioners': 'devops',
  'DevOps & Platform Engineers': 'devops',
  'DevOps and Platform Engineers': 'devops',
  // DevSecOps
  'DevSecOps': 'devsecops',
  'DevSecOps practitioners': 'devsecops',
  // Architects
  'Architects': 'architect',
  'Cloud Architects': 'architect',
  'Enterprise Architects': 'architect',
  'Kubernetes Architects': 'architect',
  // Security
  'Security Engineers': 'security-engineer',
  'Security teams': 'security-engineer',
  'Security admins': 'security-engineer',
  'Security Admin': 'security-engineer',
  'Product security and CISO': 'security-engineer',
  'CISO': 'security-engineer',
  // Network
  'Network Engineers': 'network-engineer',
  'Network teams': 'network-engineer',
  // Data
  'Data Engineers': 'data-engineer',
  'Data Scientists': 'data-engineer',
  'Research Scientists': 'data-engineer',
  // ML
  'ML Engineers': 'ml-engineer',
  // Cluster Admin
  'Cluster admins': 'cluster-admin',
  'Cluster Administrators': 'cluster-admin',
  'Cluster administrators': 'cluster-admin',
  'Cluster Admins': 'cluster-admin',
  'Kubernetes Administrators': 'cluster-admin',
  // Database Admin
  'DBA': 'database-admin',
  'DBAs': 'database-admin',
  'PostgreSQL Administrators': 'database-admin',
  // System Admin
  'SysAdmins': 'system-admin',
  'System Admin': 'system-admin',
  'System Administrators': 'system-admin',
  'Administrators': 'system-admin',
  'Registry administrators': 'system-admin',
  'Repository administrators': 'system-admin',
  // IT Operations
  'IT Operations': 'it-operations',
  'IT Managers': 'it-operations',
  'Operators': 'it-operations',
  'Enterprise Operator': 'it-operations',
  'Enterprise Operators': 'it-operations',
  'Infrastructure teams': 'it-operations',
  // Compliance
  'Compliance officers': 'compliance-officer',
  'Auditors': 'compliance-officer',
  'Regulators': 'compliance-officer',
  'Control assessors': 'compliance-officer',
  'Control providers': 'compliance-officer',
  'System owners': 'compliance-officer',
  'Policy authors': 'compliance-officer',
  'Sustainability Officers': 'compliance-officer',
  // QA (map to developer)
  'QA Testers': 'developer',
  'Quality Assurance Engineer': 'developer',
  // API (map to developer)
  'API Managers': 'developer',
  'API Owners': 'developer',
};

/**
 * Normalize CNCF personas to standard target audience values
 */
export function normalizeTargetAudience(personas: string[]): string[] {
  const normalized = new Set<string>();
  for (const persona of personas) {
    const mapped = TARGET_AUDIENCE_MAP[persona];
    if (mapped) {
      normalized.add(mapped);
    }
    // Skip unmapped personas (they're often technology keywords, not job roles)
  }
  return Array.from(normalized).sort();
}

// === MATURITY MAPPING ===

/**
 * Map CNCF maturity to our 1-3 scale
 * Returns { level, sourceLevel, date } or null if no maturity data
 */
export function mapCNCFMaturity(cncfMaturity: {
  accepted?: string;
  incubating?: string;
  graduated?: string;
  archived?: string;
}): { level: 1 | 2 | 3; sourceLevel: string; date: string } | null {
  // Check in order of highest maturity first
  if (cncfMaturity.graduated) {
    return { level: 3, sourceLevel: 'graduated', date: cncfMaturity.graduated };
  }
  if (cncfMaturity.incubating) {
    return { level: 2, sourceLevel: 'incubating', date: cncfMaturity.incubating };
  }
  if (cncfMaturity.accepted) {
    // Sandbox = accepted but not incubating
    return { level: 1, sourceLevel: 'sandbox', date: cncfMaturity.accepted };
  }
  return null;
}
