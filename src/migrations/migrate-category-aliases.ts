/**
 * Migration script to add aliases from old per-scraper category maps
 * to the centralized canonical-categories.json.
 *
 * Usage: npx ts-node src/catalog/migrate-category-aliases.ts
 */

import * as fs from 'fs';
import * as path from 'path';

const CATALOG_DIR = path.join(__dirname, '../../catalog');
const OLD_MAPPINGS_DIR = path.join(__dirname, '../../terchris/old-mappings');
const CANONICAL_PATH = path.join(CATALOG_DIR, 'canonical-categories.json');

interface CanonicalCategory {
  name: string;
  mappings: {
    technical?: string[];
    developer?: string[];
    business?: string[];
    platforms?: string[];
  };
  aliases: string[];
}

interface CanonicalFile {
  $schema: string;
  $comment: string;
  categories: Record<string, CanonicalCategory>;
}

// Categories that need to be created (not in canonical-categories.json)
const MISSING_CATEGORIES: Record<string, CanonicalCategory> = {
  'compute': {
    name: 'Compute',
    mappings: { technical: ['compute'] },
    aliases: ['Compute', 'Core compute', 'virtual-machines', 'Virtual Machines']
  },
  'storage': {
    name: 'Storage',
    mappings: { technical: ['storage'] },
    aliases: ['Storage']
  },
  'analytics': {
    name: 'Analytics',
    mappings: { technical: ['analytics'], business: ['analytics'] },
    aliases: ['Analytics', 'Data analytics']
  },
  'infrastructure-management': {
    name: 'Infrastructure Management',
    mappings: { technical: ['infrastructure-management'] },
    aliases: ['Management', 'Migration', 'infrastructure-management']
  },
  'iot': {
    name: 'IoT',
    mappings: { technical: ['iot'] },
    aliases: ['IoT', 'internet-of-things']
  },
  'media': {
    name: 'Media',
    mappings: { technical: ['media'] },
    aliases: ['Media', 'media-processing']
  },
  'caching': {
    name: 'Caching',
    mappings: { developer: ['caching'] },
    aliases: ['In-Memory', 'caching', 'redis']
  },
  'observability': {
    name: 'Observability',
    mappings: { developer: ['observability'] },
    aliases: ['Chaos Engineering', 'Continuous Optimization']
  }
};

// Map old target IDs to new canonical IDs (for renamed categories)
const TARGET_REMAP: Record<string, string> = {
  'analytics': 'data-analytics',  // analytics -> data-analytics (existing)
  'identity-management': 'identity-and-access-management',
  'container-orchestration': 'container-orchestration',
  'ci-cd': 'ci-cd',
  'note-taking': 'knowledge-management',
  'productivity': 'collaboration',
  'maps': 'geospatial',
  'translation': 'automation',
  'fonts': 'software-development-tool',
  'forms': 'low-code-platform',
  'news-aggregator': 'content-management-system',
  'app-store': 'software-development-tool',
  'image-editing': 'media-management',
  'vector-graphics': 'media-management',
  'desktop-publishing': 'media-management',
  'video-editing': 'media-management',
  'photo-management': 'media-management',
  'pdf': 'document-management',
  'team-chat': 'messaging',
  'social-network': 'social-networking',
  'photo-sharing': 'social-networking',
  'microblogging': 'social-networking',
  'professional-network': 'social-networking',
  'video-platform': 'media-server',
  'music-streaming': 'media-server',
  'audiobook': 'media-server',
  'ebook': 'content-management-system',
  'book-reviews': 'social-networking',
  'blogging': 'content-management-system',
  'newsletter': 'marketing-automation',
  'crowdfunding': 'finance',
  'read-later': 'knowledge-management',
  'gaming': 'software-development-tool',
  'image-hosting': 'media-management',
  'network-tools': 'monitoring',
  'events': 'project-management',
  'encryption': 'security',
  'reference-manager': 'document-management',
  'conference-management': 'project-management',
  'petitions': 'social-networking',
  'other': 'business-application'
};

function loadOldMappings(): Map<string, { source: string; target: string; file: string }[]> {
  const allMappings = new Map<string, { source: string; target: string; file: string }[]>();

  const files = fs.readdirSync(OLD_MAPPINGS_DIR).filter(f => f.endsWith('.json'));

  for (const file of files) {
    const content = JSON.parse(fs.readFileSync(path.join(OLD_MAPPINGS_DIR, file), 'utf-8'));
    const scraperName = file.replace('.json', '');

    for (const [source, target] of Object.entries(content)) {
      if (typeof target !== 'string' || target.startsWith('_')) continue;

      const key = source.toLowerCase();
      if (!allMappings.has(key)) {
        allMappings.set(key, []);
      }
      allMappings.get(key)!.push({ source, target, file: scraperName });
    }
  }

  return allMappings;
}

function run() {
  // Load current canonical categories
  const canonical: CanonicalFile = JSON.parse(fs.readFileSync(CANONICAL_PATH, 'utf-8'));

  // Track statistics
  let aliasesAdded = 0;
  let categoriesCreated = 0;
  const missingTargets = new Set<string>();

  // First, add missing categories
  for (const [id, category] of Object.entries(MISSING_CATEGORIES)) {
    if (!canonical.categories[id]) {
      canonical.categories[id] = category;
      categoriesCreated++;
      console.log(`Created category: ${id}`);
    }
  }

  // Load old mappings
  const oldMappings = loadOldMappings();
  console.log(`\nLoaded ${oldMappings.size} unique source categories from old mappings\n`);

  // Process each old mapping
  for (const [sourceKey, mappings] of oldMappings) {
    const firstMapping = mappings[0];
    let targetId = firstMapping.target;

    // Remap if necessary
    if (TARGET_REMAP[targetId]) {
      targetId = TARGET_REMAP[targetId];
    }

    // Find the canonical category
    const category = canonical.categories[targetId];
    if (!category) {
      missingTargets.add(targetId);
      continue;
    }

    // Add each source as an alias (preserving original case)
    for (const mapping of mappings) {
      const alias = mapping.source;
      const aliasLower = alias.toLowerCase();

      // Check if already exists (case-insensitive)
      const exists = category.aliases.some(a => a.toLowerCase() === aliasLower);
      if (!exists) {
        category.aliases.push(alias);
        aliasesAdded++;
      }
    }
  }

  // Also add aliases from unmapped categories that can be inferred
  const additionalAliases: Record<string, string[]> = {
    'ml-platform': ['Artificial intelligence & machine learning', 'AI & Machine Learning'],
    'security': ['Security & identity'],
    'data-analytics': ['Data analytics', 'analytics'],
    'software-development-tool': ['Developer tools'],
    'container-orchestration': ['Container services', 'Container Services'],
    'compute': ['Compute', 'Core compute'],
    'message-queue': ['Messaging'],
    'identity-and-access-management': ['Identity'],
  };

  for (const [targetId, aliases] of Object.entries(additionalAliases)) {
    const category = canonical.categories[targetId];
    if (category) {
      for (const alias of aliases) {
        const aliasLower = alias.toLowerCase();
        const exists = category.aliases.some(a => a.toLowerCase() === aliasLower);
        if (!exists) {
          category.aliases.push(alias);
          aliasesAdded++;
        }
      }
    }
  }

  // Sort categories alphabetically
  const sortedCategories: Record<string, CanonicalCategory> = {};
  for (const key of Object.keys(canonical.categories).sort()) {
    sortedCategories[key] = canonical.categories[key];
  }
  canonical.categories = sortedCategories;

  // Write updated file
  fs.writeFileSync(CANONICAL_PATH, JSON.stringify(canonical, null, 2) + '\n');

  // Report
  console.log('\n=== Migration Summary ===');
  console.log(`Categories created: ${categoriesCreated}`);
  console.log(`Aliases added: ${aliasesAdded}`);

  if (missingTargets.size > 0) {
    console.log(`\nMissing target categories (need manual review):`);
    for (const target of [...missingTargets].sort()) {
      console.log(`  - ${target}`);
    }
  }

  console.log('\nDone! Run the pipeline to verify reduced unmapped count.');
}

run();
