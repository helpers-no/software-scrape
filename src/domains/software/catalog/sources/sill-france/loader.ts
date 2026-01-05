/**
 * SILL France Loader
 */

import * as fs from 'fs';
import * as path from 'path';
import { SILLProduct, SILLAlternative, SILLData } from './types';

const NORMALIZED_DIR = path.join(__dirname, '../../../../../../scraped/normalized');
const PRODUCTS_PATH = path.join(NORMALIZED_DIR, 'sill-france.json');
const ALTERNATIVES_PATH = path.join(NORMALIZED_DIR, 'sill-france-alternatives.json');

export function loadProducts(): SILLProduct[] {
  if (!fs.existsSync(PRODUCTS_PATH)) {
    console.warn('  - sill-france.json not found');
    return [];
  }
  const data = JSON.parse(fs.readFileSync(PRODUCTS_PATH, 'utf-8'));
  return data.itemListElement || data || [];
}

export function loadAlternatives(): SILLAlternative[] {
  if (!fs.existsSync(ALTERNATIVES_PATH)) {
    console.warn('  - sill-france-alternatives.json not found');
    return [];
  }
  const data = JSON.parse(fs.readFileSync(ALTERNATIVES_PATH, 'utf-8'));
  return data.itemListElement || data || [];
}

export function load(): SILLData {
  const products = loadProducts();
  const alternatives = loadAlternatives();

  console.log(`  - SILL France products: ${products.length}`);
  console.log(`  - SILL France alternatives: ${alternatives.length}`);

  return { products, alternatives };
}
