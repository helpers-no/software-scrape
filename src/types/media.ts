/**
 * Media Domain Types
 *
 * Types for news sources, blogs, and thought leaders.
 *
 * TODO: Define types when implementing media domain
 */

import { SourceProvenance } from './common';

/**
 * Media source entity.
 * Represents a news outlet, blog, or publication.
 */
export interface MediaSource {
  id: string;
  name: string;
  description?: string;
  url?: string;
  mediaType?: 'news' | 'blog' | 'podcast' | 'newsletter' | 'video';
  topics?: string[];
  language?: string;
  sources: SourceProvenance[];
}

/**
 * Thought leader / author entity.
 */
export interface ThoughtLeader {
  id: string;
  name: string;
  bio?: string;
  url?: string;
  socialProfiles?: {
    twitter?: string;
    linkedin?: string;
    github?: string;
  };
  topics?: string[];
  sources: SourceProvenance[];
}
