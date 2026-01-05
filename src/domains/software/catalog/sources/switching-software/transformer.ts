/**
 * Switching.software Transformer
 */

import { SwitchingProduct, SwitchingAlternative } from './types';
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
  product: SwitchingProduct,
  deps: TransformDependencies
): CatalogProduct {
  const vendorId = extractVendorId(product.homepage || '');
  const openSource = isOpenSource(product.tags);
  const selfHosted = product.tags?.includes('self-hosted') || false;

  const sourceInfo = product.sources[0];

  const catalogProduct: CatalogProduct = {
    '@type': 'SoftwareApplication',
    identifier: deps.mapProductId(product.id),
    name: product.name,
    description: product.description,
    descriptionSource: {
      sourceName: 'switching.software',
      sourceUrl: sourceInfo?.sourceUrl,
      license: 'CC-BY-SA-4.0',
      fetchedAt: sourceInfo?.fetchedAt,
    },
    url: product.homepage,
    manufacturer: vendorId,
    isOpenSource: openSource,
    selfHostable: selfHosted || undefined,
    dateModified: TODAY,
  };

  // Copy applicationCategory
  if (product.applicationCategory) {
    catalogProduct.applicationCategory = product.applicationCategory;
  } else if (product.categories && product.categories.length > 0) {
    catalogProduct.applicationCategory = {
      technical: product.categories.map(deps.mapCategory),
    };
    // Add platforms if available
    if (product.platforms && product.platforms.length > 0) {
      catalogProduct.applicationCategory.platforms = product.platforms;
    }
  }

  // Add sources
  catalogProduct.sources = product.sources.map(s => ({
    sourceName: s.sourceName,
    sourceUrl: s.sourceUrl,
    rawId: s.rawId,
    fetchedAt: s.fetchedAt,
  }));

  // For open source products, add repository if homepage is GitHub/GitLab
  if (openSource && product.homepage) {
    const url = product.homepage.toLowerCase();
    if (url.includes('github.com') || url.includes('gitlab.com') || url.includes('codeberg.org')) {
      catalogProduct.repository = { url: product.homepage };
    }
  }

  return catalogProduct;
}

export function transformAlternative(
  alt: SwitchingAlternative,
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
  alt: SwitchingAlternative,
  deps: TransformDependencies
): CatalogProduct {
  const mappedId = deps.mapProductId(alt.id);
  return {
    '@type': 'SoftwareApplication',
    identifier: mappedId,
    name: alt.name,
    description: 'Proprietary software. See alternatives for privacy-respecting options.',
    descriptionSource: {
      sourceName: 'generated',
      license: 'none',
    },
    manufacturer: 'unknown',
    isOpenSource: false,
    dateModified: TODAY,
    sources: [{
      sourceName: 'switching-software-alternatives',
      sourceUrl: alt.source.sourceUrl,
      fetchedAt: alt.source.fetchedAt,
    }],
  };
}

export function generateVendor(product: SwitchingProduct): CatalogVendor {
  const vendorId = extractVendorId(product.homepage || '');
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
