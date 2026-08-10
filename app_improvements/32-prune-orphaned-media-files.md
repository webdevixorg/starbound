# Implement Orphaned Media File Cleanup Command

## Issue
Currently, when a media file (like a product image) is removed or detached from its parent model, the physical file in the Supabase storage bucket and its tracking record in `MediaFile` might become orphaned. Over time, this leads to storage bloat and unnecessary costs.

## Proposed Improvement
Develop a Django management command and an Admin UI action to synchronize the database with the Supabase storage bucket, safely pruning orphaned files.

## Implementation Steps
1. Create a custom Django management command `python manage.py prune_orphaned_media`.
2. The command should query all records in `MediaFile`, and check if they are actively referenced by an `Image`, `UserImage`, or any `Product`/`Post` JSON field.
3. For any unreferenced files, use the Supabase python client to delete the object from the `starbound-media` bucket.
4. Finally, delete the orphaned `MediaFile` records from the Django database.
