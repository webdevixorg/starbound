# Typography Standardization

## Overview
Currently, specific font sizes like `text-[16px]` are hardcoded directly into components to match exact designs. While fine for quick visual tweaks, this practice leads to inconsistency across the UI over time.

## Suggested Improvement
1. **Tailwind Base Config**: We should adjust the base Tailwind text sizes (like `text-base`, `text-lg`) to match the brand's design system in `tailwind.config.ts`.
2. **Global Application**: Replace arbitrary pixel values (e.g., `text-[16px]`, `text-[13.5px]`) with standardized class names to guarantee that headings and body copy remain consistent across all components.
