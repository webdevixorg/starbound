# Refactor and Merge Entity Services

## Overview
Currently, the codebase contains two separate service files for handling entities:
1. `frontend/services/apiEntities.ts`
2. `frontend/services/entities.ts`

These two files have overlapping responsibilities and duplicated API calls (e.g., `fetchBrands`, `fetchModels`), but they handle the responses differently. One attempts to return flat arrays, while the other returns the paginated response objects. This can lead to confusion, subtle bugs with pagination (as seen in recent fixes), and makes maintenance harder.

## Suggested Improvement
We should merge these two services into a single unified `EntityService`.

### Key Benefits
- **Consistency**: A single source of truth for all entity-related API calls.
- **Maintainability**: Reduced code duplication means updates to the API structure only need to happen in one place.
- **Clearer Pagination Handling**: We can standardize how paginated endpoints are queried, perhaps by returning a standardized interface or by using a dedicated wrapper that abstracts away pagination logic when `no_page=true` is used.

### Implementation Steps
1. Create a unified `entities.ts` service (or a class-based `EntityService`).
2. Migrate all functions from `apiEntities.ts` into the unified service, adapting them to handle pagination properly or accept configuration objects that dictate whether a full list or paginated response is expected.
3. Update all imports across the frontend (e.g., `page.tsx`, `entities/page.tsx`, `BrandModelSelector.tsx`) to use the new unified service.
4. Deprecate and remove the old service files.
