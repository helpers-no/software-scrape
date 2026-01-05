/**
 * Logging Utilities
 *
 * Provides prefixed loggers for consistent output across scrapers and commands.
 */

/**
 * Create a simple logger with source prefix.
 *
 * @param source - Source name for prefix (e.g., 'euro-stack')
 * @returns Logger function
 *
 * @example
 * const log = createLogger('my-scraper');
 * log('Starting...');  // outputs: [my-scraper] Starting...
 */
export function createLogger(source: string) {
  const prefix = `[${source}]`;
  return (msg: string) => console.log(`${prefix} ${msg}`);
}

/**
 * Create a full logger with log, warn, and error methods.
 *
 * @param source - Source name for prefix
 * @returns Logger object with log, info, warn, error methods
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
