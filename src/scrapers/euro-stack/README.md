Starter scraper for the `euro-stack` source.

Usage
- Inspect https://euro-stack.com/ to find the correct HTML selectors for projects/posts.
- Edit `index.ts` and update the selectors inside the `.each` call.
- The `run()` function returns an array of `Software` records (see `src/core/schema.ts`).

Notes
- Keep raw downloads in `data/raw/euro-stack/` when running scrapes to preserve provenance.
- Add pagination handling if the source has multiple pages.
