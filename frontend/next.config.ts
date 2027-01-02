/** @type {import('next').NextConfig} */
import type { NextConfig } from 'next';
import { dirname } from 'path';
import { fileURLToPath } from 'url';
import {
  NEXT_PUBLIC_API_URL,
  NEXT_PUBLIC_WEBSITE_URL,
  NEXT_PUBLIC_SUPABASE_URL,
  NEXT_PUBLIC_SUPABASE_ANON_KEY,
  NEXT_PUBLIC_SUPABASE_STORAGE_BASE_URL,
} from './utils/env';

const appRoot = dirname(fileURLToPath(import.meta.url));

function toUrl(value?: string) {
  if (!value) {
    return null;
  }

  try {
    return new URL(value);
  } catch {
    return null;
  }
}

function toRemotePattern(value?: string) {
  const parsed = toUrl(value);

  if (!parsed) {
    return null;
  }

  return {
    protocol: parsed.protocol.replace(':', '') as 'http' | 'https',
    hostname: parsed.hostname,
    port: parsed.port,
    pathname: '/**',
  };
}

const apiUrl = toUrl(NEXT_PUBLIC_API_URL);
const websiteUrl = toUrl(NEXT_PUBLIC_WEBSITE_URL);
const supabaseUrl = toUrl(NEXT_PUBLIC_SUPABASE_URL);
const supabaseStorageUrl = toUrl(NEXT_PUBLIC_SUPABASE_STORAGE_BASE_URL);

const imageRemotePatterns = [
  toRemotePattern(NEXT_PUBLIC_API_URL),
  toRemotePattern(NEXT_PUBLIC_SUPABASE_STORAGE_BASE_URL),
  toRemotePattern(NEXT_PUBLIC_SUPABASE_URL),
].filter(Boolean) as Array<{
  protocol: 'http' | 'https';
  hostname: string;
  port: string;
  pathname: string;
}>;

const connectSrcOrigins = Array.from(
  new Set(
    [
      apiUrl?.origin,
      websiteUrl?.origin,
      supabaseUrl?.origin,
      supabaseStorageUrl?.origin,
    ].filter(Boolean) as string[]
  )
);

const imageSrcOrigins = Array.from(
  new Set(
    [
      apiUrl?.origin,
      websiteUrl?.origin,
      supabaseUrl?.origin,
      supabaseStorageUrl?.origin,
    ].filter(Boolean) as string[]
  )
);

const nextConfig: NextConfig = {
  outputFileTracingRoot: appRoot,

  // Use server-side rendering with Node.js (requires 'npm start' or PM2 on production)
  // output: 'export', // Uncomment only for static HTML export

  // Performance optimizations
  experimental: {
    optimizeCss: false,
    optimizePackageImports: ['lucide-react', '@heroicons/react', 'react-toastify'],
  },

  // Turbopack configuration (empty to enable default behavior and avoid webpack warning)
  turbopack: {},

  // Image optimization
  images: {
    unoptimized: true,
    remotePatterns: imageRemotePatterns,
    formats: ['image/webp', 'image/avif'],
    minimumCacheTTL: 60 * 60 * 24 * 7, // 7 days
  },

  // Compression
  compress: true,

  // Bundle analyzer
// Removed custom webpack config to avoid Turbopack warning

  // Legacy route redirects
  redirects: async () => [
    {
      source: '/about',
      destination: '/about-us',
      permanent: true,
    },
    {
      source: '/faqs',
      destination: '/help-center',
      permanent: true,
    },
    {
      source: '/terms-of-use',
      destination: '/terms-and-conditions',
      permanent: true,
    },
    {
      source: '/terms',
      destination: '/terms-and-conditions',
      permanent: true,
    },
  ],

  // Security headers
  headers: async () => {
    const isProd = process.env.NODE_ENV === 'production';
    const scriptSrc = isProd
      ? "script-src 'self' 'unsafe-inline' https://va.vercel-scripts.com https://accounts.google.com https://www.googletagmanager.com https://connect.facebook.net"
      : "script-src 'self' 'unsafe-eval' 'unsafe-inline' https://va.vercel-scripts.com https://accounts.google.com https://www.googletagmanager.com https://connect.facebook.net";

    return [
      {
        source: '/(.*)',
        headers: [
          {
            key: 'X-Frame-Options',
            value: 'DENY',
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=(self), payment=(self)',
          },
          ...(isProd
            ? [
                {
                  key: 'Strict-Transport-Security',
                  value: 'max-age=31536000; includeSubDomains; preload',
                },
              ]
            : []),
          {
            key: 'Cross-Origin-Opener-Policy',
            value: 'same-origin-allow-popups',
          },
          {
            key: 'Content-Security-Policy',
            value:
              [
                "default-src 'self'",
                "base-uri 'self'",
                "object-src 'none'",
                "frame-ancestors 'none'",
                scriptSrc,
                "style-src 'self' 'unsafe-inline' https://accounts.google.com",
                "frame-src 'self' https://accounts.google.com https://sandbox.payhere.lk https://www.payhere.lk https://maps.google.com https://www.google.com",
                ["img-src 'self' data: blob: https://www.facebook.com https://www.google-analytics.com https://lh3.googleusercontent.com", ...imageSrcOrigins].join(' '),
                ["media-src 'self' data: blob:", ...imageSrcOrigins].join(' '),
                "font-src 'self' data:",
                [
                  "connect-src 'self' ws: wss: https://va.vercel-scripts.com https://accounts.google.com https://www.google-analytics.com https://region1.google-analytics.com https://www.facebook.com https://*.ingest.sentry.io https://*.ingest.us.sentry.io https://*.ingest.de.sentry.io",
                  ...connectSrcOrigins,
                ].join(' '),
              ].join('; ') + ';',
          },
        ],
      },
    ];
  },

  reactStrictMode: true,

  // Environment variables
  env: {
    // API
    NEXT_PUBLIC_API_URL,
    NEXT_PUBLIC_WEBSITE_URL,
    // Supabase
    NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY,
  },

  // Static file caching
  poweredByHeader: false,
  generateEtags: true,

  // Allow development across local network
  allowedDevOrigins: process.env.ALLOWED_DEV_ORIGINS ? process.env.ALLOWED_DEV_ORIGINS.split(',') : undefined,
};

export default nextConfig;
