import { Software } from './schema';

export interface ScraperDef {
  name: string;
  folder: string;
  description?: string;
  status?: 'implemented' | 'planned' | 'blocked';
}

// Registry of all available scrapers (update as you add new ones)
export const scraperRegistry: ScraperDef[] = [
  {
    name: 'euro-stack',
    folder: 'euro-stack',
    description: 'European tech stack catalog',
    status: 'implemented'
  },
  {
    name: 'switching-software',
    folder: 'switching-software',
    description: 'Ethical software alternatives (CC-BY-SA 4.0)',
    status: 'implemented'
  },
  {
    name: 'cncf-landscape',
    folder: 'cncf-landscape',
    description: 'CNCF cloud-native landscape (CC-BY-4.0)',
    status: 'implemented'
  },
  {
    name: 'cloud-service-map',
    folder: 'cloud-service-map',
    description: 'AWS/Azure/GCP service equivalents (public docs)',
    status: 'implemented'
  },
  {
    name: 'openalternative',
    folder: 'openalternative',
    description: 'Open-source alternatives to proprietary software',
    status: 'implemented'
  },
  {
    name: 'sill-france',
    folder: 'sill-france',
    description: 'French government open-source catalog (Etalab-2.0)',
    status: 'implemented'
  },
  {
    name: 'alternativeto',
    folder: 'alternativeto',
    description: 'Crowdsourced software alternatives (blocked: returns 403)',
    status: 'blocked'
  },
  {
    name: 'github-topics',
    folder: 'github-topics',
    description: 'GitHub topic pages and repositories',
    status: 'planned'
  },
  {
    name: 'product-hunt',
    folder: 'product-hunt',
    description: 'Product Hunt catalog',
    status: 'planned'
  },
  {
    name: 'flathub',
    folder: 'flathub',
    description: 'Flatpak application repository',
    status: 'planned'
  }
];

export async function getScraper(name: string): Promise<(args?: any) => Promise<Software[]>> {
  const def = scraperRegistry.find((s) => s.name === name);
  if (!def) throw new Error(`Scraper "${name}" not found in registry`);
  if (def.status === 'planned') throw new Error(`Scraper "${name}" is planned but not implemented yet`);
  if (def.status === 'blocked') throw new Error(`Scraper "${name}" is blocked: ${def.description}`);

  try {
    const module = await import(`../scrapers/${def.folder}/index`);
    return module.run || module.default.run;
  } catch (err) {
    throw new Error(`Failed to load scraper "${name}": ${(err as Error).message}`);
  }
}

export function listScrapers(): ScraperDef[] {
  return scraperRegistry;
}
