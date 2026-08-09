# Implement Form Validation in Admin Dashboard

## Description
The newly created admin dashboard settings pages (like `footer-settings`) currently use standard controlled React inputs to manage state. However, they lack robust form validation (e.g., ensuring URLs are properly formatted, labels aren't empty).

## Suggested Improvement
1. **Integrate Validation Libraries:** Introduce `react-hook-form` and `zod` into the frontend project if they are not heavily utilized already. 
2. **Schema Definition:** Define explicit `zod` schemas for `SiteSettings` and `CompanyDetails` to enforce rules (e.g., `z.string().url()` for hrefs, `z.string().email()` for the company email).
3. **Refactor Admin Pages:** Update `footer-settings`, `front-page` settings, and the upcoming `company-details` page to use `react-hook-form` with the `zodResolver`. 

## Benefits
- Prevents administrators from accidentally saving malformed data (like broken URLs or invalid emails).
- Improves user experience by providing instant inline error feedback before the form is submitted.
- Keeps the frontend form logic clean and scalable as more fields are added.
