# Events Domain

Tech conferences, meetups, webinars.

## Status

Not yet implemented.

## Planned Structure

```
events/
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

- Conference websites
- Meetup.com
- Eventbrite
- Tech community calendars
