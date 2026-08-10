# Theme Abstraction for Component Backgrounds

## Overview
Currently, background colors for generic UI components like product card image areas are hardcoded using tailwind arbitrary values (`bg-[#f5f5f5]`) or generic colors (`bg-gray-100`). Changing the design (e.g. from a gray background to a white background) requires hunting down every individual component instance across the application.

## Suggested Improvement
1. **Semantic Tailwind Colors**: We should configure semantic colors in `tailwind.config.ts` such as `bg-surface`, `bg-surface-muted`, and `bg-surface-alt`. 
2. **Implementation**: Replace all instances of `bg-[#f5f5f5]` and `bg-gray-100` on structural components (like card image wrappers) with `bg-surface-muted`. This will allow us to globally change all subtle component backgrounds instantly by editing a single variable in the config file.
