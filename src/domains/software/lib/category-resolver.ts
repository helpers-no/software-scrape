/**
 * Centralized category resolution utility.
 *
 * Resolves source category names/aliases to our multi-taxonomy structure.
 * Tracks unmapped categories for review.
 *
 * Usage:
 *   import { CategoryResolver } from '../domains/software/lib/category-resolver';
 *
 *   const resolver = new CategoryResolver();
 *   const categories = resolver.resolve(['backend-as-a-service-baas', 'cloud-storage']);
 *   // Returns: { technical: ['baas', 'cloud-storage'], business: ['storage'] }
 *
 *   // For government sources with publiccode categories:
 *   const categories = resolver.resolvePubliccode(['content-management', 'collaboration']);
 *   // Returns: { publiccode: [...], technical: [...], business: [...] }
 */

import * as fs from 'fs';
import * as path from 'path';

// Types
export interface ApplicationCategory {
  technical?: string[];
  developer?: string[];
  business?: string[];
  platforms?: string[];
  publiccode?: string[];
}

export interface UnmappedCategory {
  category: string;
  source: string;
  productCount: number;
  exampleProducts: string[];
}

export interface UnmappedReport {
  generatedAt: string;
  summary: {
    totalUnmapped: number;
    bySource: Record<string, number>;
  };
  unmapped: UnmappedCategory[];
}

interface CanonicalCategory {
  name: string;
  mappings: {
    technical?: string[];
    developer?: string[];
    business?: string[];
    platforms?: string[];
  };
  aliases: string[];
}

interface CanonicalCategoriesFile {
  categories: Record<string, CanonicalCategory>;
}

interface PubliccodeMappingsFile {
  mappings: Record<string, {
    technical?: string[];
    developer?: string[];
    business?: string[];
    platforms?: string[];
  }>;
}

// Paths
const CATALOG_DIR = path.join(__dirname, '../../../../catalog');
const NORMALIZED_DIR = path.join(__dirname, '../../../../scraped/normalized');
const CANONICAL_CATEGORIES_PATH = path.join(CATALOG_DIR, 'canonical-categories.json');
const PUBLICCODE_MAPPINGS_PATH = path.join(CATALOG_DIR, 'publiccode-mappings.json');
const UNMAPPED_REPORT_PATH = path.join(NORMALIZED_DIR, 'unmapped-categories.json');

export class CategoryResolver {
  private aliasToCanonical: Map<string, string> = new Map();
  private canonicalCategories: Map<string, CanonicalCategory> = new Map();
  private publiccodeMappings: Map<string, ApplicationCategory> = new Map();
  private unmappedCategories: Map<string, UnmappedCategory> = new Map();
  private currentSource: string = 'unknown';

  constructor() {
    this.loadCanonicalCategories();
    this.loadPubliccodeMappings();
  }

  private loadCanonicalCategories(): void {
    const data: CanonicalCategoriesFile = JSON.parse(
      fs.readFileSync(CANONICAL_CATEGORIES_PATH, 'utf-8')
    );

    for (const [canonicalId, category] of Object.entries(data.categories)) {
      this.canonicalCategories.set(canonicalId, category);

      // Map canonical ID to itself
      this.aliasToCanonical.set(canonicalId, canonicalId);

      // Map all aliases to canonical ID
      for (const alias of category.aliases) {
        this.aliasToCanonical.set(alias.toLowerCase(), canonicalId);
      }
    }
  }

  private loadPubliccodeMappings(): void {
    const data: PubliccodeMappingsFile = JSON.parse(
      fs.readFileSync(PUBLICCODE_MAPPINGS_PATH, 'utf-8')
    );

    for (const [publiccodeCategory, mappings] of Object.entries(data.mappings)) {
      this.publiccodeMappings.set(publiccodeCategory, mappings);
    }
  }

  /**
   * Set the current source name for unmapped tracking.
   */
  setSource(source: string): void {
    this.currentSource = source;
  }

  /**
   * Track an unmapped category.
   */
  private trackUnmapped(category: string, productId: string): void {
    const key = `${this.currentSource}:${category}`;
    const existing = this.unmappedCategories.get(key);

    if (existing) {
      existing.productCount++;
      if (existing.exampleProducts.length < 5) {
        existing.exampleProducts.push(productId);
      }
    } else {
      this.unmappedCategories.set(key, {
        category,
        source: this.currentSource,
        productCount: 1,
        exampleProducts: [productId],
      });
    }
  }

  /**
   * Resolve a single source category to its canonical mappings.
   * Returns null if not found (and tracks as unmapped).
   */
  private resolveOne(sourceCategory: string, productId: string): ApplicationCategory | null {
    const normalized = sourceCategory.toLowerCase();
    const canonicalId = this.aliasToCanonical.get(normalized);

    if (!canonicalId) {
      this.trackUnmapped(sourceCategory, productId);
      return null;
    }

    const category = this.canonicalCategories.get(canonicalId);
    if (!category) {
      this.trackUnmapped(sourceCategory, productId);
      return null;
    }

    return category.mappings;
  }

  /**
   * Resolve multiple source categories to a combined ApplicationCategory.
   * Use this for non-government sources (euro-stack, openalternative, etc.)
   *
   * @param sourceCategories - Array of source category names/aliases
   * @param productId - Product identifier for unmapped tracking
   * @returns Combined ApplicationCategory with deduplicated values
   */
  resolve(sourceCategories: string[], productId: string = 'unknown'): ApplicationCategory {
    const result: ApplicationCategory = {};

    for (const sourceCategory of sourceCategories) {
      const mappings = this.resolveOne(sourceCategory, productId);
      if (mappings) {
        // Merge mappings into result
        for (const [taxonomy, categories] of Object.entries(mappings)) {
          const key = taxonomy as keyof ApplicationCategory;
          if (!result[key]) {
            result[key] = [];
          }
          for (const cat of categories as string[]) {
            if (!result[key]!.includes(cat)) {
              result[key]!.push(cat);
            }
          }
        }
      }
    }

    return result;
  }

  /**
   * Resolve publiccode categories to other taxonomies.
   * Use this for government sources (SILL, opencode.de, etc.)
   *
   * The publiccode categories are PRESERVED and additional taxonomy
   * categories are DERIVED from them.
   *
   * @param publiccodeCategories - Array of publiccode.yml categories
   * @returns ApplicationCategory with publiccode preserved and others derived
   */
  resolvePubliccode(publiccodeCategories: string[]): ApplicationCategory {
    const result: ApplicationCategory = {
      publiccode: [...publiccodeCategories], // Preserve original publiccode categories
    };

    for (const publiccodeCategory of publiccodeCategories) {
      const mappings = this.publiccodeMappings.get(publiccodeCategory);
      if (mappings) {
        // Merge derived mappings into result
        for (const [taxonomy, categories] of Object.entries(mappings)) {
          const key = taxonomy as keyof ApplicationCategory;
          if (!result[key]) {
            result[key] = [];
          }
          for (const cat of categories as string[]) {
            if (!result[key]!.includes(cat)) {
              result[key]!.push(cat);
            }
          }
        }
      }
      // Note: We don't track unmapped publiccode categories since they're authoritative
    }

    return result;
  }

  /**
   * Get all unmapped categories collected during resolution.
   */
  getUnmapped(): UnmappedCategory[] {
    return Array.from(this.unmappedCategories.values());
  }

  /**
   * Save unmapped categories report to file.
   * Merges with existing file to support multiple scraper processes.
   */
  saveUnmappedReport(): void {
    const newUnmapped = this.getUnmapped();

    // Load existing unmapped categories (from other scrapers)
    let existingUnmapped: UnmappedCategory[] = [];
    if (fs.existsSync(UNMAPPED_REPORT_PATH)) {
      try {
        const existing = JSON.parse(fs.readFileSync(UNMAPPED_REPORT_PATH, 'utf-8'));
        // Filter out entries from THIS source (we're replacing them with newUnmapped)
        existingUnmapped = (existing.unmapped || []).filter(
          (e: UnmappedCategory) => e.source !== this.currentSource
        );
      } catch {
        // Ignore parse errors, start fresh
      }
    }

    // Merge: existing (other sources) + new (this source)
    const allUnmapped = [...existingUnmapped, ...newUnmapped];

    // Calculate summary
    const bySource: Record<string, number> = {};
    for (const entry of allUnmapped) {
      bySource[entry.source] = (bySource[entry.source] || 0) + 1;
    }

    const report: UnmappedReport = {
      generatedAt: new Date().toISOString(),
      summary: {
        totalUnmapped: allUnmapped.length,
        bySource,
      },
      unmapped: allUnmapped.sort((a, b) => b.productCount - a.productCount),
    };

    // Ensure directory exists
    if (!fs.existsSync(NORMALIZED_DIR)) {
      fs.mkdirSync(NORMALIZED_DIR, { recursive: true });
    }

    fs.writeFileSync(UNMAPPED_REPORT_PATH, JSON.stringify(report, null, 2));
    const thisSourceCount = newUnmapped.length;
    console.log(`[resolve-category] ${this.currentSource}: ${thisSourceCount} unmapped categories (${allUnmapped.length} total across all sources)`);
  }

  /**
   * Clear unmapped tracking (useful between scraper runs).
   */
  clearUnmapped(): void {
    this.unmappedCategories.clear();
  }

  /**
   * Get statistics about loaded mappings.
   */
  getStats(): { canonicalCategories: number; aliases: number; publiccodeMappings: number } {
    return {
      canonicalCategories: this.canonicalCategories.size,
      aliases: this.aliasToCanonical.size,
      publiccodeMappings: this.publiccodeMappings.size,
    };
  }
}

// Singleton instance for convenience
let defaultResolver: CategoryResolver | null = null;

export function getResolver(): CategoryResolver {
  if (!defaultResolver) {
    defaultResolver = new CategoryResolver();
  }
  return defaultResolver;
}

// Convenience functions using default resolver
export function resolveCategories(
  sourceCategories: string[],
  productId?: string
): ApplicationCategory {
  return getResolver().resolve(sourceCategories, productId);
}

export function resolvePubliccodeCategories(
  publiccodeCategories: string[]
): ApplicationCategory {
  return getResolver().resolvePubliccode(publiccodeCategories);
}
