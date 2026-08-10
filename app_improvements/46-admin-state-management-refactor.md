# Refactor Admin Panel State Management

## Issue
In `frontend/app/admin/front-page/page.tsx`, we have accumulated a large number of individual `useState` hooks to manage modal states, slider data, banner arrays, deal of the week search states, and error handling. This bloats the component, making it difficult to read and vulnerable to copy-paste errors (like duplicate state declarations).

## Proposed Improvement
Refactor the local state management for the front-page customization admin panel into a dedicated hook (e.g., `useFrontPageCustomization`) or consolidate related states into a single reducer using `useReducer`.

## Implementation Steps
1. Create a `useFrontPageCustomization.ts` hook in `frontend/hooks/`.
2. Move all state definitions, API fetching logic, and save handlers out of the UI component and into this hook.
3. Return only the necessary state variables and action dispatchers to `page.tsx`, dramatically cleaning up the component file and ensuring a separation of concerns between UI rendering and business logic.
