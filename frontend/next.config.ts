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
    [apiUrl?.origin, websiteUrl?.origin, supabaseUrl?.origin, supabaseStorageUrl?.origin].filter(
      Boolean
    ) as string[]
  )
);

const redirects =
  websiteUrl?.hostname.startsWith('www.') && websiteUrl.hostname.length > 4
    ? [
        {
          source: '/(.*)',
          has: [
            {
              type: 'host',
              value: websiteUrl.hostname,
            },
          ],
          destination: `${websiteUrl.protocol}//${websiteUrl.hostname.replace(
            /^www\./,
            ''
          )}/$1`,
          permanent: true,
        },
      ]
    : [];

const nextConfig: NextConfig = {
  outputFileTracingRoot: appRoot,

  // Use server-side rendering with Node.js (requires 'npm start' or PM2 on production)
  // output: 'export', // Uncomment only for static HTML export

  // Performance optimizations
  experimental: {
    optimizeCss: false,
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
  webpack: (
    config: any,
    { buildId, dev, isServer, defaultLoaders, webpack }: any
  ) => {
    // Optimize bundle size
    if (!dev && !isServer) {
      config.optimization = {
        ...config.optimization,
        splitChunks: {
          chunks: 'all',
          cacheGroups: {
            vendor: {
              test: /[\\/]node_modules[\\/]/,
              name: 'vendors',
              chunks: 'all',
            },
          },
        },
      };
    }

    // Development optimizations
    if (dev) {
      config.watchOptions = {
        poll: 1000,
        aggregateTimeout: 300,
      };
    }

    return config;
  },

  // Security headers
  headers: async () => {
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
            key: 'Content-Security-Policy',
            value:
              [
                "default-src 'self'",
                "script-src 'self' 'unsafe-eval' 'unsafe-inline'",
                "style-src 'self' 'unsafe-inline'",
                ["img-src 'self' data: blob:", ...imageSrcOrigins].join(' '),
                "font-src 'self' data:",
                ["connect-src 'self' ws: wss:", ...connectSrcOrigins].join(' '),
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
    // Supabase
    NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY,
  },

  // Redirect www to non-www when a canonical website URL is configured.
  redirects: async () => redirects,

  // Static file caching
  poweredByHeader: false,
  generateEtags: true,
};

export default nextConfig;
