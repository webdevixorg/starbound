# Admin Improvement: Centralized Media & Image Library

## Rationale
Currently, when customizing the `front-page` or dealing with images across the site (like categories, products, and banners), administrators must upload images individually or paste direct Supabase URLs. This can lead to duplicate uploads, orphaned files, and a cumbersome workflow if an administrator wants to reuse the same image across different sections.

## Proposed Implementation
1. **Create an Admin Media Gallery Page**: Build a `frontend/app/admin/media/page.tsx` page.
2. **Fetch Existing Uploads**: Connect this gallery directly to the Supabase storage buckets (e.g., `starbound-media`) via a new Django API endpoint or Supabase client, fetching a paginated grid of all previously uploaded images.
3. **Reusable Image Picker Component**: Build a `<MediaSelectorModal />` that can be imported into pages like `front-page` settings, product creation, or category creation. 
4. **Integration**: Instead of an isolated `<input type="file" />`, users can click "Choose Image", open the modal, select a previously uploaded image from the grid, or upload a new one directly into the central library.

## Benefits
- **Better Storage Management**: Prevents unnecessary duplicate files in cloud storage.
- **Improved UX**: Administrators can visualize all their assets in a grid layout (similar to WordPress Media Library or Shopify Files).
- **Time-Saving**: Makes reusing promotional banners or placeholder images instant.
