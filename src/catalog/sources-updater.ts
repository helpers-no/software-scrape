/**
 * Sources Updater
 *
 * Functions to update sources.json with runtime statistics from the pipeline.
 * This file manages the source registry with schedule, operations, and domain info.
 */

import * as fs from 'fs';
import * as path from 'path';
import { readJson, writeJson } from '../lib/files';

// ============================================================================
// Types
// ============================================================================

export type Purpose = 'catalog' | 'enrichment' | 'validation';

export type Domain =
  | 'software-catalog'
  | 'alternatives-mapping'
  | 'cloud-comparison'
  | 'package-registry'
  | 'curated-list'
  | 'legislation'
  | 'research'
  | 'standards'
  | 'news'
  | 'events'
  | 'organizations'
  | 'knowledge-base';

export type CreativeWorkStatus = 'implemented' | 'planned' | 'blocked' | 'deprecated';

export type ActionStatus = 'success' | 'failed' | 'pending' | 'skipped';

export type Frequency = 'hourly' | 'daily' | 'weekly' | 'monthly' | 'manual';

export interface Schedule {
  frequency: Frequency;
  lastRunAt: string | null;
  nextRunAt: string | null;
}

export interface Publisher {
  '@type': 'GovernmentOrganization' | 'NGO' | 'Corporation' | 'Organization' | 'Project' | 'Service';
  name: string;
  legalName?: string;
  addressCountry: string | null;
  url?: string;
  parentOrganization?: string;
}

export interface TrustInfo {
  trustLevel: 1 | 2 | 3 | 4 | 5;
  trustLabel: 'government-vetted' | 'foundation-backed' | 'expert-curated' | 'primary-source' | 'community-curated' | 'automated' | 'aggregator';
  jurisdiction?: string;
}

export interface TechnicalInfo {
  encodingFormat: string;
  dataAccess: 'web-scraping' | 'api' | 'file-download' | 'manual';
  descriptionUsable?: boolean;
  folder: string;
  filterStrategy?: string;
}

export interface Operation {
  actionStatus: ActionStatus;
  error?: string;
  lastSuccessAt?: string;
  duration?: number;
  result?: string;
  consumes?: string[];
  consumedBy?: string[];
  // Operation-specific fields
  pagesFound?: number;
  productsExtracted?: number;
  productsValid?: number;
  productsSkipped?: number;
  categoriesTotal?: number;
  categoriesMapped?: number;
  categoriesUnmapped?: number;
  relationshipsFound?: number;
  extracted?: number;
  created?: number;
  alreadyExisted?: number;
  productsNew?: number;
  productsMerged?: number;
  queriesExecuted?: number;
  productsEnriched?: number;
  vendorsEnriched?: number;
  fieldsAdded?: string[];
}

export interface SoftwareCatalogDomainInfo {
  productCount?: number;
  productsWithRepository?: number;
  productsWithDescription?: number;
  avgStars?: number;
  platforms?: Record<string, number>;
  licenses?: Record<string, number>;
}

export interface AlternativesMappingDomainInfo {
  targetProducts?: number;
  totalSolutions?: number;
  avgSolutionsPerTarget?: number;
  topTargetProducts?: string[];
}

export interface KnowledgeBaseDomainInfo {
  fieldsAdded?: string[];
}

export interface DomainInfo {
  'software-catalog'?: SoftwareCatalogDomainInfo;
  'alternatives-mapping'?: AlternativesMappingDomainInfo;
  'knowledge-base'?: KnowledgeBaseDomainInfo;
  [key: string]: unknown;
}

export interface Source {
  '@type': 'DataCatalog';
  identifier: string;
  name: string;
  description?: string;
  url: string | null;
  image?: string;
  purpose: Purpose;
  domains: Domain[];
  audience?: string[];
  creativeWorkStatus: CreativeWorkStatus;
  lastFetchedAt: string | null;
  dateModified: string;
  license?: string;
  schedule?: Schedule;
  publisher: Publisher;
  trustInfo: TrustInfo;
  technicalInfo: TechnicalInfo;
  operations?: Record<string, Operation>;
  domainInfo?: DomainInfo;
}

export interface SourcesRegistry {
  '@context': 'https://schema.org';
  '@type': 'ItemList';
  name: string;
  description?: string;
  numberOfItems: number;
  itemListElement: Source[];
}

// ============================================================================
// SourcesUpdater Class
// ============================================================================

export class SourcesUpdater {
  private sourcesPath: string;
  private sources: SourcesRegistry | null = null;

  constructor(sourcesPath?: string) {
    this.sourcesPath = sourcesPath || path.join(process.cwd(), 'catalog', 'sources.json');
  }

  /**
   * Load sources.json from disk
   */
  loadSources(): SourcesRegistry {
    if (!fs.existsSync(this.sourcesPath)) {
      throw new Error(`Sources file not found: ${this.sourcesPath}`);
    }
    this.sources = readJson<SourcesRegistry>(this.sourcesPath);
    return this.sources;
  }

  /**
   * Save sources.json to disk with pretty formatting
   */
  saveSources(): void {
    if (!this.sources) {
      throw new Error('No sources loaded. Call loadSources() first.');
    }
    this.sources.numberOfItems = this.sources.itemListElement.length;
    writeJson(this.sourcesPath, this.sources);
  }

  /**
   * Get a single source by identifier
   */
  getSource(identifier: string): Source | undefined {
    if (!this.sources) {
      this.loadSources();
    }
    return this.sources!.itemListElement.find(s => s.identifier === identifier);
  }

  /**
   * Get index of a source by identifier
   */
  private getSourceIndex(identifier: string): number {
    if (!this.sources) {
      this.loadSources();
    }
    return this.sources!.itemListElement.findIndex(s => s.identifier === identifier);
  }

  /**
   * Update a source with partial updates
   */
  updateSource(identifier: string, updates: Partial<Source>): boolean {
    const index = this.getSourceIndex(identifier);
    if (index === -1) {
      console.warn(`Source not found: ${identifier}`);
      return false;
    }

    this.sources!.itemListElement[index] = {
      ...this.sources!.itemListElement[index],
      ...updates,
      dateModified: new Date().toISOString().split('T')[0],
    };

    return true;
  }

  // ============================================================================
  // Schedule Functions
  // ============================================================================

  /**
   * Update lastRunAt timestamp when a scrape starts
   */
  updateLastRunAt(identifier: string, timestamp?: Date): boolean {
    const source = this.getSource(identifier);
    if (!source) return false;

    const now = timestamp || new Date();

    if (!source.schedule) {
      source.schedule = {
        frequency: 'weekly',
        lastRunAt: now.toISOString(),
        nextRunAt: null,
      };
    } else {
      source.schedule.lastRunAt = now.toISOString();
    }

    // Also update lastFetchedAt at source level
    source.lastFetchedAt = now.toISOString();

    return true;
  }

  /**
   * Calculate and set nextRunAt based on frequency
   */
  calculateNextRunAt(identifier: string): boolean {
    const source = this.getSource(identifier);
    if (!source || !source.schedule) return false;

    const lastRun = source.schedule.lastRunAt ? new Date(source.schedule.lastRunAt) : new Date();
    let nextRun: Date;

    switch (source.schedule.frequency) {
      case 'hourly':
        nextRun = new Date(lastRun.getTime() + 60 * 60 * 1000);
        break;
      case 'daily':
        nextRun = new Date(lastRun.getTime() + 24 * 60 * 60 * 1000);
        break;
      case 'weekly':
        nextRun = new Date(lastRun.getTime() + 7 * 24 * 60 * 60 * 1000);
        break;
      case 'monthly':
        nextRun = new Date(lastRun);
        nextRun.setMonth(nextRun.getMonth() + 1);
        break;
      case 'manual':
        source.schedule.nextRunAt = null;
        return true;
      default:
        nextRun = new Date(lastRun.getTime() + 7 * 24 * 60 * 60 * 1000);
    }

    source.schedule.nextRunAt = nextRun.toISOString();
    return true;
  }

  /**
   * Update full schedule
   */
  updateSchedule(identifier: string, schedule: Partial<Schedule>): boolean {
    const source = this.getSource(identifier);
    if (!source) return false;

    source.schedule = {
      ...source.schedule,
      ...schedule,
    } as Schedule;

    return true;
  }

  // ============================================================================
  // Operation Functions
  // ============================================================================

  /**
   * Update a single operation with stats
   */
  updateOperation(identifier: string, operationName: string, stats: Partial<Operation>): boolean {
    const source = this.getSource(identifier);
    if (!source) return false;

    if (!source.operations) {
      source.operations = {};
    }

    source.operations[operationName] = {
      ...source.operations[operationName],
      ...stats,
    } as Operation;

    return true;
  }

  /**
   * Mark an operation as successful with stats
   */
  setOperationSuccess(identifier: string, operationName: string, stats: Omit<Operation, 'actionStatus'>): boolean {
    return this.updateOperation(identifier, operationName, {
      ...stats,
      actionStatus: 'success',
    });
  }

  /**
   * Mark an operation as failed with error message
   */
  setOperationFailed(identifier: string, operationName: string, error: string, partialStats?: Partial<Operation>): boolean {
    const source = this.getSource(identifier);
    if (!source) return false;

    // Preserve lastSuccessAt from previous successful run
    const existingOp = source.operations?.[operationName];
    const lastSuccessAt = existingOp?.actionStatus === 'success'
      ? new Date().toISOString()
      : existingOp?.lastSuccessAt;

    return this.updateOperation(identifier, operationName, {
      ...partialStats,
      actionStatus: 'failed',
      error,
      lastSuccessAt,
    });
  }

  /**
   * Mark an operation as skipped with reason
   */
  setOperationSkipped(identifier: string, operationName: string, reason: string): boolean {
    return this.updateOperation(identifier, operationName, {
      actionStatus: 'skipped',
      error: reason,
    });
  }

  /**
   * Mark an operation as pending
   */
  setOperationPending(identifier: string, operationName: string): boolean {
    return this.updateOperation(identifier, operationName, {
      actionStatus: 'pending',
    });
  }

  // ============================================================================
  // Domain Info Functions
  // ============================================================================

  /**
   * Update domain-specific statistics
   */
  updateDomainInfo(identifier: string, domain: Domain, stats: Record<string, unknown>): boolean {
    const source = this.getSource(identifier);
    if (!source) return false;

    if (!source.domainInfo) {
      source.domainInfo = {};
    }

    source.domainInfo[domain] = {
      ...source.domainInfo[domain] as Record<string, unknown>,
      ...stats,
    };

    return true;
  }

  /**
   * Update software-catalog domain info
   */
  updateSoftwareCatalogInfo(identifier: string, info: SoftwareCatalogDomainInfo): boolean {
    return this.updateDomainInfo(identifier, 'software-catalog', info as Record<string, unknown>);
  }

  /**
   * Update alternatives-mapping domain info
   */
  updateAlternativesMappingInfo(identifier: string, info: AlternativesMappingDomainInfo): boolean {
    return this.updateDomainInfo(identifier, 'alternatives-mapping', info as Record<string, unknown>);
  }

  /**
   * Update knowledge-base domain info
   */
  updateKnowledgeBaseInfo(identifier: string, info: KnowledgeBaseDomainInfo): boolean {
    return this.updateDomainInfo(identifier, 'knowledge-base', info as Record<string, unknown>);
  }

  // ============================================================================
  // Utility Functions
  // ============================================================================

  /**
   * Get all implemented sources
   */
  getImplementedSources(): Source[] {
    if (!this.sources) {
      this.loadSources();
    }
    return this.sources!.itemListElement.filter(s => s.creativeWorkStatus === 'implemented');
  }

  /**
   * Get all catalog sources (not enrichment)
   */
  getCatalogSources(): Source[] {
    return this.getImplementedSources().filter(s => s.purpose === 'catalog');
  }

  /**
   * Get all enrichment sources
   */
  getEnrichmentSources(): Source[] {
    return this.getImplementedSources().filter(s => s.purpose === 'enrichment');
  }

  /**
   * Check if a source is due for refresh based on schedule
   */
  isDueForRefresh(identifier: string): boolean {
    const source = this.getSource(identifier);
    if (!source || !source.schedule?.nextRunAt) return true;

    return new Date(source.schedule.nextRunAt) <= new Date();
  }

  /**
   * Get sources that are due for refresh
   */
  getSourcesDueForRefresh(): Source[] {
    return this.getImplementedSources().filter(s => this.isDueForRefresh(s.identifier));
  }
}

// ============================================================================
// Convenience Functions
// ============================================================================

let defaultUpdater: SourcesUpdater | null = null;

/**
 * Get the default SourcesUpdater instance
 */
export function getSourcesUpdater(): SourcesUpdater {
  if (!defaultUpdater) {
    defaultUpdater = new SourcesUpdater();
  }
  return defaultUpdater;
}

/**
 * Reset the default updater (useful for testing)
 */
export function resetSourcesUpdater(): void {
  defaultUpdater = null;
}
