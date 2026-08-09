# Standardize SVG Icons into Components

## Suggested Improvement

Move all inline `<svg>` elements used throughout the application (such as the new icons added to the Dashboard Header buttons) into dedicated React components within the `components/UI/Icons` directory.

## Rationale

Currently, long, complex SVG paths are hardcoded directly into the JSX of various layout and header components. By creating a unified icon library (e.g., `<SignOutIcon />`, `<HomeIcon />`, `<SignInIcon />`):

1. **Cleaner JSX:** Component files become much shorter and easier to read without massive `<svg>` blocks cluttering the code.
2. **Reusability:** The exact same icons can be reused in different parts of the application without duplicating path strings.
3. **Consistency:** Passing down standard props (like `className` for size and color) ensures all icons in the app conform to the same visual weight and style guidelines.
