# Admin Improvement: Integrated Image Upload for Menu Builder

## Rationale
Currently, when an administrator wants to add a promotional image to the Mega Menu (or other visual builders), they must manually type or paste a direct image URL (e.g., from an external host or by uploading it manually to Supabase first and copying the link). This multi-step process breaks their workflow.

## Proposed Implementation
1. **Direct Upload Component**: Upgrade the `MenuItemModal` to replace or supplement the standard text input for `Image URL` with a "Choose File" or drag-and-drop zone.
2. **Supabase Integration**: When a file is dropped, automatically upload it to a dedicated Supabase storage bucket (e.g., `menu-assets`) via a Next.js API route or direct client-side SDK integration.
3. **Auto-Populate URL**: Once the upload completes, automatically populate the text input field with the returned public URL.

## Benefits
- **World-Class UX**: Administrators can simply drag an image from their desktop straight into the menu builder without managing external links.
- **Workflow Efficiency**: Eliminates context-switching.
- **Data Integrity**: Ensures that images linked in the menu are securely hosted within the project's own infrastructure, preventing broken links if an external host goes down.
