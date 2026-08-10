# Global Skeleton Wrapper Component to Prevent Layout Shifts

## Issue
Currently, loading skeletons are hardcoded into individual pages (like `page.tsx`), requiring developers to manually ensure that the pixel dimensions of the skeleton (`h-[280px]`) precisely match the pixel dimensions of the final loaded content (`h-[280px]`). As we've seen, when these inevitably fall out of sync (or when content uses fluid aspect ratios while skeletons use fixed heights), it causes jarring layout shifts (CLS) when the data finishes loading.

## Proposed Improvement
Create a reusable `<SkeletonWrapper>` component that automatically enforces identical bounding boxes for both the loading state and the final content.

## Implementation Steps
1. Create a `SkeletonWrapper.tsx` component that accepts `isLoading`, `skeleton` (the pulse element), and `children`.
2. Rather than swapping out the DOM nodes (using ternary `? :` operators), render both elements but toggle their opacity and `pointer-events`.
3. Wrap both the skeleton and the actual content in an identical CSS Grid container where they occupy the same `grid-area: 1 / 1`. This forces the parent container to always take the size of whichever element is taller, guaranteeing zero layout shift upon resolution.
