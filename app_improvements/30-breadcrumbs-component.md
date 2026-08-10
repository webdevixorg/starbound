# Implement Global Breadcrumbs Component

## Issue
As the application grows with new pages like `/lists`, `/shop`, and deeper product/category routes, users may lose context of their location within the site hierarchy. Search engines also benefit from structured breadcrumb navigation to better index the site.

## Proposed Improvement
Develop a reusable, SEO-friendly `<Breadcrumbs />` component utilizing JSON-LD structured data and displaying a trail of links at the top of secondary pages. 

## Implementation Steps
1. Create a `Breadcrumbs.tsx` component in `frontend/components/`.
2. Map the current Next.js `usePathname()` into an array of path segments.
3. Render a horizontally scrolling list of links separated by chevron icons (e.g., `Home > Curated Collections`).
4. Embed a `<script type="application/ld+json">` block containing schema.org `BreadcrumbList` data for SEO.
5. Include the component in standard layouts or directly at the top of pages like `/lists` and `/shop/page.tsx`.
