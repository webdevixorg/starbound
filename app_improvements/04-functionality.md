# Functionality & Completeness

## Social Login Implementation
The social login buttons in `signin/page.tsx` (Google, Facebook, Apple) are currently placeholders without `onClick` handlers. Implementing these integrations using OAuth (via Django backend) would be a great feature addition.

## Image Optimization
In `Footer.tsx`, you're using standard HTML `<img>` tags for the App Store and Google Play badges. Upgrading these to Next.js `<Image>` components will provide automatic image optimization, faster load times, and better core web vitals.
