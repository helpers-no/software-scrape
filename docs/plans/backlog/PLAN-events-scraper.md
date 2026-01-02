# Implementation Plan: Events Scraper

> **Status: BACKLOG** (2026-01-02)
>
> Add events as a new content type, starting with Totalforsvarsåret 2026 IT/cyber events.
>
> **Depends on:** PLAN-content-type-commands.md (must complete first)

## Context

The site will cover multiple content types beyond software:
- **Events** (conferences, exercises, meetups)
- **Datacenters** (future plan)
- **Laws/Regulations** (NIS2, etc.)
- **Publications** (reports, guidelines)
- **Blogs/News**

Events are the first non-software content type to implement.

---

## Goal

Scrape and normalize events into a standardized JSON structure using schema.org/Event, similar to how we handle software with schema.org/SoftwareApplication.

**Initial focus:** Totalforsvarsåret 2026 events with IT/cyber/digital beredskap relevance.

---

## Schema: Event

Based on schema.org/Event with extensions for our use case:

```typescript
interface Event {
  "@type": "Event";
  "@id": string;                    // Unique URI

  // Core fields
  name: string;
  description: string;
  startDate: string;                // ISO 8601
  endDate?: string;                 // ISO 8601

  // Status & attendance
  eventStatus: EventStatus;         // Scheduled, Cancelled, Postponed, etc.
  eventAttendanceMode: AttendanceMode; // Offline, Online, Mixed

  // Location
  location: Place | VirtualLocation;

  // Organizer
  organizer?: Organization;

  // Categorization
  keywords: string[];
  audience?: string[];              // IT leaders, developers, security officers
  eventCategory?: string[];         // conference, exercise, meetup, workshop

  // Relations to other content
  relatedTo?: RelatedContent[];     // Links to software, laws, datacenters, etc.

  // Source tracking
  sources: SourceProvenance[];

  // Metadata
  url?: string;                     // Event page URL
  image?: string;                   // Event image/logo
  offers?: Offer[];                 // Ticket info
  updatedAt: string;
}

type EventStatus =
  | "https://schema.org/EventScheduled"
  | "https://schema.org/EventCancelled"
  | "https://schema.org/EventPostponed"
  | "https://schema.org/EventRescheduled";

type AttendanceMode =
  | "https://schema.org/OfflineEventAttendanceMode"
  | "https://schema.org/OnlineEventAttendanceMode"
  | "https://schema.org/MixedEventAttendanceMode";

interface RelatedContent {
  "@type": "Thing";
  "@id": string;                    // Reference to other content
  name: string;
  contentType: "Software" | "Law" | "Datacenter" | "Publication" | "Blog";
}
```

---

## Directory Structure

```
src/
├── scrapers/                       # Existing software scrapers
│   ├── euro-stack/
│   ├── cncf-landscape/
│   └── ...
│
├── events/                         # NEW: Event scrapers
│   ├── README.md
│   ├── SCRAPER-TEMPLATE.md
│   ├── totalforsvar/               # Totalforsvarsåret events
│   │   ├── index.ts
│   │   ├── types.ts
│   │   └── sources.json            # Event sources to scrape
│   ├── sikkerhetsfestivalen/       # Security Festival
│   │   └── ...
│   └── manual/                     # Manually curated events
│       └── events.json
│
├── datacenters/                    # FUTURE: Datacenter scrapers
│   └── ...
│
└── core/
    ├── schema.ts                   # Add Event interface
    └── event-schema.ts             # Event-specific types

scraped/
├── raw/
│   └── events/
│       ├── totalforsvar/
│       └── sikkerhetsfestivalen/
│
├── normalized/
│   ├── events.json                 # All normalized events
│   └── events-categories.json      # Event categories

catalog/
├── events.json                     # Curated event catalog
├── event-sources.json              # Event data sources
└── schemas/
    └── event.schema.json           # JSON Schema for events

data/
└── events/
    ├── events.json                 # Output for Hugo
    ├── events-lite.json            # Minimal version
    └── categories.json             # Event categories
```

---

## Event Sources

### Phase 1: Manual + Known Sources

| Source | Type | Events |
|--------|------|--------|
| **Manual curation** | JSON file | Totalforsvarsåret 2026 core events |
| **DSB** | Web scrape | Samfunnssikkerhetskonferansen |
| **Norsk TotalforsvarsForum** | Web scrape | Totalforsvarskonferansen |
| **Sikkerhetsfestivalen** | API/Web | Security Festival |

### Phase 2: Automated Discovery

| Source | Type | Description |
|--------|------|-------------|
| **Eventbrite** | API | Search for security/IT events in Norway |
| **Meetup** | API | Tech meetups in Norway |
| **LinkedIn Events** | Scrape | Professional events |
| **Conference websites** | RSS/Scrape | Known conference series |

---

## Initial Events (Totalforsvarsåret 2026)

From the provided JSON-LD:

| Event | Date | Location | Keywords |
|-------|------|----------|----------|
| Samfunnssikkerhetskonferansen 2026 | Feb 9-10 | Oslo | totalforsvar, cybersikkerhet |
| Totalforsvarskonferansen 2026 | Mar 16 | Oslo | totalforsvar, IT-sikkerhet |
| Totalforsvarets Cybersikkerhetskonferanse | May 6-7 | Oslo | cybersikkerhet, digital suverenitet |
| Security Festival 2026 | Aug 24-26 | Lillehammer | NIS2, cybersikkerhet |
| Forsvarskonferansen 2026 | Sep 22-23 | Trondheim | forsvar, cyber |
| Øvelse Totalforsvar 2026 (TFX26) | Oct 1-31 | Norge | øvelse, digital beredskap |

---

## Implementation Plan

### Phase 1: Core Infrastructure

1. [ ] Create `src/core/event-schema.ts` with Event types
2. [ ] Create `catalog/schemas/event.schema.json` for validation
3. [ ] Create `src/events/README.md` with scraper guidelines
4. [ ] Create `src/events/SCRAPER-TEMPLATE.md`

### Phase 2: Manual Event Source

1. [ ] Create `src/events/manual/events.json` with initial Totalforsvarsåret events
2. [ ] Create `src/events/manual/index.ts` to normalize manual events
3. [ ] Add `npm run scrape:events:manual` script

### Phase 3: Event Catalog Builder

1. [ ] Create `src/catalog/build-events.ts` (similar to build-catalog.ts)
2. [ ] Create `src/catalog/build-events-output.ts` for Hugo output
3. [ ] Add `npm run events:build` script
4. [ ] Add `npm run events:output` script

### Phase 4: First Automated Scraper

1. [ ] Create `src/events/sikkerhetsfestivalen/` scraper
2. [ ] Add event source to `catalog/event-sources.json`
3. [ ] Test merge with manual events

### Phase 5: Relations

1. [ ] Add `relatedTo` field linking events to software (e.g., NIS2 → related software)
2. [ ] Add `relatedTo` field linking events to laws/regulations
3. [ ] Create relation resolver utility

---

## Example: Normalized Event

```json
{
  "@type": "Event",
  "@id": "https://sovereignsky.cloud/events/security-festival-2026",
  "name": "Security Festival 2026",
  "description": "Norges største møteplass for cybersikkerhet og informasjonssikkerhet.",
  "eventStatus": "https://schema.org/EventScheduled",
  "eventAttendanceMode": "https://schema.org/OfflineEventAttendanceMode",
  "startDate": "2026-08-24",
  "endDate": "2026-08-26",
  "location": {
    "@type": "Place",
    "name": "Lillehammer",
    "address": {
      "@type": "PostalAddress",
      "addressLocality": "Lillehammer",
      "addressCountry": "NO"
    }
  },
  "organizer": {
    "@type": "Organization",
    "name": "Security Festival",
    "url": "https://www.sikkerhetsfestivalen.no"
  },
  "keywords": ["cybersikkerhet", "NIS2", "kritisk infrastruktur", "IT-sikkerhet"],
  "eventCategory": ["conference"],
  "audience": ["IT leaders", "security officers", "developers"],
  "relatedTo": [
    {
      "@type": "Thing",
      "@id": "https://sovereignsky.cloud/laws/nis2",
      "name": "NIS2 Directive",
      "contentType": "Law"
    }
  ],
  "sources": [
    {
      "sourceName": "sikkerhetsfestivalen",
      "sourceUrl": "https://www.sikkerhetsfestivalen.no",
      "fetchedAt": "2026-01-02T10:00:00Z"
    }
  ],
  "url": "https://www.sikkerhetsfestivalen.no/2026",
  "updatedAt": "2026-01-02"
}
```

---

## Hugo Integration

Events output to `data/events/events.json` for Hugo consumption:

```json
{
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "Event", ... },
    { "@type": "Event", ... }
  ]
}
```

Hugo template can:
- Render calendar view
- Filter by keyword/category
- Show related content
- Generate JSON-LD for SEO

---

## CLI Commands

Each content type follows the same pattern: `<type>:<action>`.

### Pattern

| Action | Software | Events | Datacenters |
|--------|----------|--------|-------------|
| Scrape single | `npm run software:scrape:<source>` | `npm run events:scrape:<source>` | `npm run datacenters:scrape:<source>` |
| Scrape all | `npm run software:scrape` | `npm run events:scrape` | `npm run datacenters:scrape` |
| Build catalog | `npm run software:build` | `npm run events:build` | `npm run datacenters:build` |
| Output to Hugo | `npm run software:output` | `npm run events:output` | `npm run datacenters:output` |
| Full pipeline | `npm run software:pipeline` | `npm run events:pipeline` | `npm run datacenters:pipeline` |
| Show gaps | `npm run software:gaps` | `npm run events:gaps` | `npm run datacenters:gaps` |

### Backwards Compatibility (Software)

Existing commands remain as aliases:
```
npm run scrape:<source>   → npm run software:scrape:<source>
npm run catalog:build     → npm run software:build
npm run catalog:output    → npm run software:output
npm run pipeline          → npm run software:pipeline
```

### Events Commands

| Command | Purpose |
|---------|---------|
| `npm run events:scrape` | Run all event scrapers |
| `npm run events:scrape:manual` | Process manual events |
| `npm run events:scrape:totalforsvar` | Scrape Totalforsvarsåret events |
| `npm run events:build` | Build event catalog |
| `npm run events:output` | Generate Hugo data files |
| `npm run events:pipeline` | Full pipeline (scrape → build → output) |
| `npm run events:gaps` | Show issues requiring attention |

---

## Future: Datacenters

Same pattern:

```
src/datacenters/
├── README.md
├── SCRAPER-TEMPLATE.md
├── green-mountain/
├── digiplex/
└── manual/

data/datacenters/
├── datacenters.json
└── regions.json
```

**Commands:**
- `npm run datacenters:scrape:<source>`
- `npm run datacenters:build`
- `npm run datacenters:output`
- `npm run datacenters:pipeline`

**Schema:** `schema.org/Place` + custom properties:
- Power capacity (MW)
- Certifications (Tier III, ISO 27001, etc.)
- Renewable energy %
- Location coordinates
- Connectivity

---

## Success Criteria

1. Events normalized to schema.org/Event format
2. Hugo can render event calendar
3. Events can link to related software/laws
4. JSON-LD embedded for SEO
5. Manual + automated sources merge cleanly
