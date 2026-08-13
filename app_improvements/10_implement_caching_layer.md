# Implement API Caching Layer

## Overview
To further optimize performance and reduce database load, implement a caching layer for high-traffic, read-heavy API endpoints such as products lists, site settings, and categories.

## Steps to Implement
1. Configure Django's cache settings to use Redis (ensure `django-redis` is installed).
2. Use `@method_decorator(cache_page(60 * 15))` for ViewSet methods that don't change frequently (e.g., `FrontendProductView.latest` or `SiteSettingsView.get`).
3. Set up cache invalidation signals (using Django signals) to clear the cache when a product, category, or setting is updated.
