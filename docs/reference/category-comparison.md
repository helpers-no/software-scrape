# Category Comparison: Our Taxonomies vs publiccode.yml

## Summary

| System | Count | Structure | Purpose |
|--------|-------|-----------|---------|
| **Our taxonomies** | ~129 | 4 hierarchical taxonomies | Multi-faceted: business, technical, developer, platforms |
| **publiccode.yml** | 97 | Flat list | Single classification for government software |

---

## Structural Differences

### Our Approach: Multi-Taxonomy
```
applicationCategory: {
  technical: ["api-gateway", "monitoring"],
  business: ["communication", "project"],
  developer: ["ci-cd", "container-orchestration"],
  platforms: ["linux", "web"]
}
```
- A product can be in **multiple taxonomies simultaneously**
- Developer taxonomy has **hierarchy** (parentTermCode)
- Designed for **different user personas** (business user vs developer)

### publiccode.yml Approach: Flat List
```yaml
categories:
  - content-management
  - collaboration
  - document-management
```
- Single flat array
- A product picks 1-N from 97 options
- Designed for **government catalog discovery**

---

## Category-by-Category Comparison

### Direct Matches (32 categories)

These exist in both systems with same or very similar meaning:

| publiccode.yml | Our Equivalent | Our Taxonomy |
|---------------|----------------|--------------|
| `backup` | `backup` | technical |
| `billing-and-invoicing` | `finance` | business |
| `business-intelligence` | `business-intelligence` | technical |
| `cad` | — | (not covered) |
| `collaboration` | `collaboration` | technical, business |
| `communications` | `communication` | business |
| `content-management` | `content-management-system` | technical |
| `crm` | `customer-relationship-management` | technical |
| `data-analytics` | `data-analytics` | technical |
| `document-management` | `document-management` | technical |
| `e-commerce` | `e-commerce` | technical |
| `e-signature` | `e-signature` | technical |
| `erp` | `accounting-and-erp` | technical |
| `help-desk` | — | (customer-service) |
| `hr` | `hr` | business |
| `identity-management` | `identity-and-access-management` | technical |
| `instant-messaging` | `messaging` | technical |
| `it-security` | `security` | technical |
| `knowledge-management` | `knowledge-management` | technical |
| `marketing` | `marketing-automation` | technical |
| `network-management` | `network-management` | technical |
| `office` | `office-suite` | technical |
| `payroll` | `finance` | business |
| `project-management` | `project-management` | technical, business |
| `social-media-management` | `social-media-management` | technical |
| `time-management` | `time-tracking` | technical |
| `time-tracking` | `time-tracking` | technical |
| `video-conferencing` | `video-conferencing` | technical |
| `video-editing` | `media-management` | technical |
| `website-builder` | `static-site-generator` | technical |
| `workflow-management` | `workflow-automation` | technical |

### publiccode.yml Categories We're Missing (35 categories)

These are government/public sector focused that we don't have:

| publiccode.yml | Notes |
|---------------|-------|
| `agile-project-management` | We have project-management |
| `applicant-tracking` | HR subcategory |
| `application-development` | We have software-development-tool |
| `appointment-scheduling` | Specific feature |
| `budgeting` | Government specific |
| `business-process-management` | We have workflow-automation |
| `call-center-management` | Customer service |
| `cloud-management` | We have container-management |
| `compliance-management` | We should add this! |
| `contact-management` | CRM subcategory |
| `customer-service-and-support` | We should add this |
| `data-collection` | Survey/forms |
| `data-visualization` | We have data-analytics |
| `design` | Graphic design |
| `design-system` | UI component libraries |
| `digital-asset-management` | We have media-management |
| `digital-citizenship` | Government specific |
| `donor-management` | Non-profit |
| `educational-content` | LMS |
| `email-management` | We have email-server |
| `email-marketing` | Marketing subcategory |
| `employee-management` | HR subcategory |
| `enterprise-project-management` | We have project-management |
| `enterprise-social-networking` | We have social-networking |
| `event-management` | Specific feature |
| `facility-management` | Real estate |
| `feedback-and-reviews-management` | Customer feedback |
| `financial-reporting` | Finance subcategory |
| `fleet-management` | Logistics |
| `fundraising` | Non-profit |
| `gamification` | Feature |
| `geographic-information-systems` | GIS |
| `grant-management` | Government specific |
| `graphic-design` | Design tools |
| `ide` | We have software-development-tool |
| `integrated-library-system` | Library software |
| `inventory-management` | ERP subcategory |
| `it-asset-management` | We should add this |
| `it-development` | We have devops |
| `it-management` | We have several |
| `it-service-management` | ITSM |
| `learning-management-system` | Education |
| `mind-mapping` | Productivity |
| `mobile-marketing` | Marketing |
| `mobile-payment` | Finance |
| `online-booking` | Scheduling |
| `online-community` | We have social-networking |
| `payment-gateway` | Finance |
| `predictive-analysis` | Analytics |
| `procurement` | Government specific |
| `productivity-suite` | We have office-suite |
| `project-collaboration` | We have collaboration |
| `property-management` | Real estate |
| `real-estate-management` | Real estate |
| `regulations-and-directives` | Government specific |
| `remote-support` | IT support |
| `resource-management` | Project management |
| `sales-management` | CRM |
| `seo` | Marketing |
| `service-desk` | ITSM |
| `survey` | Data collection |
| `talent-management` | HR |
| `task-management` | Project management |
| `taxes-management` | Finance |
| `test-management` | QA |
| `translation` | Localization |
| `visitor-management` | Facility |
| `voip` | Communication |
| `warehouse-management` | Logistics |
| `web-collaboration` | Collaboration |
| `web-conferencing` | We have video-conferencing |
| `whistleblowing` | Compliance |

### Our Categories publiccode.yml Doesn't Have (60+ categories)

We have more granular technical/developer categories:

**Developer-specific (not in publiccode.yml):**
- `relational-database`, `document-database`, `graph-database`, `key-value-store`, `time-series-database`, `vector-database`
- `message-queue`, `event-streaming`, `pubsub`
- `serverless-functions`, `container-orchestration`, `container-registry`, `container-runtime`
- `object-storage`, `block-storage`, `file-storage`
- `api-gateway`, `service-mesh`, `load-balancer`, `dns`, `vpn`
- `secrets-management`, `identity-provider`, `certificate-management`, `waf`
- `metrics-monitoring`, `log-management`, `distributed-tracing`, `alerting`
- `ci-cd`, `gitops`, `infrastructure-as-code`, `artifact-repository`, `source-control`
- `ml-platform`, `llm-inference`, `feature-store`
- `etl`, `data-warehouse`, `data-lake`
- etc.

**Cloud/Infrastructure (not in publiccode.yml):**
- `baas`, `paas`, `infrastructure-as-a-service-iaas`
- `cdn`, `cloud-database`, `cloud-storage`
- `edge-computing`
- etc.

---

## Analysis & Recommendations

### Key Insight: Different Purposes

| publiccode.yml | Our Taxonomies |
|---------------|----------------|
| Government software discovery | Alternative software discovery |
| "What category is this software?" | "What can replace my current tool?" |
| Single classification | Multi-faceted classification |
| Business/admin focus | Business + Developer focus |

### Recommendation: Hybrid Approach

**Option 1: Add publiccode.yml as 5th taxonomy (Recommended)**

```json
applicationCategory: {
  technical: ["api-gateway"],
  business: ["communication"],
  developer: ["ci-cd"],
  platforms: ["linux"],
  publiccode: ["content-management", "collaboration"]  // NEW
}
```

**Pros:**
- Preserve our rich developer taxonomy
- Enable mapping FROM publiccode.yml when scraping government sources
- No data loss

**Cons:**
- Products may have redundant categories across taxonomies
- More complex UI filtering

**Option 2: Create mapping file only**

```json
// publiccode-category-map.json
{
  "content-management": {
    "mapTo": { "technical": ["content-management-system"] }
  },
  "crm": {
    "mapTo": { "technical": ["customer-relationship-management"] }
  }
}
```

**Pros:**
- No schema change needed
- Scrapers translate at ingest time

**Cons:**
- Lossy - some publiccode categories have no equivalent
- Can't round-trip back to publiccode.yml

**Option 3: Merge into existing taxonomies**

Add missing categories from publiccode.yml into our existing taxonomies.

**Pros:**
- Single system
- Richer coverage

**Cons:**
- Mixes different classification purposes
- Some categories don't fit well (e.g., `whistleblowing`)

---

## Specific Gaps to Consider Filling

Even without publiccode.yml alignment, we're missing some useful categories:

| Category | Why Useful |
|----------|------------|
| `compliance-management` | GDPR tools, audit software |
| `customer-service` | Help desk, ticketing |
| `learning-management-system` | LMS platforms |
| `it-asset-management` | Asset tracking |
| `geographic-information-systems` | GIS/mapping |

---

## Platform Mapping

publiccode.yml platforms map well to our platforms taxonomy:

| publiccode.yml | Ours | Notes |
|---------------|------|-------|
| `web` | `online` | Different term, same meaning |
| `windows` | `windows` | ✓ |
| `mac` | `mac` | ✓ |
| `linux` | `linux` | ✓ |
| `ios` | `iphone`, `ipad` | We split by device |
| `android` | `android`, `android-tablet` | We split by device |

**Recommendation:** Add `web` as alias for `online`, add `ios` as parent for iphone/ipad.

---

## Conclusion

Our taxonomy system and publiccode.yml serve different purposes and audiences:

1. **Keep both** - They complement each other
2. **Add mapping** - For government source ingestion
3. **Consider adding publiccode.yml as 5th taxonomy** - For interoperability
4. **Fill gaps** - Add missing useful categories to our system

The government sources (SILL, opencode.de, developers.italia.it) will provide publiccode.yml categories. We should be able to:
1. Store them (either as 5th taxonomy or in a mapping)
2. Use them for search/filter when users want "government-vetted" software
3. Not lose our rich developer-focused taxonomy
