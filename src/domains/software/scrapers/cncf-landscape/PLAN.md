# CNCF Landscape Scraper Plan

**Source:** https://landscape.cncf.io
**Data Source:** https://github.com/cncf/landscape/blob/master/landscape.yml
**License:** Apache 2.0 (code) + CC-BY-4.0 (data) - Fully legal
**Priority:** P1
**Complexity:** Low
**Status:** Implemented
**Target Personas:** developer, technical

---

## 1. Source Overview

The CNCF (Cloud Native Computing Foundation) Landscape is the authoritative catalog of cloud-native technologies. It tracks projects across the entire cloud-native ecosystem including Kubernetes, containers, service meshes, observability, and more.

### Key Statistics
- **2,403 items** in the landscape
- **11 main categories** (Provisioning, Runtime, Orchestration, etc.)
- **Project maturity levels:** Graduated, Incubating, Sandbox, Archived
- **Structured YAML data** in GitHub repository

### Why This Source Is Valuable
1. **Authoritative** - Official CNCF catalog, industry standard
2. **Comprehensive** - Covers entire cloud-native ecosystem
3. **Well-structured** - YAML format with consistent schema
4. **Openly licensed** - CC-BY-4.0 allows use with attribution
5. **Developer-focused** - Perfect for the "developer" persona

### Data Source
- **URL:** https://raw.githubusercontent.com/cncf/landscape/master/landscape.yml
- **Format:** YAML
- **Size:** ~2,400 items
- **Updates:** Frequently updated via PRs

---

## 2. Data Structure

### YAML Hierarchy
```yaml
landscape:
  - category:
      name: "Provisioning"
      subcategories:
        - subcategory:
            name: "Automation & Configuration"
            items:
              - item:
                  name: "Ansible"
                  homepage_url: "https://ansible.com"
                  repo_url: "https://github.com/ansible/ansible"
                  ...
```

### Available Fields Per Item

| Field | Type | Description | Maps To |
|-------|------|-------------|---------|
| `name` | string | Project name | `name` |
| `homepage_url` | string | Official website | `url` |
| `repo_url` | string | GitHub/GitLab repo | `repository.url` |
| `logo` | string | Logo filename | (skip) |
| `description` | string | Brief description | `description` |
| `project` | string | CNCF status (sandbox/incubating/graduated/archived) | `tags[]` |
| `twitter` | string | Twitter URL | (skip) |
| `crunchbase` | string | Crunchbase URL | vendor lookup |
| `open_source` | boolean | Open source flag | `isOpenSource` |
| `second_path` | array | Additional categories | `applicationCategory` |
| `extra.accepted` | date | CNCF acceptance date | (metadata) |
| `extra.lfx_slug` | string | LFX identifier | (metadata) |
| `extra.dev_stats_url` | string | DevStats URL | (metadata) |
| `extra.slack_url` | string | Slack channel | (metadata) |

### Categories (11 total)

| Category | Subcategories | Developer Taxonomy Mapping |
|----------|---------------|---------------------------|
| Provisioning | Automation & Configuration, Container Registry, Security & Compliance, Key Management | infrastructure-as-code, container-registry, secrets-management |
| Runtime | Cloud Native Storage, Container Runtime, Cloud Native Network | block-storage, container-runtime, service-mesh |
| Orchestration & Management | Scheduling & Orchestration, Coordination & Service Discovery, Service Proxy, API Gateway, Service Mesh | container-orchestration, service-mesh, api-gateway |
| App Definition and Development | Database, Streaming & Messaging, Application Definition & Image Build, CI/CD | relational-database, document-database, message-queue, ci-cd |
| Platform | Certified Kubernetes - Distribution, Certified Kubernetes - Hosted, PaaS/Container Service | container-orchestration |
| Serverless | Security, Tools, Framework, Installable Platform, Hosted Platform | serverless-functions |
| Observability and Analysis | Feature Flagging, Chaos Engineering, Continuous Optimization, Observability, Logging | metrics-monitoring, log-management, distributed-tracing |
| Special | End User Supporter, Certified Kubernetes, etc. | (skip or map individually) |
| CNCF Members | Platinum, Gold, Silver, Academic, End User | (skip - membership, not products) |
| Wasm | Languages, Runtimes, Tooling, Application Framework | (new category) |
| CNAI | ML Serving, Model Observability, AI Agents | ml-platform, llm-inference |

### Project Status → Tags Mapping

| CNCF Status | Tag |
|-------------|-----|
| `graduated` | `cncf-graduated` |
| `incubating` | `cncf-incubating` |
| `sandbox` | `cncf-sandbox` |
| `archived` | (skip or mark inactive) |

---

## 3. Implementation Approach

### Approach: YAML Parsing (No Scraping Needed!)

Unlike HTML scrapers, this source provides structured YAML data directly. We simply:
1. Fetch the YAML file from GitHub
2. Parse it with a YAML library
3. Transform to our schema

**Pros:**
- No HTML parsing needed
- Structured, reliable data
- Fast processing
- No rate limiting concerns

**Libraries:**
- `js-yaml` - YAML parser for Node.js

### File Structure
```
src/scrapers/cncf-landscape/
├── index.ts                              # Main scraper
├── types.ts                              # TypeScript interfaces
├── cncf-landscape-category-map.json      # Category → taxonomy mapping
├── cncf-landscape-product-map.json       # Product ID normalization
├── README.md                             # Scraper documentation
└── PLAN.md                               # This file
```

---

## 4. Phases

### Phase 1: Fetch & Parse YAML

- [ ] 1.1 Fetch landscape.yml from GitHub
- [ ] 1.2 Parse YAML to JavaScript objects
- [ ] 1.3 Create TypeScript interfaces
- [ ] 1.4 Validate structure

#### 1.1 Fetch YAML
```typescript
const LANDSCAPE_URL = 'https://raw.githubusercontent.com/cncf/landscape/master/landscape.yml';
const response = await fetch(LANDSCAPE_URL);
const yamlText = await response.text();
```

#### 1.2 Parse YAML
```typescript
import yaml from 'js-yaml';
const landscape = yaml.load(yamlText) as LandscapeData;
```

#### 1.3 TypeScript Interfaces
```typescript
interface LandscapeData {
  landscape: Category[];
}

interface Category {
  category: {
    name: string;
    subcategories: Subcategory[];
  };
}

interface Subcategory {
  subcategory: {
    name: string;
    items: Item[];
  };
}

interface Item {
  item: {
    name: string;
    homepage_url?: string;
    repo_url?: string;
    description?: string;
    project?: 'sandbox' | 'incubating' | 'graduated' | 'archived';
    crunchbase?: string;
    open_source?: boolean;
    second_path?: string[];
    extra?: ItemExtra;
  };
}

interface ItemExtra {
  lfx_slug?: string;
  accepted?: string;
  dev_stats_url?: string;
  slack_url?: string;
  // ... more fields
}
```

---

### Phase 2: Transform to Software Schema

- [ ] 2.1 Flatten hierarchy to item list
- [ ] 2.2 Map fields to Software interface
- [ ] 2.3 Generate identifiers
- [ ] 2.4 Map categories to developer taxonomy

#### 2.1 Flatten Hierarchy
```typescript
function flattenLandscape(data: LandscapeData): FlatItem[] {
  const items: FlatItem[] = [];
  for (const cat of data.landscape) {
    for (const subcat of cat.category.subcategories) {
      for (const item of subcat.subcategory.items) {
        items.push({
          ...item.item,
          category: cat.category.name,
          subcategory: subcat.subcategory.name,
        });
      }
    }
  }
  return items;
}
```

#### 2.2 Field Mapping

| CNCF Field | Our Schema Field |
|------------|------------------|
| `name` | `name` |
| `homepage_url` | `url` |
| `repo_url` | `repository.url` |
| `description` | `description` |
| `project` | `tags[]` (cncf-graduated, etc.) |
| `category + subcategory` | `applicationCategory.developer[]` |
| `open_source` (or inferred from repo) | `isOpenSource` |
| `crunchbase` | Used for vendor lookup |

#### 2.3 Generate Identifiers
```typescript
function generateId(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}
// "Cloud Custodian" → "cloud-custodian"
// "CDK for Kubernetes (CDK8s)" → "cdk-for-kubernetes-cdk8s"
```

---

### Phase 3: Category Mapping

- [ ] 3.1 Create category mapping file
- [ ] 3.2 Map CNCF subcategories to developer taxonomy

#### Category Mapping (`cncf-landscape-category-map.json`)
```json
{
  "Automation & Configuration": "infrastructure-as-code",
  "Container Registry": "container-registry",
  "Key Management": "secrets-management",
  "Cloud Native Storage": "block-storage",
  "Container Runtime": "container-runtime",
  "Cloud Native Network": "service-mesh",
  "Scheduling & Orchestration": "container-orchestration",
  "Coordination & Service Discovery": "service-mesh",
  "Service Proxy": "load-balancer",
  "API Gateway": "api-gateway",
  "Service Mesh": "service-mesh",
  "Database": "relational-database",
  "Streaming & Messaging": "message-queue",
  "Application Definition & Image Build": "container-registry",
  "Continuous Integration & Delivery": "ci-cd",
  "Logging": "log-management",
  "Monitoring": "metrics-monitoring",
  "Tracing": "distributed-tracing",
  "Chaos Engineering": "observability",
  "Feature Flagging": "_skip",
  "ML Serving": "ml-platform",
  "Model Observability": "ml-platform",
  "Serverless": "serverless-functions"
}
```

---

### Phase 4: Vendor Extraction

- [ ] 4.1 Extract vendors from Crunchbase URLs
- [ ] 4.2 Handle CNCF as default vendor for CNCF projects

#### Vendor Logic
```typescript
function extractVendor(item: FlatItem): string {
  if (item.project) {
    // CNCF project → vendor is CNCF
    return 'cncf';
  }
  if (item.crunchbase) {
    // Extract org slug from Crunchbase URL
    const match = item.crunchbase.match(/organization\/([^/]+)/);
    if (match) return match[1];
  }
  return 'unknown';
}
```

---

### Phase 5: Output Generation

- [ ] 5.1 Generate normalized products JSON
- [ ] 5.2 Generate categories JSON (optional)
- [ ] 5.3 Validation

#### 5.1 Output Schema
```json
{
  "id": "kubernetes",
  "name": "Kubernetes",
  "description": "Production-Grade Container Orchestration",
  "homepage": "https://kubernetes.io",
  "repository": "https://github.com/kubernetes/kubernetes",
  "categories": ["container-orchestration"],
  "tags": ["open-source", "cncf-graduated"],
  "platforms": [],
  "sources": [{
    "sourceName": "cncf-landscape",
    "sourceUrl": "https://landscape.cncf.io",
    "license": "CC-BY-4.0",
    "fetchedAt": "2025-12-29T..."
  }],
  "updatedAt": "2025-12-29"
}
```

---

## 5. Filtering Logic

### Items to Include
- All items with `project` status (CNCF projects)
- Non-CNCF items with `repo_url` (open source)
- Items in technical categories

### Items to Exclude
- CNCF Members category (membership, not products)
- Special category entries that are certifications, not products
- Items without `homepage_url` or `repo_url`

### Exclusion Logic
```typescript
const SKIP_CATEGORIES = [
  'CNCF Members',
  'End User Supporter',
  'Certified Kubernetes - Distribution',  // Keep some?
  'Certified Kubernetes - Hosted',
];

function shouldInclude(item: FlatItem): boolean {
  if (SKIP_CATEGORIES.includes(item.category)) return false;
  if (!item.homepage_url && !item.repo_url) return false;
  return true;
}
```

---

## 6. Actual Output

### Statistics (Actual Results)
| Metric | Count |
|--------|-------|
| Total items in YAML | 2,403 |
| After filtering | 1,373 |
| Deduplicated | 1,354 |
| CNCF Graduated | 34 |
| CNCF Incubating | 36 |
| CNCF Sandbox | 141 |
| With GitHub repos | 862 (63.7%) |
| With description | 694 (51.3%) |
| With categories | 989 (73.0%) |

### Catalog Integration Results
| Metric | Before | After | Change |
|--------|--------|-------|--------|
| Products | 1,448 | 2,726 | +1,278 |
| Vendors | 985 | 1,937 | +952 |
| Open source | - | 1,620 | 60% |
| With repository | - | 1,560 | 57% |

### Output Files
```
scraped/normalized/
└── cncf-landscape.json           # 1,354 products
```

---

## 7. Success Criteria (Achieved)

- [x] Fetch and parse landscape.yml successfully
- [x] Extract 1,000+ products (after filtering) - **1,354 products**
- [x] Map all CNCF projects with correct maturity tags - **211 CNCF projects tagged**
- [x] Map categories to developer taxonomy - **989 products with categories (73%)**
- [x] Descriptions included with CC-BY-4.0 attribution
- [x] Validation passes after catalog build - **10/10 passed**
- [x] Products with repo_url marked as open source - **862 with repos**

---

## 8. Usage

### Install Dependencies
```bash
npm install js-yaml
npm install -D @types/js-yaml
```

### Run Scraper
```bash
npm run scrape cncf-landscape
```

### Build Catalog
```bash
npm run catalog:build
```

### Force Re-fetch
```bash
rm scraped/raw/cncf-landscape/landscape.yml
npm run scrape cncf-landscape
```

---

## 9. Caching

Cache the YAML file locally for faster development:
```
scraped/raw/cncf-landscape/
└── landscape.yml              # Cached YAML file
```

Check file age and re-fetch if older than 24 hours.

---

## 10. Integration with Catalog

### build-catalog.ts Updates
1. Load `cncf-landscape-category-map.json`
2. Load `cncf-landscape-product-map.json` (for ID normalization)
3. Read `scraped/normalized/cncf-landscape.json`
4. Merge products (add source info for duplicates)
5. Generate vendors from CNCF project metadata

### Merge Strategy
- If product exists (e.g., "kubernetes" from another source):
  - Add CNCF as additional source
  - Merge tags (add cncf-graduated, etc.)
  - Keep existing description or prefer CNCF description
- If new product:
  - Add with cncf-landscape as source

---

## 11. Checklist

- [ ] Create `src/scrapers/cncf-landscape/types.ts`
- [ ] Create `src/scrapers/cncf-landscape/index.ts`
- [ ] Create `cncf-landscape-category-map.json`
- [ ] Create `cncf-landscape-product-map.json`
- [ ] Add scraper to registry in `src/core/registry.ts`
- [ ] Update `src/catalog/build-catalog.ts`
- [ ] Test with `npm run scrape cncf-landscape`
- [ ] Validate with `npm run catalog:validate`
- [ ] Create `README.md` documentation
