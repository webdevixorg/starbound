# Improve Image Loading Experience

## Issue
Currently, when images are loaded from external sources (like `https://prestashop.codezeel.com`) or take a moment to download, there might be a blank space or layout shift before the image appears.

## Proposed Improvement
Implement a generic Image component that wraps Next.js `<Image>` (or standard `<img>` if used elsewhere) with a skeleton loading state using `react-loading-skeleton`. This aligns with the UX pattern guidelines to avoid standard spinner icons and improve perceived performance.

## Implementation Steps
1. Create a `SkeletonImage` component in `frontend/components/`.
2. Use Next.js `<Image>` component's `onLoadingComplete` (or `onLoad` in newer versions) prop to toggle a loaded state.
3. Show a skeleton overlay (`<Skeleton height="100%" />`) while `isLoading` is true.
4. Replace existing image tags in product cards with the new `SkeletonImage` component to provide a polished, premium feel.
