# Security Enhancements

## Content Security Policy (CSP)
Configure Content Security Policy (CSP) headers in your `next.config.ts` to protect against Cross-Site Scripting (XSS) attacks. This is especially important for an e-commerce platform handling user data.

## Rate Limiting
Implement rate limiting on your Django API authentication endpoints (like the sign-in route) to prevent brute-force attacks. This can be done using Django REST Framework's built-in throttling classes or tools like `django-ratelimit`.

## Secure Cookies
Ensure that JWT access/refresh tokens are handled securely. If you are storing them in cookies, ensure they are set with `HttpOnly`, `Secure`, and `SameSite` flags. If stored in localStorage (as currently seen for `rememberMe`), weigh the risks of XSS vulnerabilities versus convenience.
