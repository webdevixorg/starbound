# Extract Homepage Data Fetching Logic

## Issue
The `page.tsx` file for the main homepage contains a massive `useEffect` block responsible for fetching products, site settings, blog posts, testimonials, and banners. This makes the component highly complex, harder to test, and difficult to maintain. 

## Proposed Improvement
Extract all data fetching and state management logic out of `page.tsx` and into a custom React hook (e.g., `useHomepageData`). This will significantly clean up the page component, adhering to the principle of separation of concerns.

## Implementation Steps
1. Create a new file `frontend/hooks/useHomepageData.ts`.
2. Move all state variables (`loading`, `dataError`, `homepageView`, `trendingProducts`, `bestSellers`, etc.) and the main `useEffect` into this hook.
3. Return the state variables from the hook.
4. In `page.tsx`, simply call `const { loading, homepageView, ... } = useHomepageData()` and focus the component entirely on presentation and layout.
