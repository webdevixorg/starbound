# Optimize Font Loading

## Overview
To improve First Contentful Paint (FCP) and reduce Cumulative Layout Shift (CLS), we should optimize our web font loading strategy.

## Steps to Implement
1. Review `app/layout.tsx` to ensure `next/font/google` is optimally configured (e.g., using `display: 'swap'`).
2. Preload critical fonts if necessary.
3. Configure font fallbacks using `adjustFontFallback` if applicable to minimize the visual jump when the custom font loads.
