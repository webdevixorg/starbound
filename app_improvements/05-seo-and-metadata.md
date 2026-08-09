# SEO & Metadata Strategy

## Next.js Metadata API
Since you are using the Next.js App Router, ensure you are fully utilizing the built-in Metadata API (`generateMetadata` and `metadata` exports) across your pages. This will dynamically generate `<title>`, `<meta name="description">`, Open Graph tags, and Twitter Cards, which is essential for an e-commerce or automotive service platform.

## Sitemap & Robots.txt
Implement dynamic `sitemap.ts` and `robots.ts` in your Next.js `app/` directory to help search engines effectively crawl and index your dynamic pages (like product reviews, services, and blog posts).

## Structured Data (JSON-LD)
Add structured data for local businesses (Logivis Automotive) and products to improve rich snippets in search results. This can be easily injected using Next.js `<script type="application/ld+json">`.
