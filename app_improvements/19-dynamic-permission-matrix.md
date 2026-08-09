# Dynamic Permission Matrix for Navigation

**Date:** 2026-08-09
**Area:** Admin Navigation / Backend Authorization

## Current State
Currently, the `adminMenuItems.ts` and `ProfileSidebar.tsx` rely on a hardcoded array of `role` strings to determine which users can see which navigation items. While this works for simple "admin vs staff" setups, it becomes unmanageable if we introduce custom roles, granular permissions, or need to instantly revoke access to a specific dashboard page.

## Proposed Improvement
We should implement a **Dynamic Permission Matrix** driven by the backend.

1. **Backend Integration (Django):** Utilize Django's robust built-in permission system (`auth.Permission`). We would create an API endpoint (`/api/auth/permissions/`) that returns a list of exact permissions the current authenticated user holds (e.g., `["view_product", "add_product", "view_users"]`).
2. **Frontend Consumption:** The frontend's `AuthContext` would fetch and store these granular permissions.
3. **Menu Builder Sync:** The `adminMenuItems.ts` would map each route to a *permission* rather than a *role* (e.g., `requiresPermission: 'view_product'`).
4. **Result:** The sidebar items would dynamically render based on exactly what the user is allowed to do, allowing site owners to create custom "Manager" roles with highly specific access levels without deploying code changes!
