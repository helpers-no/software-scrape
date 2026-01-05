/**
 * Euro-Stack Loader
 *
 * Load and parse euro-stack normalized data.
 */

import * as fs from 'fs';
import * as path from 'path';
import { EuroStackProduct, EuroStackAlternative, EuroStackCategory, EuroStackData } from './types';

// Paths relative to this file
const NORMALIZED_DIR = path.join(__dirname, '../../../../../../scraped/normalized');
const EURO_STACK_PRODUCTS = path.join(NORMALIZED_DIR, 'euro-stack.json');
const EURO_STACK_ALTERNATIVES = path.join(NORMALIZED_DIR, 'euro-stack-alternatives.json');
const EURO_STACK_CATEGORIES = path.join(NORMALIZED_DIR, 'euro-stack-categories.json');

/**
 * Load euro-stack products from normalized JSON
 */
export function loadProducts(): EuroStackProduct[] {
  if (!fs.existsSync(EURO_STACK_PRODUCTS)) {
    console.warn('  - euro-stack.json not found');
    return [];
  }
  const data = JSON.parse(fs.readFileSync(EURO_STACK_PRODUCTS, 'utf-8'));
  return data.itemListElement || data || [];
}

/**
 * Load euro-stack alternatives from normalized JSON
 */
export function loadAlternatives(): EuroStackAlternative[] {
  if (!fs.existsSync(EURO_STACK_ALTERNATIVES)) {
    console.warn('  - euro-stack-alternatives.json not found');
    return [];
  }
  const data = JSON.parse(fs.readFileSync(EURO_STACK_ALTERNATIVES, 'utf-8'));
  return data.itemListElement || data || [];
}

/**
 * Load euro-stack categories from normalized JSON
 */
export function loadCategories(): EuroStackCategory[] {
  if (!fs.existsSync(EURO_STACK_CATEGORIES)) {
    console.warn('  - euro-stack-categories.json not found');
    return [];
  }
  const data = JSON.parse(fs.readFileSync(EURO_STACK_CATEGORIES, 'utf-8'));
  return data.itemListElement || data || [];
}

/**
 * Load all euro-stack data
 */
export function load(): EuroStackData {
  const products = loadProducts();
  const alternatives = loadAlternatives();
  const categories = loadCategories();

  console.log(`  - Euro-stack products: ${products.length}`);
  console.log(`  - Euro-stack alternatives: ${alternatives.length}`);
  console.log(`  - Euro-stack categories: ${categories.length}`);

  return { products, alternatives, categories };
}
