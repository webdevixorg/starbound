# Implement Fluid Typography with CSS Clamp()

## Issue
Now that the hero slider and right promotional banners are perfectly responsive (using `h-full` and aspect ratios instead of fixed pixel heights), their heights are completely fluid and will stretch or shrink dynamically depending on the user's screen width. However, our typography (e.g., `text-2xl`, `text-sm`) is still locked to strict breakpoints (`sm:`, `md:`). This can lead to text overlapping or looking disproportionately large when the container scales down slightly within a breakpoint.

## Proposed Improvement
Replace breakpoint-based font sizes in the hero section with fluid typography using the CSS `clamp()` function. This ensures text scales smoothly on a continuous curve as the viewport resizes, rather than jumping abruptly at strict breakpoints.

## Implementation Steps
1. In `tailwind.config.ts`, extend the theme to add fluid font sizes, e.g.:
   ```javascript
   theme: {
     extend: {
       fontSize: {
         'fluid-hero-title': 'clamp(1.5rem, 4vw, 3rem)',
         'fluid-hero-desc': 'clamp(0.875rem, 1.5vw, 1.125rem)',
       }
     }
   }
   ```
2. Apply these new fluid tokens to the hero slider headings and paragraphs.
