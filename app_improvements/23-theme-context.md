# Implement a Theme Context

## Suggested Improvement

Since we have designed both a premium dark sci-fi theme and an elegant white glassmorphic theme for the admin layout, we should implement a `ThemeContext` in React.

## Rationale

Currently, themes are hardcoded into the layout wrappers using Tailwind CSS classes. By introducing a `ThemeContext` and utilizing Tailwind's `dark:` variant (or custom data attributes like `data-theme="sci-fi"`), we can:

1. **User Preference:** Allow administrators to toggle between the Light/Elegant mode and the Dark/Sci-Fi mode based on their personal preference or ambient lighting conditions.
2. **Unified Styling:** Push the theme choice down the component tree so that lazy-loaded components (Header, Sidebar, Footer) can instantly react and swap their styles without requiring multiple hardcoded layouts.
