/**
 * Text Processing Utilities
 *
 * Provides text transformation and sanitization functions.
 */

/**
 * Convert text to kebab-case slug.
 *
 * @param text - Text to convert
 * @returns Kebab-case slug
 *
 * @example
 * slugify('Hello World')  // 'hello-world'
 * slugify('My Product!')  // 'my-product'
 */
export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

/**
 * Remove or replace problematic Unicode characters from text.
 *
 * Handles:
 * - U+2028 Line Separator (LS) - replaced with newline
 * - U+2029 Paragraph Separator (PS) - replaced with double newline
 * - Other control characters
 *
 * @param text - The text to sanitize
 * @returns Sanitized text safe for JSON
 */
export function sanitizeText(text: string | undefined | null): string | undefined {
  if (text === undefined || text === null) {
    return undefined;
  }

  return text
    // Replace Line Separator (U+2028) with regular newline
    .replace(/\u2028/g, '\n')
    // Replace Paragraph Separator (U+2029) with double newline
    .replace(/\u2029/g, '\n\n')
    // Normalize multiple newlines to max 2
    .replace(/\n{3,}/g, '\n\n')
    // Trim leading/trailing whitespace
    .trim();
}

/**
 * Sanitize all string values in an object recursively.
 *
 * @param obj - Object to sanitize
 * @returns New object with sanitized string values
 */
export function sanitizeObject<T>(obj: T): T {
  if (obj === null || obj === undefined) {
    return obj;
  }

  if (typeof obj === 'string') {
    return sanitizeText(obj) as T;
  }

  if (Array.isArray(obj)) {
    return obj.map(item => sanitizeObject(item)) as T;
  }

  if (typeof obj === 'object') {
    const result: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(obj)) {
      result[key] = sanitizeObject(value);
    }
    return result as T;
  }

  return obj;
}
