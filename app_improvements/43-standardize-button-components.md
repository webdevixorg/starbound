# Standardize Button Components

## Issue
Throughout `page.tsx`, we are writing raw Tailwind classes for Call-To-Action buttons (e.g., `<Link className="inline-block bg-[#e05c0b] hover:bg-orange-700 text-white font-extrabold uppercase..." />`). As we adjust padding, typography, and corner rounding for the hero section and other areas, we have to manually update every single button instance. This leads to visual inconsistencies and makes global design tweaks tedious.

## Proposed Improvement
Extract a reusable `<Button>` component or define standard CSS component classes (e.g., `.btn-primary`) in the global stylesheet.

## Implementation Steps
1. Create a `Button.tsx` component in `frontend/components/UI/`.
2. Support `variant` props (e.g., `'primary'`, `'secondary'`, `'outline'`) and `size` props (e.g., `'sm'`, `'md'`, `'lg'`).
3. Replace all inline Tailwind CTA buttons in the hero section, promotional banners, and product cards with this unified `<Button>` component.
