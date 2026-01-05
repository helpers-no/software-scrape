/**
 * OpenAlternative Transformer
 */

import { OpenAlternativeProduct, OpenAlternativeAlternative } from './types';
import { CatalogProduct, CatalogAlternative, CatalogVendor } from '../../types';
import {
  TODAY,
  extractVendorId,
  extractCountry,
  isOpenSource,
  generateVendorName,
  generateVendorWebsite,
} from '../../helpers';

export interface TransformDependencies {
  mapProductId: (id: string) => string;
  mapCategory: (category: string) => string;
}

export function transformProduct(
  product: OpenAlternativeProduct,
  deps: TransformDependencies
): CatalogProduct {
  const vendorId = product.homepage ? extractVendorId(product.homepage) : 'unknown';
  const openSource = isOpenSource(product.tags);

  const sourceInfo = product.sources[0];

  const catalogProduct: CatalogProduct = {
    '@type': 'SoftwareApplication',
    identifier: deps.mapProductId(product.id),
    name: product.name,
    description: product.description,
    descriptionSource: {
      sourceName: 'openalternative',
      sourceUrl: sourceInfo?.sourceUrl,
      license: 'verify',
      fetchedAt: sourceInfo?.fetchedAt,
    },
    url: product.homepage,
    manufacturer: vendorId,
    isOpenSource: openSource,
    dateModified: TODAY,
  };

  // Copy applicationCategory
  if (product.applicationCategory) {
    catalogProduct.applicationCategory = product.applicationCategory;
  } else if (product.categories && product.categories.length > 0) {
    catalogProduct.applicationCategory = {
      technical: product.categories.map(deps.mapCategory),
    };
  }

  // Add sources
  catalogProduct.sources = product.sources.map(s => ({
    sourceName: s.sourceName,
    sourceUrl: s.sourceUrl,
    rawId: s.rawId,
    fetchedAt: s.fetchedAt,
  }));

  // Add repository if available or infer from homepage
  if (product.repository) {
    catalogProduct.repository = { url: product.repository };
  } else if (openSource && product.homepage) {
    const url = product.homepage.toLowerCase();
    if (url.includes('github.com') || url.includes('gitlab.com')) {
      catalogProduct.repository = { url: product.homepage };
    }
  }

  return catalogProduct;
}

export function transformAlternative(
  alt: OpenAlternativeAlternative,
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

export function createProprietaryStub(
  alt: OpenAlternativeAlternative,
  deps: TransformDependencies
): CatalogProduct {
  const mappedId = deps.mapProductId(alt.id);
  return {
    '@type': 'SoftwareApplication',
    identifier: mappedId,
    name: alt.name,
    description: 'Proprietary software. See alternatives for open-source options.',
    descriptionSource: {
      sourceName: 'generated',
      license: 'none',
    },
    manufacturer: 'unknown',
    isOpenSource: false,
    dateModified: TODAY,
    sources: [{
      sourceName: 'openalternative-alternatives',
      sourceUrl: alt.source.sourceUrl,
      fetchedAt: alt.source.fetchedAt,
    }],
  };
}

export function generateVendor(product: OpenAlternativeProduct): CatalogVendor {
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
