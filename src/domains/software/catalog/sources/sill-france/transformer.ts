/**
 * SILL France Transformer
 */

import { SILLProduct, SILLAlternative } from './types';
import { CatalogProduct, CatalogAlternative, CatalogVendor } from '../../types';
import {
  TODAY,
  extractVendorId,
  extractCountry,
  generateVendorName,
  generateVendorWebsite,
  mergeApplicationCategory,
} from '../../helpers';

export interface TransformDependencies {
  mapProductId: (id: string) => string;
}

export function transformProduct(
  product: SILLProduct,
  deps: TransformDependencies
): CatalogProduct {
  const vendorId = product.homepage ? extractVendorId(product.homepage) : deps.mapProductId(product.id);

  const sourceInfo = product.sources[0];

  const catalogProduct: CatalogProduct = {
    '@type': 'SoftwareApplication',
    identifier: deps.mapProductId(product.id),
    name: product.name,
    description: product.description || 'Open-source software recommended by the French government.',
    descriptionSource: {
      sourceName: 'sill-france',
      sourceUrl: sourceInfo?.sourceUrl,
      license: 'Etalab-2.0',
      fetchedAt: sourceInfo?.fetchedAt,
    },
    url: product.homepage,
    manufacturer: vendorId,
    isOpenSource: true, // All SILL products are open source
    selfHostable: product.tags?.includes('self-hosted') || undefined,
    dateModified: TODAY,
    sources: [{
      sourceName: 'sill-france',
      sourceUrl: sourceInfo?.sourceUrl || 'https://code.gouv.fr/sill/',
      fetchedAt: sourceInfo?.fetchedAt,
    }],
  };

  // Copy applicationCategory
  if (product.applicationCategory) {
    catalogProduct.applicationCategory = product.applicationCategory;
  }

  // Add repository if available
  if (product.repository) {
    catalogProduct.repository = { url: product.repository };
  }

  // Add tags (excluding generic ones)
  if (product.tags?.length) {
    catalogProduct.tags = product.tags.filter(t => t !== 'open-source' && t !== 'self-hosted');
  }

  return catalogProduct;
}

export function transformAlternative(
  alt: SILLAlternative,
  deps: TransformDependencies
): CatalogAlternative {
  return {
    identifier: deps.mapProductId(alt.id),
    isSimilarTo: alt.solutions.map(deps.mapProductId),
    sources: [{
      sourceName: alt.source.sourceName,
      sourceUrl: alt.source.sourceUrl,
      fetchedAt: alt.source.fetchedAt,
    }],
    dateModified: TODAY,
  };
}

export function generateVendor(product: SILLProduct): CatalogVendor {
  const vendorId = product.homepage ? extractVendorId(product.homepage) : 'unknown';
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
