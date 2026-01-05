# Media Domain

News sources, thought leaders, blogs.

## Status

Not yet implemented.

## Planned Structure

```
media/
├── scrapers/          # Data collection from sources
│   └── <source>/
│       ├── index.ts   # Main scraper entry point
│       └── types.ts   # Source-specific types
├── catalog/           # Data processing and output
│   ├── sources/       # Loaders and transformers per source
│   ├── build.ts       # Main catalog builder
│   └── types.ts       # Catalog types
└── README.md
```

## Potential Data Sources

- Tech news RSS feeds
- Blog directories
- Podcast directories
- Social media profiles
