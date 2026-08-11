# Starbound Project - Agent Rules

## UI & UX Guidelines

These rules apply to all frontend development and design tasks within the Starbound project to ensure a premium, accessible, and highly responsive user experience.

### 1. Design Aesthetics & Visual Excellence
- **Premium Feel:** Always aim for a design that feels premium and state-of-the-art. Avoid generic colors (plain red, blue, green). Use curated, harmonious color palettes (e.g., sleek dark modes, vibrant accents like `#e05c0b`).
- **Modern Typography:** Utilize modern typography (e.g., Inter, Roboto, or Outfit) consistently across the app. Do not rely on browser defaults.
- **Dynamic Elements:** Interfaces should feel responsive and alive. Implement smooth hover effects, micro-animations, and interactive states to encourage engagement.
- **Visual Depth:** Where appropriate, utilize smooth gradients, subtle box shadows, and glassmorphism effects to establish a visual hierarchy.

### 2. User Experience (UX) Patterns
- **Feedback & Notifications:** Never rely on inline, unstyled text for errors or success messages. Always use toast notifications (e.g., `react-toastify`) for temporary alerts.
- **Loading States:** For data-heavy components or page transitions, implement skeleton loaders (e.g., `react-loading-skeleton`) rather than standard spinner icons to improve perceived performance.
- **Form Handling:** Ensure clear, immediate validation feedback on input fields. Passwords should have visibility toggles.
- **Empty States:** Provide beautifully designed empty states with clear calls to action (CTAs) when there is no data to display (e.g., empty cart, empty wishlist).

### 3. Accessibility (a11y) & SEO
- **Semantic HTML:** Always use appropriate HTML5 semantic elements (`<header>`, `<nav>`, `<main>`, `<article>`, `<footer>`).
- **Aria Attributes:** Ensure all interactive elements, especially icon-only buttons, have descriptive `aria-label` attributes.
- **Alt Text:** Every image (`<Image>` or `<img>`) must have meaningful `alt` text. Decorative images should have `alt=""`.
- **Keyboard Navigation:** Ensure all interactive components are fully navigable via keyboard, with visible focus states.
- **Contrast & Legibility:** Maintain high contrast ratios for text readability, particularly for smaller fonts and subtle text colors.

### 4. Component Implementation
- **Framework Native:** Prioritize using Next.js native features (like the `<Image>` component) over standard HTML tags for performance.
- **Responsive Layouts:** All designs must be mobile-first and fully responsive across all breakpoints (sm, md, lg, xl, 2xl).
- **No Placeholders:** When designing new UI, use realistic data and generated images rather than "lorem ipsum" or gray boxes.

## Backend (Django) Guidelines

These rules apply to the Python and Django REST Framework backend to ensure security, performance, and maintainability.

### 1. API Design & Security
- **RESTful Principles:** Design APIs with clear, noun-based endpoints. Use ViewSets and Routers where applicable.
- **Authentication & Permissions:** Ensure all non-public endpoints are strictly protected using appropriate DRF permission classes (e.g., `IsAuthenticated`, `IsAdminUser`).
- **Data Validation:** Rely on Django Serializers for all input validation before saving to the database. Never trust client data.

### 2. Database & ORM Performance
- **Query Optimization:** Proactively avoid N+1 query problems. Always use `select_related()` for foreign keys and `prefetch_related()` for many-to-many/reverse relations when querying multiple records.
- **Migrations:** All schema changes must be accompanied by standard Django migrations. Do not manually alter the database schema.

### 3. Code Quality & Standards
- **PEP 8:** Follow PEP 8 style guides for Python code. Use clear, descriptive variable and method names.
- **Fat Models, Skinny Views:** Keep business logic in models or dedicated service layers where possible, keeping views/viewsets as thin as possible.

## Continuous Improvement
- **Proactive Suggestions:** Every time you finish a task, you MUST suggest one new improvement to the codebase.
- **Documentation:** Save this suggested improvement as a markdown file in the `app_improvements` directory located in the project root.
- **Autonomous Execution:** After finishing a task, you MUST automatically evaluate the list of improvements in the `app_improvements` directory, identify the most important task, and immediately begin executing it without waiting for human approval (no human in the loop).
