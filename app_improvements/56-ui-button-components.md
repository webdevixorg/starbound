# Standardize UI Button Components

## Overview
Throughout the application, we are using inline Tailwind utility classes to style buttons (e.g., `bg-[#e05c0b] hover:bg-orange-700 text-white font-bold px-8 py-2.5 rounded-sm text-xs uppercase`). This leads to subtle inconsistencies in padding, text size, and border radius across different sections of the site (like the Deal of the Week vs Featured Products buttons).

## Suggested Improvement
1. **Create a Global Button Component**: We should implement a strict `<Button variant="primary" size="md">` component in `frontend/components/UI/` to centralize button styling.
2. **Remove Inline Styles**: Gradually replace all inline-styled `<button>` and `<Link>` elements acting as buttons with this unified component. This will make it much easier to execute a site-wide redesign in the future.
