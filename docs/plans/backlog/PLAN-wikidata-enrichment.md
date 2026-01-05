# Plan: Wikidata Enrichment

**Status:** Draft  
**Goal:** Enrich software catalog with structured data from Wikidata to improve categorization, add metadata, and enable dynamic lookups

---

## 1. Problem Statement

Our software catalog aggregates data from multiple sources (euro-stack, switching.software, CNCF Landscape, cloud-service-map), but:

- **Category consistency varies** across sources—each uses different taxonomies
- **Metadata gaps exist**—some products lack descriptions, release dates, programming languages, or license info
- **Manual maintenance burden**—keeping product info current requires scraping each source repeatedly
- **No single source of truth** for software classification exists in our pipeline

Wikidata offers a community-maintained, structured knowledge base with ~120M items, including rich data on software products.

---

## 2. What Wikidata Offers

### 2.1 Rich Software Metadata

For a well-documented item like Microsoft Teams (Q28406404), Wikidata provides:

| Property | Wikidata ID | Example Value |
|----------|-------------|---------------|
| instance of | P31 | application software (Q166142) |
| developer | P178 | Microsoft (Q2283) |
| operating system | P306 | Windows, macOS, iOS, Android, Linux |
| programming language | P277 | TypeScript, React Native |
| license | P275 | Proprietary software |
| official website | P856 | https://teams.microsoft.com |
| publication date | P577 | 2017 |
| software version | P348 | Version history |
| source code repository | P1324 | GitHub URL (if applicable) |

### 2.2 Classification Hierarchies

Wikidata has structured taxonomies via `instance of` (P31) and `subclass of` (P279):

```
software (Q7397)
├── application software (Q166142)
│   ├── web application (Q189210)
│   ├── mobile application (Q620615)
│   ├── desktop application (Q2075285)
│   └── collaborative software (Q1251453)
├── system software (Q54294)
├── programming tool (Q1077595)
│   ├── integrated development environment (Q13741)
│   └── version control system (Q208527)
└── database management system (Q176165)
    ├── relational database management system (Q3932296)
    └── NoSQL database (Q844800)
```

### 2.3 External Identifiers

Wikidata links to other databases, enabling cross-referencing:

- GitHub repository ID
- GitLab project ID  
- npm package name
- PyPI package name
- App Store / Google Play IDs
- CNCF project ID
- SourceForge project name

---

## 3. Enrichment Strategies

### 3.1 Strategy A: Server-Side Pre-enrichment (Current Approach)

**How it works:** Scraper fetches Wikidata during build, stores enriched data in catalog.

**Pros:**
- Fast page loads—data already in JSON
- Works offline
- No client-side API calls

**Cons:**
- Rate limiting issues (current scraper hitting 504s)
- Data goes stale between scrapes
- Large JSON files if storing all metadata

**Current status:** We have a wikidata scraper that has enriched ~257 products but struggles with Wikidata API reliability.

### 3.2 Strategy B: Client-Side Dynamic Lookup

**How it works:** Store only Wikidata QID in catalog; JavaScript fetches details on demand.

```json
{
  "identifier": "ms-teams",
  "name": "Microsoft Teams",
  "wikidata": {
    "qid": "Q28406404"
  }
}
```

Then on the web page:

```javascript
// Fetch on-demand when user clicks "More info"
async function enrichFromWikidata(qid) {
  const url = `https://www.wikidata.org/wiki/Special:EntityData/${qid}.json`;
  const response = await fetch(url);
  const data = await response.json();
  return parseWikidataEntity(data.entities[qid]);
}
```

**Pros:**
- Always current data
- Smaller catalog files
- No build-time rate limiting
- Graceful degradation if Wikidata unavailable

**Cons:**
- Slower user experience (network latency)
- Depends on Wikidata availability
- More complex client code
- CORS considerations

### 3.3 Strategy C: Hybrid Approach (Recommended)

**How it works:** Pre-fetch stable fields; dynamic lookup for volatile fields.

**Pre-enriched (server-side):**
- QID mapping
- Classification hierarchy
- Developer/manufacturer
- Open source status
- Primary programming language

**Dynamic (client-side):**
- Current version number
- Recent release date
- Live statistics
- Full description

```json
{
  "identifier": "postgresql",
  "name": "PostgreSQL",
  "wikidata": {
    "qid": "Q192490",
    "instanceOf": ["relational-database-management-system"],
    "developer": "PostgreSQL Global Development Group",
    "license": "PostgreSQL License",
    "programmingLanguage": ["C"]
  }
}
```

---

## 4. Taxonomy Mapping

### 4.1 Wikidata → Our Taxonomies

Map Wikidata's `instance of` values to our taxonomy dimensions:

| Wikidata Class | QID | Our Technical | Our Developer |
|----------------|-----|---------------|---------------|
| relational database management system | Q3932296 | database | relational-database |
| NoSQL database | Q844800 | database | document-database |
| message broker | Q108293016 | messaging | message-queue |
| container orchestration | Q29974873 | devops | container-orchestration |
| continuous integration software | Q965769 | devops | ci-cd |
| identity management | Q829046 | security | identity-provider |
| web application | Q189210 | web | - |
| collaborative software | Q1251453 | collaboration | - |

### 4.2 Building the Mapping Table

Create `catalog/wikidata-taxonomy-map.json`:

```json
{
  "Q3932296": {
    "label": "relational database management system",
    "technical": ["database"],
    "developer": ["relational-database"]
  },
  "Q844800": {
    "label": "NoSQL database", 
    "technical": ["database"],
    "developer": ["document-database", "key-value-store"]
  },
  "Q965769": {
    "label": "continuous integration software",
    "technical": ["devops"],
    "developer": ["ci-cd"]
  }
}
```

### 4.3 Auto-categorization Pipeline

```
Product → Wikidata lookup → Get instance_of QIDs → Map to our taxonomies → Merge with existing categories
```

This could supplement or validate our current category assignments from source scrapers.

---

## 5. SPARQL Queries for Bulk Operations

### 5.1 Find All Software with GitHub Repos

```sparql
SELECT ?item ?itemLabel ?repo WHERE {
  ?item wdt:P31/wdt:P279* wd:Q7397 .  # instance of software
  ?item wdt:P1324 ?repo .              # has source code repository
  FILTER(CONTAINS(STR(?repo), "github.com"))
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
}
LIMIT 1000
```

### 5.2 Get Classification Hierarchy for a Product

```sparql
SELECT ?class ?classLabel WHERE {
  wd:Q28406404 wdt:P31 ?class .  # Microsoft Teams instance_of
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
}
```

### 5.3 Find European Software Companies

```sparql
SELECT ?item ?itemLabel ?countryLabel WHERE {
  ?item wdt:P31/wdt:P279* wd:Q7397 .  # software
  ?item wdt:P178 ?dev .                # developer
  ?dev wdt:P17 ?country .              # country
  ?country wdt:P361 wd:Q46 .           # part of Europe
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
}
LIMIT 500
```

---

## 6. QID Matching Strategies

### 6.1 The Matching Problem

We need to link our product IDs to Wikidata QIDs. This is non-trivial because:

- Name variations (MS Teams vs Microsoft Teams)
- Product name collisions (multiple things called "Element")
- Sub-products vs parent products (GitLab CI vs GitLab)

### 6.2 Matching Approaches

**Approach A: Search API**
```javascript
const searchUrl = `https://www.wikidata.org/w/api.php?action=wbsearchentities&search=${name}&language=en&type=item&format=json`;
```
- Quick but imprecise
- May return wrong entities

**Approach B: SPARQL with Constraints**
```sparql
SELECT ?item ?itemLabel WHERE {
  ?item rdfs:label "PostgreSQL"@en .
  ?item wdt:P31/wdt:P279* wd:Q7397 .  # Must be software
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
}
```
- More precise (constrained to software)
- Slower

**Approach C: Manual Curation + Automation**
1. Auto-match high-confidence items (exact name + software class)
2. Generate candidates for review
3. Human validates ambiguous matches
4. Store confirmed mappings in `catalog/wikidata-qid-map.json`

### 6.3 QID Map File

```json
{
  "postgresql": "Q192490",
  "ms-teams": "Q28406404",
  "nextcloud": "Q20763213",
  "docker": "Q15206305",
  "kubernetes": "Q22661306"
}
```

---

## 7. Client-Side Implementation

### 7.1 Lazy Loading Pattern

```javascript
// In React/Vue component
const WikidataEnrichment = ({ qid }) => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);

  const loadEnrichment = async () => {
    if (!qid || data) return;
    setLoading(true);
    try {
      const enriched = await fetchWikidataEntity(qid);
      setData(enriched);
    } catch (e) {
      console.warn('Wikidata unavailable:', e);
    }
    setLoading(false);
  };

  return (
    <details onToggle={loadEnrichment}>
      <summary>More from Wikidata</summary>
      {loading && <Spinner />}
      {data && <WikidataDetails data={data} />}
    </details>
  );
};
```

### 7.2 Wikidata Entity Parser

```javascript
function parseWikidataEntity(entity) {
  const claims = entity.claims || {};
  return {
    label: entity.labels?.en?.value,
    description: entity.descriptions?.en?.value,
    website: claims.P856?.[0]?.mainsnak?.datavalue?.value,
    developer: claims.P178?.[0]?.mainsnak?.datavalue?.value?.id,
    license: claims.P275?.[0]?.mainsnak?.datavalue?.value?.id,
    programmingLanguages: claims.P277?.map(c => c.mainsnak?.datavalue?.value?.id),
    instanceOf: claims.P31?.map(c => c.mainsnak?.datavalue?.value?.id),
    repository: claims.P1324?.[0]?.mainsnak?.datavalue?.value,
    inceptionDate: claims.P571?.[0]?.mainsnak?.datavalue?.value?.time,
  };
}
```

### 7.3 Caching Strategy

```javascript
// Use localStorage or IndexedDB for caching
const CACHE_TTL = 7 * 24 * 60 * 60 * 1000; // 7 days

async function getCachedWikidata(qid) {
  const cacheKey = `wikidata:${qid}`;
  const cached = localStorage.getItem(cacheKey);
  
  if (cached) {
    const { data, timestamp } = JSON.parse(cached);
    if (Date.now() - timestamp < CACHE_TTL) {
      return data;
    }
  }
  
  const fresh = await fetchWikidataEntity(qid);
  localStorage.setItem(cacheKey, JSON.stringify({
    data: fresh,
    timestamp: Date.now()
  }));
  return fresh;
}
```

---

## 8. Integration with Existing Schema

### 8.1 Schema Extension

Add optional Wikidata fields to `SoftwareApplication`:

```json
{
  "@type": "SoftwareApplication",
  "identifier": "postgresql",
  "name": "PostgreSQL",
  "wikidata": {
    "qid": "Q192490",
    "instanceOf": ["Q3932296"],
    "fetchedAt": "2025-01-05T10:00:00Z"
  },
  "sameAs": "https://www.wikidata.org/wiki/Q192490"
}
```

### 8.2 Using Schema.org `sameAs`

Schema.org has a `sameAs` property for linking to equivalent entities:

```json
{
  "identifier": "postgresql",
  "sameAs": [
    "https://www.wikidata.org/wiki/Q192490",
    "https://github.com/postgres/postgres",
    "https://en.wikipedia.org/wiki/PostgreSQL"
  ]
}
```

---

## 9. Addressing Current Scraper Issues

### 9.1 Current Problems

The existing wikidata scraper (`src/domains/software/scrapers/wikidata/`) is experiencing:

- HTTP 504 timeouts
- Rate limiting (429 responses)
- Wikidata API instability

### 9.2 Potential Fixes

1. **Use Wikidata dumps** instead of live API for bulk operations
   - Download: https://dumps.wikimedia.org/wikidatawiki/entities/
   - Filter to software items locally

2. **Implement exponential backoff**
   ```javascript
   const delay = Math.min(1000 * Math.pow(2, attempt), 60000);
   ```

3. **Use WDQS (Wikidata Query Service)** for batch queries instead of per-item API calls

4. **Cache aggressively** – QID mappings rarely change

5. **Run during off-peak hours** – Wikidata servers are less loaded at night (UTC)

---

## 10. Implementation Phases

### Phase 1: QID Mapping (Low effort, high value)
- [ ] Create `catalog/wikidata-qid-map.json` 
- [ ] Auto-match obvious products via search API
- [ ] Manual review of top 100 products
- [ ] Add `wikidata.qid` to schema

### Phase 2: Taxonomy Integration
- [ ] Create `catalog/wikidata-taxonomy-map.json`
- [ ] Map top 50 Wikidata software classes to our taxonomies
- [ ] Implement category suggestion based on Wikidata classification
- [ ] Compare with existing category assignments

### Phase 3: Client-Side Enrichment
- [ ] Add Wikidata lookup component to sovereignsky.no
- [ ] Implement lazy loading for product detail pages
- [ ] Add client-side caching
- [ ] Fallback handling when Wikidata unavailable

### Phase 4: Bulk Enrichment Pipeline
- [ ] Download Wikidata JSON dump (software subset)
- [ ] Create local lookup service
- [ ] Enrich catalog with stable metadata (developer, license, inception date)
- [ ] Generate missing descriptions from Wikidata

---

## 11. Open Questions

1. **How much client-side complexity is acceptable?**
   - Minimal: Just show Wikidata link
   - Moderate: Fetch and display key fields
   - Full: Interactive exploration of Wikidata graph

2. **Should Wikidata categories override or supplement source categories?**
   - Option A: Wikidata wins (consistent but loses source-specific nuance)
   - Option B: Merge both (richer but potentially inconsistent)
   - Option C: Use Wikidata only for uncategorized products

3. **How to handle products not in Wikidata?**
   - Many niche tools won't have Wikidata entries
   - Could contribute back to Wikidata (but maintenance burden)

4. **Performance budget for client-side lookups?**
   - How many Wikidata requests per page load are acceptable?
   - Pre-fetch on hover vs fetch on click?

---

## 12. Success Criteria

- [ ] 80%+ of products have verified Wikidata QID mapping
- [ ] Wikidata classification matches our taxonomy for 90%+ of mapped products
- [ ] Client-side lookup adds <200ms latency on product detail pages
- [ ] Catalog can be enriched without hitting rate limits
- [ ] Users can see Wikidata-sourced metadata on sovereignsky.no

---

## 13. References

- Wikidata Query Service: https://query.wikidata.org
- Wikidata API: https://www.wikidata.org/w/api.php
- Wikidata Data Model: https://www.mediawiki.org/wiki/Wikibase/DataModel
- Software items on Wikidata: https://www.wikidata.org/wiki/Q7397
- Wikidata dumps: https://dumps.wikimedia.org/wikidatawiki/entities/
- SPARQL tutorial: https://www.wikidata.org/wiki/Wikidata:SPARQL_tutorial
