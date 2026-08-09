# Centralize Futuristic Theme Tokens

## Suggested Improvement

Extract the newly introduced futuristic dark theme colors (e.g., `#0a0a0f`, `#e05c0b`) into central CSS variables in `globals.css` or extend the `tailwind.config.js` theme configuration.

## Rationale

Currently, many futuristic color values (like `bg-[#0a0a0f]` for the main background and `text-slate-200`) are hardcoded into the component class names. By defining these as reusable design tokens (e.g., `--color-bg-space: #0a0a0f`, `--color-brand-glow: #e05c0b`), we achieve:

1. **Maintainability:** Easier to tweak the exact hue of the sci-fi background or the brand accent without searching across multiple files.
2. **Consistency:** Guarantees that the exact same values are used everywhere, avoiding subtle color discrepancies.
3. **Theming:** Lays the foundation if we ever want to offer multiple futuristic themes (e.g., a "Cyberpunk" theme vs. a "Deep Space" theme).
