# Mega Menu Link Prefetching

**Date:** 2026-08-09
**Area:** Frontend Navigation / Performance

## Current State
The `MegaMenu.tsx` currently uses standard anchor `<a>` tags for navigation links instead of Next.js `<Link>` components, or when it does use anchors, it doesn't utilize any intelligent prefetching.

## Proposed Improvement
To make the application feel instantly responsive, we should implement intelligent prefetching for the Mega Menu.

1. **Next.js Link Component:** Replace the standard `<a>` tags inside the mega menu with Next.js `<Link>` components to enable client-side routing.
2. **Hover Intent Prefetching:** Since the mega menu contains dozens of links, we shouldn't prefetch them all on initial load (which Next.js `<Link>` does by default in viewport). We should set `prefetch={false}` on the `<Link>` components, and instead manually trigger `router.prefetch(href)` on `onMouseEnter` with a small delay (e.g., 50ms to ensure intent).
3. **Result:** When a user hovers over a category link they intend to click, the browser will fetch the page data in the background during the ~300ms it takes them to actually click the link. This makes the page transition feel completely instantaneous, elevating the premium feel of the site.
