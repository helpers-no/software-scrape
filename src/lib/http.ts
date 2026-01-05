/**
 * HTTP Utilities
 *
 * Provides HTTP client with retry logic for fetching web content.
 */

import axios, { AxiosInstance } from 'axios';

const client: AxiosInstance = axios.create({
  timeout: 15000,
  headers: {
    'User-Agent': 'software-scrape/0.1 (+https://github.com)'
  }
});

/**
 * Fetch URL content with automatic retry on failure.
 *
 * @param url - URL to fetch
 * @param retries - Number of retry attempts (default: 3)
 * @param backoff - Base backoff time in ms (default: 500)
 * @returns Response body as string
 */
export async function fetchWithRetry(url: string, retries = 3, backoff = 500): Promise<string> {
  let attempt = 0;
  while (true) {
    try {
      const res = await client.get<string>(url, { responseType: 'text' });
      return res.data;
    } catch (err) {
      attempt += 1;
      if (attempt > retries) throw err;
      await new Promise((r) => setTimeout(r, backoff * attempt));
    }
  }
}

export default client;
