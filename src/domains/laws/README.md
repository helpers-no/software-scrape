# Laws Domain

GDPR, Digital Services Act, AI Act, national regulations.

## Status

Not yet implemented.

## Planned Structure

```
laws/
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

- EUR-Lex (EU legislation)
- National government portals
- GDPR enforcement tracker
- Compliance databases
