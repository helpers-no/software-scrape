/**
 * CNCF Landscape Loader
 *
 * Load and parse CNCF Landscape normalized data.
 */

import * as fs from 'fs';
import * as path from 'path';
import { CNCFProduct, CNCFData } from './types';

// Paths relative to this file
const NORMALIZED_DIR = path.join(__dirname, '../../../../../../scraped/normalized');
const CNCF_LANDSCAPE_PRODUCTS = path.join(NORMALIZED_DIR, 'cncf-landscape.json');

/**
 * Load CNCF Landscape products from normalized JSON
 */
export function loadProducts(): CNCFProduct[] {
  if (!fs.existsSync(CNCF_LANDSCAPE_PRODUCTS)) {
    console.warn('  - cncf-landscape.json not found');
    return [];
  }
  const data = JSON.parse(fs.readFileSync(CNCF_LANDSCAPE_PRODUCTS, 'utf-8'));
  return data.itemListElement || data || [];
}

/**
 * Load all CNCF Landscape data
 */
export function load(): CNCFData {
  const products = loadProducts();

  console.log(`  - CNCF Landscape products: ${products.length}`);

  return { products };
}
