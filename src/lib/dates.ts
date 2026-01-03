/**
 * Date and Time Utilities
 *
 * Provides timestamp generation and async timing functions.
 */

/**
 * Get current ISO timestamp.
 *
 * @returns ISO 8601 timestamp
 *
 * @example
 * getTimestamp()  // '2025-01-03T12:34:56.789Z'
 */
export function getTimestamp(): string {
  return new Date().toISOString();
}

/**
 * Get current date stamp (YYYY-MM-DD).
 *
 * @returns Date string in YYYY-MM-DD format
 *
 * @example
 * getDateStamp()  // '2025-01-03'
 */
export function getDateStamp(): string {
  return new Date().toISOString().split('T')[0];
}

/**
 * Sleep for specified milliseconds.
 *
 * @param ms - Milliseconds to sleep
 * @returns Promise that resolves after delay
 *
 * @example
 * await sleep(1000);  // wait 1 second
 */
export function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}
