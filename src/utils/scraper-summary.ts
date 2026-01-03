/**
 * Scraper Summary Utility
 *
 * Provides a standardized summary output format for all scrapers.
 * This ensures consistent, comparable output across different scrapers.
 */

export interface ScraperSummaryData {
  source: string;
  duration?: number; // in milliseconds

  // Core counts
  products: number;
  categories?: number;
  alternatives?: number;

  // Product stats
  openSource?: number;
  selfHosted?: number;
  withRepository?: number;
  withDescription?: number;

  // Source-specific stats (optional)
  customStats?: Record<string, number | string>;

  // Platform distribution
  platforms?: Record<string, number>;

  // Category distribution by taxonomy
  taxonomyDistribution?: {
    technical?: { categories: number; assignments: number };
    developer?: { categories: number; assignments: number };
    business?: { categories: number; assignments: number };
  };

  // Unmapped categories
  unmappedCategories?: Array<{ category: string; count: number }>;
}

const DIVIDER_WIDTH = 60;
const DIVIDER_CHAR = '─';
const HEADER_CHAR = '═';

function divider(char: string = DIVIDER_CHAR): string {
  return char.repeat(DIVIDER_WIDTH);
}

function formatDuration(ms: number): string {
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

function formatPercent(count: number, total: number): string {
  if (total === 0) return '0%';
  return `${((count / total) * 100).toFixed(1)}%`;
}

function padLabel(label: string, width: number = 24): string {
  return label.padEnd(width);
}

/**
 * Print a standardized scraper summary to console.
 */
export function printScraperSummary(data: ScraperSummaryData): void {
  const prefix = `[${data.source}]`;

  console.log('');
  console.log(`${prefix} ${divider(HEADER_CHAR)}`);
  console.log(`${prefix} SUMMARY`);
  console.log(`${prefix} ${divider(HEADER_CHAR)}`);

  // Duration
  if (data.duration) {
    console.log(`${prefix} ${padLabel('Duration:')}${formatDuration(data.duration)}`);
  }

  // Core counts
  console.log(`${prefix} ${padLabel('Products:')}${data.products}`);
  if (data.categories !== undefined) {
    console.log(`${prefix} ${padLabel('Categories:')}${data.categories}`);
  }
  if (data.alternatives !== undefined) {
    console.log(`${prefix} ${padLabel('Alternatives:')}${data.alternatives}`);
  }

  console.log(`${prefix} ${divider()}`);

  // Product stats
  const hasStats = data.openSource !== undefined ||
                   data.selfHosted !== undefined ||
                   data.withRepository !== undefined ||
                   data.withDescription !== undefined;

  if (hasStats) {
    console.log(`${prefix} Product Stats:`);
    if (data.openSource !== undefined) {
      console.log(`${prefix}   ${padLabel('Open Source:', 20)}${data.openSource} (${formatPercent(data.openSource, data.products)})`);
    }
    if (data.selfHosted !== undefined) {
      console.log(`${prefix}   ${padLabel('Self-Hosted:', 20)}${data.selfHosted} (${formatPercent(data.selfHosted, data.products)})`);
    }
    if (data.withRepository !== undefined) {
      console.log(`${prefix}   ${padLabel('With Repository:', 20)}${data.withRepository} (${formatPercent(data.withRepository, data.products)})`);
    }
    if (data.withDescription !== undefined) {
      console.log(`${prefix}   ${padLabel('With Description:', 20)}${data.withDescription} (${formatPercent(data.withDescription, data.products)})`);
    }
    console.log(`${prefix} ${divider()}`);
  }

  // Custom stats (no automatic percentage - these may not be subsets of products)
  if (data.customStats && Object.keys(data.customStats).length > 0) {
    console.log(`${prefix} Source Stats:`);
    for (const [key, value] of Object.entries(data.customStats)) {
      console.log(`${prefix}   ${padLabel(key + ':', 20)}${value}`);
    }
    console.log(`${prefix} ${divider()}`);
  }

  // Platform distribution
  if (data.platforms && Object.keys(data.platforms).length > 0) {
    console.log(`${prefix} Platforms:`);
    const sorted = Object.entries(data.platforms).sort((a, b) => b[1] - a[1]);
    for (const [platform, count] of sorted.slice(0, 6)) {
      console.log(`${prefix}   ${padLabel(platform + ':', 20)}${count}`);
    }
    if (sorted.length > 6) {
      console.log(`${prefix}   ... and ${sorted.length - 6} more`);
    }
    console.log(`${prefix} ${divider()}`);
  }

  // Taxonomy distribution
  if (data.taxonomyDistribution) {
    console.log(`${prefix} Category Distribution:`);
    const taxOrder = ['technical', 'developer', 'business'] as const;
    for (const tax of taxOrder) {
      const dist = data.taxonomyDistribution[tax];
      if (dist) {
        console.log(`${prefix}   ${padLabel(tax + ':', 20)}${dist.categories} categories, ${dist.assignments} assignments`);
      }
    }
    console.log(`${prefix} ${divider()}`);
  }

  // Unmapped categories
  if (data.unmappedCategories && data.unmappedCategories.length > 0) {
    console.log(`${prefix} Unmapped Categories: ${data.unmappedCategories.length}`);
    const sorted = data.unmappedCategories.sort((a, b) => b.count - a.count);
    for (const { category, count } of sorted.slice(0, 5)) {
      console.log(`${prefix}   ${padLabel(category + ':', 20)}${count} products`);
    }
    if (sorted.length > 5) {
      console.log(`${prefix}   ... and ${sorted.length - 5} more`);
    }
    console.log(`${prefix} ${divider()}`);
  }

  console.log(`${prefix} ${divider(HEADER_CHAR)}`);
  console.log('');
}

// Re-export common utilities for convenience
export { createLogger, createFullLogger, ensureDir, sleep, slugify, getTimestamp, getDateStamp, isCacheValid } from './scraper-utils';
