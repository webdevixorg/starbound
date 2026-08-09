# Frontend Improvement: Implement Global Toast Notifications

## Rationale
Currently, when a user saves settings in the admin dashboard (e.g., Company Details, Front Page Settings), the success or error messages are rendered inline within the layout. This pushes the content down, sometimes goes unnoticed if the user has scrolled, and creates inconsistent UI patterns across the application. 

Following our project rules for **User Experience (UX) Patterns**:
> "Never rely on inline, unstyled text for errors or success messages. Always use toast notifications (e.g., `react-toastify`) for temporary alerts."

## Proposed Implementation
1. **Install Library**: Install `react-toastify` or use `sonner` for modern, sleek toast notifications.
2. **Global Provider**: Wrap the main Next.js layout (`frontend/app/layout.tsx` or `admin/layout.tsx`) with the `<ToastContainer />` so toasts can be triggered from anywhere.
3. **Refactor Existing Components**: Update the `handleSave` functions in `company-details`, `footer-settings`, and `front-page` to use `toast.success('Saved successfully!')` instead of managing local `message` states and inline UI elements.
4. **Error Handling**: Use `toast.error()` globally in API service utilities (like `apiSiteSettings.ts` or Axios interceptors) to gracefully notify users when an API request fails, removing the need for manual error handling in every component.

## Benefits
- **Premium Feel**: A sleek, animated toast notification aligned with our "dynamic elements" design rule.
- **Cleaner Code**: Eliminates boilerplate state management for messages in every form component.
- **Consistent UX**: Users learn to expect feedback in a consistent location (e.g., bottom-right of the screen).
