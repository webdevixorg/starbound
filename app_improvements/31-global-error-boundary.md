# Implement Global Error Boundary for React Components

## Issue
Currently, when a low-level component (like an image preloader or a deeply nested hook) throws an unhandled synchronous exception during rendering or effect execution, it crashes the entire React component tree. This results in the user seeing a completely white screen (or the generic Next.js error overlay in development) instead of a graceful degradation of the UI.

## Proposed Improvement
Implement a Global Error Boundary (or multiple scoped Error Boundaries) to wrap main layout sections. This ensures that if a non-critical component fails (e.g. a sidebar widget or a specific image), the rest of the application remains fully functional and the user is presented with a polite error message or fallback UI in that specific region.

## Implementation Steps
1. Create an `ErrorBoundary.tsx` component in `frontend/components/` that implements `componentDidCatch` and `static getDerivedStateFromError`.
2. Wrap the main layout (`frontend/app/layout.tsx` or `page.tsx` structural sections) in `<ErrorBoundary fallback={<FallbackComponent />}>`.
3. For non-critical sections (like `MegaMenu` or sidebars), wrap them in their own isolated `ErrorBoundary` so that a failure in the menu doesn't crash the main content.
