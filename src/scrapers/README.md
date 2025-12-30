# Scrapers Index

This file lists implemented scrapers and those planned for later. Use the simple by-source layout: one folder per source under `src/scrapers/<source>/`.

---

## Creating a New Scraper

**Just say:**
```
Create a new scraper for: {name from list below}
```

**LLM INSTRUCTIONS:** When user says "create a new scraper for:", you MUST:
1. Create a feature branch: `git checkout -b feature/{source-name}-scraper`
2. Read `src/scrapers/SCRAPER-TEMPLATE.md` and `src/scrapers/FIELD-MAPPING-TEMPLATE.md`
3. Run `ls scraped/normalized/` to see existing output pattern
4. Create PLAN.md with output files defined (products, categories, alternatives)
5. Create FIELD-MAPPING.md documenting source → catalog field mappings
6. Stop and show user the output files section for approval before coding

See [SCRAPER-TEMPLATE.md](./SCRAPER-TEMPLATE.md) and [FIELD-MAPPING-TEMPLATE.md](./FIELD-MAPPING-TEMPLATE.md) for full checklist.

---

## Registry

### Implemented

| Source | Folder | Target Personas | Products | Categories | Alternatives | Notes |
|--------|--------|-----------------|----------|------------|--------------|-------|
| euro-stack | `euro-stack/` | business, sovereignty, enterprise | Yes | Yes | Yes | Template scraper with 1,100+ solutions |
| switching.software | `switching-software/` | privacy-conscious, end-user, self-hoster | Yes | No | Yes | Privacy-focused alternatives. CC-BY-SA 4.0 |
| cncf-landscape | `cncf-landscape/` | developer, technical | Yes | Yes | No | 1,354 cloud-native tools. CC-BY-4.0 licensed |
| cloud-service-map | `cloud-service-map/` | developer, technical, cost-conscious | Yes | Yes | Yes | 582 AWS/Azure/GCP service equivalents |
| openalternative | `openalternative/` | developer, cost-conscious | Yes | Yes | Yes | 1,800+ open source alternatives with GitHub stats |

### Planned

Priority levels: **P1** (next up), **P2** (high value), **P3** (medium), **P4** (lower)

#### Developer-Focused Sources (Cloud/Infrastructure Alternatives)

| Priority | Source | Folder | Target Personas | Value | Legal Status | Complexity |
|:--------:|--------|--------|-----------------|-------|--------------|------------|
| **P1** | [awesome-selfhosted](https://awesome-selfhosted.net) | `awesome-selfhosted/` | developer, self-hoster | 2,000+ self-hosted alternatives. Active community, excellent categorization. | **CC-BY-SA 3.0** - Legal with attribution | Low |
| **P2** | [awesome-selfhosted-aws](https://github.com/zackproser/aws-react-terraform-github-actions) | `awesome-selfhosted-aws/` | developer, cost-conscious | AWS service alternatives. Direct cloud service mappings. | **MIT** - Fully legal | Low |
| **P2** | [Hacker News "Awesome" lists](https://github.com/topics/awesome) | `awesome-hn/` | developer | Curated dev tool collections by category. | **Various** - Most MIT/CC | Medium |
| **P3** | [OpenAlternative](https://openalternative.co) | `openalternative/` | developer, cost-conscious | Open-source SaaS alternatives. Modern UI, active updates. | **Verify** - Check ToS | Low |

#### Cloud Service Equivalents (AWS/Azure/GCP Mapping)

| Priority | Source | Folder | Target Personas | Value | Legal Status | Complexity |
|:--------:|--------|--------|-----------------|-------|--------------|------------|
| **P2** | [in28minutes/learning-paths](https://github.com/in28minutes/learning-paths-cloud-and-devops/blob/main/aws-vs-azure-vs-gcp.md) | `cloud-service-map/` | developer, technical | ~40 service mappings in markdown tables. Compute, storage, database, networking. | **Check license** | Low |
| **P2** | [CloudComparer](https://github.com/ilyas-it83/CloudComparer) | `cloud-comparer/` | developer, technical | Interactive comparison site with YAML data. | **MIT** - Fully legal | Low |
| **P3** | [milanm/Cloud-Product-Mapping](https://github.com/milanm/Cloud-Product-Mapping) | `cloud-product-map/` | developer, technical | Visual infographic with all major services. PDF/PNG format. | **Check license** | Medium |

**Use case:** Creates `isSimilarTo` mappings between equivalent cloud services (e.g., AWS RDS ↔ Azure Database ↔ Cloud SQL ↔ self-hosted PostgreSQL).

**Note:** Google Cloud Service Comparison is now implemented as `cloud-service-map/`.

#### Privacy & Sovereignty Sources

| Priority | Source | Folder | Target Personas | Value | Legal Status | Complexity |
|:--------:|--------|--------|-----------------|-------|--------------|------------|
| **P1** | [EuroAlternative](https://euroalternative.co) | `euroalternative/` | sovereignty, business, enterprise | 265 European alternatives to US tech. GDPR-focused, country filters. | **Verify** - Check ToS | Low |
| **P1** | [European Commission OSS](https://code.europa.eu) | `ec-oss/` | sovereignty, enterprise | EU government open-source projects. Official EU endorsement. | **Public data** - EU government resource | Medium |
| **P1** | [Prism Break](https://prism-break.org) | `prism-break/` | privacy-conscious, self-hoster | Privacy/security focused alternatives. Anti-surveillance focus. | **CC0/GPL-3.0** - Public domain | Low |
| **P2** | [privacyguides.org](https://privacyguides.org) | `privacyguides/` | privacy-conscious, end-user | Privacy-vetted tools with detailed evaluation criteria. | **CC-BY-SA 4.0** - Legal with attribution | Low |
| **P2** | [FSFE](https://fsfe.org) | `fsfe/` | sovereignty, enterprise | Free Software Foundation Europe. EU open-source advocacy. | **Verify** - Likely permissive | Medium |

#### General Alternatives Sources

| Priority | Source | Folder | Target Personas | Value | Legal Status | Complexity |
|:--------:|--------|--------|-----------------|-------|--------------|------------|
| **P2** | [Open Source Alternatives](https://opensourcealternatives.org) | `oss-alternatives/` | cost-conscious, developer | Direct open-source alternatives to proprietary software. | **Verify** - Check ToS | Low |
| **P2** | [AlternativeTo](https://alternativeto.net) | `alternativeto/` | end-user, business | Largest alternatives database. Massive volume of mappings. | **Verify ToS** - Public pages allowed | Medium-High |
| **P3** | [Flathub](https://flathub.org) | `flathub/` | end-user, self-hoster | Open-source desktop apps. Linux/desktop software. | **Public API** - Legal via API | Low |
| **P3** | [GitHub Topics](https://github.com/topics) | `github-topics/` | developer | Open-source project discovery. Repository metadata. | **API with ToS** - Legal with rate limits | Medium |
| **P3** | [Product Hunt](https://producthunt.com) | `product-hunt/` | business, end-user | New product discovery, trending tools. | **API** - Requires API key | Low |
| **P3** | [Awesome Lists](https://github.com/sindresorhus/awesome) | `awesome-lists/` | developer | Curated open-source collections. Community-vetted. | **Various licenses** - Most are MIT/CC | Medium |

#### Package Registries (Lower Priority)

| Priority | Source | Folder | Target Personas | Value | Legal Status | Complexity |
|:--------:|--------|--------|-----------------|-------|--------------|------------|
| **P4** | [NPM Registry](https://npmjs.com) | `npm/` | developer | JavaScript packages. Developer tools focus. | **Public API** - Legal | Low |
| **P4** | [PyPI](https://pypi.org) | `pypi/` | developer | Python packages. Developer tools focus. | **Public API** - Legal | Low |
| **P4** | [Snapcraft](https://snapcraft.io) | `snapcraft/` | end-user | Snap packages. Ubuntu-focused. | **Public API** - Legal | Low |
| **P4** | [AppImageHub](https://appimage.github.io) | `appimage/` | end-user | Desktop packaging. Smaller catalog. | **Open source** - Legal | Low |

### Legal Status Legend

| Status | Meaning |
|--------|---------|
| **CC-BY-SA 4.0** | Creative Commons Attribution-ShareAlike. Free to use with attribution. |
| **CC0/GPL-3.0** | Public domain or GPL. Free to use. |
| **Public API** | Official API available for data access. |
| **Public data** | Government or public institution data. |
| **Verify ToS** | Terms of Service should be checked before scraping. |
| **Verify** | License/terms unclear, requires investigation. |

### Priority Rationale

**P1 - Immediate Priority:**
- EU-focused or EU-endorsed sources
- Clear legal status (CC, public domain, or public APIs)
- Direct alternative relationship data
- Alignment with digital sovereignty goals

**P2 - High Value:**
- Privacy and open-source focused
- Quality curated recommendations
- Good data structure
- Legal status needs verification for some

**P3 - Medium Priority:**
- Large catalogs with useful metadata
- May require more parsing work or API keys
- Less sovereignty-focused

**P4 - Lower Priority:**
- Developer tools only
- Platform-specific
- Limited alternative data

## Data Fields & Copyright

When scraping, we must distinguish between **facts** (not copyrightable) and **creative expression** (copyrightable). This table defines what data we extract and how to handle each field type.

### Field Copyright Status

| Field | Type | Copyright Status | Handling |
|-------|------|------------------|----------|
| `name` | Fact | **Not copyrightable** | Extract directly - product names are facts |
| `identifier` | Derived | **Not copyrightable** | Generate from name (kebab-case slug) |
| `url` | Fact | **Not copyrightable** | Extract directly - URLs are facts |
| `manufacturer` | Fact | **Not copyrightable** | Extract directly - company names are facts |
| `addressCountry` | Fact | **Not copyrightable** | Extract directly - country is a fact |
| `isOpenSource` | Fact | **Not copyrightable** | Extract directly - boolean fact |
| `repository` | Fact | **Not copyrightable** | Extract directly - URLs are facts |
| `applicationCategory` | Fact | **Not copyrightable** | Categories/tags are factual classifications |
| `isSimilarTo` | Fact | **Not copyrightable** | Relationship data is factual |
| `description` | Creative | **Copyrightable** | See handling rules below |
| `reviews/ratings` | Creative | **Copyrightable** | Do not copy - extract aggregate scores only |

### Handling Descriptions

Descriptions are the main copyright concern. Follow these rules:

| Source License | Handling |
|----------------|----------|
| **CC-BY-SA 4.0** | Can use with attribution. Include source credit in `sources` field. |
| **CC0 / Public Domain** | Can use freely. Still good practice to credit source. |
| **Unknown / Proprietary** | Do NOT copy. Use one of the alternatives below. |

**Alternatives for proprietary descriptions:**

1. **Use product's own description** - Fetch from the product's official website/README
2. **Write original description** - Create a brief factual summary (1-2 sentences)
3. **Use repository description** - For open-source, use GitHub/GitLab description
4. **Leave empty** - Set to empty string, fill in later from another source

### What We Extract Per Source

| Source | Products | Categories | Alternatives | Descriptions |
|--------|:--------:|:----------:|:------------:|:------------:|
| euro-stack | Yes | Yes | Yes | Yes (verify) |
| switching.software | Yes | No | Yes | Yes (CC-BY-SA) |
| CNCF Landscape | Yes | Yes | No | Yes (CC-BY-4.0) |
| awesome-selfhosted | Yes | Yes | No | Yes (CC-BY-SA) |
| European Commission OSS | Yes | Yes | No | Yes (Public) |
| Prism Break | Yes | Yes | Yes | Yes (CC0) |
| privacyguides.org | Yes | Yes | No | Yes (CC-BY-SA) |
| AlternativeTo | Yes | Yes | Yes | **No** (proprietary) |
| Flathub | Yes | Yes | No | Yes (from AppStream) |
| GitHub Topics | Yes | Yes | No | Yes (from README) |
| Google Cloud Comparison | Yes | Yes | Yes (equivalents) | No |
| CloudComparer | Yes | Yes | Yes (equivalents) | No |

### Source Attribution

For CC-licensed descriptions, use the `descriptionSource` field to track attribution:

```json
{
  "identifier": "cryptpad",
  "name": "CryptPad",
  "description": "Privacy-focused collaborative office suite with end-to-end encryption",
  "descriptionSource": {
    "sourceName": "switching.software",
    "sourceUrl": "https://switching.software/replace/google-docs/",
    "license": "CC-BY-SA-4.0",
    "fetchedAt": "2025-01-15T10:30:00Z"
  },
  "sources": [
    {
      "sourceName": "switching.software",
      "sourceUrl": "https://switching.software/replace/google-docs/",
      "fetchedAt": "2025-01-15T10:30:00Z"
    }
  ]
}
```

Note: `sources` tracks where the product was discovered, `descriptionSource` tracks where the description text came from (these may differ).

## Workflow

The full workflow from scraping to validated catalog:

```bash
# Step 1: Run scraper (outputs to scraped/normalized/)
npm run scrape euro-stack

# Step 2: Build catalog (merges to catalog/ and generates output/)
npm run catalog:build

# Step 3: Validate against schemas
npm run catalog:validate

# Step 4: Check for duplicates (add to canonical registry if found)
npm run catalog:check-duplicates
```

### Data Flow Overview

```
Scrapers → scraped/normalized/*.json → build-catalog.ts → catalog/*.json → output/*.json
                                              ↑
                                    canonical-products.json
                                    (resolves ID aliases)
```

For the complete data flow architecture, see [docs/DATA-FLOW.md](../../docs/DATA-FLOW.md).

### Available Scripts

| Command | Purpose |
|---------|---------|
| `npm run scrape` | Run all scrapers |
| `npm run catalog:build` | Merge scraped data into catalog + generate output |
| `npm run catalog:output` | Regenerate output only (faster, no re-merge) |
| `npm run catalog:validate` | Validate catalog against schemas |
| `npm run catalog:check-duplicates` | Find potential duplicates (prints to console) |
| `npm run catalog:suggest-canonical` | Suggest new canonical entries (use `-- --apply` to add) |
| `npm run catalog:export-canonical` | Bootstrap canonical-products.json (first-time only) |

## Guidelines

- Each scraper folder should export a `run()` function that returns `Software[]` (see `src/core/schema.ts`)
- Keep raw downloads in `scraped/raw/<source>/` and write normalized output to `scraped/normalized/<source>.json`
- Create a category mapping file: `<source>-category-map.json` - Maps source categories to taxonomy IDs
- **Product ID normalization is handled globally** via `catalog/canonical-products.json`:
  - Scrapers output raw IDs (e.g., `ms-teams`, `amazon-s3`)
  - `build-catalog.ts` resolves aliases to canonical IDs (e.g., `microsoft-teams`, `aws-s3`)
  - After running your scraper, check for duplicates: `npm run catalog:check-duplicates`
  - Add any new aliases to `catalog/canonical-products.json`
  - **To rename a product:** Just add it to canonical-products.json and rebuild (see [docs/DATA-FLOW.md](../../docs/DATA-FLOW.md#renaming-a-product))
- Add a `README.md` in each scraper folder documenting selectors, pagination, and any auth requirements
- Use `euro-stack/euro-stack-plan.md` as a template for new scrapers
- **Always verify Terms of Service** before implementing a scraper for sources marked "Verify"

## Target Personas Reference

The "Target Personas" column maps to personas defined in `catalog/software-personas.json`:

| Persona | Description |
|---------|-------------|
| `developer` | Cloud service alternatives, frameworks, infrastructure |
| `business` | CRM, HR, finance, productivity tools |
| `technical` | Infrastructure, monitoring, security tools |
| `privacy-conscious` | No tracking, ethical alternatives |
| `self-hoster` | Docker/K8s deployable, own infrastructure |
| `sovereignty` | EU-based, GDPR compliant, data residency |
| `enterprise` | SLAs, compliance, vendor assessment |
| `cost-conscious` | Free/OSS alternatives, no vendor lock-in |
| `end-user` | Everyday apps, consumer software |

## Sources

- [switching.software license](https://switching.software/about/) - CC-BY-SA 4.0
- [Privacy Guides license](https://privacyguides.org/en/about/) - CC-BY-SA 4.0
- [PRISM Break on GitHub](https://github.com/prism-break/prism-break) - CC0/GPL-3.0
- [Flathub API discussion](https://github.com/flathub/website/issues/32) - Public API confirmed
- [CNCF Landscape on GitHub](https://github.com/cncf/landscape) - Apache 2.0 (code) + CC-BY-4.0 (data)
- [awesome-selfhosted on GitHub](https://github.com/awesome-selfhosted/awesome-selfhosted) - CC-BY-SA 3.0
- [Google Cloud Service Comparison](https://docs.cloud.google.com/docs/get-started/aws-azure-gcp-service-comparison) - Public documentation
- [CloudComparer on GitHub](https://github.com/ilyas-it83/CloudComparer) - MIT License
- [in28minutes cloud comparison](https://github.com/in28minutes/learning-paths-cloud-and-devops/blob/main/aws-vs-azure-vs-gcp.md) - Check license
