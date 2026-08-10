# Implement Strict ESLint Rules for Unused Variables

## Issue
During recent refactoring in the `Header.tsx` component, a piece of state (`isSearchOpen` / `setIsSearchOpen`) was removed, but a few lingering references to the setter function were left behind in `useEffect` cleanup blocks. Because the frontend build didn't strictly enforce unused variable tracking as a fatal error or automatically clean up these references, it resulted in a runtime `ReferenceError` crashing the app.

## Proposed Improvement
Configure ESLint and Next.js to strictly error on undefined variables and unused variables during development and before production builds.

## Implementation Steps
1. Update `.eslintrc.json` in the `frontend` directory to include:
   ```json
   {
     "rules": {
       "no-undef": "error",
       "no-unused-vars": "off",
       "@typescript-eslint/no-unused-vars": ["error", { "argsIgnorePattern": "^_" }]
     }
   }
   ```
2. Add a pre-commit hook using Husky and lint-staged to automatically run `eslint --fix` and prevent commits that contain unresolved reference errors.
