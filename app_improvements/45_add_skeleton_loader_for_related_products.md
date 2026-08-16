# Add Skeleton Loader for Related Products

## Overview
When viewing a product detail page, the related products section at the bottom should show skeleton loaders while fetching data instead of popping in abruptly.

## Steps
1. Navigate to the `RelatedProducts` component or section in `ProductDetailView.tsx`.
2. Implement `ProductCardGridSkeleton` while `loadingRelated` is true.
