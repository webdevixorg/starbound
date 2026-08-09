# Suggestion: Dynamic Site Logo Configuration

Currently, while the company name has been made dynamic and configurable through the database, the site's logo is still hardcoded in multiple components as `<NextImage src="/logo.png" />`.

## Proposed Improvement
To provide total whitelabel/branding control to the admin:
1. **Extend API:** Add a `logo_url` field to the `company_details` or `front_page_config` in the `SiteConfiguration` backend model.
2. **Admin Upload:** Add a file upload widget on the "Company Details" admin page to let users upload a custom logo image.
3. **Context Integration:** Extend the newly created `SiteSettingsContext` to fetch and store the `logoUrl` alongside the `companyName`.
4. **Component Update:** Update the `<NextImage>` or `<Image>` tags globally to use `siteSettings.logoUrl || '/logo.png'` as their source.

This ensures a truly seamless white-labeling experience directly from the admin panel!
