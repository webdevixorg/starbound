# Unified Tailwind Animations Configuration

## Suggested Improvement

Move inline or repeated complex animation classes (and any custom keyframes) into the centralized `tailwind.config.ts` file, rather than relying on arbitrary values or inline styles across different components.

## Rationale

As we continue adding premium micro-animations (such as the loading spinners, hover scaling effects, and sliding toast notifications), managing these animations directly within component class names (e.g., `animate-[slideDown_0.3s_ease-out]`) becomes repetitive and prone to inconsistency. 

By defining keyframes and animation utilities globally in `tailwind.config.ts`:
1. **Consistency:** All developers will use standard classes like `animate-slide-down` or `animate-fade-in`.
2. **Reusability:** Common micro-interactions can easily be applied to new components without looking up the exact easing curves or durations used elsewhere.
3. **Cleaner Code:** Component files remain focused on structure and logic, while complex animation definitions live in the global design system configuration.
