# Migrations

One-time migration scripts that have been run and are kept for reference.

## Scripts

| Script | Purpose | Status |
|--------|---------|--------|
| `migrate-category-aliases.ts` | Migrate category aliases to canonical-categories.json | Completed |
| `fix-taxonomy-mappings.ts` | Fix taxonomy mapping inconsistencies | Completed |
| `archive/migrate-products.ts` | Early product migration script | Archived |

## Usage

These scripts are not part of the regular build pipeline. They were run once to migrate data and are kept here for reference.

To run a migration script if needed:

```bash
npx ts-node src/migrations/<script-name>.ts
```

## Adding New Migrations

When creating a new migration:

1. Create the script in this directory
2. Add a description to this README
3. Run the migration
4. Mark as completed in this README
