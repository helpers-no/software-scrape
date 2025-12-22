import cheerio from 'cheerio';
import { fetchWithRetry } from '../../core/http';
import { Software, SourceProvenance } from '../../core/schema';

// Starter scraper for https://euro-stack.com/
// This is a template: adjust selectors to match the site's structure.

export async function run(): Promise<Software[]> {
  const url = 'https://euro-stack.com/';
  const html = await fetchWithRetry(url);
  const $ = cheerio.load(html);

  const results: Software[] = [];

  // Example heuristic: find article/post entries and extract title + link.
  // Replace selectors below with the correct ones after inspecting the site.
  $('article, .post, .project, .entry').each((_, el) => {
    const el$ = $(el);
    const a = el$.find('a').first();
    const name = a.text().trim() || el$.find('h2,h3').first().text().trim();
    const href = a.attr('href') || url;
    if (!name) return;

    const software: Software = {
      id: name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''),
      name,
      description: el$.find('p').first().text().trim() || undefined,
      homepage: href,
      categories: [],
      tags: [],
      sources: [buildProvenance(url, href)]
    };

    results.push(software);
  });

  return results;
}

function buildProvenance(sourceUrl: string, rawUrl?: string): SourceProvenance {
  return {
    sourceName: 'euro-stack',
    sourceUrl,
    rawId: rawUrl,
    fetchedAt: new Date().toISOString()
  };
}

export default { run };
