/**
 * Catalog Build
 *
 * Main orchestration for building the software catalog.
 * Uses extracted source modules, enrichments, and vendors.
 *
 * Target: <300 lines
 */

import { loadCanonicalLookup } from '../lib/canonical-lookup';
import { CategoryResolver } from '../lib/category-resolver';

import * as sources from './sources';
import * as enrichments from './enrichments';
import * as vendors from './vendors';
import * as output from './output';
import { CatalogProduct, CatalogVendor, CatalogAlternative } from './types';
import { TODAY, mergeApplicationCategory } from './helpers';

// === INITIALIZATION ===

const canonicalLookup = loadCanonicalLookup();
const categoryResolver = new CategoryResolver();

function mapProductId(id: string): string {
  return canonicalLookup.resolve(id);
}

function mapCategory(category: string): string {
  const resolved = categoryResolver.resolve([category]);
  return resolved.technical?.[0] || category;
}

function mapCategoryId(id: string): string | null {
  const resolved = categoryResolver.resolve([id]);
  return resolved.technical?.[0] || null;
}

// === MAIN BUILD ===

export function build(): void {
  console.log('Building software catalog...\n');
  console.log(`Date: ${TODAY}`);
  console.log(`Canonical registry: ${canonicalLookup.getStats().products} products, ${canonicalLookup.getStats().aliases} aliases\n`);

  // === 1. LOAD EXISTING DATA ===
  console.log('Loading existing catalog data...');
  const existingProducts = output.loadProducts();
  const existingVendors = output.loadVendors();
  const existingAlternatives = output.loadAlternatives();
  console.log(`  - Existing products: ${existingProducts.length}`);
  console.log(`  - Existing vendors: ${existingVendors.length}`);
  console.log(`  - Existing alternatives: ${existingAlternatives.length}`);

  // === 2. LOAD SOURCE DATA ===
  console.log('\nLoading source data...');
  const euroStackData = sources.euroStack.load();
  const cncfData = sources.cncfLandscape.load();
  const sillData = sources.sillFrance.load();
  const openAltData = sources.openAlternative.load();
  const switchingData = sources.switchingSoftware.load();
  const cloudServiceMapData = sources.cloudServiceMap.load();

  // === 3. BUILD PRODUCT MAP ===
  console.log('\nBuilding product catalog...');
  const productMap = new Map<string, CatalogProduct>();
  const alternativesList: CatalogAlternative[] = [];

  // Shared transform dependencies
  const deps: sources.euroStack.TransformDependencies = { mapProductId, mapCategory, mapCategoryId };

  // 3.1 Add existing products (take precedence)
  for (const product of existingProducts) {
    const canonicalId = mapProductId(product.identifier);
    product.identifier = canonicalId;
    productMap.set(canonicalId, product);
  }
  console.log(`  - From existing: ${productMap.size}`);

  // 3.2 Add Euro-stack products
  let addedEuroStack = 0;
  for (const euroProduct of euroStackData.products) {
    const product = sources.euroStack.transformProduct(euroProduct, deps);
    if (!productMap.has(product.identifier)) {
      productMap.set(product.identifier, product);
      addedEuroStack++;
    }
  }
  console.log(`  - Added from euro-stack: ${addedEuroStack}`);

  // Add Euro-stack alternatives
  for (const euroAlt of euroStackData.alternatives) {
    const alt = sources.euroStack.transformAlternative(euroAlt, deps);
    alternativesList.push(alt);
  }

  // 3.3 Add CNCF products (merge categories if exists)
  let addedCNCF = 0;
  for (const cncfProduct of cncfData.products) {
    const product = sources.cncfLandscape.transformProduct(cncfProduct, deps);
    const existing = productMap.get(product.identifier);
    if (!existing) {
      productMap.set(product.identifier, product);
      addedCNCF++;
    } else {
      // Merge CNCF data into existing product
      if (product.applicationCategory) {
        existing.applicationCategory = mergeApplicationCategory(
          existing.applicationCategory,
          product.applicationCategory as { [key: string]: string[] }
        );
      }
      if (product.maturity && !existing.maturity) {
        existing.maturity = product.maturity;
      }
      if (product.targetAudience && !existing.targetAudience) {
        existing.targetAudience = product.targetAudience;
      }
      if (product.links && product.links.length > 0) {
        existing.links = existing.links || [];
        existing.links.push(...product.links);
      }
    }
  }
  console.log(`  - Added from CNCF: ${addedCNCF}`);

  // 3.4 Add SILL France products
  let addedSILL = 0;
  const sillDeps: sources.sillFrance.TransformDependencies = { mapProductId };
  for (const sillProduct of sillData.products) {
    const product = sources.sillFrance.transformProduct(sillProduct, sillDeps);
    if (!productMap.has(product.identifier)) {
      productMap.set(product.identifier, product);
      addedSILL++;
    }
  }
  console.log(`  - Added from SILL France: ${addedSILL}`);

  // Add SILL alternatives
  for (const sillAlt of sillData.alternatives) {
    const alt = sources.sillFrance.transformAlternative(sillAlt, sillDeps);
    alternativesList.push(alt);
  }

  // 3.5 Add OpenAlternative products
  let addedOpenAlt = 0;
  const openAltDeps: sources.openAlternative.TransformDependencies = { mapProductId, mapCategory };
  for (const openAltProduct of openAltData.products) {
    const product = sources.openAlternative.transformProduct(openAltProduct, openAltDeps);
    if (!productMap.has(product.identifier)) {
      productMap.set(product.identifier, product);
      addedOpenAlt++;
    }
  }
  console.log(`  - Added from OpenAlternative: ${addedOpenAlt}`);

  // Add OpenAlternative alternatives
  for (const openAltAlt of openAltData.alternatives) {
    const alt = sources.openAlternative.transformAlternative(openAltAlt, openAltDeps);
    alternativesList.push(alt);
  }

  // 3.6 Add Switching.software products
  let addedSwitching = 0;
  const switchingDeps: sources.switchingSoftware.TransformDependencies = { mapProductId, mapCategory };
  for (const switchingProduct of switchingData.products) {
    const product = sources.switchingSoftware.transformProduct(switchingProduct, switchingDeps);
    if (!productMap.has(product.identifier)) {
      productMap.set(product.identifier, product);
      addedSwitching++;
    }
  }
  console.log(`  - Added from switching.software: ${addedSwitching}`);

  // Add switching alternatives
  for (const switchingAlt of switchingData.alternatives) {
    const alt = sources.switchingSoftware.transformAlternative(switchingAlt, switchingDeps);
    // Create stub products for proprietary alternatives if needed
    if (!productMap.has(alt.identifier)) {
      const stubProduct = sources.switchingSoftware.createProprietaryStub(switchingAlt, switchingDeps);
      productMap.set(stubProduct.identifier, stubProduct);
    }
    alternativesList.push(alt);
  }

  // 3.7 Add Cloud Service Map products
  let addedCloudMap = 0;
  const cloudMapDeps: sources.cloudServiceMap.TransformDependencies = { mapProductId };
  for (const cloudProduct of cloudServiceMapData.products) {
    const product = sources.cloudServiceMap.transformProduct(cloudProduct, cloudMapDeps);
    if (!productMap.has(product.identifier)) {
      productMap.set(product.identifier, product);
      addedCloudMap++;
    }
  }
  console.log(`  - Added from Cloud Service Map: ${addedCloudMap}`);

  // Add Cloud Service Map alternatives
  for (const cloudAlt of cloudServiceMapData.alternatives) {
    const alt = sources.cloudServiceMap.transformAlternative(cloudAlt, cloudMapDeps);
    alternativesList.push(alt);
  }

  console.log(`  Total products: ${productMap.size}`);
  console.log(`  Total alternatives: ${alternativesList.length}`);

  // === 4. APPLY ENRICHMENTS ===
  const enrichmentData = enrichments.loadAll();
  enrichments.applyToProducts(productMap, enrichmentData);

  // === 5. BUILD VENDOR MAP ===
  console.log('\nBuilding vendor catalog...');
  const { vendorMap, curatedCount, needsReviewCount } = vendors.initializeVendorMap(existingVendors);
  console.log(`  - Curated vendors: ${curatedCount}`);
  console.log(`  - Needs review: ${needsReviewCount}`);

  // Generate vendors from each source's products
  let generatedVendors = 0;
  for (const euroProduct of euroStackData.products) {
    const vendor = sources.euroStack.generateVendor(euroProduct);
    if (vendors.addOrUpdateVendor(vendorMap, vendor, true) === 'added') {
      generatedVendors++;
    }
  }

  for (const switchingProduct of switchingData.products) {
    if (switchingProduct.homepage) {
      const vendor = sources.switchingSoftware.generateVendor(switchingProduct);
      if (vendors.addOrUpdateVendor(vendorMap, vendor) === 'added') {
        generatedVendors++;
      }
    }
  }

  // Generate cloud provider vendors
  for (const platform of ['aws', 'azure', 'gcp']) {
    const vendor = vendors.generateCloudProvider(platform);
    if (vendor && vendors.addOrUpdateVendor(vendorMap, vendor) === 'added') {
      generatedVendors++;
    }
  }

  console.log(`  - Generated new vendors: ${generatedVendors}`);

  // Generate vendors from Wikidata enrichments
  const wikidataVendorCount = enrichments.generateVendorsFromWikidata(
    enrichmentData.wikidataEnrichments,
    vendorMap
  );
  console.log(`  - From Wikidata: ${wikidataVendorCount}`);

  // Apply vendor enrichments
  enrichments.applyToVendors(vendorMap);

  console.log(`  Total vendors: ${vendorMap.size}`);

  // === 6. WRITE OUTPUT ===
  console.log('\nWriting catalog files...');
  output.ensureCatalogDir();

  const finalProducts = Array.from(productMap.values())
    .sort((a, b) => a.identifier.localeCompare(b.identifier));

  const finalVendors = vendors.sortVendors(Array.from(vendorMap.values()));

  const finalAlternatives = alternativesList
    .sort((a, b) => a.identifier.localeCompare(b.identifier));

  output.writeProducts(finalProducts);
  output.writeVendors(finalVendors);
  output.writeAlternatives(finalAlternatives);

  // === 7. SUMMARY ===
  console.log('\n--- Summary ---');
  console.log(`Products: ${finalProducts.length}`);
  console.log(`  - Open source: ${finalProducts.filter(p => p.isOpenSource).length}`);
  console.log(`  - With repository: ${finalProducts.filter(p => p.repository).length}`);
  console.log(`Vendors: ${finalVendors.length}`);
  console.log(`  - Curated: ${finalVendors.filter(v => !v._needs_review).length}`);
  console.log(`  - Needs review: ${finalVendors.filter(v => v._needs_review).length}`);
  console.log(`Alternatives: ${finalAlternatives.length}`);
  console.log('\nDone!');
}

// Run if called directly
if (require.main === module) {
  build();
}
