# Performance Optimization

## Font Optimization
Ensure you are using `next/font` (e.g., `next/font/google`) rather than importing web fonts via `<link>` tags in the document head. This prevents layout shifts and improves Core Web Vitals.

## Bundle Analysis
Run `@next/bundle-analyzer` to identify large dependencies in your frontend bundle. Look for heavy libraries (e.g., specific date libraries or rich text editors like TipTap) that could be lazily loaded (`next/dynamic`) when they are only needed on specific routes.

## Backend Caching
On the Django side, implement caching (like Redis or Memcached) for frequently accessed, rarely changing data, such as public product listings, site configurations, or homepage content.
