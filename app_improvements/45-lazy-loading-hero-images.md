# Implement Lazy Loading for Hero Slider Images

## Issue
Currently, all images within the hero slider (the active slide as well as all subsequent hidden slides) are loaded simultaneously via standard `<img>` tags. As we expand the width of the hero section to `1700px` and display massive, high-resolution imagery, loading 3+ full-resolution hero images simultaneously blocks the main thread and severely hurts the Largest Contentful Paint (LCP) performance score for the homepage.

## Proposed Improvement
Optimize the hero section by eager-loading only the very first slide's image, and lazy-loading all subsequent slides.

## Implementation Steps
1. Utilize the `next/image` component instead of standard `<img>` tags in the `SplideSlide` loop.
2. For the image inside the first slide (`index === 0`), apply the `priority={true}` property so Next.js preloads it immediately to secure a fast LCP.
3. For all other slides (`index > 0`), ensure `loading="lazy"` is applied (which is the default in `next/image`) so they only begin fetching when the user interacts or the slider is about to transition.
