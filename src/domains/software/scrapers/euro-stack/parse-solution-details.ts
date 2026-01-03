// Parse solution details from HTML pages and merge with category data
// Usage: yarn ts-node-dev --transpile-only src/scrapers/euro-stack/parse-solution-details.ts

import * as fs from 'fs';
import * as path from 'path';
import * as cheerio from 'cheerio';
import { EuroStackSolutionIndex, EuroStackSolutionDetails } from './types';

const RAW_DIR = path.join(__dirname, '../../../../../scraped/raw/euro-stack');
const SOLUTIONS_DIR = path.join(RAW_DIR, 'solutions');

function parseSolutionPage(slug: string): Omit<EuroStackSolutionDetails, 'categories'> | null {
  const htmlPath = path.join(SOLUTIONS_DIR, `${slug}.html`);
  if (!fs.existsSync(htmlPath)) {
    return null;
  }

  const html = fs.readFileSync(htmlPath, 'utf-8');
  const $ = cheerio.load(html);

  // Name from h1
  const name = $('h1').first().text().trim();
  if (!name) return null;

  // Description from meta tag (cleaner) or first italic paragraph
  const description = $('meta[name="description"]').attr('content')?.trim()
    || $('p.italic').first().text().trim()
    || '';

  // Parse "Key info" section
  let isOpenSource: boolean | undefined;
  let isEuropean: boolean | undefined;
  let country: string | undefined;

  $('dt.text-gray-500').each((_, el) => {
    const label = $(el).text().trim();
    const value = $(el).next('dd').text().trim();

    switch (label) {
      case 'Open Source':
        isOpenSource = value.includes('✅');
        break;
      case 'European':
        isEuropean = value.includes('✅');
        break;
      case 'Country':
        country = value || undefined;
        break;
    }
  });

  // Parse "Links" section
  let homepage: string | undefined;
  let sourceCode: string | undefined;

  // From Links section in main content
  $('ul li').each((_, el) => {
    const text = $(el).text().trim();
    const link = $(el).find('a').attr('href');

    if (text.startsWith('Home:') && link) {
      homepage = link;
    } else if (text.startsWith('Source code:') && link) {
      sourceCode = link;
    }
  });

  // Also check the sidebar Links dl
  $('dt.text-gray-500').each((_, el) => {
    const label = $(el).text().trim();
    const link = $(el).next('dd').find('a').attr('href');

    if (label === 'Home' && link && !homepage) {
      homepage = link;
    } else if (label === 'Source code' && link && !sourceCode) {
      sourceCode = link;
    }
  });

  return {
    slug,
    name,
    description,
    country,
    isOpenSource,
    isEuropean,
    homepage,
    sourceCode,
  };
}

function parseSolutionDetails(): void {
  // Load solutions index from Phase 2
  const indexPath = path.join(RAW_DIR, 'solutions-unique.json');
  const solutionsIndex: EuroStackSolutionIndex[] = JSON.parse(fs.readFileSync(indexPath, 'utf-8'));

  console.log(`Parsing ${solutionsIndex.length} solution pages...\n`);

  const solutions: EuroStackSolutionDetails[] = [];
  const errors: string[] = [];
  let parsed = 0;
  let missing = 0;

  for (const indexEntry of solutionsIndex) {
    const details = parseSolutionPage(indexEntry.slug);

    if (details) {
      solutions.push({
        ...details,
        categories: indexEntry.categories,
      });
      parsed++;
    } else {
      errors.push(`Failed to parse: ${indexEntry.slug}`);
      missing++;
    }

    // Progress every 100
    if ((parsed + missing) % 100 === 0) {
      console.log(`  Processed ${parsed + missing}/${solutionsIndex.length}...`);
    }
  }

  // Save detailed solutions
  const detailsPath = path.join(RAW_DIR, 'solutions-details.json');
  fs.writeFileSync(detailsPath, JSON.stringify(solutions, null, 2));

  // Save complete solutions (same for now, but kept separate per plan)
  const completePath = path.join(RAW_DIR, 'solutions-complete.json');
  fs.writeFileSync(completePath, JSON.stringify(solutions, null, 2));

  // Summary
  console.log(`\n${'─'.repeat(50)}`);
  console.log(`Parsed: ${parsed}`);
  console.log(`Missing/Errors: ${missing}`);
  console.log(`\nSaved to:`);
  console.log(`  ${detailsPath}`);
  console.log(`  ${completePath}`);

  // Statistics
  const openSource = solutions.filter(s => s.isOpenSource).length;
  const european = solutions.filter(s => s.isEuropean).length;
  const withHomepage = solutions.filter(s => s.homepage).length;
  const withSourceCode = solutions.filter(s => s.sourceCode).length;

  console.log(`\nStatistics:`);
  console.log(`  Open Source: ${openSource} (${(openSource/solutions.length*100).toFixed(1)}%)`);
  console.log(`  European: ${european} (${(european/solutions.length*100).toFixed(1)}%)`);
  console.log(`  With Homepage: ${withHomepage} (${(withHomepage/solutions.length*100).toFixed(1)}%)`);
  console.log(`  With Source Code: ${withSourceCode} (${(withSourceCode/solutions.length*100).toFixed(1)}%)`);

  // Country breakdown
  const countries: Record<string, number> = {};
  for (const s of solutions) {
    if (s.country) {
      countries[s.country] = (countries[s.country] || 0) + 1;
    }
  }
  const topCountries = Object.entries(countries)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10);

  console.log(`\nTop Countries:`);
  topCountries.forEach(([country, count]) => {
    console.log(`  ${country}: ${count}`);
  });

  if (errors.length > 0) {
    console.log(`\nErrors (first 10):`);
    errors.slice(0, 10).forEach(e => console.log(`  ${e}`));
  }
}

parseSolutionDetails();
