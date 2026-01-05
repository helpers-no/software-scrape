/**
 * OpenAlternative Loader
 */

import * as fs from 'fs';
import * as path from 'path';
import { OpenAlternativeProduct, OpenAlternativeAlternative, OpenAlternativeData } from './types';

const NORMALIZED_DIR = path.join(__dirname, '../../../../../../scraped/normalized');
const PRODUCTS_PATH = path.join(NORMALIZED_DIR, 'openalternative.json');
const ALTERNATIVES_PATH = path.join(NORMALIZED_DIR, 'openalternative-alternatives.json');

export function loadProducts(): OpenAlternativeProduct[] {
  if (!fs.existsSync(PRODUCTS_PATH)) {
    console.warn('  - openalternative.json not found');
    return [];
  }
  const data = JSON.parse(fs.readFileSync(PRODUCTS_PATH, 'utf-8'));
  return data.itemListElement || data || [];
}

export function loadAlternatives(): OpenAlternativeAlternative[] {
  if (!fs.existsSync(ALTERNATIVES_PATH)) {
    console.warn('  - openalternative-alternatives.json not found');
    return [];
  }
  const data = JSON.parse(fs.readFileSync(ALTERNATIVES_PATH, 'utf-8'));
  return data.itemListElement || data || [];
}

export function load(): OpenAlternativeData {
  const products = loadProducts();
  const alternatives = loadAlternatives();

  console.log(`  - OpenAlternative products: ${products.length}`);
  console.log(`  - OpenAlternative alternatives: ${alternatives.length}`);

  return { products, alternatives };
}
