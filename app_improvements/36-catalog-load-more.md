# Implement 'Load More' Pagination for Catalog Section

## Issue
Currently, the "Our Catalog" section is hardcoded to show exactly one row of 5 products (`.slice(0, 5)`). If users want to explore more products within those categories (Trending, Best Sellers, New Arrivals) without navigating away from the homepage, they currently have no way to do so.

## Proposed Improvement
Add a "Load More" button (or infinite scroll) beneath the 5-item grid. When the user clicks the button, the frontend should dynamically fetch and append the next batch of products (e.g., the next 5 or 10 items) without requiring a full page reload.

## Implementation Steps
1. Enhance the `useHomepageData` hook (or component state) to track a `page` or `limit` parameter for the active catalog tab.
2. Add a beautifully styled "View More" CTA button below the grid.
3. On click, fetch the next set of results and append them to the existing `getActiveProducts()` array.
4. Implement a loading spinner inside the button while the fetch is in progress to maintain a premium feel.
