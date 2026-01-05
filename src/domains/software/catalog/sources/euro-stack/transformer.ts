/**
 * Euro-Stack Transformer
 *
 * Transform euro-stack data to catalog format.
 */

import { EuroStackProduct, EuroStackAlternative, EuroStackCategory } from './types';
import { CatalogProduct, CatalogVendor, CatalogAlternative, CatalogCategory } from '../../types';
import {
  TODAY,
  extractVendorId,
  extractCountry,
  isOpenSource,
  generateVendorName,
  generateVendorWebsite,
} from '../../helpers';

/**
 * Dependencies for transformations that require external lookups
 */
export interface TransformDependencies {
  /** Map product ID to canonical ID */
  mapProductId: (id: string) => string;
  /** Map category to canonical taxonomy */
  mapCategory: (category: string) => string;
  /** Map category ID, returns null if should be skipped */
  mapCategoryId: (id: string) => string | null;
}

/**
 * Transform euro-stack product to catalog product
 */
export function transformProduct(
  euroProduct: EuroStackProduct,
  deps: TransformDependencies
): CatalogProduct {
  const vendorId = extractVendorId(euroProduct.homepage);
  const openSource = isOpenSource(euroProduct.tags);

  // Get source info for description attribution
  const sourceInfo = euroProduct.sources[0];

  const product: CatalogProduct = {
    '@type': 'SoftwareApplication',
    identifier: deps.mapProductId(euroProduct.id),
    name: euroProduct.name,
    description: euroProduct.description,
    descriptionSource: {
      sourceName: 'euro-stack',
      sourceUrl: sourceInfo?.sourceUrl,
      license: 'verify', // euro-stack license needs verification
      fetchedAt: sourceInfo?.fetchedAt,
    },
    url: euroProduct.homepage,
    manufacturer: vendorId,
    isOpenSource: openSource,
    dateModified: TODAY,
  };

  // Copy full applicationCategory from normalized data (all taxonomies)
  if (euroProduct.applicationCategory) {
    product.applicationCategory = euroProduct.applicationCategory;
  } else if (euroProduct.categories && euroProduct.categories.length > 0) {
    // Fallback for legacy format
    product.applicationCategory = {
      technical: euroProduct.categories.map(deps.mapCategory),
    };
  }

  // Add sources
  product.sources = euroProduct.sources.map(s => ({
    sourceName: s.sourceName,
    sourceUrl: s.sourceUrl,
    rawId: s.rawId,
    fetchedAt: s.fetchedAt,
  }));

  // For open source products, add repository
  if (openSource) {
    if (euroProduct.homepage) {
      const url = euroProduct.homepage.toLowerCase();
      if (url.includes('github.com') || url.includes('gitlab.com')) {
        product.repository = { url: euroProduct.homepage };
      } else {
        // Placeholder - needs manual lookup
        product.repository = { url: 'https://github.com/NEEDS_REPOSITORY_URL' };
      }
    } else {
      product.repository = { url: 'https://github.com/NEEDS_REPOSITORY_URL' };
    }
  }

  return product;
}

/**
 * Generate vendor from product
 */
export function generateVendor(product: EuroStackProduct): CatalogVendor {
  const vendorId = extractVendorId(product.homepage);
  // Pass homepage to extract country from TLD if not found in tags
  const countryCode = extractCountry(product.tags, product.homepage);

  return {
    '@type': 'Organization',
    identifier: vendorId,
    name: generateVendorName(vendorId),
    addressCountry: countryCode,
    url: generateVendorWebsite(vendorId, product.homepage),
    _needs_review: true,
    dateModified: TODAY,
  };
}

/**
 * Transform euro-stack alternative to catalog alternative
 * Note: euro-stack format has non-EU product with EU solutions
 * We need to invert this to: non-EU product → has alternatives [EU products]
 */
export function transformAlternative(
  euroAlt: EuroStackAlternative,
  deps: TransformDependencies
): CatalogAlternative {
  return {
    identifier: deps.mapProductId(euroAlt.id),
    isSimilarTo: euroAlt.solutions.map(deps.mapProductId),
    sources: [{
      sourceName: euroAlt.source.sourceName,
      sourceUrl: euroAlt.source.sourceUrl,
      fetchedAt: euroAlt.source.fetchedAt,
    }],
    dateModified: TODAY,
  };
}

/**
 * Create stub product for non-EU products from alternatives
 */
export function createNonEuProduct(
  euroAlt: EuroStackAlternative,
  deps: TransformDependencies
): CatalogProduct {
  const mappedId = deps.mapProductId(euroAlt.id);
  return {
    '@type': 'SoftwareApplication',
    identifier: mappedId,
    name: euroAlt.name,
    description: `Non-EU product. See alternatives for European options.`,
    descriptionSource: {
      sourceName: 'generated',
      license: 'none', // Auto-generated description, no copyright
    },
    manufacturer: 'unknown', // Placeholder - needs enrichment from Wikidata
    isOpenSource: false,
    dateModified: TODAY,
    sources: [{
      sourceName: 'euro-stack-alternatives',
      sourceUrl: euroAlt.source.sourceUrl,
      fetchedAt: euroAlt.source.fetchedAt,
    }],
  };
}

/**
 * Transform euro-stack category to catalog category
 */
export function transformCategory(
  euroCat: EuroStackCategory,
  deps: TransformDependencies
): CatalogCategory | null {
  const mappedId = deps.mapCategoryId(euroCat.id);
  if (!mappedId) return null; // Skip this category

  return {
    '@type': 'DefinedTerm',
    termCode: mappedId,
    name: euroCat.name,
    description: euroCat.description,
    dateModified: TODAY,
  };
}
