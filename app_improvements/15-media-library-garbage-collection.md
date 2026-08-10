# 15 - Media Library Garbage Collection

## The Problem
Now that we have a centralized `MediaFile` tracking system and Media Library, the next step is managing the storage lifecycle of those files. When users delete products, banners, or posts, the associated images might remain orphaned in the Supabase bucket and the `MediaFile` table, consuming storage space and cluttering the media gallery.

## Suggested Solution
Implement a Garbage Collection (GC) system for the Media Library:

1. **Usage Tracking:** Add logic to cross-reference `MediaFile.file_path` with actual usage in the database (e.g. `Product` images, `Post` featured images, and `SiteSettingsContext` configuration).
2. **Orphan Identification Endpoint:** Create an API endpoint (`/api/media/orphaned/`) that returns a list of media files that are not referenced anywhere.
3. **Admin UI for Cleanup:** Add a "Cleanup" tab or button in the `admin/media` dashboard that displays orphaned files and allows the admin to bulk-delete them from both the database and the Supabase storage bucket.
4. **Automated Cleanup (Optional):** Create a Celery task or cron job to automatically prune orphaned media files older than a certain threshold (e.g., 30 days).

## Expected Benefits
- **Cost Efficiency:** Prevents the Supabase storage bucket from growing indefinitely with unused files.
- **Improved Performance:** Keeps the `MediaFile` database table and media library UI clean and fast by only showing relevant, active files.
- **Better Developer Experience:** Gives admins full control over their site's storage footprints without needing to write manual scripts.
