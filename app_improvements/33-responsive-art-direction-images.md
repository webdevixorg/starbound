# Implement Art Direction for Hero Images

## Issue
Currently, the hero slider utilizes a single, large image for all screen sizes via a standard `<img>` tag. While the layout and typography have been optimized for mobile, delivering a massive desktop-sized hero image to mobile devices wastes bandwidth, harms Core Web Vitals (LCP), and often results in awkward cropping of the image subject.

## Proposed Improvement
Implement "Art Direction" for the hero section using the HTML5 `<picture>` element or Next.js `<Image>` component with custom loaders. This allows the backend to serve a distinct, mobile-optimized (vertical/square) crop of the hero image for smaller screens and the wide desktop image for larger screens.

## Implementation Steps
1. **Backend Update:** Update the `HomepageCustomization` and `HeroSlide` models/types to support an optional `mobileImage` field.
2. **UI Component:** In `page.tsx`, replace the `<img>` tag with a `<picture>` tag:
   ```tsx
   <picture>
     <source media="(max-width: 768px)" srcSet={slide.mobileImage || slide.image} />
     <img src={slide.image} alt={slide.title} className="w-full h-full object-cover" />
   </picture>
   ```
3. **Performance Win:** This ensures mobile browsers only download the smaller, correctly proportioned image, immediately improving loading speed and visual composition on mobile.
