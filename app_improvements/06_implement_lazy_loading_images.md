# Implement Lazy Loading Images

## Overview
To improve page load times and performance scores (Lighthouse), ensure all images outside the initial viewport are lazy-loaded.

## Steps to Implement
1. Identify all `img` tags or instances where standard HTML images are used instead of `next/image`.
2. Convert them to `next/image` where possible.
3. For existing `next/image` components below the fold, verify `loading="lazy"` is implicitly or explicitly set.
4. For hero images or above-the-fold content, ensure `priority` is set so they load immediately.
