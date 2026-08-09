# Admin Activity & Audit Logging

## Description
With the addition of multiple critical site configuration pages (Front Page Settings, Footer Settings, Company Details), administrators now have the power to instantly change the global appearance and content of the storefront. Currently, there is no system in place to track who made these changes and when.

## Suggested Improvement
1. **Django Audit Trail:** Implement an activity logging system in the Django backend (e.g., using `django-simple-history` or a custom `ActivityLog` model) to track every modification made to the site configurations, products, and user roles.
2. **Admin Activity Dashboard:** Create a new page in the Next.js admin dashboard (e.g., `/admin/activity-logs`) that displays a chronological feed of these changes.
3. **Rollback Capabilities (Optional):** Allow super-admins to view historical versions of the `SiteConfiguration` and revert to a previous state if a mistake was made (like an incorrect promotional link or corrupted banner image).

## Benefits
- Increases accountability among staff members.
- Dramatically speeds up debugging if the live site breaks due to a configuration error, as you can easily identify what was changed and reverse it.
- Enhances security by providing a clear audit trail of administrative actions.
