# Admin Dashboard Configuration Pages

## Description
We recently added new navigation menus to the admin dashboard sidebar: **Site Settings** (with Front Page and Footer submenus) and **Company Details**. Currently, these menu items link to routes that likely do not have corresponding pages or forms built out yet (`/admin/site-settings/front-page`, `/admin/site-settings/footer`, `/admin/company-details`).

## Suggested Improvement
1. **Create Page Components:** Scaffold Next.js page components for each of these new routes within the `app/admin/` directory.
2. **Build Configuration Forms:** Implement forms on these pages using a library like `react-hook-form` and `zod` for validation. These forms should allow admins to securely edit:
   - Company address, phone, and social media links.
   - Front page featured products or hero banner text.
   - Footer quick links and services.
3. **API Integration:** Connect these frontend forms to the Django backend REST API to persist the changes to the database.

## Benefits
- Makes the newly added sidebar menus fully functional.
- Completes the cycle of dynamic site configuration, giving administrators a polished UI to manage the site's content without developer intervention.
