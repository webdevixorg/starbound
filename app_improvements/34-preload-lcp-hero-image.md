# Optimize Largest Contentful Paint (LCP) with Hero Image Preloading

## Issue
Currently, the hero slider's images are loaded using standard `<img>` tags inside a client-side slider component. Because the slider takes time to initialize and render, the browser discovers the hero image late in the page lifecycle. This delays the Largest Contentful Paint (LCP) metric, which negatively impacts SEO and perceived performance.

## Proposed Improvement
Explicitly preload the first slide's image (the LCP element) in the `<head>` of the document or prioritize it using Next.js native features.

## Implementation Steps
1. Add a `<link rel="preload" href={homepageView.heroSlides[0].image} as="image" />` to the `<head>` tag in the layout or page component.
2. Alternatively, migrate the hero image rendering to the Next.js `<Image>` component and add the `priority={index === 0}` prop to the first slide. This automatically injects a preload tag and tells the browser to fetch it immediately with high priority.
