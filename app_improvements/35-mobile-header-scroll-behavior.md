# Implement Smart Scroll Behavior for Mobile Header

## Issue
Now that the search bar is permanently displayed below the logo and navigation icons in the mobile header, the header's total height has increased. On mobile devices where vertical screen real estate is limited, a taller fixed header can feel intrusive when users are scrolling down to browse content or products.

## Proposed Improvement
Implement a "smart scroll" behavior (often called a hide-on-scroll or sticky header). When the user scrolls down, the header (or just the search bar row) smoothly slides out of view to maximize screen space. When the user scrolls up (indicating they are looking for navigation or search), the header immediately slides back into view.

## Implementation Steps
1. Create a custom hook `useScrollDirection()` that tracks whether the user is scrolling `up` or `down`.
2. Apply a dynamic CSS transform class (e.g., `-translate-y-full`) to the header container when the scroll direction is `down` and the user has scrolled past a certain threshold.
3. Ensure the transition is smooth using `transition-transform duration-300 ease-in-out` so it feels natural and unobtrusive.
