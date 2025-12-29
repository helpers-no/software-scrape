/**
 * Canonical Product Lookup
 *
 * Provides a single source of truth for product ID resolution.
 * Maps aliases to canonical IDs to prevent duplicates across scrapers.
 *
 * Usage:
 *   const lookup = new CanonicalLookup(registry);
 *   const canonicalId = lookup.resolve('ms-teams'); // Returns 'microsoft-teams'
 */

import * as fs from 'fs';
import * as path from 'path';

export interface CanonicalProduct {
  name: string;
  aliases: string[];
  note?: string;
}

export interface CanonicalRegistry {
  $schema: string;
  $comment?: string;
  products: Record<string, CanonicalProduct>;
}

export class CanonicalLookup {
  private aliasMap: Map<string, string>; // alias → canonical ID
  private products: Map<string, CanonicalProduct>; // canonical ID → product

  constructor(registry: CanonicalRegistry) {
    this.aliasMap = new Map();
    this.products = new Map();

    for (const [canonicalId, product] of Object.entries(registry.products)) {
      // Store the product
      this.products.set(canonicalId, product);

      // Map canonical ID to itself
      this.aliasMap.set(canonicalId, canonicalId);

      // Map each alias to the canonical ID
      for (const alias of product.aliases) {
        if (this.aliasMap.has(alias)) {
          const existingCanonical = this.aliasMap.get(alias);
          if (existingCanonical !== canonicalId) {
            console.warn(
              `Warning: Alias "${alias}" maps to both "${existingCanonical}" and "${canonicalId}". ` +
              `Using "${existingCanonical}".`
            );
            continue;
          }
        }
        this.aliasMap.set(alias, canonicalId);
      }
    }
  }

  /**
   * Resolve an ID to its canonical form.
   * Returns the original ID if not found in registry.
   */
  resolve(id: string): string {
    return this.aliasMap.get(id) || id;
  }

  /**
   * Check if an ID (or alias) is known in the registry.
   */
  isKnown(id: string): boolean {
    return this.aliasMap.has(id);
  }

  /**
   * Check if an ID is a canonical ID (not an alias).
   */
  isCanonical(id: string): boolean {
    return this.products.has(id);
  }

  /**
   * Get the canonical product metadata.
   */
  getProduct(id: string): CanonicalProduct | undefined {
    const canonicalId = this.resolve(id);
    return this.products.get(canonicalId);
  }

  /**
   * Get all aliases for a canonical ID.
   */
  getAliases(canonicalId: string): string[] {
    const product = this.products.get(canonicalId);
    return product ? product.aliases : [];
  }

  /**
   * Get statistics about the registry.
   */
  getStats(): { products: number; aliases: number; totalMappings: number } {
    return {
      products: this.products.size,
      aliases: this.aliasMap.size - this.products.size,
      totalMappings: this.aliasMap.size,
    };
  }

  /**
   * Get all canonical IDs.
   */
  getAllCanonicalIds(): string[] {
    return Array.from(this.products.keys());
  }
}

// Default registry path
const CANONICAL_REGISTRY_PATH = path.join(
  __dirname,
  '../../catalog/canonical-products.json'
);

// Singleton instance (lazy loaded)
let instance: CanonicalLookup | null = null;

/**
 * Load the canonical registry from the default location.
 * Returns a singleton instance.
 */
export function loadCanonicalLookup(): CanonicalLookup {
  if (instance) {
    return instance;
  }

  if (!fs.existsSync(CANONICAL_REGISTRY_PATH)) {
    // Return empty lookup if registry doesn't exist yet
    console.warn('Warning: canonical-products.json not found. Using empty registry.');
    instance = new CanonicalLookup({ $schema: '', products: {} });
    return instance;
  }

  const registry: CanonicalRegistry = JSON.parse(
    fs.readFileSync(CANONICAL_REGISTRY_PATH, 'utf-8')
  );

  instance = new CanonicalLookup(registry);
  return instance;
}

/**
 * Reset the singleton instance (for testing).
 */
export function resetCanonicalLookup(): void {
  instance = null;
}
