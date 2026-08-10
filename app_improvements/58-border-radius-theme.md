# Theme Border Radius Variables

## Overview
We currently use exact pixel border radii (like `rounded-[5px]`) inline throughout the codebase to match specific design requirements. Over time, these precise numbers can be hard to track, and updating them manually across all components for a redesign is error-prone.

## Suggested Improvement
1. **Extend Tailwind Config**: Add custom border radii to `tailwind.config.ts`, e.g., `theme: { extend: { borderRadius: { 'brand': '5px' } } }`.
2. **Apply Consistently**: Use `rounded-brand` across product cards, buttons, and deal sections. This centralizes the brand's aesthetic so a simple config change updates all border radii at once.
