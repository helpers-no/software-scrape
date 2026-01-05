/**
 * Switching.software Loader
 */

import * as fs from 'fs';
import * as path from 'path';
import { SwitchingProduct, SwitchingAlternative, SwitchingData } from './types';

const NORMALIZED_DIR = path.join(__dirname, '../../../../../../scraped/normalized');
const PRODUCTS_PATH = path.join(NORMALIZED_DIR, 'switching-software.json');
const ALTERNATIVES_PATH = path.join(NORMALIZED_DIR, 'switching-software-alternatives.json');

export function loadProducts(): SwitchingProduct[] {
  if (!fs.existsSync(PRODUCTS_PATH)) {
    console.warn('  - switching-software.json not found');
    return [];
  }
  const data = JSON.parse(fs.readFileSync(PRODUCTS_PATH, 'utf-8'));
  return data.itemListElement || data || [];
}

export function loadAlternatives(): SwitchingAlternative[] {
  if (!fs.existsSync(ALTERNATIVES_PATH)) {
    console.warn('  - switching-software-alternatives.json not found');
    return [];
  }
  const data = JSON.parse(fs.readFileSync(ALTERNATIVES_PATH, 'utf-8'));
  return data.itemListElement || data || [];
}

export function load(): SwitchingData {
  const products = loadProducts();
  const alternatives = loadAlternatives();

  console.log(`  - Switching-software products: ${products.length}`);
  console.log(`  - Switching-software alternatives: ${alternatives.length}`);

  return { products, alternatives };
}
