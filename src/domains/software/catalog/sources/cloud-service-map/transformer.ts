/**
 * Cloud Service Map Transformer
 */

import { CloudServiceMapProduct, CloudServiceMapAlternative } from './types';
import { CatalogProduct, CatalogAlternative, CatalogVendor } from '../../types';
import { TODAY, generateVendorName } from '../../helpers';

export interface TransformDependencies {
  mapProductId: (id: string) => string;
}

export function transformProduct(
  product: CloudServiceMapProduct,
  deps: TransformDependencies
): CatalogProduct {
  // Vendor is derived from platforms (aws, azure, gcp)
  const vendorId = product.platforms[0] || 'unknown';

  // Get source info for description attribution
  const sourceInfo = product.sources[0];

  const catalogProduct: CatalogProduct = {
    '@type': 'SoftwareApplication',
    identifier: deps.mapProductId(product.id),
    name: product.name,
    description: product.description,
    descriptionSource: {
      sourceName: 'cloud-service-map',
      sourceUrl: sourceInfo?.sourceUrl,
      license: 'public-docs',
      fetchedAt: sourceInfo?.fetchedAt,
    },
    url: product.homepage,
    manufacturer: vendorId,
    isOpenSource: false, // Cloud services are not open source
    selfHostable: false, // Cloud services run on provider infrastructure
    // Cloud services from major providers are production-ready
    maturity: {
      level: 3,
      source: {
        name: 'cloud-provider',
        level: 'GA',
      },
    },
    dateModified: TODAY,
  };

  // Copy full applicationCategory from normalized data
  if (product.applicationCategory) {
    catalogProduct.applicationCategory = product.applicationCategory;
  } else if (product.categories && product.categories.length > 0) {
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

  return catalogProduct;
}

export function transformAlternative(
  alt: CloudServiceMapAlternative,
  deps: TransformDependencies
): CatalogAlternative {
  return {
    identifier: deps.mapProductId(alt.id),
    isSimilarTo: alt.isSimilarTo.map(deps.mapProductId),
    sources: [{
      sourceName: alt.source.sourceName,
      sourceUrl: alt.source.sourceUrl,
      fetchedAt: alt.source.fetchedAt,
    }],
    dateModified: TODAY,
  };
}

export function generateVendor(product: CloudServiceMapProduct): CatalogVendor {
  const vendorId = product.platforms[0] || 'unknown';

  // Map cloud provider IDs to known countries
  const providerCountries: Record<string, string> = {
    'aws': 'US',
    'azure': 'US',
    'gcp': 'US',
  };

  return {
    '@type': 'Organization',
    identifier: vendorId,
    name: generateVendorName(vendorId),
    addressCountry: providerCountries[vendorId] || 'XX',
    url: product.homepage || '',
    _needs_review: true,
    dateModified: TODAY,
  };
}
