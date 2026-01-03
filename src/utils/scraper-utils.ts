/**
 * Common Scraper Utilities
 *
 * Shared utility functions used across all scrapers.
 * Import these instead of defining them in each scraper.
 */

import * as fs from 'fs';

// ─────────────────────────────────────────────────────────────────────────────
// Logging
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Create a logger with source prefix.
 * Usage: const log = createLogger('my-scraper');
 *        log('Starting...');  // outputs: [my-scraper] Starting...
 */
export function createLogger(source: string) {
  const prefix = `[${source}]`;
  return (msg: string) => console.log(`${prefix} ${msg}`);
}

/**
 * Create a full logger with log, warn, and error methods.
 */
export function createFullLogger(source: string) {
  const prefix = `[${source}]`;
  return {
    log: (msg: string) => console.log(`${prefix} ${msg}`),
    info: (msg: string) => console.log(`${prefix} ${msg}`),
    warn: (msg: string) => console.warn(`${prefix} WARNING: ${msg}`),
    error: (msg: string) => console.error(`${prefix} ERROR: ${msg}`),
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// File System
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Ensure a directory exists, creating it if necessary.
 */
export function ensureDir(dir: string): void {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

/**
 * Check if a cached file is still valid based on TTL.
 * @param filePath Path to the cached file
 * @param ttlMs Time-to-live in milliseconds (default: 24 hours)
 */
export function isCacheValid(filePath: string, ttlMs: number = 24 * 60 * 60 * 1000): boolean {
  if (!fs.existsSync(filePath)) return false;
  const stats = fs.statSync(filePath);
  const age = Date.now() - stats.mtimeMs;
  return age < ttlMs;
}

// ─────────────────────────────────────────────────────────────────────────────
// Text Processing
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Convert text to kebab-case slug.
 * Example: "Hello World" -> "hello-world"
 */
export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

// ─────────────────────────────────────────────────────────────────────────────
// Date/Time
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Get current ISO timestamp.
 * Example: "2024-01-15T10:30:00.000Z"
 */
export function getTimestamp(): string {
  return new Date().toISOString();
}

/**
 * Get current date stamp (YYYY-MM-DD).
 * Example: "2024-01-15"
 */
export function getDateStamp(): string {
  return new Date().toISOString().split('T')[0];
}

// ─────────────────────────────────────────────────────────────────────────────
// Async Utilities
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Sleep for specified milliseconds.
 * Usage: await sleep(1000);  // wait 1 second
 */
export function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}
