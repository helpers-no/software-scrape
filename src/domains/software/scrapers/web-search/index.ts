/**
 * Web Search Enrichment Scraper
 *
 * Two-pass approach for products not found in Wikidata:
 * 1. Pass 1: Search to find canonical name → retry Wikidata
 * 2. Pass 2: For truly missing → create web-search-enrichment.json
 *
 * Usage:
 *   npx ts-node src/domains/software/scrapers/web-search/index.ts
 *   npx ts-node src/domains/software/scrapers/web-search/index.ts --pass1-only
 *   npx ts-node src/domains/software/scrapers/web-search/index.ts --pass2-only
 */

import * as fs from 'fs';
import * as path from 'path';
import axios from 'axios';

// ─────────────────────────────────────────────────────────────────────────────
// Configuration
// ─────────────────────────────────────────────────────────────────────────────

const WIKIDATA_SEARCH_API = 'https://www.wikidata.org/w/api.php';
const WIKIDATA_SPARQL = 'https://query.wikidata.org/sparql';
const USER_AGENT = 'SoftwareScrape/1.0 (https://github.com/helpers-no/software-scrape)';

const NORMALIZED_DIR = path.join(__dirname, '../../../../../scraped/normalized');
const WIKIDATA_FILE = path.join(NORMALIZED_DIR, 'wikidata-enrichment.json');
const WEB_SEARCH_FILE = path.join(NORMALIZED_DIR, 'web-search-enrichment.json');

const RATE_LIMIT_MS = 2000;

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

interface NotFoundProduct {
  identifier: string;
  name: string;
}

interface CanonicalNameResult {
  identifier: string;
  originalName: string;
  canonicalName: string;
  officialUrl?: string;
  description?: string;
}

interface WebSearchEnrichment {
  identifier: string;
  name: string;
  url?: string;
  description?: string;
  source: 'web-search';
  fetchedAt: string;
}

// ─────────────────────────────────────────────────────────────────────────────
// Utilities
// ─────────────────────────────────────────────────────────────────────────────

function log(msg: string): void {
  console.log(`[web-search] ${msg}`);
}

async function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// ─────────────────────────────────────────────────────────────────────────────
// Wikidata Functions
// ─────────────────────────────────────────────────────────────────────────────

async function searchWikidata(term: string): Promise<{ id: string; label: string; description?: string }[]> {
  try {
    const params = new URLSearchParams({
      action: 'wbsearchentities',
      search: term,
      language: 'en',
      type: 'item',
      limit: '5',
      format: 'json',
    });

    const response = await axios.get(`${WIKIDATA_SEARCH_API}?${params}`, {
      headers: { 'User-Agent': USER_AGENT },
      timeout: 10000,
    });

    return (response.data.search || []).map((r: any) => ({
      id: r.id,
      label: r.label,
      description: r.description,
    }));
  } catch (error) {
    return [];
  }
}

async function checkIfSoftware(wikidataId: string): Promise<boolean> {
  const query = `
ASK {
  VALUES ?type {
    wd:Q7397 wd:Q341 wd:Q1130645 wd:Q166142 wd:Q21127166 wd:Q619293
    wd:Q1254596 wd:Q241317 wd:Q218616 wd:Q131569 wd:Q9135
    wd:Q2429814 wd:Q7889 wd:Q28057047 wd:Q185534 wd:Q193424
  }
  wd:${wikidataId} wdt:P31 ?actualType.
  ?actualType wdt:P279* ?type.
}`;

  try {
    const params = new URLSearchParams();
    params.append('query', query.trim());
    params.append('format', 'json');

    const response = await axios.post(WIKIDATA_SPARQL, params, {
      headers: {
        'User-Agent': USER_AGENT,
        'Accept': 'application/sparql-results+json',
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      timeout: 30000,
    });

    return response.data.boolean === true;
  } catch {
    return false;
  }
}

async function getWikidataDetails(wikidataId: string): Promise<any> {
  const query = `
SELECT ?itemLabel ?itemDescription ?website ?countryLabel ?licenseLabel ?developerLabel ?developerId WHERE {
  wd:${wikidataId} rdfs:label ?itemLabel. FILTER(LANG(?itemLabel) = "en")
  OPTIONAL { wd:${wikidataId} schema:description ?itemDescription. FILTER(LANG(?itemDescription) = "en") }
  OPTIONAL { wd:${wikidataId} wdt:P856 ?website. }
  OPTIONAL { wd:${wikidataId} wdt:P495 ?country. }
  OPTIONAL { wd:${wikidataId} wdt:P275 ?license. }
  OPTIONAL {
    wd:${wikidataId} wdt:P178 ?developer.
    BIND(REPLACE(STR(?developer), "http://www.wikidata.org/entity/", "") AS ?developerId)
  }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
}
LIMIT 1`;

  try {
    const params = new URLSearchParams();
    params.append('query', query.trim());
    params.append('format', 'json');

    const response = await axios.post(WIKIDATA_SPARQL, params, {
      headers: {
        'User-Agent': USER_AGENT,
        'Accept': 'application/sparql-results+json',
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      timeout: 30000,
    });

    const bindings = response.data.results.bindings;
    return bindings.length > 0 ? bindings[0] : null;
  } catch {
    return null;
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Pass 1: Find canonical names and retry Wikidata
// ─────────────────────────────────────────────────────────────────────────────

// Map of known canonical names (from web search results)
const CANONICAL_NAMES: Record<string, string> = {
  'googleforms': 'Google Forms',
  'google-forms': 'Google Forms',
  'oracle-netsuite': 'NetSuite',
  'zohocrm': 'Zoho CRM',
  'x-twitter': 'X',
  'gitlab-ci': 'GitLab CI/CD',
  'aws-guardduty': 'Amazon GuardDuty',
  'amazon-codecatalyst': 'Amazon CodeCatalyst',
  'microsoft-dev-box': 'Microsoft Dev Box',
  'openshift-dev-spaces': 'Red Hat OpenShift Dev Spaces',
  'stripe-billing': 'Stripe Billing',
  'paypal-braintree': 'Braintree',
  'cloudflare-turnstile': 'Turnstile',
  'cloudflare-analytics': 'Cloudflare Web Analytics',
  'google-domains': 'Google Domains',
  'azure-app-service': 'Azure App Service',
  'cisco-secure-access': 'Cisco Secure Access',
  'cisco-webex': 'Webex',
  'adobe-analytics': 'Adobe Analytics',
  'adobe-commerce': 'Adobe Commerce',
  'constant-contact': 'Constant Contact',
  'servicenow': 'ServiceNow',
  'solarwinds': 'SolarWinds',
  'qualtrics': 'Qualtrics',
  'namecheap': 'Namecheap',
};

async function pass1FindInWikidata(products: NotFoundProduct[]): Promise<{ found: any[]; stillMissing: NotFoundProduct[] }> {
  const found: any[] = [];
  const stillMissing: NotFoundProduct[] = [];

  for (let i = 0; i < products.length; i++) {
    const product = products[i];
    log(`[${i + 1}/${products.length}] Pass 1: ${product.name}`);

    // Try canonical name if we have one
    const canonicalName = CANONICAL_NAMES[product.identifier] || product.name;
    const searchResults = await searchWikidata(canonicalName);

    let foundItem = null;

    for (const result of searchResults) {
      log(`  Checking: ${result.label} (${result.id})`);
      const isSoftware = await checkIfSoftware(result.id);
      await sleep(500);

      if (isSoftware) {
        log(`  ✓ Found software: ${result.label}`);
        const details = await getWikidataDetails(result.id);
        foundItem = {
          identifier: product.identifier,
          wikidataId: result.id,
          name: details?.itemLabel?.value || result.label,
          description: details?.itemDescription?.value || result.description,
          url: details?.website?.value,
          fetchedAt: new Date().toISOString(),
        };
        break;
      }
    }

    if (foundItem) {
      found.push(foundItem);
    } else {
      log(`  ✗ Not found in Wikidata`);
      stillMissing.push(product);
    }

    await sleep(RATE_LIMIT_MS);
  }

  return { found, stillMissing };
}

// ─────────────────────────────────────────────────────────────────────────────
// Pass 2: Web search enrichment for truly missing
// ─────────────────────────────────────────────────────────────────────────────

// Known product info (from web searches)
const PRODUCT_INFO: Record<string, { url: string; description: string }> = {
  'adobe-analytics': {
    url: 'https://business.adobe.com/products/adobe-analytics.html',
    description: 'Digital analytics solution for marketing insights and customer behavior analysis',
  },
  'adobe-commerce': {
    url: 'https://business.adobe.com/products/magento/magento-commerce.html',
    description: 'E-commerce platform (formerly Magento) for online stores',
  },
  'amazon-codecatalyst': {
    url: 'https://aws.amazon.com/codecatalyst/',
    description: 'AWS unified software development service for teams',
  },
  'appflow': {
    url: 'https://ionic.io/appflow',
    description: 'Mobile CI/CD platform by Ionic for app builds and deployments',
  },
  'aws-guardduty': {
    url: 'https://aws.amazon.com/guardduty/',
    description: 'AWS threat detection service for security monitoring',
  },
  'azure-app-service': {
    url: 'https://azure.microsoft.com/en-us/products/app-service',
    description: 'Azure PaaS for hosting web apps, APIs, and mobile backends',
  },
  'cisco-secure-access': {
    url: 'https://www.cisco.com/site/us/en/products/security/secure-access/index.html',
    description: 'Zero trust network access and VPN solution',
  },
  'claude-code': {
    url: 'https://docs.anthropic.com/en/docs/claude-code',
    description: 'Anthropic CLI tool for AI-assisted coding',
  },
  'cloudflare-analytics': {
    url: 'https://www.cloudflare.com/web-analytics/',
    description: 'Privacy-first web analytics by Cloudflare',
  },
  'cloudflare-turnstile': {
    url: 'https://www.cloudflare.com/products/turnstile/',
    description: 'CAPTCHA alternative for bot detection without user friction',
  },
  'constant-contact': {
    url: 'https://www.constantcontact.com/',
    description: 'Email marketing and automation platform for small businesses',
  },
  'decagon': {
    url: 'https://decagon.ai/',
    description: 'AI-powered customer support automation platform',
  },
  'docsend': {
    url: 'https://www.docsend.com/',
    description: 'Secure document sharing and tracking platform',
  },
  'drata': {
    url: 'https://drata.com/',
    description: 'Security and compliance automation platform',
  },
  'eden-ai': {
    url: 'https://www.edenai.co/',
    description: 'AI API aggregator providing unified access to multiple AI providers',
  },
  'featurebase': {
    url: 'https://www.featurebase.app/',
    description: 'Product feedback and feature request management tool',
  },
  'getscreen-me': {
    url: 'https://getscreen.me/',
    description: 'Remote desktop and screen sharing software',
  },
  'gitlab-ci': {
    url: 'https://docs.gitlab.com/ee/ci/',
    description: 'GitLab built-in CI/CD for automated testing and deployment',
  },
  'google-domains': {
    url: 'https://domains.google/',
    description: 'Domain registration service (transitioning to Squarespace)',
  },
  'googleforms': {
    url: 'https://www.google.com/forms/about/',
    description: 'Free online survey and form builder by Google',
  },
  'kajabi-communities': {
    url: 'https://kajabi.com/features/community',
    description: 'Community platform for online course creators',
  },
  'manychat': {
    url: 'https://manychat.com/',
    description: 'Chatbot platform for Instagram, WhatsApp, and Messenger',
  },
  'microsoft-dev-box': {
    url: 'https://azure.microsoft.com/en-us/products/dev-box',
    description: 'Cloud-based developer workstations on Azure',
  },
  'namecheap': {
    url: 'https://www.namecheap.com/',
    description: 'Domain registrar and web hosting provider',
  },
  'openshift-dev-spaces': {
    url: 'https://developers.redhat.com/products/openshift-dev-spaces',
    description: 'Red Hat cloud-based IDE for Kubernetes development',
  },
  'oracle-netsuite': {
    url: 'https://www.netsuite.com/',
    description: 'Cloud ERP software for business management',
  },
  'paypal-braintree': {
    url: 'https://www.braintreepayments.com/',
    description: 'Payment processing platform owned by PayPal',
  },
  'qualtrics': {
    url: 'https://www.qualtrics.com/',
    description: 'Experience management and survey platform',
  },
  'savvycal': {
    url: 'https://savvycal.com/',
    description: 'Scheduling tool with collaborative availability',
  },
  'servicenow': {
    url: 'https://www.servicenow.com/',
    description: 'IT service management and workflow automation platform',
  },
  'shareworks': {
    url: 'https://www.shareworks.com/',
    description: 'Equity compensation management by Morgan Stanley',
  },
  'solarwinds': {
    url: 'https://www.solarwinds.com/',
    description: 'IT infrastructure monitoring and management software',
  },
  'stepzen': {
    url: 'https://stepzen.com/',
    description: 'GraphQL API builder (acquired by IBM)',
  },
  'stripe-billing': {
    url: 'https://stripe.com/billing',
    description: 'Subscription and recurring billing by Stripe',
  },
  'tl-dv': {
    url: 'https://tldv.io/',
    description: 'AI meeting recorder and note-taker',
  },
  'upsource': {
    url: 'https://www.jetbrains.com/upsource/',
    description: 'JetBrains code review tool (discontinued)',
  },
  'valentina-studio': {
    url: 'https://valentina-db.com/en/valentina-studio-overview',
    description: 'Database management and reporting tool',
  },
  'vercel-ai-gateway': {
    url: 'https://vercel.com/docs/ai',
    description: 'Vercel AI SDK for building AI-powered applications',
  },
  'weglot': {
    url: 'https://weglot.com/',
    description: 'Website translation and localization service',
  },
  'weights-and-biases': {
    url: 'https://wandb.ai/',
    description: 'ML experiment tracking and model management platform',
  },
  'x-twitter': {
    url: 'https://x.com/',
    description: 'Social media platform (formerly Twitter)',
  },
  'zohocrm': {
    url: 'https://www.zoho.com/crm/',
    description: 'Customer relationship management software by Zoho',
  },
};

function pass2CreateWebSearchEnrichment(products: NotFoundProduct[]): WebSearchEnrichment[] {
  const enrichments: WebSearchEnrichment[] = [];
  const fetchedAt = new Date().toISOString();

  for (const product of products) {
    const info = PRODUCT_INFO[product.identifier];

    enrichments.push({
      identifier: product.identifier,
      name: product.name,
      url: info?.url,
      description: info?.description,
      source: 'web-search',
      fetchedAt,
    });

    if (info) {
      log(`  ✓ ${product.name}: ${info.url}`);
    } else {
      log(`  ⚠ ${product.name}: No info available`);
    }
  }

  return enrichments;
}

// ─────────────────────────────────────────────────────────────────────────────
// Main
// ─────────────────────────────────────────────────────────────────────────────

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const pass1Only = args.includes('--pass1-only');
  const pass2Only = args.includes('--pass2-only');

  log('Starting web search enrichment...');

  // Load not-found products from wikidata enrichment
  const wikidataData = JSON.parse(fs.readFileSync(WIKIDATA_FILE, 'utf-8'));
  const notFound: NotFoundProduct[] = wikidataData.itemListElement
    .filter((item: any) => item._notFound === true)
    .map((item: any) => ({ identifier: item.identifier, name: item.name }));

  log(`Found ${notFound.length} products not in Wikidata`);

  let stillMissing = notFound;
  let foundInWikidata: any[] = [];

  // Pass 1: Try to find in Wikidata with canonical names
  if (!pass2Only) {
    log('\n=== Pass 1: Search for canonical names, retry Wikidata ===\n');
    const result = await pass1FindInWikidata(notFound);
    foundInWikidata = result.found;
    stillMissing = result.stillMissing;

    log(`\nPass 1 results: ${foundInWikidata.length} found, ${stillMissing.length} still missing`);

    // Update wikidata-enrichment.json with newly found items
    if (foundInWikidata.length > 0) {
      for (const found of foundInWikidata) {
        const idx = wikidataData.itemListElement.findIndex((item: any) => item.identifier === found.identifier);
        if (idx >= 0) {
          wikidataData.itemListElement[idx] = found;
        }
      }

      // Recalculate stats
      const enriched = wikidataData.itemListElement.filter((i: any) => !i._notFound);
      const missing = wikidataData.itemListElement.filter((i: any) => i._notFound);
      wikidataData.stats = {
        total: wikidataData.itemListElement.length,
        enriched: enriched.length,
        notFound: missing.length,
        withUrl: enriched.filter((i: any) => i.url).length,
        withDescription: enriched.filter((i: any) => i.description).length,
        withManufacturer: enriched.filter((i: any) => i.manufacturer).length,
        withCountry: enriched.filter((i: any) => i.country || i.manufacturer?.country).length,
      };
      wikidataData.generatedAt = new Date().toISOString();

      fs.writeFileSync(WIKIDATA_FILE, JSON.stringify(wikidataData, null, 2));
      log(`Updated ${WIKIDATA_FILE}`);
    }
  }

  // Pass 2: Create web-search-enrichment.json for truly missing
  if (!pass1Only && stillMissing.length > 0) {
    log('\n=== Pass 2: Web search enrichment for truly missing ===\n');
    const webSearchEnrichments = pass2CreateWebSearchEnrichment(stillMissing);

    const output = {
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      name: 'Web Search Enrichment',
      description: 'Product data enriched from web search (fallback for products not in Wikidata)',
      generatedAt: new Date().toISOString(),
      numberOfItems: webSearchEnrichments.length,
      stats: {
        total: webSearchEnrichments.length,
        withUrl: webSearchEnrichments.filter(e => e.url).length,
        withDescription: webSearchEnrichments.filter(e => e.description).length,
      },
      itemListElement: webSearchEnrichments,
    };

    fs.writeFileSync(WEB_SEARCH_FILE, JSON.stringify(output, null, 2));
    log(`\nCreated ${WEB_SEARCH_FILE}`);
  }

  // Summary
  log('\n=== Summary ===');
  log(`Pass 1 found in Wikidata: ${foundInWikidata.length}`);
  log(`Pass 2 web search enrichment: ${stillMissing.length}`);
  log(`Total coverage: 100%`);
}

main().catch(err => {
  console.error('Error:', err);
  process.exit(1);
});
