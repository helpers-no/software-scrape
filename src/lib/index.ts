/**
 * Shared Library Utilities
 *
 * Re-exports all utilities for convenient single-import usage.
 *
 * @example
 * import { createLogger, slugify, fetchWithRetry } from '../../lib';
 */

// HTTP utilities
export { fetchWithRetry } from './http';
export { default as httpClient } from './http';

// Logging utilities
export { createLogger, createFullLogger } from './logger';

// File system utilities
export { ensureDir, isCacheValid, readJson, writeJson } from './files';

// Text processing utilities
export { slugify, sanitizeText, sanitizeObject } from './text';

// Date/time utilities
export { getTimestamp, getDateStamp, sleep } from './dates';

// Scraper summary
export { printScraperSummary } from './scraper-summary';
export type { ScraperSummaryData } from './scraper-summary';
