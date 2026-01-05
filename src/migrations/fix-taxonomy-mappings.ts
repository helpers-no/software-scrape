/**
 * Fix taxonomy mappings to ensure each category maps to at least 2 taxonomies.
 *
 * Usage: npx ts-node src/catalog/fix-taxonomy-mappings.ts
 */

import * as fs from 'fs';
import * as path from 'path';

const CANONICAL_PATH = path.join(__dirname, '../../catalog/canonical-categories.json');

interface CanonicalCategory {
  name: string;
  mappings: {
    technical?: string[];
    developer?: string[];
    business?: string[];
    platforms?: string[];
  };
  aliases: string[];
}

interface CanonicalFile {
  $schema: string;
  $comment: string;
  categories: Record<string, CanonicalCategory>;
}

// Define secondary taxonomy mappings for developer-only categories
const DEVELOPER_TO_TECHNICAL: Record<string, string[]> = {
  'block-storage': ['storage'],
  'caching': ['database'],
  'ci-cd': ['devops'],
  'container-orchestration': ['container-management'],
  'container-registry': ['container-management'],
  'container-runtime': ['container-management'],
  'distributed-tracing': ['monitoring'],
  'dns': ['networking'],
  'document-database': ['database'],
  'file-storage': ['storage'],
  'infrastructure-as-code': ['devops'],
  'llm-inference': ['automation'],
  'load-balancer': ['networking'],
  'log-management': ['monitoring'],
  'message-queue': ['messaging'],
  'metrics-monitoring': ['monitoring'],
  'ml-platform': ['automation'],
  'observability': ['monitoring'],
  'relational-database': ['database'],
  'search-engine': ['database'],
  'secrets-management': ['security'],
  'serverless-functions': ['paas'],
  'service-mesh': ['networking'],
  'vector-database': ['database'],
  'vpn': ['network-security'],
  'waf': ['security'],
};

// Define secondary taxonomy mappings for technical-only categories
const TECHNICAL_TO_DEVELOPER: Record<string, string[]> = {
  'automation': ['automation'],
  'baas': ['serverless-functions'],
  'cdn': ['cdn'],
  'compute': ['serverless-functions'],
  'container-management': ['container-orchestration'],
  'database': ['relational-database'],
  'devops': ['ci-cd'],
  'monitoring': ['metrics-monitoring'],
  'networking': ['service-mesh'],
  'security': ['secrets-management'],
  'storage': ['block-storage'],
  'paas': ['serverless-functions'],
  'messaging': ['message-queue'],
};

// Define business taxonomy mappings
const TO_BUSINESS: Record<string, string[]> = {
  // Infrastructure categories → operations
  'backup': ['operations'],
  'cdn': ['operations'],
  'compute': ['operations'],
  'container-management': ['operations'],
  'container-orchestration': ['operations'],
  'database': ['operations'],
  'infrastructure-as-a-service-iaas': ['operations'],
  'infrastructure-management': ['operations'],
  'monitoring': ['operations'],
  'networking': ['operations'],
  'paas': ['operations'],
  'serverless-functions': ['operations'],
  'storage': ['operations'],
  'iot': ['operations'],

  // Security categories → security
  'identity-and-access-management': ['security'],
  'network-security': ['security'],
  'secrets-management': ['security'],
  'security': ['security'],
  'waf': ['security'],
  'vpn': ['security'],

  // Communication categories → communication
  'email-server': ['communication'],
  'messaging': ['communication'],
  'message-queue': ['communication'],
  'social-networking': ['communication'],

  // Content categories → content-management
  'document-management': ['content-management'],
  'knowledge-management': ['content-management'],
  'media-management': ['content-management'],
  'wiki-software': ['content-management'],
  'media': ['content-management'],
  'media-server': ['content-management'],
  'static-site-generator': ['content-management'],

  // Development categories → development
  'ci-cd': ['development'],
  'devops': ['development'],
  'infrastructure-as-code': ['development'],
  'software-development-tool': ['development'],
  'low-code-platform': ['development'],
  'web-browser': ['development'],

  // Analytics categories → analytics
  'ml-platform': ['analytics'],
  'llm-inference': ['analytics'],
  'observability': ['analytics'],
  'web-analytics': ['analytics'],
  'geospatial': ['analytics'],

  // Productivity categories → productivity
  'business-application': ['productivity'],
  'file-sharing': ['productivity'],
  'time-tracking': ['productivity'],
  'url-shortening': ['productivity'],
  'workflow-automation': ['productivity'],
  'operating-system': ['productivity'],
};

function run() {
  const canonical: CanonicalFile = JSON.parse(fs.readFileSync(CANONICAL_PATH, 'utf-8'));

  let technicalAdded = 0;
  let developerAdded = 0;
  let businessAdded = 0;

  for (const [catId, category] of Object.entries(canonical.categories)) {
    const mappings = category.mappings;
    const hasTechnical = mappings.technical && mappings.technical.length > 0;
    const hasDeveloper = mappings.developer && mappings.developer.length > 0;
    const hasBusiness = mappings.business && mappings.business.length > 0;

    // Add technical mapping for developer-only categories
    if (hasDeveloper && !hasTechnical && DEVELOPER_TO_TECHNICAL[catId]) {
      mappings.technical = DEVELOPER_TO_TECHNICAL[catId];
      technicalAdded++;
      console.log(`Added technical mapping to ${catId}: ${DEVELOPER_TO_TECHNICAL[catId]}`);
    }

    // Add developer mapping for technical-only categories
    if (hasTechnical && !hasDeveloper && TECHNICAL_TO_DEVELOPER[catId]) {
      mappings.developer = TECHNICAL_TO_DEVELOPER[catId];
      developerAdded++;
      console.log(`Added developer mapping to ${catId}: ${TECHNICAL_TO_DEVELOPER[catId]}`);
    }

    // Add business mapping where appropriate
    if (!hasBusiness && TO_BUSINESS[catId]) {
      mappings.business = TO_BUSINESS[catId];
      businessAdded++;
      console.log(`Added business mapping to ${catId}: ${TO_BUSINESS[catId]}`);
    }
  }

  // Write updated file
  fs.writeFileSync(CANONICAL_PATH, JSON.stringify(canonical, null, 2) + '\n');

  console.log('\n=== Summary ===');
  console.log(`Technical mappings added: ${technicalAdded}`);
  console.log(`Developer mappings added: ${developerAdded}`);
  console.log(`Business mappings added: ${businessAdded}`);

  // Count final taxonomy distribution
  let singleTax = 0;
  let multiTax = 0;
  for (const category of Object.values(canonical.categories)) {
    const count = Object.values(category.mappings).filter(v => v && v.length > 0).length;
    if (count === 1) singleTax++;
    else multiTax++;
  }

  console.log(`\nFinal: ${singleTax} single-taxonomy, ${multiTax} multi-taxonomy`);
}

run();
