/**
 * Event Domain Types
 *
 * Types for tech conferences, meetups, and webinars.
 *
 * TODO: Define types when implementing event domain
 */

import { SourceProvenance } from './common';

/**
 * Event entity.
 * Represents a tech conference, meetup, or webinar.
 */
export interface Event {
  id: string;
  name: string;
  description?: string;
  url?: string;
  eventType?: 'conference' | 'meetup' | 'webinar' | 'workshop';
  location?: {
    country?: string;
    city?: string;
    venue?: string;
    isOnline?: boolean;
  };
  dates?: {
    start?: string;
    end?: string;
  };
  topics?: string[];
  sources: SourceProvenance[];
}

/**
 * Event organizer entity.
 */
export interface EventOrganizer {
  id: string;
  name: string;
  url?: string;
  sources: SourceProvenance[];
}
