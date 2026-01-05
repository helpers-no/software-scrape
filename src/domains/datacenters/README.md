# Datacenters Domain

EU and sovereign cloud providers, colocation facilities.

## Status

Not yet implemented.

## Planned Structure

```
datacenters/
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

- Cloud provider websites
- Datacenter location databases
- EU sovereign cloud initiatives
- GAIA-X participants
