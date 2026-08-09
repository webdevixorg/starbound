# Dynamic Banner Groups

## Suggested Improvement

Instead of hardcoding banner position names like `home_triple_1`, `home_triple_2`, and `home_triple_3` in the `page.tsx` file for the Triple Promo Banners section, we should introduce a "Banner Group" entity in the database.

## Rationale

Currently, the frontend iterates over a static array of string identifiers to place banners on the page. By associating banners with a `BannerGroup` (e.g., "Homepage Middle Triple") and fetching them as a collection:

1. **Flexibility:** Administrators can easily add a 4th banner or reduce it to 2 banners without needing code changes.
2. **Reusability:** Banner groups can be easily dropped into different pages (like categories or blogs) simply by querying the group ID or slug.
3. **Cleaner Frontend Logic:** The frontend simply maps over whatever is returned by the API for that group, reducing hardcoded layout logic.
