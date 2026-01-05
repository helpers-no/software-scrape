/**
 * Generate Catalog Health Report
 *
 * Creates a human-readable markdown report of catalog status and health.
 *
 * Usage: npx ts-node src/catalog/generate-health-report.ts
 */

import * as fs from 'fs';
import * as path from 'path';

// Paths
const CATALOG_DIR = path.join(__dirname, '../../catalog');
const SCRAPED_DIR = path.join(__dirname, '../../scraped');
const REPORTS_DIR = path.join(SCRAPED_DIR, 'reports');

const PRODUCTS_PATH = path.join(CATALOG_DIR, 'software-products.json');
const VENDORS_PATH = path.join(CATALOG_DIR, 'software-vendors.json');
const ALTERNATIVES_PATH = path.join(CATALOG_DIR, 'software-alternatives.json');
const CATEGORIES_PATH = path.join(CATALOG_DIR, 'software-taxonomy-technical.json');
const UNMAPPED_PATH = path.join(SCRAPED_DIR, 'normalized/unmapped-categories.json');
const BUILD_STATS_PATH = path.join(REPORTS_DIR, 'build-stats.json');

// Types
interface Product {
  '@type': string;
  identifier: string;
  name: string;
  description?: string;
  url?: string;
  repository?: {
    url?: string;
    stars?: number;
  };
  isOpenSource?: boolean;
  manufacturer?: string;
  applicationCategory?: {
    technical?: string[];
    developer?: string[];
    business?: string[];
    platforms?: string[];
  };
  sources?: Array<{
    sourceName: string;
    fetchedAt?: string;
  }>;
  license?: string;
  dateModified?: string;
}

interface ProductFile {
  itemListElement: Product[];
}

interface Vendor {
  identifier: string;
  name: string;
  status?: string;
}

interface VendorFile {
  itemListElement: Vendor[];
}

interface Alternative {
  identifier: string;
  name: string;
  alternativeFor?: string[];
}

interface AlternativeFile {
  itemListElement: Alternative[];
}

interface UnmappedCategory {
  category: string;
  source: string;
  productCount: number;
  exampleProducts: string[];
}

interface UnmappedFile {
  summary: {
    totalUnmapped: number;
    bySource: Record<string, number>;
  };
  unmapped: UnmappedCategory[];
}

interface BuildStats {
  timestamp: string;
  totalProducts: number;
  newProducts: number;
  mergedProducts: number;
  stubsCreated: number;
  vendorsGenerated: number;
  totalVendors: number;
  totalAlternatives: number;
  totalCategories: number;
}

interface HealthReport {
  generatedAt: string;
  summary: {
    products: number;
    vendors: number;
    alternatives: number;
    categories: number;
    openSource: number;
    withRepository: number;
    withDescription: number;
    needsReview: number;
  };
  sources: Array<{
    name: string;
    products: number;
    percentage: number;
  }>;
  multiSourceProducts: Array<{
    sourceCount: number;
    products: number;
    examples: string[];
  }>;
  topCategories: Array<{
    category: string;
    products: number;
    percentage: number;
  }>;
  quality: {
    missingDescription: number;
    missingRepository: number;
    missingHomepage: number;
    missingLicense: number;
  };
  vendorStatus: {
    curated: number;
    needsReview: number;
  };
  referentialIntegrity: {
    productsWithInvalidVendor: number;
    orphanVendors: number;
    orphanAlternatives: number;
    brokenAlternativeRefs: number;
    examples: {
      invalidVendorRefs: string[];
      orphanVendors: string[];
    };
  };
  issues: Array<{
    severity: 'critical' | 'warning' | 'info';
    message: string;
    count?: number;
    details?: string;
  }>;
  unmapped: {
    total: number;
    bySource: Record<string, number>;
    highImpact: Array<{
      category: string;
      source: string;
      productCount: number;
    }>;
  };
  recentChanges?: BuildStats;
}

function loadJSON<T>(filePath: string): T | null {
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
  } catch {
    return null;
  }
}

function calculateStats(products: Product[]): HealthReport['summary'] {
  let openSource = 0;
  let withRepository = 0;
  let withDescription = 0;
  let needsReview = 0;

  for (const p of products) {
    if (p.isOpenSource) openSource++;
    if (p.repository?.url) withRepository++;
    if (p.description && p.description.length > 0) withDescription++;
    if (p.applicationCategory?.technical?.includes('_needs-review')) needsReview++;
  }

  return {
    products: products.length,
    vendors: 0, // Will be set later
    alternatives: 0, // Will be set later
    categories: 0, // Will be set later
    openSource,
    withRepository,
    withDescription,
    needsReview,
  };
}

function calculateSourceDistribution(products: Product[]): HealthReport['sources'] {
  const sourceCount: Record<string, number> = {};

  for (const p of products) {
    const sources = new Set<string>();
    for (const s of p.sources || []) {
      sources.add(s.sourceName);
    }
    for (const source of sources) {
      sourceCount[source] = (sourceCount[source] || 0) + 1;
    }
  }

  const total = products.length;
  return Object.entries(sourceCount)
    .map(([name, count]) => ({
      name,
      products: count,
      percentage: Math.round((count / total) * 1000) / 10,
    }))
    .sort((a, b) => b.products - a.products);
}

function calculateMultiSourceProducts(products: Product[]): HealthReport['multiSourceProducts'] {
  const bySourceCount: Record<number, { products: number; examples: string[] }> = {};

  for (const p of products) {
    const sourceNames = new Set<string>();
    for (const s of p.sources || []) {
      sourceNames.add(s.sourceName);
    }
    const count = sourceNames.size;
    if (!bySourceCount[count]) {
      bySourceCount[count] = { products: 0, examples: [] };
    }
    bySourceCount[count].products++;
    if (bySourceCount[count].examples.length < 3) {
      bySourceCount[count].examples.push(p.name);
    }
  }

  return Object.entries(bySourceCount)
    .map(([count, data]) => ({
      sourceCount: parseInt(count),
      products: data.products,
      examples: data.examples,
    }))
    .sort((a, b) => b.sourceCount - a.sourceCount);
}

function calculateCategoryDistribution(products: Product[]): HealthReport['topCategories'] {
  const categoryCount: Record<string, number> = {};

  for (const p of products) {
    const categories = p.applicationCategory?.technical || [];
    for (const cat of categories) {
      categoryCount[cat] = (categoryCount[cat] || 0) + 1;
    }
  }

  const total = products.length;
  return Object.entries(categoryCount)
    .map(([category, count]) => ({
      category,
      products: count,
      percentage: Math.round((count / total) * 1000) / 10,
    }))
    .sort((a, b) => b.products - a.products)
    .slice(0, 25); // Top 25
}

function calculateQuality(products: Product[]): HealthReport['quality'] {
  let missingDescription = 0;
  let missingRepository = 0;
  let missingHomepage = 0;
  let missingLicense = 0;

  for (const p of products) {
    if (!p.description || p.description.length === 0) missingDescription++;
    if (!p.repository?.url) missingRepository++;
    if (!p.url) missingHomepage++;
    if (!(p as any).license) missingLicense++;
  }

  return {
    missingDescription,
    missingRepository,
    missingHomepage,
    missingLicense,
  };
}

function calculateVendorStatus(vendors: Vendor[]): HealthReport['vendorStatus'] {
  let curated = 0;
  let needsReview = 0;

  for (const v of vendors) {
    if (v.status === 'curated') curated++;
    else needsReview++;
  }

  return { curated, needsReview };
}

function calculateReferentialIntegrity(
  products: Product[],
  vendors: Vendor[],
  alternatives: Alternative[]
): HealthReport['referentialIntegrity'] {
  const validProductIds = new Set(products.map(p => p.identifier));
  const validVendorIds = new Set(vendors.map(v => v.identifier));

  // Products referencing non-existent vendors
  const invalidVendorRefs: string[] = [];
  for (const p of products) {
    if (p.manufacturer && !validVendorIds.has(p.manufacturer)) {
      invalidVendorRefs.push(`${p.identifier} -> ${p.manufacturer}`);
    }
  }

  // Vendors with no products
  const referencedVendors = new Set(products.map(p => p.manufacturer).filter(Boolean));
  const orphanVendorList = vendors
    .filter(v => !referencedVendors.has(v.identifier))
    .map(v => v.identifier);

  // Alternatives that don't exist as products
  let orphanAlternatives = 0;
  for (const alt of alternatives) {
    if (!validProductIds.has(alt.identifier)) {
      orphanAlternatives++;
    }
  }

  // Alternatives referencing non-existent products
  let brokenAlternativeRefs = 0;
  for (const alt of alternatives) {
    for (const ref of alt.alternativeFor || []) {
      if (!validProductIds.has(ref)) {
        brokenAlternativeRefs++;
      }
    }
  }

  return {
    productsWithInvalidVendor: invalidVendorRefs.length,
    orphanVendors: orphanVendorList.length,
    orphanAlternatives,
    brokenAlternativeRefs,
    examples: {
      invalidVendorRefs: invalidVendorRefs.slice(0, 10),
      orphanVendors: orphanVendorList.slice(0, 10),
    },
  };
}

function generateIssues(report: HealthReport): HealthReport['issues'] {
  const issues: HealthReport['issues'] = [];

  // Critical issues
  // (none currently)

  // Warnings
  if (report.summary.needsReview > 0) {
    issues.push({
      severity: 'warning',
      message: 'Uncategorized products need review',
      count: report.summary.needsReview,
      details: 'Run auto-categorization or manually categorize these products',
    });
  }

  if (report.unmapped.total > 50) {
    issues.push({
      severity: 'warning',
      message: 'Many unmapped source categories',
      count: report.unmapped.total,
      details: 'Add mappings to canonical-categories.json',
    });
  }

  if (report.referentialIntegrity.productsWithInvalidVendor > 0) {
    issues.push({
      severity: 'warning',
      message: 'Products reference non-existent vendors',
      count: report.referentialIntegrity.productsWithInvalidVendor,
      details: 'Product manufacturer field points to missing vendor IDs',
    });
  }

  if (report.referentialIntegrity.brokenAlternativeRefs > 0) {
    issues.push({
      severity: 'warning',
      message: 'Alternatives reference non-existent products',
      count: report.referentialIntegrity.brokenAlternativeRefs,
      details: 'alternativeFor field points to missing product IDs',
    });
  }

  // Info
  if (report.vendorStatus.needsReview > 0) {
    issues.push({
      severity: 'info',
      message: 'Vendors need review (auto-generated)',
      count: report.vendorStatus.needsReview,
    });
  }

  if (report.quality.missingDescription > 0) {
    issues.push({
      severity: 'info',
      message: 'Products missing descriptions',
      count: report.quality.missingDescription,
      details: 'Consider running enrichment scrapers',
    });
  }

  if (report.referentialIntegrity.orphanVendors > 0) {
    issues.push({
      severity: 'info',
      message: 'Vendors with no products',
      count: report.referentialIntegrity.orphanVendors,
      details: 'May be duplicates or legacy entries',
    });
  }

  return issues;
}

function renderMarkdown(report: HealthReport): string {
  const lines: string[] = [];

  // Header
  lines.push('# Catalog Health Report');
  lines.push('');
  lines.push(`**Generated:** ${new Date(report.generatedAt).toLocaleString()}`);
  lines.push('');

  // Executive Summary
  lines.push('## Summary');
  lines.push('');
  lines.push(`| Metric | Count | % |`);
  lines.push(`|--------|-------|---|`);
  lines.push(`| **Products** | ${report.summary.products.toLocaleString()} | - |`);
  lines.push(`| Open source | ${report.summary.openSource.toLocaleString()} | ${((report.summary.openSource / report.summary.products) * 100).toFixed(1)}% |`);
  lines.push(`| With repository | ${report.summary.withRepository.toLocaleString()} | ${((report.summary.withRepository / report.summary.products) * 100).toFixed(1)}% |`);
  lines.push(`| With description | ${report.summary.withDescription.toLocaleString()} | ${((report.summary.withDescription / report.summary.products) * 100).toFixed(1)}% |`);
  lines.push(`| Needs review | ${report.summary.needsReview.toLocaleString()} | ${((report.summary.needsReview / report.summary.products) * 100).toFixed(1)}% |`);
  lines.push(`| **Vendors** | ${report.summary.vendors.toLocaleString()} | - |`);
  lines.push(`| **Alternatives** | ${report.summary.alternatives.toLocaleString()} | - |`);
  lines.push(`| **Categories** | ${report.summary.categories.toLocaleString()} | - |`);
  lines.push('');

  // Issues
  lines.push('## Issues');
  lines.push('');

  const critical = report.issues.filter(i => i.severity === 'critical');
  const warnings = report.issues.filter(i => i.severity === 'warning');
  const info = report.issues.filter(i => i.severity === 'info');

  if (critical.length > 0) {
    lines.push('### 🔴 Critical');
    for (const issue of critical) {
      lines.push(`- **${issue.message}** (${issue.count})`);
      if (issue.details) lines.push(`  - ${issue.details}`);
    }
    lines.push('');
  }

  if (warnings.length > 0) {
    lines.push('### 🟡 Warning');
    for (const issue of warnings) {
      lines.push(`- **${issue.message}** (${issue.count})`);
      if (issue.details) lines.push(`  - ${issue.details}`);
    }
    lines.push('');
  }

  if (info.length > 0) {
    lines.push('### 🔵 Info');
    for (const issue of info) {
      lines.push(`- ${issue.message} (${issue.count})`);
      if (issue.details) lines.push(`  - ${issue.details}`);
    }
    lines.push('');
  }

  if (report.issues.length === 0) {
    lines.push('✅ No issues found');
    lines.push('');
  }

  // Sources
  lines.push('## Sources');
  lines.push('');
  lines.push('| Source | Products | % |');
  lines.push('|--------|----------|---|');
  for (const s of report.sources) {
    lines.push(`| ${s.name} | ${s.products.toLocaleString()} | ${s.percentage}% |`);
  }
  lines.push('');

  // Multi-source products
  lines.push('### Multi-Source Products (higher confidence)');
  lines.push('');
  lines.push('| Sources | Products | Examples |');
  lines.push('|---------|----------|----------|');
  for (const m of report.multiSourceProducts.filter(m => m.sourceCount > 1)) {
    lines.push(`| ${m.sourceCount} | ${m.products} | ${m.examples.join(', ')} |`);
  }
  lines.push('');

  // Categories
  lines.push('## Top Categories');
  lines.push('');
  lines.push('| Category | Products | % |');
  lines.push('|----------|----------|---|');
  for (const c of report.topCategories.slice(0, 20)) {
    lines.push(`| ${c.category} | ${c.products} | ${c.percentage}% |`);
  }
  lines.push('');

  // Data Quality
  lines.push('## Data Quality');
  lines.push('');
  lines.push('### Missing Fields');
  lines.push('');
  lines.push('| Field | Missing | % |');
  lines.push('|-------|---------|---|');
  const total = report.summary.products;
  lines.push(`| Description | ${report.quality.missingDescription} | ${((report.quality.missingDescription / total) * 100).toFixed(1)}% |`);
  lines.push(`| Repository | ${report.quality.missingRepository} | ${((report.quality.missingRepository / total) * 100).toFixed(1)}% |`);
  lines.push(`| Homepage | ${report.quality.missingHomepage} | ${((report.quality.missingHomepage / total) * 100).toFixed(1)}% |`);
  lines.push('');

  // Vendor Status
  lines.push('### Vendor Status');
  lines.push('');
  lines.push('| Status | Count | % |');
  lines.push('|--------|-------|---|');
  const vendorTotal = report.vendorStatus.curated + report.vendorStatus.needsReview;
  lines.push(`| Curated | ${report.vendorStatus.curated} | ${((report.vendorStatus.curated / vendorTotal) * 100).toFixed(1)}% |`);
  lines.push(`| Needs review | ${report.vendorStatus.needsReview} | ${((report.vendorStatus.needsReview / vendorTotal) * 100).toFixed(1)}% |`);
  lines.push('');

  // Referential Integrity
  lines.push('## Referential Integrity');
  lines.push('');
  lines.push('| Check | Issues |');
  lines.push('|-------|--------|');
  lines.push(`| Products with invalid vendor | ${report.referentialIntegrity.productsWithInvalidVendor} |`);
  lines.push(`| Orphan vendors (no products) | ${report.referentialIntegrity.orphanVendors} |`);
  lines.push(`| Orphan alternatives | ${report.referentialIntegrity.orphanAlternatives} |`);
  lines.push(`| Broken alternative refs | ${report.referentialIntegrity.brokenAlternativeRefs} |`);
  lines.push('');

  if (report.referentialIntegrity.productsWithInvalidVendor > 0) {
    lines.push('### Products with Invalid Vendor References');
    lines.push('');
    lines.push('Examples (product -> manufacturer):');
    for (const ref of report.referentialIntegrity.examples.invalidVendorRefs) {
      lines.push(`- \`${ref}\``);
    }
    if (report.referentialIntegrity.productsWithInvalidVendor > 10) {
      lines.push(`- ... and ${report.referentialIntegrity.productsWithInvalidVendor - 10} more`);
    }
    lines.push('');
  }

  if (report.referentialIntegrity.orphanVendors > 0) {
    lines.push('### Orphan Vendors');
    lines.push('');
    lines.push('Vendors with no products referencing them:');
    for (const v of report.referentialIntegrity.examples.orphanVendors) {
      lines.push(`- \`${v}\``);
    }
    if (report.referentialIntegrity.orphanVendors > 10) {
      lines.push(`- ... and ${report.referentialIntegrity.orphanVendors - 10} more`);
    }
    lines.push('');
  }

  // Unmapped Categories
  lines.push('## Unmapped Categories');
  lines.push('');
  lines.push(`Total: **${report.unmapped.total}** unmapped category names`);
  lines.push('');
  lines.push('### By Source');
  lines.push('');
  lines.push('| Source | Unmapped |');
  lines.push('|--------|----------|');
  for (const [source, count] of Object.entries(report.unmapped.bySource).sort((a, b) => b[1] - a[1])) {
    lines.push(`| ${source} | ${count} |`);
  }
  lines.push('');

  if (report.unmapped.highImpact.length > 0) {
    lines.push('### High Impact (>10 products)');
    lines.push('');
    lines.push('| Category | Source | Products |');
    lines.push('|----------|--------|----------|');
    for (const u of report.unmapped.highImpact) {
      lines.push(`| ${u.category} | ${u.source} | ${u.productCount} |`);
    }
    lines.push('');
  }

  // Recent Changes
  if (report.recentChanges) {
    lines.push('## Recent Changes (last build)');
    lines.push('');
    lines.push(`- **Build time:** ${new Date(report.recentChanges.timestamp).toLocaleString()}`);
    lines.push(`- **New products:** ${report.recentChanges.newProducts}`);
    lines.push(`- **Merged products:** ${report.recentChanges.mergedProducts}`);
    lines.push(`- **Stubs created:** ${report.recentChanges.stubsCreated}`);
    lines.push(`- **Vendors generated:** ${report.recentChanges.vendorsGenerated}`);
    lines.push('');
  }

  // Footer
  lines.push('---');
  lines.push('');
  lines.push('*Report generated by `npm run catalog:report`*');

  return lines.join('\n');
}

async function main() {
  console.log('Generating catalog health report...\n');

  // Load data
  const productsFile = loadJSON<ProductFile>(PRODUCTS_PATH);
  const vendorsFile = loadJSON<VendorFile>(VENDORS_PATH);
  const alternativesFile = loadJSON<AlternativeFile>(ALTERNATIVES_PATH);
  const unmappedFile = loadJSON<UnmappedFile>(UNMAPPED_PATH);
  const buildStats = loadJSON<BuildStats>(BUILD_STATS_PATH);
  const categoriesFile = loadJSON<{ hasDefinedTerm: any[] }>(CATEGORIES_PATH);

  if (!productsFile) {
    console.error('Error: Could not load products file');
    process.exit(1);
  }

  const products = productsFile.itemListElement;
  const vendors = vendorsFile?.itemListElement || [];
  const alternatives = alternativesFile?.itemListElement || [];

  console.log(`Loaded ${products.length} products, ${vendors.length} vendors, ${alternatives.length} alternatives`);

  // Build report
  const report: HealthReport = {
    generatedAt: new Date().toISOString(),
    summary: calculateStats(products),
    sources: calculateSourceDistribution(products),
    multiSourceProducts: calculateMultiSourceProducts(products),
    topCategories: calculateCategoryDistribution(products),
    quality: calculateQuality(products),
    vendorStatus: calculateVendorStatus(vendors),
    referentialIntegrity: calculateReferentialIntegrity(products, vendors, alternatives),
    issues: [],
    unmapped: {
      total: unmappedFile?.summary?.totalUnmapped || 0,
      bySource: unmappedFile?.summary?.bySource || {},
      highImpact: (unmappedFile?.unmapped || [])
        .filter(u => u.productCount > 10)
        .map(u => ({ category: u.category, source: u.source, productCount: u.productCount }))
        .slice(0, 20),
    },
    recentChanges: buildStats || undefined,
  };

  // Set counts from loaded data
  report.summary.vendors = vendors.length;
  report.summary.alternatives = alternatives.length;
  report.summary.categories = categoriesFile?.hasDefinedTerm?.length || 0;

  // Generate issues
  report.issues = generateIssues(report);

  // Ensure output directory exists
  if (!fs.existsSync(REPORTS_DIR)) {
    fs.mkdirSync(REPORTS_DIR, { recursive: true });
  }

  // Save JSON report
  const jsonPath = path.join(REPORTS_DIR, 'catalog-health.json');
  fs.writeFileSync(jsonPath, JSON.stringify(report, null, 2));
  console.log(`\nSaved JSON report: ${jsonPath}`);

  // Save Markdown report
  const markdown = renderMarkdown(report);
  const mdPath = path.join(REPORTS_DIR, 'catalog-health.md');
  fs.writeFileSync(mdPath, markdown);
  console.log(`Saved Markdown report: ${mdPath}`);

  // Print summary to console
  console.log('\n' + '='.repeat(60));
  console.log(' CATALOG HEALTH SUMMARY');
  console.log('='.repeat(60));
  console.log(`\n Products: ${report.summary.products.toLocaleString()}`);
  console.log(` - Open source: ${report.summary.openSource.toLocaleString()} (${((report.summary.openSource / report.summary.products) * 100).toFixed(1)}%)`);
  console.log(` - With repository: ${report.summary.withRepository.toLocaleString()} (${((report.summary.withRepository / report.summary.products) * 100).toFixed(1)}%)`);
  console.log(` - Needs review: ${report.summary.needsReview.toLocaleString()}`);
  console.log(`\n Vendors: ${report.summary.vendors.toLocaleString()}`);
  console.log(` Alternatives: ${report.summary.alternatives.toLocaleString()}`);
  console.log(` Categories: ${report.summary.categories.toLocaleString()}`);

  if (report.issues.length > 0) {
    console.log('\n Issues:');
    for (const issue of report.issues) {
      const icon = issue.severity === 'critical' ? '🔴' : issue.severity === 'warning' ? '🟡' : '🔵';
      console.log(`   ${icon} ${issue.message} (${issue.count})`);
    }
  }

  console.log('\n' + '='.repeat(60));
  console.log(` Full report: ${mdPath}`);
  console.log('='.repeat(60) + '\n');
}

main().catch(console.error);
