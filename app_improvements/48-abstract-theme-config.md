# Abstract CSS Theme Variables into a Unified Tailwind Config

## The Problem
During the recent visual redesign to match the Codezeel Autokart theme, many hardcoded hex colors (`#e05c0b`, `#f5f5f5`) and specific border radii (`rounded-[5px]`) were injected directly into components like `Header.tsx`, `page.tsx`, and `ProductCardGrid.tsx`. While this achieves the visual goal, it creates severe technical debt. If the brand color changes in the future, developers will have to manually hunt down every instance of `bg-[#e05c0b]`, `text-[#e05c0b]`, and `border-[#e05c0b]`.

## Proposed Solution
We should abstract these specific values into our `tailwind.config.ts`. 

1. **Brand Colors:** Define `theme.colors.brand.primary` as `#e05c0b` and `theme.colors.brand.background` as `#f5f5f5`.
2. **Border Radii:** Define a custom border radius token, e.g., `theme.borderRadius.theme` as `5px`.
3. **Component Refactoring:** Replace all hardcoded inline utility classes (e.g., `text-[#e05c0b]`) with their semantic Tailwind equivalents (e.g., `text-brand-primary`, `rounded-theme`).

## Benefits
- **Maintainability:** A single source of truth for the entire application's aesthetic.
- **Theming:** Paves the way for user-customizable themes (e.g., changing the primary color via the admin panel) by eventually mapping these config values to CSS variables.
- **Consistency:** Ensures no stray colors or irregular corner radiuses accidentally slip into future components.
