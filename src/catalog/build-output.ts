/**
 * Build Output - Generate publishing-ready output files
 *
 * Reads from: catalog/*.json (software-products, vendors, alternatives)
 * Writes to: data/software/*.json
 *
 * This script creates the enriched Schema.org aligned output with:
 * - Embedded vendor information
 * - Bidirectional alternatives (isSimilarTo, isAlternativeFor)
 * - Source count (popularity signal)
 *
 * Usage: npm run catalog:output
 */

import * as fs from 'fs';
import * as path from 'path';
import { loadCanonicalLookup } from '../core/canonical-lookup';
import { sanitizeObject } from '../utils/sanitize-text';

// === PATHS ===
const CATALOG_DIR = path.join(__dirname, '../../catalog');

// Input files
const PRODUCTS_FILE = path.join(CATALOG_DIR, 'software-products.json');
const VENDORS_FILE = path.join(CATALOG_DIR, 'software-vendors.json');
const ALTERNATIVES_FILE = path.join(CATALOG_DIR, 'software-alternatives.json');
const ASSESSMENTS_FILE = path.join(CATALOG_DIR, 'software-assessments.json');
const SOURCES_FILE = path.join(CATALOG_DIR, 'software-sources.json');

/**
 * Dynamically discover all taxonomy files
 * Pattern: software-taxonomy-{name}.json → taxonomy key: {name}
 */
function discoverTaxonomyFiles(): Record<string, string> {
  const files = fs.readdirSync(CATALOG_DIR);
  const taxonomyFiles: Record<string, string> = {};

  for (const file of files) {
    const match = file.match(/^software-taxonomy-(.+)\.json$/);
    if (match) {
      const taxonomyName = match[1]; // e.g., "technical", "business", "publiccode"
      taxonomyFiles[taxonomyName] = path.join(CATALOG_DIR, file);
    }
  }

  return taxonomyFiles;
}

// Taxonomy files (discovered dynamically to support new taxonomies)
const TAXONOMY_FILES = discoverTaxonomyFiles();

// Output directory (for Hugo/PWA consumption)
const DATA_SOFTWARE_DIR = path.join(__dirname, '../../data/software');

// === TYPES ===

interface CatalogProduct {
  '@type'?: 'SoftwareApplication';
  identifier: string;
  name: string;
  description: string;
  descriptionSource?: {
    sourceName: string;
    sourceUrl?: string;
    license?: string;
    fetchedAt?: string;
  };
  url?: string;
  manufacturer: string;
  applicationCategory?: {
    technical?: string[];
    developer?: string[];
    business?: string[];
    platforms?: string[];
    publiccode?: string[];
  };
  isOpenSource: boolean;
  selfHostable?: boolean;
  maturity?: {
    level: 1 | 2 | 3;
    source?: {
      name: string;
      level?: string;
      date?: string;
    };
  };
  targetAudience?: string[];
  tags?: string[];
  links?: Array<{
    type: string;
    url: string;
    label?: string;
  }>;
  dataPortability?: 'none' | 'partial' | 'full';
  repository?: {
    url: string;
    stars?: number;
  };
  sources?: Array<{
    sourceName: string;
    sourceUrl?: string;
    rawId?: string;
    fetchedAt?: string;
  }>;
  dateModified: string;
}

interface CatalogVendor {
  '@type'?: 'Organization';
  identifier: string;
  name: string;
  addressCountry: string;
  url: string;
  description?: string;
  _needs_review?: boolean;
  dateModified: string;
}

interface CatalogAlternative {
  identifier: string;
  isSimilarTo: string[];
  sources: Array<{
    sourceName: string;
    sourceUrl?: string;
    fetchedAt?: string;
  }>;
  dateModified: string;
}

interface CatalogAssessment {
  '@type': 'Review';
  itemReviewed: string;
  framework: string;
  version: string;
  datePublished: string;
  reviewRating: {
    '@type': 'Rating';
    ratingValue: number;
    bestRating: number;
    worstRating: number;
  };
  riskLevel: number;
  scores?: Record<string, { score: number; rationale?: string }>;
  negativeNotes?: string[];
  suggestedActions?: Array<{
    title: string;
    description: string;
    effort?: 'low' | 'medium' | 'high';
    impact?: 'low' | 'medium' | 'high';
  }>;
  citation?: string[];
  dateModified: string;
}

interface CatalogSource {
  '@type': 'DataCatalog';
  identifier: string;
  name: string;
  description?: string;
  url: string;
  publisher: {
    '@type': 'GovernmentOrganization' | 'NonProfit' | 'Corporation' | 'Organization' | 'Project';
    name: string;
    legalName?: string;
    addressCountry: string;
    url?: string;
    parentOrganization?: string;
  };
  trustLevel: 1 | 2 | 3 | 4 | 5;
  trustLabel: 'government-vetted' | 'foundation-backed' | 'expert-curated' | 'community-curated' | 'aggregator';
  license?: string;
  dataFormat?: string;
  status: 'implemented' | 'planned' | 'deprecated';
  priority?: number;
  folder?: string;
  targetPersonas?: string[];
  outputs?: {
    products?: boolean;
    categories?: boolean;
    alternatives?: boolean;
  };
  descriptionUsable?: boolean;
  filterStrategy?: string;
  productCount?: number;
  lastFetchedAt?: string;
  dateModified: string;
}

interface EnrichedProduct {
  '@type': 'SoftwareApplication';
  identifier: string;
  name: string;
  description: string;
  descriptionSource?: {
    sourceName: string;
    sourceUrl?: string;
    license?: string;
    fetchedAt?: string;
  };
  url?: string;
  applicationCategory?: { [key: string]: string[] };
  isOpenSource: boolean;
  selfHostable?: boolean;
  maturity?: {
    level: 1 | 2 | 3;
    source?: {
      name: string;
      level?: string;
      date?: string;
    };
  };
  targetAudience?: string[];
  tags?: string[];
  links?: Array<{
    type: string;
    url: string;
    label?: string;
  }>;
  dataPortability?: 'none' | 'partial' | 'full';
  // Vendor reference (for lookup)
  manufacturer: string;
  // Flattened vendor fields (for display)
  vendorName: string;
  vendorCountry: string;
  vendorUrl?: string;
  // Alternatives
  isSimilarTo?: string[];
  isAlternativeFor?: string[];
  // Repository
  repository?: {
    url: string;
    stars?: number;
    created_at?: string;
    updated_at?: string;
    last_checked?: string;
  };
  // Sources
  sourceCount: number;
  sources?: Array<{
    sourceName: string;
    sourceUrl?: string;
    rawId?: string;
    fetchedAt?: string;
  }>;
  // Assessment fields
  riskLevel: number | null;
  riskScore: number | null;
  assessmentMethod: 'manual' | 'inferred' | 'none';
  // Source trust fields
  maxSourceTrustLevel: number | null;
  sourceAttribution: Array<{
    source: string;
    trustLevel: number;
    trustLabel: 'government-vetted' | 'foundation-backed' | 'expert-curated' | 'community-curated' | 'aggregator';
    publisherName?: string;
    publisherCountry?: string;
  }>;
  dateModified: string;
}

// === MAIN ===

function buildOutput(): void {
  console.log('Building enriched output (Schema.org aligned)...\n');

  // Check input files exist
  if (!fs.existsSync(PRODUCTS_FILE)) {
    console.error('Error: catalog/software-products.json not found');
    console.error('Run npm run catalog:build first');
    process.exit(1);
  }

  // Load catalog files
  console.log('Loading catalog files...');

  const productsData = JSON.parse(fs.readFileSync(PRODUCTS_FILE, 'utf-8'));
  const products: CatalogProduct[] = productsData.itemListElement || [];
  console.log(`  - Products: ${products.length}`);

  let vendors: CatalogVendor[] = [];
  if (fs.existsSync(VENDORS_FILE)) {
    const vendorsData = JSON.parse(fs.readFileSync(VENDORS_FILE, 'utf-8'));
    vendors = vendorsData.itemListElement || [];
    console.log(`  - Vendors: ${vendors.length}`);
  }

  let alternatives: CatalogAlternative[] = [];
  if (fs.existsSync(ALTERNATIVES_FILE)) {
    const alternativesData = JSON.parse(fs.readFileSync(ALTERNATIVES_FILE, 'utf-8'));
    alternatives = alternativesData.itemListElement || [];
    console.log(`  - Alternatives: ${alternatives.length}`);
  }

  let assessments: CatalogAssessment[] = [];
  if (fs.existsSync(ASSESSMENTS_FILE)) {
    const assessmentsData = JSON.parse(fs.readFileSync(ASSESSMENTS_FILE, 'utf-8'));
    assessments = assessmentsData.itemListElement || [];
    console.log(`  - Assessments: ${assessments.length}`);
  }

  let sources: CatalogSource[] = [];
  if (fs.existsSync(SOURCES_FILE)) {
    const sourcesData = JSON.parse(fs.readFileSync(SOURCES_FILE, 'utf-8'));
    sources = sourcesData.itemListElement || [];
    console.log(`  - Sources: ${sources.length}`);
  }

  // Build lookup maps
  console.log('\nBuilding lookup maps...');

  // Load canonical lookup for ID mapping
  const canonicalLookup = loadCanonicalLookup();
  const mapProductId = (id: string) => canonicalLookup.resolve(id);

  const vendorLookup = new Map<string, CatalogVendor>();
  for (const vendor of vendors) {
    vendorLookup.set(vendor.identifier, vendor);
  }

  // Build assessment lookup (by product identifier, with canonical mapping)
  const assessmentLookup = new Map<string, CatalogAssessment>();
  for (const assessment of assessments) {
    const mappedId = mapProductId(assessment.itemReviewed);
    assessment.itemReviewed = mappedId;
    assessmentLookup.set(mappedId, assessment);
  }
  console.log(`  - Assessment lookup: ${assessmentLookup.size} products with assessments`);

  // Build source lookup (by source identifier)
  const sourceLookup = new Map<string, CatalogSource>();
  for (const source of sources) {
    sourceLookup.set(source.identifier, source);
  }
  console.log(`  - Source lookup: ${sourceLookup.size} sources registered`);

  // Build bidirectional alternatives lookup (with canonical mapping)
  // isSimilarTo: products that this product can replace
  // isAlternativeFor: products that list this as alternative
  const isSimilarToMap = new Map<string, Set<string>>();
  const isAlternativeForMap = new Map<string, Set<string>>();

  for (const alt of alternatives) {
    // Map identifier and isSimilarTo to canonical IDs
    const mappedIdentifier = mapProductId(alt.identifier);
    const mappedSimilarTo = alt.isSimilarTo.map(mapProductId);

    // isAlternativeFor: the identifier has these as alternatives
    if (!isAlternativeForMap.has(mappedIdentifier)) {
      isAlternativeForMap.set(mappedIdentifier, new Set());
    }
    for (const altId of mappedSimilarTo) {
      isAlternativeForMap.get(mappedIdentifier)!.add(altId);

      // isSimilarTo: each alternative can replace the identifier
      if (!isSimilarToMap.has(altId)) {
        isSimilarToMap.set(altId, new Set());
      }
      isSimilarToMap.get(altId)!.add(mappedIdentifier);
    }
  }

  console.log(`  - Products with isSimilarTo (can replace): ${isSimilarToMap.size}`);
  console.log(`  - Products with isAlternativeFor (has alternatives): ${isAlternativeForMap.size}`);

  // Build enriched products
  console.log('\nBuilding enriched products...');

  const enrichedProducts: EnrichedProduct[] = products.map(product => {
    const vendor = vendorLookup.get(product.manufacturer);
    const assessment = assessmentLookup.get(product.identifier);
    const isSimilarTo = isSimilarToMap.get(product.identifier);
    const isAlternativeFor = isAlternativeForMap.get(product.identifier);

    const sourceCount = product.sources?.length || 0;

    // Build source attribution with trust info
    const sourceAttribution: EnrichedProduct['sourceAttribution'] = [];
    let maxSourceTrustLevel: number | null = null;

    if (product.sources) {
      for (const src of product.sources) {
        const sourceInfo = sourceLookup.get(src.sourceName);
        if (sourceInfo) {
          sourceAttribution.push({
            source: sourceInfo.identifier,
            trustLevel: sourceInfo.trustLevel,
            trustLabel: sourceInfo.trustLabel,
            publisherName: sourceInfo.publisher.name,
            publisherCountry: sourceInfo.publisher.addressCountry,
          });
          if (maxSourceTrustLevel === null || sourceInfo.trustLevel > maxSourceTrustLevel) {
            maxSourceTrustLevel = sourceInfo.trustLevel;
          }
        }
      }
    }

    // Build enriched product with all required fields
    const enriched: EnrichedProduct = {
      '@type': 'SoftwareApplication',
      identifier: product.identifier,
      name: product.name,
      description: product.description,
      isOpenSource: product.isOpenSource,
      // Vendor fields (flattened)
      manufacturer: product.manufacturer,
      vendorName: vendor?.name || product.manufacturer,
      vendorCountry: vendor?.addressCountry || 'XX',
      // Assessment fields
      riskLevel: assessment?.riskLevel ?? null,
      riskScore: assessment?.reviewRating?.ratingValue ?? null,
      assessmentMethod: assessment ? 'manual' : 'none',
      // Source trust fields
      maxSourceTrustLevel,
      sourceAttribution,
      // Source count
      sourceCount,
      dateModified: product.dateModified,
    };

    // Optional fields
    if (vendor?.url) {
      enriched.vendorUrl = vendor.url;
    }

    if (product.descriptionSource) {
      enriched.descriptionSource = product.descriptionSource;
    }

    if (product.url) {
      enriched.url = product.url;
    }

    // Copy full applicationCategory object (all taxonomies)
    if (product.applicationCategory) {
      enriched.applicationCategory = product.applicationCategory;
    }

    if (product.selfHostable !== undefined) {
      enriched.selfHostable = product.selfHostable;
    }

    if (product.maturity) {
      enriched.maturity = product.maturity;
    }

    if (product.targetAudience && product.targetAudience.length > 0) {
      enriched.targetAudience = product.targetAudience;
    }

    if (product.tags && product.tags.length > 0) {
      enriched.tags = product.tags;
    }

    if (product.links && product.links.length > 0) {
      enriched.links = product.links;
    }

    if (product.dataPortability) {
      enriched.dataPortability = product.dataPortability;
    }

    // Bidirectional alternatives
    if (isSimilarTo && isSimilarTo.size > 0) {
      enriched.isSimilarTo = Array.from(isSimilarTo).sort();
    }
    if (isAlternativeFor && isAlternativeFor.size > 0) {
      enriched.isAlternativeFor = Array.from(isAlternativeFor).sort();
    }

    if (product.repository) {
      enriched.repository = product.repository;
    }

    if (product.sources) {
      enriched.sources = product.sources;
    }

    return enriched;
  });

  // === REFERENTIAL INTEGRITY VALIDATION ===
  console.log('\nValidating referential integrity...');

  // Build product lookup for validation
  const productIds = new Set(products.map(p => p.identifier));
  let hasErrors = false;
  const warnings: string[] = [];

  // 9.1: Validate every product.manufacturer exists in vendors
  // NOTE: Currently a WARNING to allow build to complete. Should be ERROR once data is cleaned.
  const missingVendors: string[] = [];
  for (const product of products) {
    if (!vendorLookup.has(product.manufacturer)) {
      missingVendors.push(`${product.identifier} -> ${product.manufacturer}`);
    }
  }
  if (missingVendors.length > 0) {
    warnings.push(`⚠ ${missingVendors.length} products reference missing vendors`);
    missingVendors.slice(0, 3).forEach(v => warnings.push(`    - ${v}`));
    if (missingVendors.length > 3) warnings.push(`    ... and ${missingVendors.length - 3} more`);
  } else {
    console.log(`✓ All ${products.length} products have valid manufacturer references`);
  }

  // 9.2: Validate every alternative.isSimilarTo[] ID exists in products (WARNING)
  const missingAlternativeTargets: string[] = [];
  for (const alt of alternatives) {
    for (const targetId of alt.isSimilarTo) {
      if (!productIds.has(targetId)) {
        missingAlternativeTargets.push(`${alt.identifier} -> ${targetId}`);
      }
    }
  }
  if (missingAlternativeTargets.length > 0) {
    warnings.push(`⚠ ${missingAlternativeTargets.length} alternatives reference missing products (isSimilarTo)`);
    missingAlternativeTargets.slice(0, 3).forEach(v => warnings.push(`    - ${v}`));
    if (missingAlternativeTargets.length > 3) warnings.push(`    ... and ${missingAlternativeTargets.length - 3} more`);
  }

  // 9.3: Validate every alternative.identifier exists in products (WARNING)
  const orphanedAlternatives: string[] = [];
  for (const alt of alternatives) {
    if (!productIds.has(alt.identifier)) {
      orphanedAlternatives.push(alt.identifier);
    }
  }
  if (orphanedAlternatives.length > 0) {
    warnings.push(`⚠ ${orphanedAlternatives.length} orphaned alternatives (identifier not in products)`);
    orphanedAlternatives.slice(0, 3).forEach(v => warnings.push(`    - ${v}`));
    if (orphanedAlternatives.length > 3) warnings.push(`    ... and ${orphanedAlternatives.length - 3} more`);
  }

  // 9.4: Validate every assessment.itemReviewed exists in products (WARNING)
  const orphanedAssessments: string[] = [];
  for (const assessment of assessments) {
    if (!productIds.has(assessment.itemReviewed)) {
      orphanedAssessments.push(assessment.itemReviewed);
    }
  }
  if (orphanedAssessments.length > 0) {
    warnings.push(`⚠ ${orphanedAssessments.length} orphaned assessments (itemReviewed not in products)`);
    orphanedAssessments.slice(0, 3).forEach(v => warnings.push(`    - ${v}`));
    if (orphanedAssessments.length > 3) warnings.push(`    ... and ${orphanedAssessments.length - 3} more`);
  } else {
    console.log(`✓ All ${assessments.length} assessments reference valid products`);
  }

  // Print warnings
  if (warnings.length > 0) {
    console.log('\nWarnings:');
    warnings.forEach(w => console.log(w));
  }

  // Fail build on errors
  if (hasErrors) {
    console.error('\n❌ Build failed due to referential integrity errors');
    process.exit(1);
  }

  // Ensure output directory exists
  if (!fs.existsSync(DATA_SOFTWARE_DIR)) {
    fs.mkdirSync(DATA_SOFTWARE_DIR, { recursive: true });
    console.log(`  Created output directory: ${DATA_SOFTWARE_DIR}`);
  }

  // Write products.json to data/software/
  const productsOutput = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: 'Software Products (Enriched)',
    description: 'Enriched catalog with vendor details, risk assessments, source attribution, and bidirectional alternatives',
    numberOfItems: enrichedProducts.length,
    itemListElement: enrichedProducts,
  };

  const productsFile = path.join(DATA_SOFTWARE_DIR, 'products.json');
  fs.writeFileSync(productsFile, JSON.stringify(sanitizeObject(productsOutput), null, 2));

  // Generate products-lite.json (minimal data for PWA fast loading)
  const liteProducts = enrichedProducts.map(p => {
    // Calculate vettedBy: sources with trustLevel >= 3
    const vettedBy = p.sourceAttribution
      .filter(sa => sa.trustLevel >= 3)
      .map(sa => sa.source);

    const lite: {
      identifier: string;
      name: string;
      manufacturer: string;
      vendorCountry?: string;
      isOpenSource: boolean;
      selfHostable?: boolean;
      applicationCategory?: { [key: string]: string[] };
      tags?: string[];
      riskLevel: number | null;
      assessmentMethod: 'manual' | 'inferred' | 'none';
      maxSourceTrustLevel: number | null;
      vettedBy: string[];
    } = {
      identifier: p.identifier,
      name: p.name,
      manufacturer: p.manufacturer,
      isOpenSource: p.isOpenSource,
      riskLevel: p.riskLevel,
      assessmentMethod: p.assessmentMethod,
      maxSourceTrustLevel: p.maxSourceTrustLevel,
      vettedBy,
    };

    // Optional fields (only include if present)
    if (p.vendorCountry && p.vendorCountry !== 'XX') {
      lite.vendorCountry = p.vendorCountry;
    }
    if (p.selfHostable !== undefined) {
      lite.selfHostable = p.selfHostable;
    }
    if (p.applicationCategory) {
      lite.applicationCategory = p.applicationCategory;
    }
    if (p.tags && p.tags.length > 0) {
      lite.tags = p.tags;
    }

    return lite;
  });

  const liteOutput = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: 'Software Products (Lite)',
    description: 'Minimal product data for PWA search, filtering, and selection',
    numberOfItems: liteProducts.length,
    itemListElement: liteProducts,
  };

  const liteFile = path.join(DATA_SOFTWARE_DIR, 'products-lite.json');
  fs.writeFileSync(liteFile, JSON.stringify(sanitizeObject(liteOutput), null, 2));
  const liteSize = fs.statSync(liteFile).size;
  console.log(`  products-lite.json: ${liteProducts.length} products, ${(liteSize / 1024).toFixed(0)} KB`);

  // Generate taxonomies.json (merged with product counts)
  console.log('\nGenerating taxonomies.json...');
  console.log(`  Discovered ${Object.keys(TAXONOMY_FILES).length} taxonomies: ${Object.keys(TAXONOMY_FILES).join(', ')}`);

  // Build category counts from enriched products (dynamic based on discovered taxonomies)
  const categoryCounts: Record<string, Record<string, number>> = {};

  // Initialize counts for all discovered taxonomies
  for (const taxonomyName of Object.keys(TAXONOMY_FILES)) {
    categoryCounts[taxonomyName] = {};
  }

  for (const product of enrichedProducts) {
    if (product.applicationCategory) {
      for (const [taxonomy, categories] of Object.entries(product.applicationCategory)) {
        // Initialize taxonomy if not already (handles taxonomies in products not yet discovered)
        if (!categoryCounts[taxonomy]) {
          categoryCounts[taxonomy] = {};
        }
        for (const cat of categories) {
          categoryCounts[taxonomy][cat] = (categoryCounts[taxonomy][cat] || 0) + 1;
        }
      }
    }
  }

  // Load taxonomies and add product counts
  const taxonomiesOutput: Record<string, Array<{ termCode: string; name: string; description?: string; icon?: string; productCount: number }>> = {};

  for (const [key, filePath] of Object.entries(TAXONOMY_FILES)) {
    if (fs.existsSync(filePath)) {
      const taxData = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
      const terms = taxData.hasDefinedTerm || [];
      taxonomiesOutput[key] = terms.map((term: { termCode: string; name: string; description?: string; icon?: string }) => ({
        termCode: term.termCode,
        name: term.name,
        description: term.description,
        icon: term.icon,
        productCount: categoryCounts[key][term.termCode] || 0,
      }));
      console.log(`  ${key}: ${taxonomiesOutput[key].length} categories`);
    }
  }

  const taxonomiesFile = path.join(DATA_SOFTWARE_DIR, 'taxonomies.json');
  fs.writeFileSync(taxonomiesFile, JSON.stringify(sanitizeObject(taxonomiesOutput), null, 2));

  // Copy static files to data/software/
  console.log('\nCopying static files...');

  const staticFiles: Array<{ src: string; dest: string; countKey?: string }> = [
    { src: 'software-vendors.json', dest: 'vendors.json', countKey: 'itemListElement' },
    { src: 'software-alternatives.json', dest: 'alternatives.json', countKey: 'itemListElement' },
    { src: 'software-assessments.json', dest: 'assessments.json', countKey: 'itemListElement' },
    { src: 'software-tags.json', dest: 'tags.json', countKey: 'hasDefinedTerm' },
    { src: 'software-personas.json', dest: 'personas.json', countKey: 'hasDefinedTerm' },
    { src: 'software-sources.json', dest: 'sources.json', countKey: 'itemListElement' },
  ];

  for (const file of staticFiles) {
    const srcPath = path.join(CATALOG_DIR, file.src);
    const destPath = path.join(DATA_SOFTWARE_DIR, file.dest);
    if (fs.existsSync(srcPath)) {
      const content = fs.readFileSync(srcPath, 'utf-8');
      fs.writeFileSync(destPath, content);
      // Count items for logging
      try {
        const data = JSON.parse(content);
        const items = data[file.countKey!] || [];
        console.log(`  Copied: ${file.dest} (${items.length} items)`);
      } catch {
        console.log(`  Copied: ${file.dest}`);
      }
    } else {
      console.log(`  Skipped: ${file.src} (not found)`);
    }
  }

  // Summary
  console.log('\n--- Summary ---');
  console.log(`Output: ${productsFile}`);
  console.log(`Products: ${enrichedProducts.length}`);
  console.log(`  - Open source: ${enrichedProducts.filter(p => p.isOpenSource).length}`);
  console.log(`  - With repository: ${enrichedProducts.filter(p => p.repository).length}`);
  console.log(`  - With isSimilarTo: ${enrichedProducts.filter(p => p.isSimilarTo).length}`);
  console.log(`  - With isAlternativeFor: ${enrichedProducts.filter(p => p.isAlternativeFor).length}`);

  // Source count distribution
  const sourceCountDist = new Map<number, number>();
  for (const p of enrichedProducts) {
    const count = p.sourceCount;
    sourceCountDist.set(count, (sourceCountDist.get(count) || 0) + 1);
  }
  console.log('\nSource count distribution (popularity):');
  const sortedCounts = Array.from(sourceCountDist.entries()).sort((a, b) => b[0] - a[0]);
  for (const [count, numProducts] of sortedCounts) {
    console.log(`  - ${count} source${count !== 1 ? 's' : ''}: ${numProducts} products`);
  }
}

// Run
buildOutput();
