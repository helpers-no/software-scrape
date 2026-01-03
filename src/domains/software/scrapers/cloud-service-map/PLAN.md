# Cloud Service Map Scraper Plan

**Source:** https://docs.cloud.google.com/docs/get-started/aws-azure-gcp-service-comparison
**License:** Public documentation (Google Cloud docs)
**Priority:** P1
**Complexity:** Low
**Status:** Planning
**Target Personas:** developer, technical, cost-conscious

---

## 1. Source Overview

Google Cloud maintains an official comparison table mapping equivalent services across AWS, Azure, and GCP. This is the authoritative source for cloud service equivalencies.

### Key Statistics
- **Total service mappings:** ~100
- **Categories:** ~15 (Compute, Storage, Database, Networking, etc.)
- **Has alternatives:** YES - this is the core purpose (service equivalents)
- **Data format:** HTML table

### Why This Source Is Valuable
1. **Official source** - Maintained by Google Cloud, regularly updated
2. **Complete coverage** - All major service categories
3. **Enables cross-cloud queries** - "What's the Azure equivalent of AWS RDS?"
4. **Links to self-hosted** - Can connect managed services to open-source alternatives

---

## 2. Output Files Specification

**MANDATORY SECTION - Define all output files before implementation**

### 2.1 Products File: `cloud-service-map.json`
- [x] Required: **YES**
- [x] Schema: NormalizedProduct[]
- [x] Expected count: ~300 (100 mappings × 3 providers)

Each cloud service becomes a product:

```json
{
  "id": "amazon-rds",
  "name": "Amazon RDS",
  "description": "Managed relational database service",
  "homepage": "https://aws.amazon.com/rds/",
  "categories": ["database", "relational-database"],
  "tags": ["managed-service", "cloud"],
  "platforms": ["aws"],
  "sources": [{
    "sourceName": "cloud-service-map",
    "sourceUrl": "https://docs.cloud.google.com/docs/get-started/aws-azure-gcp-service-comparison",
    "license": "public-docs",
    "fetchedAt": "ISO-8601"
  }],
  "updatedAt": "YYYY-MM-DD"
}
```

### 2.2 Categories File: `cloud-service-map-categories.json`
- [x] Required: **YES** - Source organizes services by category
- [x] Schema: NormalizedCategory[]
- [x] Expected count: ~15

```json
{
  "id": "database",
  "name": "Database",
  "parentCategory": "Cloud Services",
  "productCount": 18,
  "source": {
    "sourceName": "cloud-service-map",
    "sourceUrl": "https://docs.cloud.google.com/docs/get-started/aws-azure-gcp-service-comparison",
    "fetchedAt": "ISO-8601"
  }
}
```

### 2.3 Alternatives File: `cloud-service-map-alternatives.json`
- [x] Required: **YES** - This is the core purpose (service equivalents)
- [x] Schema: NormalizedAlternative[]
- [x] Expected count: ~300 (each service maps to its equivalents)

```json
{
  "id": "amazon-rds",
  "name": "Amazon RDS",
  "isSimilarTo": ["azure-sql-database", "cloud-sql"],
  "source": {
    "sourceName": "cloud-service-map",
    "sourceUrl": "https://docs.cloud.google.com/docs/get-started/aws-azure-gcp-service-comparison",
    "fetchedAt": "ISO-8601"
  }
}
```

---

## 3. Data Structure Analysis

### HTML Table Structure

The page contains tables organized by service category:

| Service Type | GCP | AWS | Azure |
|---|---|---|---|
| RDBMS | Cloud SQL | Amazon RDS, Amazon Aurora | Azure Database for MySQL, PostgreSQL, SQL Server |
| Virtual Machines | Compute Engine | EC2 | Azure Virtual Machines |

### Field Mapping

| Source Field | Maps To | Required |
|--------------|---------|----------|
| Service Type | category + description | Yes |
| GCP column | product (vendor=gcp) | Yes |
| AWS column | product (vendor=aws) | Yes |
| Azure column | product (vendor=azure) | Yes |
| Category header | category | Yes |

### Vendor Mapping

| Column | Vendor ID | Homepage Pattern |
|--------|-----------|------------------|
| AWS | `aws` | `https://aws.amazon.com/{service}/` |
| Azure | `azure` | `https://azure.microsoft.com/services/{service}/` |
| GCP | `gcp` | `https://cloud.google.com/{service}` |

---

## 4. Implementation Phases

### Phase 1: Setup & Discovery
- [ ] 1.1 Create folder structure
- [ ] 1.2 Create types.ts with interfaces
- [ ] 1.3 Create category-map.json (map to developer taxonomy)
- [ ] 1.4 Fetch HTML page
- [ ] 1.5 Parse and cache raw data

### Phase 2: Data Extraction
- [ ] 2.1 Extract all tables from page
- [ ] 2.2 Parse table headers to identify columns (GCP, AWS, Azure)
- [ ] 2.3 Extract category from table context/headers
- [ ] 2.4 Extract service names from each cell

### Phase 3: Normalization
- [ ] 3.1 Create product for each service (AWS, Azure, GCP)
- [ ] 3.2 Generate product IDs (slugify service names)
- [ ] 3.3 Create categories from table sections
- [ ] 3.4 Create alternatives (each service → its equivalents)
- [ ] 3.5 Deduplicate products by ID

### Phase 4: Output
- [ ] 4.1 Write `cloud-service-map.json`
- [ ] 4.2 Write `cloud-service-map-categories.json`
- [ ] 4.3 Write `cloud-service-map-alternatives.json`
- [ ] 4.4 Print summary statistics

### Phase 5: Catalog Integration
- [ ] 5.1 Add scraper to `src/core/registry.ts`
- [ ] 5.2 Update `src/catalog/build-catalog.ts`
- [ ] 5.3 Run `npm run catalog:build`
- [ ] 5.4 Run `npm run catalog:validate`
- [ ] 5.5 Verify all 10 validations pass

---

## 5. Special Considerations

### Multiple Services Per Cell

Some cells contain multiple services:
- "Amazon RDS, Amazon Aurora" → Create 2 products, both equivalent to the other columns

### N/A Values

Some cells are "N/A" meaning no equivalent exists:
- Skip creating product for N/A
- Don't include N/A in alternatives list

### Linking to Self-Hosted

After scraping, we can link managed services to self-hosted equivalents already in catalog:
- amazon-rds-postgresql → postgresql (existing in catalog)
- cloud-sql-postgresql → postgresql
- azure-database-for-postgresql → postgresql

---

## 6. Validation Checklist

**Before marking complete, verify:**

- [ ] All 3 output files exist in `scraped/normalized/`
- [ ] Products file has ~300 services
- [ ] Categories file has ~15 categories
- [ ] Alternatives file has ~300 mappings
- [ ] `npm run catalog:build` succeeds
- [ ] `npm run catalog:validate` passes all 10 checks
- [ ] Cloud services can be queried: "What replaces AWS RDS?"

---

## 7. Results

| Metric | Expected | Actual |
|--------|----------|--------|
| Products | ~300 | 582 |
| Categories | ~15 | 29 |
| Alternatives | ~300 | 562 |
| Catalog products before | 2,726 | 2,726 |
| Catalog products after | ~3,000 | 3,289 |
| Validations passed | 10/10 | 10/10 |

### Service Distribution
- AWS services: 191
- Azure services: 169
- GCP services: 222
