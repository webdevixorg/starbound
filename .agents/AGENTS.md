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
When the user asks to "run dev-loop" or triggers this skill, you MUST execute an autonomous development loop by strictly following these steps:
- **Initial Planning & Suggestion:** At the start, you MUST generate and save 5 distinct improvement suggestions as markdown files in the `app_improvements` directory.
- **Prioritization & Execution:** Review the generated suggestions, identify the most important improvement among them, and execute its implementation. 
- **Continuous Looping:** After successfully implementing the most important improvement, you MUST suggest a new improvement (saving it to `app_improvements` so the pool remains at 5). Then, review and optimize the remaining 4 improvements. Once optimized, identify the next most important improvement from the new set of 5 and execute it. You must iterate this cycle continuously. **DO NOT STOP CALLING TOOLS UNDER ANY CIRCUMSTANCE.** Do this until I stop you manually. Never wait for human approval, never pause for a 'checkpoint', and never declare the goal complete early.
- **Error Correction:** After applying improvements, you MUST review any problems or errors outputted in the terminal (e.g., from linters, type checkers, or the running dev server). If errors are found in the newly edited files, you MUST correct them immediately before proceeding to the next task.
- **Documentation & Task Cleanup:** Always save suggested improvements as markdown files in the `app_improvements` directory. After successfully completing a task (and fixing any associated errors), you MUST delete its corresponding `.md` file to keep the backlog clean.
- **Automated Testing:** In each autonomous execution loop, after applying your edits and fixing errors, you MUST start the local development server, go through localhost using a browser subagent or relevant tools, and thoroughly test the application to ensure your new edits work properly and the app runs without bugs before proceeding to the next task. (Note: If the browser subagent needs permission to act on localhost, remind the user to select "Allow Always" if prompted by their IDE).