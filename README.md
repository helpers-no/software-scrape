# Software Scrape

A tool to discover, categorize, and map relationships between software tools and services.

## Purpose

This repository contains tools that gather information about software tools and services. The main goals are:

1. **Categorize software** - Organize tools by their function and purpose
2. **Map alternatives** - Connect software tools that serve similar purposes
3. **Discover relationships** - Find connections between proprietary and open-source alternatives

### Example Use Case

Find the relationship between:
- Microsoft Word ↔ LibreOffice Writer ↔ Google Docs
- Adobe Photoshop ↔ GIMP ↔ Photopea
- Slack ↔ Microsoft Teams ↔ Mattermost

## Features

- Software categorization by type (word processors, spreadsheets, design tools, etc.)
- Alternative mapping between commercial and open-source tools
- Service comparison and feature matching
- Relationship graph between connected software

## Getting Started

*Documentation coming soon*

## Project Structure

```
software-scrape/
├── README.md
└── .gitignore
```

## Contributing

Contributions are welcome! Please feel free to submit issues and pull requests.

## todo
I think that there are many sources of catalogs that we can scrape. And each catalog will require dedicated script for scraping. But there are also common code that can be used by the various scrapers.
schema for the data we collect ( categories, sw, etc) must be defined.
I’m not sure if the data we collect should be stored as json files or if we must use a SQLite .
Suggest a structure for the repo


