# Documentation

## Structure

```
docs/
├── DATA-FLOW.md              # How data flows through the system, scripts, test suite
├── FOLDER-STRUCTURE.md       # Project folder organization
├── software-catalog-spec.md  # Current schema specification
├── plans/
│   ├── completed/            # Implemented plans (historical reference)
│   ├── active/               # Currently being worked on
│   └── backlog/              # Planned but not started
└── reference/                # External docs, PDFs, standards, analysis
    ├── category-comparison.md           # Analysis: our taxonomies vs publiccode.yml
    ├── publiccode.md                    # Publiccode.yml standard reference
    ├── REQ-hugo-data-output.md          # Requirements doc
    └── Cloud-Sovereignty-Framework.pdf
```

## Key Documents

| Document | Purpose |
|----------|---------|
| `DATA-FLOW.md` | Data pipeline, scripts, weekly workflow, test suite |
| `FOLDER-STRUCTURE.md` | Project directory organization |
| `software-catalog-spec.md` | Schema specification for catalog files |

## Plans

Plans document implementation decisions and approaches. They're kept for historical context so LLMs can understand why things were built a certain way.

- **completed/** - Implemented. Read these to understand architectural decisions.
- **active/** - Currently being implemented. Check before starting related work.
- **backlog/** - Planned but not started. May be outdated.

## Reference

External documentation and standards referenced by the project.
