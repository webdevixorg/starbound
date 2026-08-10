# Component Modularity and Lazy Loading

## Overview
As we continue to build out the front page with custom blocks like `DealAndFeaturedSection`, `ProductCardGrid`, `BigHero`, etc., `page.tsx` is becoming extremely large, and we are importing many heavy components simultaneously. This could lead to a slow initial page load.

## Suggested Improvement
1. **Dynamic Imports**: We should start utilizing Next.js `dynamic` imports for below-the-fold components (like the `DealAndFeaturedSection`, Blog sections, and Testimonials).
2. **Intersection Observer Hooks**: For sections that depend on API data fetching (like `fetchProductsForSections`), we can wrap them in an Intersection Observer so the data isn't fetched until the user scrolls near the section, saving bandwidth and improving time-to-interactive.
3. **Component Refactoring**: Extract the large `page.tsx` sections into a dedicated `frontend/components/Home` folder so `page.tsx` acts simply as an orchestrator and not a 1000-line monolithic file.
