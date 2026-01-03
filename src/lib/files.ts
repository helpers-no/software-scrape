/**
 * File System Utilities
 *
 * Provides helpers for directory creation and cache management.
 */

import * as fs from 'fs';

/**
 * Ensure a directory exists, creating it if necessary.
 *
 * @param dir - Directory path to ensure exists
 */
export function ensureDir(dir: string): void {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

/**
 * Check if a cached file is still valid based on TTL.
 *
 * @param filePath - Path to the cached file
 * @param ttlMs - Time-to-live in milliseconds (default: 24 hours)
 * @returns true if file exists and is younger than TTL
 */
export function isCacheValid(filePath: string, ttlMs: number = 24 * 60 * 60 * 1000): boolean {
  if (!fs.existsSync(filePath)) return false;
  const stats = fs.statSync(filePath);
  const age = Date.now() - stats.mtimeMs;
  return age < ttlMs;
}

/**
 * Read and parse a JSON file.
 *
 * @param filePath - Path to JSON file
 * @returns Parsed JSON content
 */
export function readJson<T>(filePath: string): T {
  return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
}

/**
 * Write JSON to a file with pretty printing.
 *
 * @param filePath - Path to write to
 * @param data - Data to write
 */
export function writeJson<T>(filePath: string, data: T): void {
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
}
