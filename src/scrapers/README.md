# Scrapers Index

This file lists implemented scrapers and those planned for later. Use the simple by-source layout: one folder per source under `src/scrapers/<source>/`.

## Registry

### Implemented

| Source | Folder | Notes |
|--------|--------|-------|
| euro-stack | `euro-stack/` | Template scraper with 1,100+ solutions, categories, and alternatives |

### Planned

Priority levels: **P1** (next up), **P2** (high value), **P3** (medium), **P4** (lower)

| Priority | Source | Folder | Value for sovereignsky.no | Legal Status | Complexity |
|:--------:|--------|--------|---------------------------|--------------|------------|
| **P1** | [switching.software](https://switching.software) | `switching-software/` | Curated ethical/privacy alternatives. EU-friendly recommendations aligned with sovereignty goals. | **CC-BY-SA 4.0** - Legal with attribution | Low |
| **P1** | [European Commission OSS](https://code.europa.eu) | `ec-oss/` | EU government open-source projects. Official EU endorsement adds credibility for sovereignty claims. | **Public data** - EU government resource | Medium |
| **P1** | [Prism Break](https://prism-break.org) | `prism-break/` | Privacy/security focused alternatives. Well-structured data, anti-surveillance focus. | **CC0/GPL-3.0** - Public domain | Low |
| **P2** | [privacyguides.org](https://privacyguides.org) | `privacyguides/` | Privacy-vetted tools with detailed evaluation criteria. Trusted community recommendations. | **CC-BY-SA 4.0** - Legal with attribution | Low |
| **P2** | [Open Source Alternatives](https://opensourcealternatives.org) | `oss-alternatives/` | Direct open-source alternatives to proprietary software. Clear replacement mappings. | **Verify** - Check ToS | Low |
| **P2** | [FSFE](https://fsfe.org) | `fsfe/` | Free Software Foundation Europe. EU open-source advocacy, software directories, policy alignment. | **Verify** - Likely permissive | Medium |
| **P2** | [AlternativeTo](https://alternativeto.net) | `alternativeto/` | Largest alternatives database. Massive volume of alternative mappings and user reviews. | **Verify ToS** - robots.txt blocks /api/, public pages allowed | Medium-High |
| **P3** | [Flathub](https://flathub.org) | `flathub/` | Open-source desktop apps with structured metadata. Good for Linux/desktop software. | **Public API** - Legal via API | Low |
| **P3** | [GitHub Topics](https://github.com/topics) | `github-topics/` | Open-source project discovery by topic. Repository metadata and stars. | **API with ToS** - Legal with rate limits | Medium |
| **P3** | [Product Hunt](https://producthunt.com) | `product-hunt/` | New product discovery, recent launches. Good for trending tools. | **API** - Requires API key | Low |
| **P3** | [Awesome Lists](https://github.com/sindresorhus/awesome) | `awesome-lists/` | Curated open-source collections. Community-vetted quality tools. | **Various licenses** - Most are MIT/CC | Medium |
| **P4** | [NPM Registry](https://npmjs.com) | `npm/` | JavaScript packages. Developer tools focus, less relevant for end-user software. | **Public API** - Legal | Low |
| **P4** | [PyPI](https://pypi.org) | `pypi/` | Python packages. Developer tools focus, less relevant for end-user software. | **Public API** - Legal | Low |
| **P4** | [Snapcraft](https://snapcraft.io) | `snapcraft/` | Snap packages. Ubuntu-focused, limited cross-platform relevance. | **Public API** - Legal | Low |
| **P4** | [AppImageHub](https://appimage.github.io) | `appimage/` | Desktop packaging. Smaller catalog, niche audience. | **Open source** - Legal | Low |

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
| switching.software | Yes | Yes | Yes | Yes (CC-BY-SA) |
| European Commission OSS | Yes | Yes | No | Yes (Public) |
| Prism Break | Yes | Yes | Yes | Yes (CC0) |
| privacyguides.org | Yes | Yes | No | Yes (CC-BY-SA) |
| AlternativeTo | Yes | Yes | Yes | **No** (proprietary) |
| Flathub | Yes | Yes | No | Yes (from AppStream) |
| GitHub Topics | Yes | Yes | No | Yes (from README) |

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

# Step 2: Build catalog (merges to catalog/)
npm run catalog:build

# Step 3: Validate against schemas
npm run catalog:validate
```

## Guidelines

- Each scraper folder should export a `run()` function that returns `Software[]` (see `src/core/schema.ts`)
- Keep raw downloads in `scraped/raw/<source>/` and write normalized output to `scraped/normalized/<source>.json`
- Create mapping files for ID normalization:
  - `<source>-product-map.json` - Maps source product IDs to canonical IDs
  - `<source>-category-map.json` - Maps source categories to taxonomy IDs
- Add a `README.md` in each scraper folder documenting selectors, pagination, and any auth requirements
- Use `euro-stack/euro-stack-plan.md` as a template for new scrapers
- **Always verify Terms of Service** before implementing a scraper for sources marked "Verify"

## Sources

- [switching.software license](https://switching.software/about/) - CC-BY-SA 4.0
- [Privacy Guides license](https://privacyguides.org/en/about/) - CC-BY-SA 4.0
- [PRISM Break on GitHub](https://github.com/prism-break/prism-break) - CC0/GPL-3.0
- [Flathub API discussion](https://github.com/flathub/website/issues/32) - Public API confirmed
