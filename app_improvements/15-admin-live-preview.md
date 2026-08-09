# Admin Improvement: Site Live Preview Mode

## Rationale
Currently, when an administrator makes changes to the `Main Menu`, `Footer Settings`, or `Front Page Settings`, they must save the changes, open a new tab, navigate to the public storefront, and refresh the page to see the results. This breaks context and makes tweaking design elements (like banners and links) tedious.

## Proposed Implementation
1. **Split-Screen or iFrame Preview**: Create a layout in the admin dashboard (e.g., `/admin/preview`) or add a "Live Preview" toggle to existing settings pages.
2. **Next.js Draft Mode Integration**: Leverage Next.js Draft Mode or a custom API route to serve the unsaved, current state of the React context/components inside a secure `<iframe>`.
3. **PostMessage Communication**: As the user drags and drops menu items or changes text in the settings form, use the `window.postMessage` API to instantly send those state updates into the `<iframe>`. 
4. **Real-time Re-render**: The public components running inside the iframe listen for these messages and immediately re-render, showing exactly what the site will look like *before* the administrator clicks "Save".

## Benefits
- **World-Class UX**: Aligns with modern premium CMS platforms (like Shopify or Sanity).
- **Fewer Mistakes**: Administrators can visually confirm their settings (e.g., ensuring a Mega Menu column doesn't overflow or a banner text looks good) without committing changes to the live database.
- **Workflow Efficiency**: Eliminates the "Save -> Switch Tab -> Refresh" cycle entirely.
