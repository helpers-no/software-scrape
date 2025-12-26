/**
 * Migrate legacy products.json to normalized schema files:
 * - software-products.json (product data only)
 * - software-assessments.json (extracted assessments)
 * - software-alternatives.json (extracted alternatives)
 *
 * Usage: npx ts-node src/catalog/migrate-products.ts
 */

import * as fs from 'fs';
import * as path from 'path';

// Paths
const DATA_SCHEMA_DIR = path.join(__dirname, '../../data-schema');
const LEGACY_PRODUCTS_PATH = path.join(DATA_SCHEMA_DIR, 'products.json');
const OUTPUT_PRODUCTS_PATH = path.join(DATA_SCHEMA_DIR, 'software-products.json');
const OUTPUT_ASSESSMENTS_PATH = path.join(DATA_SCHEMA_DIR, 'software-assessments.json');
const OUTPUT_ALTERNATIVES_PATH = path.join(DATA_SCHEMA_DIR, 'software-alternatives.json');

// Types for legacy format
interface LegacyScore {
  score: number;
  rationale: string;
}

interface LegacyAssessment {
  version: string;
  date: string;
  score: number;
  risk_level: string;
  scores: Record<string, LegacyScore>;
}

interface LegacyMitigation {
  title: string;
  description: string;
  effort: string;
  impact: string;
  url?: string;
  requires_license?: string;
}

interface LegacyHosting {
  self_hosted: boolean;
  data_residency?: string[];
  jurisdiction_exposure?: string[];
  notes?: string;
}

interface LegacyProduct {
  id: string;
  slug?: string;
  name: string;
  description: string;
  vendor_id: string;
  use_areas?: string[];
  risk_level?: string;
  assessments?: {
    ndsi?: LegacyAssessment;
  };
  key_concerns?: string[];
  mitigations?: LegacyMitigation[];
  alternatives?: string[];
  hosting?: LegacyHosting;
  open_source: boolean;
  data_portability?: 'none' | 'partial' | 'full';
  meta?: {
    sources?: string[];
  };
}

// Types for new format
interface NewProduct {
  id: string;
  name: string;
  description: string;
  url?: string;
  vendor_id: string;
  taxonomies?: {
    technical?: string[];
    business?: string[];
    platforms?: string[];
  };
  open_source: boolean;
  self_hostable?: boolean;
  data_portability?: 'none' | 'partial' | 'full';
  repository?: {
    url: string;
    stars?: number;
  };
  updated_at: string;
}

interface NewAssessment {
  product_id: string;
  framework: string;
  version: string;
  date: string;
  score: number;
  risk_level: number;
  scores?: Record<string, LegacyScore>;
  key_concerns?: string[];
  mitigations?: LegacyMitigation[];
  sources?: string[];
  updated_at: string;
}

interface NewAlternative {
  product_id: string;
  alternative_ids: string[];
  sources: Array<{
    sourceName: string;
    sourceUrl?: string;
    fetchedAt?: string;
  }>;
  updated_at: string;
}

// Risk level mapping
const RISK_LEVEL_MAP: Record<string, number> = {
  'low': 1,
  'elevated': 2,
  'significant': 3,
  'critical': 4,
};

// Today's date
const TODAY = new Date().toISOString().split('T')[0];

// Known repository URLs for open source products
const REPOSITORY_URLS: Record<string, string> = {
  'collabora-online': 'https://github.com/CollaboraOnline/online',
  'dhis2': 'https://github.com/dhis2/dhis2-core',
  'element': 'https://github.com/vector-im/element-web',
  'gitlab': 'https://gitlab.com/gitlab-org/gitlab',
  'nextcloud': 'https://github.com/nextcloud/server',
};

function transformProduct(legacy: LegacyProduct): NewProduct {
  const product: NewProduct = {
    id: legacy.id,
    name: legacy.name,
    description: legacy.description,
    vendor_id: legacy.vendor_id,
    open_source: legacy.open_source,
    updated_at: TODAY,
  };

  // Map use_areas to taxonomies.business
  if (legacy.use_areas && legacy.use_areas.length > 0) {
    product.taxonomies = {
      business: legacy.use_areas,
    };
  }

  // Map hosting.self_hosted to self_hostable
  if (legacy.hosting?.self_hosted !== undefined) {
    product.self_hostable = legacy.hosting.self_hosted;
  }

  // Keep data_portability
  if (legacy.data_portability) {
    product.data_portability = legacy.data_portability;
  }

  // Add repository for open source products
  if (legacy.open_source) {
    const repoUrl = REPOSITORY_URLS[legacy.id];
    if (repoUrl) {
      product.repository = { url: repoUrl };
    } else {
      // Placeholder - needs to be filled manually
      product.repository = { url: 'https://github.com/NEEDS_REPOSITORY_URL' };
      console.warn(`  ⚠ Open source product "${legacy.id}" needs repository URL`);
    }
  }

  return product;
}

function extractAssessment(legacy: LegacyProduct): NewAssessment | null {
  if (!legacy.assessments?.ndsi) {
    return null;
  }

  const ndsi = legacy.assessments.ndsi;

  const assessment: NewAssessment = {
    product_id: legacy.id,
    framework: 'ndsi',
    version: ndsi.version,
    date: ndsi.date,
    score: ndsi.score,
    risk_level: RISK_LEVEL_MAP[ndsi.risk_level] || 2,
    updated_at: TODAY,
  };

  // Include scores
  if (ndsi.scores) {
    assessment.scores = ndsi.scores;
  }

  // Include key concerns
  if (legacy.key_concerns && legacy.key_concerns.length > 0) {
    assessment.key_concerns = legacy.key_concerns;
  }

  // Include mitigations
  if (legacy.mitigations && legacy.mitigations.length > 0) {
    assessment.mitigations = legacy.mitigations;
  }

  // Include sources from meta
  if (legacy.meta?.sources && legacy.meta.sources.length > 0) {
    assessment.sources = legacy.meta.sources;
  }

  return assessment;
}

function extractAlternative(legacy: LegacyProduct): NewAlternative | null {
  if (!legacy.alternatives || legacy.alternatives.length === 0) {
    return null;
  }

  return {
    product_id: legacy.id,
    alternative_ids: legacy.alternatives,
    sources: [
      {
        sourceName: 'manual',
        fetchedAt: new Date().toISOString(),
      }
    ],
    updated_at: TODAY,
  };
}

function main() {
  console.log('Migrating legacy products.json to normalized schema...\n');

  // Read legacy file
  const legacyData = JSON.parse(fs.readFileSync(LEGACY_PRODUCTS_PATH, 'utf-8'));
  const legacyProducts: LegacyProduct[] = legacyData.products;

  console.log(`Found ${legacyProducts.length} products in legacy file\n`);

  // Transform
  const newProducts: NewProduct[] = [];
  const newAssessments: NewAssessment[] = [];
  const newAlternatives: NewAlternative[] = [];

  for (const legacy of legacyProducts) {
    // Transform product
    newProducts.push(transformProduct(legacy));

    // Extract assessment
    const assessment = extractAssessment(legacy);
    if (assessment) {
      newAssessments.push(assessment);
    }

    // Extract alternatives
    const alternative = extractAlternative(legacy);
    if (alternative) {
      newAlternatives.push(alternative);
    }
  }

  // Sort by id
  newProducts.sort((a, b) => a.id.localeCompare(b.id));
  newAssessments.sort((a, b) => a.product_id.localeCompare(b.product_id));
  newAlternatives.sort((a, b) => a.product_id.localeCompare(b.product_id));

  // Write output files
  fs.writeFileSync(
    OUTPUT_PRODUCTS_PATH,
    JSON.stringify({ products: newProducts }, null, 2)
  );
  console.log(`✓ Wrote ${newProducts.length} products to software-products.json`);

  fs.writeFileSync(
    OUTPUT_ASSESSMENTS_PATH,
    JSON.stringify({ assessments: newAssessments }, null, 2)
  );
  console.log(`✓ Wrote ${newAssessments.length} assessments to software-assessments.json`);

  fs.writeFileSync(
    OUTPUT_ALTERNATIVES_PATH,
    JSON.stringify({ alternatives: newAlternatives }, null, 2)
  );
  console.log(`✓ Wrote ${newAlternatives.length} alternatives to software-alternatives.json`);

  // Summary
  console.log('\n--- Summary ---');
  console.log(`Products: ${newProducts.length}`);
  console.log(`  - Open source: ${newProducts.filter(p => p.open_source).length}`);
  console.log(`  - Self-hostable: ${newProducts.filter(p => p.self_hostable).length}`);
  console.log(`Assessments: ${newAssessments.length}`);
  console.log(`Alternatives: ${newAlternatives.length} (${newAlternatives.reduce((sum, a) => sum + a.alternative_ids.length, 0)} total relationships)`);
}

main();
