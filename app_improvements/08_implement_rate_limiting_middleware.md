# Implement Rate Limiting Middleware

## Overview
To protect the backend from abuse, brute-force attacks, or accidental DoS from aggressive client loops, we need to enforce stricter rate-limiting at the application or gateway layer.

## Steps to Implement
1. Review Django REST Framework's `DEFAULT_THROTTLE_CLASSES` in `settings.py`.
2. Implement custom throttle classes if specific endpoints (like login or password reset) need stricter limits (e.g., 5 requests per minute).
3. Ensure Redis is properly configured to back the throttling mechanism to avoid state reset issues on multi-process deployments.
