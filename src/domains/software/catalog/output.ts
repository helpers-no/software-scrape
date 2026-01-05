/**
 * Catalog Output
 *
 * Write catalog files to the catalog directory.
 */

import * as fs from 'fs';
import * as path from 'path';
import { CatalogProduct, CatalogVendor, CatalogAlternative, CatalogCategory } from './types';
import { sanitizeObject } from '../../../lib';

const CATALOG_DIR = path.join(__dirname, '../../../../catalog');

/**
 * Ensure catalog directory exists
 */
export function ensureCatalogDir(): void {
  if (!fs.existsSync(CATALOG_DIR)) {
    fs.mkdirSync(CATALOG_DIR, { recursive: true });
  }
}

/**
 * Write products to catalog file
 */
export function writeProducts(products: CatalogProduct[]): void {
  const outputPath = path.join(CATALOG_DIR, 'software-products.json');
  const output = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: 'Software Products',
    description: 'Catalog of open source and privacy-focused software products',
    numberOfItems: products.length,
    itemListElement: products,
  };
  fs.writeFileSync(outputPath, JSON.stringify(sanitizeObject(output), null, 2));
  console.log(`  ✓ software-products.json: ${products.length} products`);
}

/**
 * Write vendors to catalog file
 */
export function writeVendors(vendors: CatalogVendor[]): void {
  const outputPath = path.join(CATALOG_DIR, 'software-vendors.json');
  const output = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: 'Software Vendors',
    description: 'Companies and organizations that create software products',
    numberOfItems: vendors.length,
    itemListElement: vendors,
  };
  fs.writeFileSync(outputPath, JSON.stringify(sanitizeObject(output), null, 2));
  console.log(`  ✓ software-vendors.json: ${vendors.length} vendors`);
}

/**
 * Write alternatives to catalog file
 */
export function writeAlternatives(alternatives: CatalogAlternative[]): void {
  const outputPath = path.join(CATALOG_DIR, 'software-alternatives.json');
  const output = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: 'Software Alternatives',
    description: 'Relationships between software products and their alternatives',
    numberOfItems: alternatives.length,
    itemListElement: alternatives,
  };
  fs.writeFileSync(outputPath, JSON.stringify(sanitizeObject(output), null, 2));
  console.log(`  ✓ software-alternatives.json: ${alternatives.length} alternatives`);
}

/**
 * Write categories to taxonomy file
 */
export function writeCategories(categories: CatalogCategory[], taxonomyName: string = 'technical'): void {
  const outputPath = path.join(CATALOG_DIR, `software-taxonomy-${taxonomyName}.json`);
  const output = {
    '@context': 'https://schema.org',
    '@type': 'DefinedTermSet',
    name: `Software Taxonomy: ${taxonomyName.charAt(0).toUpperCase() + taxonomyName.slice(1)}`,
    description: `${taxonomyName.charAt(0).toUpperCase() + taxonomyName.slice(1)} categories for software products`,
    hasDefinedTerm: categories,
  };
  fs.writeFileSync(outputPath, JSON.stringify(sanitizeObject(output), null, 2));
  console.log(`  ✓ software-taxonomy-${taxonomyName}.json: ${categories.length} categories`);
}

/**
 * Load existing products from catalog
 */
export function loadProducts(): CatalogProduct[] {
  const filePath = path.join(CATALOG_DIR, 'software-products.json');
  if (!fs.existsSync(filePath)) {
    return [];
  }
  const data = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
  return data.itemListElement || [];
}

/**
 * Load existing vendors from catalog
 */
export function loadVendors(): CatalogVendor[] {
  const filePath = path.join(CATALOG_DIR, 'software-vendors.json');
  if (!fs.existsSync(filePath)) {
    return [];
  }
  const data = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
  return data.itemListElement || [];
}

/**
 * Load existing alternatives from catalog
 */
export function loadAlternatives(): CatalogAlternative[] {
  const filePath = path.join(CATALOG_DIR, 'software-alternatives.json');
  if (!fs.existsSync(filePath)) {
    return [];
  }
  const data = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
  return data.itemListElement || [];
}

/**
 * Load existing categories from taxonomy file
 */
export function loadCategories(taxonomyName: string = 'technical'): CatalogCategory[] {
  const filePath = path.join(CATALOG_DIR, `software-taxonomy-${taxonomyName}.json`);
  if (!fs.existsSync(filePath)) {
    return [];
  }
  const data = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
  return data.hasDefinedTerm || [];
}
