# Unified Breadcrumb Navigation

**Date:** 2026-08-09
**Area:** Admin Navigation / UX

## Current State
While the new Admin Layout wraps the content beautifully, users still rely solely on the Sidebar or browser back button to navigate out of deep pages (like `admin/products/add-product?slug=xyz`). Some pages might implement their own "Back" buttons, leading to inconsistent UX.

## Proposed Improvement
We should implement a **Unified Breadcrumb System** injected directly into the `LazyDashboardHeader` or the top of the `<main>` container in `admin/layout.tsx`.

1. **Dynamic Path Parsing:** Create a utility that reads `usePathname()` (e.g., `/admin/products/add-product`) and automatically generates a breadcrumb trail (`Admin / Products / Add Product`).
2. **Contextual Titles:** If editing an existing entity, we can pass a context variable (e.g., the product title) up to the layout to display `Admin / Products / Wiper Blades`.
3. **Result:** This ensures users never feel lost, provides a consistent "click to go back up one level" interaction across the entire dashboard, and eliminates the need to hardcode back buttons onto every single admin form.
