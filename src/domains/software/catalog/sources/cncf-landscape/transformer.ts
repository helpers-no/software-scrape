/**
 * CNCF Landscape Transformer
 *
 * Transform CNCF Landscape data to catalog format.
 */

import { CNCFProduct } from './types';
import { CatalogProduct, CatalogVendor } from '../../types';
import {
  TODAY,
  extractVendorId,
  extractCountry,
  generateVendorName,
  generateVendorWebsite,
  mapCNCFMaturity,
  normalizeTargetAudience,
} from '../../helpers';

/**
 * Dependencies for transformations that require external lookups
 */
export interface TransformDependencies {
  /** Map product ID to canonical ID */
  mapProductId: (id: string) => string;
}

/**
 * Transform CNCF Landscape product to catalog product
 */
export function transformProduct(
  product: CNCFProduct,
  deps: TransformDependencies
): CatalogProduct {
  const vendorId = product.homepage ? extractVendorId(product.homepage) : 'cncf';
  const isOpenSourceTag = product.tags.includes('open-source');
  const hasRepo = !!product.repository;

  // Get source info for description attribution
  const sourceInfo = product.sources[0];

  const catalogProduct: CatalogProduct = {
    '@type': 'SoftwareApplication',
    identifier: deps.mapProductId(product.id),
    name: product.name,
    description: product.description,
    descriptionSource: {
      sourceName: 'cncf-landscape',
      sourceUrl: sourceInfo?.sourceUrl,
      license: 'CC-BY-4.0',
      fetchedAt: sourceInfo?.fetchedAt,
    },
    url: product.homepage,
    manufacturer: vendorId,
    isOpenSource: isOpenSourceTag || hasRepo,
    dateModified: TODAY,
  };

  // Copy full applicationCategory from normalized data (all taxonomies)
  if (product.applicationCategory) {
    catalogProduct.applicationCategory = product.applicationCategory;
  } else if (product.categories && product.categories.length > 0) {
    // Fallback for legacy format
    catalogProduct.applicationCategory = {
      technical: product.categories.filter(c => c !== '_skip'),
    };
  }

  // Add sources
  catalogProduct.sources = product.sources.map(s => ({
    sourceName: s.sourceName,
    sourceUrl: s.sourceUrl,
    fetchedAt: s.fetchedAt,
  }));

  // Add repository if available
  if (product.repository) {
    catalogProduct.repository = { url: product.repository };
  }

  // Map CNCF maturity to general maturity field
  if (product.maturity) {
    const mapped = mapCNCFMaturity(product.maturity);
    if (mapped) {
      catalogProduct.maturity = {
        level: mapped.level,
        source: {
          name: 'cncf',
          level: mapped.sourceLevel,
          date: mapped.date,
        },
      };
    }
  }

  // Extract and normalize personas to targetAudience
  if (product.summary) {
    if (product.summary.personas && product.summary.personas.length > 0) {
      const normalized = normalizeTargetAudience(product.summary.personas);
      if (normalized.length > 0) {
        catalogProduct.targetAudience = normalized;
      }
    }
    // Move tags to general tags array
    if (product.summary.tags && product.summary.tags.length > 0) {
      catalogProduct.tags = product.summary.tags;
    }
    // Move introUrl to links array (only if it's a valid URL)
    if (product.summary.introUrl && product.summary.introUrl.startsWith('http')) {
      catalogProduct.links = catalogProduct.links || [];
      catalogProduct.links.push({ type: 'video', url: product.summary.introUrl });
    }
  }

  // Move cncfLinks to general links array
  if (product.links) {
    catalogProduct.links = catalogProduct.links || [];
    if (product.links.blog) {
      catalogProduct.links.push({ type: 'blog', url: product.links.blog });
    }
    if (product.links.slack) {
      catalogProduct.links.push({ type: 'chat', url: product.links.slack });
    }
    if (product.links.devStats) {
      catalogProduct.links.push({ type: 'statistics', url: product.links.devStats });
    }
  }

  return catalogProduct;
}

/**
 * Generate vendor from CNCF product
 */
export function generateVendor(product: CNCFProduct): CatalogVendor {
  const vendorId = product.homepage ? extractVendorId(product.homepage) : 'cncf';
  const countryCode = extractCountry(product.tags, product.homepage);

  return {
    '@type': 'Organization',
    identifier: vendorId,
    name: generateVendorName(vendorId),
    addressCountry: countryCode,
    url: generateVendorWebsite(vendorId, product.homepage || ''),
    _needs_review: true,
    dateModified: TODAY,
  };
}
