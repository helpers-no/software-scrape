# Switching.software Scraper

Scrapes ethical software alternatives from [switching.software](https://switching.software/), a community-maintained directory of privacy-conscious alternatives to well-known software.

## Features

- **70 "replace" pages** mapping proprietary software to ethical alternatives
- **150-200 unique software products** with descriptions
- **Platform detection** (Windows, macOS, Linux, Android, iOS, Web)
- **Open source and self-hosted indicators**
- **CC-BY-SA 4.0 license** - descriptions can be used with attribution
- **Resumable** - uses cached HTML files to avoid re-fetching
- **Rate limited** - 1 second between requests to be respectful

## Usage

### Full Workflow

**Run inside devcontainer.** See [CLAUDE.md](../../../CLAUDE.md).

```bash
# Step 1: Scrape switching.software
npm run scrape switching-software

# Step 2: Run tests (validates output)
npm test

# Step 3: Build catalog (merge to catalog/)
npm run catalog:build

# Step 4: Validate catalog
npm run catalog:validate
```

### Run Scraper Only

```bash
npm run scrape switching-software
```

### Output Files

Two normalized output files are generated in `scraped/normalized/`:

| File | Description |
|------|-------------|
| `switching-software.json` | Software products (150-200 records) |
| `switching-software-alternatives.json` | Alternative mappings (70 records) |

## How It Works

The scraper runs in 5 phases:

### Phase 1: Index Discovery
- Fetches `https://switching.software/`
- Extracts all `/replace/{slug}/` URLs from navigation
- Output: `scraped/raw/switching-software/index.html`

### Phase 2: Replace Page Fetching
- Fetches each replace page (70 pages)
- 1 second delay between requests
- Output: `scraped/raw/switching-software/replace/{slug}.html`

### Phase 3: Alternative Parsing
- Parses each replace page HTML
- Extracts: name, description, website, platforms
- Detects: open source status, self-hosted capability

### Phase 4: Normalization
- Deduplicates products (same software may appear on multiple pages)
- Generates unique IDs (kebab-case slugs)
- Adds source attribution with CC-BY-SA-4.0 license

### Phase 5: Output
- Writes `switching-software.json` (products)
- Writes `switching-software-alternatives.json` (mappings)

## Data Structures

### Software (switching-software.json)

```json
{
  "id": "nextcloud",
  "name": "Nextcloud",
  "description": "Self-hosted productivity platform offering file storage, document editing, calendars, contacts, video calling, and text chat",
  "homepage": "https://nextcloud.com",
  "categories": [],
  "tags": ["open-source", "self-hosted"],
  "platforms": ["windows", "macos", "linux", "android", "ios", "web"],
  "sources": [{
    "sourceName": "switching.software",
    "sourceUrl": "https://switching.software/replace/google-drive/",
    "license": "CC-BY-SA-4.0",
    "fetchedAt": "2025-01-15T10:30:00Z"
  }],
  "updatedAt": "2025-01-15"
}
```

### Alternative (switching-software-alternatives.json)

```json
{
  "id": "google-drive",
  "name": "Google Drive & Docs",
  "solutions": ["nextcloud", "cryptpad", "syncthing", "etherpad"],
  "source": {
    "sourceName": "switching.software",
    "sourceUrl": "https://switching.software/replace/google-drive/",
    "fetchedAt": "2025-01-15T10:30:00Z"
  }
}
```

## Platform Detection

Platforms are detected from description text using keywords:

| Platform | Keywords |
|----------|----------|
| `windows` | "Windows" |
| `macos` | "macOS", "Mac OS", "Mac", "OSX" |
| `linux` | "Linux", "Ubuntu", "Debian", "Fedora" |
| `android` | "Android", "F-Droid", "Google Play" |
| `ios` | "iOS", "iPhone", "iPad", "App Store" |
| `web` | "browser", "web-based", "online" |

## Open Source Detection

Products are tagged as `open-source` if description contains:
- "open source", "open-source", "opensource"
- "libre", "free software", "FOSS", "FLOSS"
- License names: "GPL", "MIT", "Apache", "BSD"

## Self-Hosted Detection

Products are tagged as `self-hosted` if description contains:
- "self-hosted", "self hosted", "selfhosted"
- "host your own", "run your own", "own server"

## Cached Files

Raw HTML is cached in `scraped/raw/switching-software/` to enable:
- Resumable runs (skip already-fetched pages)
- Re-parsing without re-fetching
- Debugging and inspection

```
scraped/raw/switching-software/
├── index.html              # Main page with all /replace/ links
└── replace/                # Individual replace pages
    ├── google-drive.html
    ├── slack.html
    ├── zoom.html
    └── ...
```

## ID Mapping

Two mapping files normalize IDs to canonical catalog IDs:

### Product Mapping (`switching-software-product-map.json`)

Maps product names to canonical IDs:

| switching.software | Canonical ID |
|--------------------|--------------|
| `element` | `element` |
| `matrix` | `element` |
| `jitsi` | `jitsi-meet` |
| `mozilla-firefox` | `firefox` |

### Category Mapping (`switching-software-category-map.json`)

Maps replace page slugs to technical categories:

| Replace Page | Category |
|--------------|----------|
| `google-drive` | `cloud-storage` |
| `slack` | `team-chat` |
| `zoom` | `video-conferencing` |
| `adobe-photoshop` | `image-editing` |

## License

The content from switching.software is licensed under **CC-BY-SA 4.0**.

When using descriptions, include attribution:
```json
{
  "descriptionSource": {
    "sourceName": "switching.software",
    "sourceUrl": "https://switching.software/replace/google-drive/",
    "license": "CC-BY-SA-4.0"
  }
}
```

## Files

```
src/scrapers/switching-software/
├── index.ts                              # Main scraper (run function)
├── types.ts                              # TypeScript interfaces
├── switching-software-product-map.json   # Product ID mapping
├── switching-software-category-map.json  # Category mapping
└── README.md                             # This file
```

## Development

### Force re-fetch

Delete the cached HTML files to force re-fetching:

```bash
rm -rf scraped/raw/switching-software/
npm run scrape switching-software
```

### Force re-fetch single page

```bash
rm scraped/raw/switching-software/replace/google-drive.html
npm run scrape switching-software
```
