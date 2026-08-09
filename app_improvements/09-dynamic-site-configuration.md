# Dynamic Site Configuration (Database-Backed)

## Description
While we recently extracted the static data from the `Footer` into a `siteSettings.ts` config file, this data is still hardcoded in the frontend repository. If an administrator wants to update the phone number, email, or social media links, they would need a developer to push a code change and trigger a rebuild.

## Suggested Improvement
1. **Backend:** Create a `SiteConfiguration` singleton model in the Django backend (perhaps in the `system` or `config` app) to store these settings (company name, address, phone, email, social links). Expose this data via a fast, read-only REST API endpoint (e.g., `/api/system/settings/`).
2. **Frontend:** Update the Next.js frontend to fetch this configuration data. You can fetch this data at build time (using Next.js static generation) or use React Server Components to fetch it dynamically, completely removing the need for `siteSettings.ts` to be hardcoded.

## Benefits
- Gives non-technical administrators full control over site content via the Django Admin panel.
- Reduces frontend deployments for simple content updates.
