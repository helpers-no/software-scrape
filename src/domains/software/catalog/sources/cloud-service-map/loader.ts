/**
 * Cloud Service Map Loader
 */

import * as fs from 'fs';
import * as path from 'path';
import { CloudServiceMapProduct, CloudServiceMapAlternative, CloudServiceMapData } from './types';

const NORMALIZED_DIR = path.join(__dirname, '../../../../../../scraped/normalized');
const PRODUCTS_PATH = path.join(NORMALIZED_DIR, 'cloud-service-map.json');
const ALTERNATIVES_PATH = path.join(NORMALIZED_DIR, 'cloud-service-map-alternatives.json');

export function loadProducts(): CloudServiceMapProduct[] {
  if (!fs.existsSync(PRODUCTS_PATH)) {
    console.warn('  - cloud-service-map.json not found');
    return [];
  }
  const data = JSON.parse(fs.readFileSync(PRODUCTS_PATH, 'utf-8'));
  return data.itemListElement || data || [];
}

export function loadAlternatives(): CloudServiceMapAlternative[] {
  if (!fs.existsSync(ALTERNATIVES_PATH)) {
    console.warn('  - cloud-service-map-alternatives.json not found');
    return [];
  }
  const data = JSON.parse(fs.readFileSync(ALTERNATIVES_PATH, 'utf-8'));
  return data.itemListElement || data || [];
}

export function load(): CloudServiceMapData {
  const products = loadProducts();
  const alternatives = loadAlternatives();

  console.log(`  - Cloud Service Map products: ${products.length}`);
  console.log(`  - Cloud Service Map alternatives: ${alternatives.length}`);

  return { products, alternatives };
}
