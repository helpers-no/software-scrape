/**
 * Wikidata to Catalog Schema Mapper
 *
 * Maps Wikidata SPARQL results to our normalized product format.
 */

// Wikidata SPARQL result structure
export interface WikidataSoftwareResult {
  item: { type: 'uri'; value: string };
  itemLabel: { type: 'literal'; value: string; 'xml:lang'?: string };
  itemDescription?: { type: 'literal'; value: string; 'xml:lang'?: string };
  website?: { type: 'uri'; value: string };
  countryLabel?: { type: 'literal'; value: string };
  licenseLabel?: { type: 'literal'; value: string };
  developerLabel?: { type: 'literal'; value: string };
  developerId?: { type: 'literal'; value: string };
}

export interface WikidataCompanyResult {
  item?: { type: 'uri'; value: string };
  itemLabel: { type: 'literal'; value: string };
  itemDescription?: { type: 'literal'; value: string };
  website?: { type: 'uri'; value: string };
  countryLabel?: { type: 'literal'; value: string };
}

// Our enrichment output format
export interface WikidataEnrichment {
  identifier: string;           // Our product identifier (slug)
  wikidataId?: string;          // Wikidata Q-ID (undefined if not found)
  name: string;                 // Wikidata label (or our name if not found)
  description?: string;         // Wikidata description
  url?: string;                 // Official website
  country?: string;             // Country code
  license?: string;             // License name
  isOpenSource?: boolean;       // Inferred from license
  manufacturer?: {
    wikidataId?: string;
    name: string;
    country?: string;
    url?: string;
  };
  fetchedAt: string;
  _notFound?: boolean;          // True if searched but not in Wikidata
}

// Open source license patterns (case-insensitive match)
const OPEN_SOURCE_LICENSES = [
  'mit license',
  'apache license',
  'gpl',
  'gnu general public license',
  'bsd license',
  'isc license',
  'mozilla public license',
  'lgpl',
  'gnu lesser general public license',
  'artistic license',
  'eclipse public license',
  'creative commons',
  'unlicense',
  'wtfpl',
  'public domain',
  'open source',
  'free software',
  'agpl',
  'gnu affero general public license',
];

// Country name to ISO code mapping
const COUNTRY_CODES: Record<string, string> = {
  'united states of america': 'US',
  'united states': 'US',
  'usa': 'US',
  'united kingdom': 'GB',
  'germany': 'DE',
  'france': 'FR',
  'canada': 'CA',
  'australia': 'AU',
  'netherlands': 'NL',
  'sweden': 'SE',
  'switzerland': 'CH',
  'austria': 'AT',
  'belgium': 'BE',
  'denmark': 'DK',
  'finland': 'FI',
  'ireland': 'IE',
  'italy': 'IT',
  'spain': 'ES',
  'portugal': 'PT',
  'poland': 'PL',
  'czech republic': 'CZ',
  'czechia': 'CZ',
  'norway': 'NO',
  'japan': 'JP',
  'china': 'CN',
  "people's republic of china": 'CN',
  'india': 'IN',
  'brazil': 'BR',
  'mexico': 'MX',
  'russia': 'RU',
  'south korea': 'KR',
  'israel': 'IL',
  'singapore': 'SG',
  'hong kong': 'HK',
  'taiwan': 'TW',
  'new zealand': 'NZ',
  'south africa': 'ZA',
  'estonia': 'EE',
  'latvia': 'LV',
  'lithuania': 'LT',
  'ukraine': 'UA',
  'romania': 'RO',
  'bulgaria': 'BG',
  'hungary': 'HU',
  'greece': 'GR',
  'croatia': 'HR',
  'slovenia': 'SI',
  'slovakia': 'SK',
  'luxembourg': 'LU',
};

/**
 * Convert country name to ISO code
 */
export function countryNameToCode(countryName: string | undefined): string | undefined {
  if (!countryName) return undefined;
  const normalized = countryName.toLowerCase().trim();
  return COUNTRY_CODES[normalized];
}

/**
 * Check if license indicates open source
 */
export function isOpenSourceLicense(licenseName: string | undefined): boolean {
  if (!licenseName) return false;
  const normalized = licenseName.toLowerCase();
  return OPEN_SOURCE_LICENSES.some(pattern => normalized.includes(pattern));
}

/**
 * Extract Wikidata Q-ID from URI
 */
export function extractWikidataId(uri: string): string {
  const match = uri.match(/Q\d+$/);
  return match ? match[0] : uri;
}

/**
 * Map Wikidata software result to our enrichment format
 */
export function mapSoftwareResult(
  result: WikidataSoftwareResult,
  productIdentifier: string,
  fetchedAt: string
): WikidataEnrichment {
  const enrichment: WikidataEnrichment = {
    identifier: productIdentifier,
    wikidataId: extractWikidataId(result.item.value),
    name: result.itemLabel.value,
    fetchedAt,
  };

  if (result.itemDescription?.value) {
    enrichment.description = result.itemDescription.value;
  }

  if (result.website?.value) {
    enrichment.url = result.website.value;
  }

  if (result.countryLabel?.value) {
    enrichment.country = countryNameToCode(result.countryLabel.value);
  }

  if (result.licenseLabel?.value) {
    enrichment.license = result.licenseLabel.value;
    enrichment.isOpenSource = isOpenSourceLicense(result.licenseLabel.value);
  }

  if (result.developerLabel?.value) {
    enrichment.manufacturer = {
      name: result.developerLabel.value,
      wikidataId: result.developerId?.value,
    };
  }

  return enrichment;
}

/**
 * Map Wikidata company result to manufacturer data
 */
export function mapCompanyResult(
  result: WikidataCompanyResult,
  fetchedAt: string
): WikidataEnrichment['manufacturer'] & { fetchedAt: string } {
  return {
    name: result.itemLabel.value,
    url: result.website?.value,
    country: countryNameToCode(result.countryLabel?.value),
    fetchedAt,
  };
}

/**
 * Common vendor prefixes that should be stripped to find the product name
 */
const VENDOR_PREFIXES = [
  'amazon', 'aws', 'google', 'gcp', 'microsoft', 'azure', 'apple',
  'adobe', 'oracle', 'ibm', 'cisco', 'red-hat', 'redhat', 'cloudflare',
  'salesforce', 'sap', 'vmware', 'atlassian', 'jetbrains', 'gitlab',
  'github', 'facebook', 'meta', 'stripe', 'paypal', 'shopify', 'twilio',
  'vercel', 'netlify', 'heroku', 'digitalocean', 'linode', 'vultr',
];

/**
 * Generate search name variations for a product identifier
 * Tries multiple strategies to find the product in Wikidata:
 * 1. Full name as-is
 * 2. Without vendor prefix (e.g., "Amazon Goodreads" -> "Goodreads")
 * 3. Without common suffixes (e.g., "Slack App" -> "Slack")
 * 4. Camel case variations for compound words
 */
export function generateNameVariations(identifier: string, productName?: string): string[] {
  const variations: string[] = [];

  // Convert slug to title case
  const titleCase = identifier
    .split('-')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');

  variations.push(titleCase);

  // If we have an actual product name, add it
  if (productName && productName !== titleCase) {
    variations.push(productName);
  }

  // Strategy 1: Strip vendor prefix
  for (const prefix of VENDOR_PREFIXES) {
    if (identifier.startsWith(`${prefix}-`)) {
      const withoutPrefix = identifier.slice(prefix.length + 1);
      const withoutPrefixTitle = withoutPrefix
        .split('-')
        .map(word => word.charAt(0).toUpperCase() + word.slice(1))
        .join(' ');
      variations.push(withoutPrefixTitle);

      // Also try without the prefix but with special casing
      // e.g., "google-recaptcha" -> "reCAPTCHA"
      const specialCases: Record<string, string> = {
        'recaptcha': 'reCAPTCHA',
        'goodreads': 'Goodreads',
        'airdrop': 'AirDrop',
        'netsuite': 'NetSuite',
        'codecatalyst': 'CodeCatalyst',
        'guardduty': 'GuardDuty',
        'devbox': 'Dev Box',
        'onedrive': 'OneDrive',
        'onenote': 'OneNote',
        'sharepoint': 'SharePoint',
        'powerbi': 'Power BI',
        'linkedin': 'LinkedIn',
        'youtube': 'YouTube',
        'github': 'GitHub',
        'gitlab': 'GitLab',
        'bitbucket': 'Bitbucket',
        'elasticsearch': 'Elasticsearch',
        'mongodb': 'MongoDB',
        'postgresql': 'PostgreSQL',
        'mysql': 'MySQL',
        'sqlite': 'SQLite',
        'graphql': 'GraphQL',
        'openai': 'OpenAI',
        'chatgpt': 'ChatGPT',
        'javascript': 'JavaScript',
        'typescript': 'TypeScript',
        'nodejs': 'Node.js',
        'vuejs': 'Vue.js',
        'reactjs': 'React',
        'nextjs': 'Next.js',
      };

      if (specialCases[withoutPrefix]) {
        variations.push(specialCases[withoutPrefix]);
      }
      break;
    }
  }

  // Strategy 2: Strip common suffixes
  const suffixes = ['app', 'io', 'software', 'cloud', 'online', 'platform', 'service', 'services'];
  for (const suffix of suffixes) {
    if (identifier.endsWith(`-${suffix}`)) {
      const stripped = identifier.slice(0, -(suffix.length + 1));
      const strippedTitle = stripped
        .split('-')
        .map(word => word.charAt(0).toUpperCase() + word.slice(1))
        .join(' ');
      variations.push(strippedTitle);
    }
  }

  // Strategy 3: Try last word(s) for compound names
  // e.g., "google-cloud-storage" -> "Cloud Storage"
  // But avoid overly generic terms that cause false positives
  const GENERIC_WORDS = new Set([
    'app', 'service', 'services', 'platform', 'cloud', 'online', 'web',
    'box', 'spaces', 'gateway', 'monitor', 'access', 'studio', 'hub',
    'analytics', 'billing', 'storage', 'dns', 'sql', 'functions',
    'identity', 'forms', 'maps', 'translate', 'keep', 'notes', 'drive',
    'ci', 'cd', 'ai', 'ml', 'api', 'sdk', 'cli', 'for', 'and', 'the',
  ]);

  const parts = identifier.split('-');
  if (parts.length >= 3) {
    // Try last 2 words (only if not generic)
    const lastTwo = parts.slice(-2)
      .map(word => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');
    const lastTwoLower = lastTwo.toLowerCase().replace(' ', '');
    if (!GENERIC_WORDS.has(parts[parts.length - 1]) && !GENERIC_WORDS.has(parts[parts.length - 2])) {
      variations.push(lastTwo);
    }
  }

  // Strategy 4: Handle parenthetical suffixes like "(AWS)" or "(GCP)"
  // These should be removed for searching
  const withoutParens = titleCase.replace(/\s*\([^)]+\)\s*$/, '').trim();
  if (withoutParens !== titleCase) {
    variations.push(withoutParens);
  }

  // Deduplicate and return
  return [...new Set(variations)];
}

/**
 * Score a Wikidata result match quality
 * Higher score = better match
 */
export function scoreMatch(
  result: WikidataSoftwareResult,
  searchName: string
): number {
  let score = 0;

  // Exact name match (case-insensitive)
  if (result.itemLabel.value.toLowerCase() === searchName.toLowerCase()) {
    score += 100;
  }

  // Has description
  if (result.itemDescription?.value) {
    score += 10;
  }

  // Has official website
  if (result.website?.value) {
    score += 20;
  }

  // Has developer/manufacturer
  if (result.developerLabel?.value) {
    score += 15;
  }

  // Has country
  if (result.countryLabel?.value) {
    score += 5;
  }

  // Has license
  if (result.licenseLabel?.value) {
    score += 10;
  }

  return score;
}
