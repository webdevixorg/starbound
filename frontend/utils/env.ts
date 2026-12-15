// utils/env.ts

/**
 * Centralized frontend environment access.
 *
 * Only core production configuration fails fast during build/startup.
 * Optional branding, EmailJS, and Supabase values fall back gracefully so
 * deployments are not blocked when those integrations are not configured.
 */

const isProduction = process.env.NODE_ENV === 'production';

function getPublicEnv(
  name: string,
  value: string | undefined,
  fallback = '',
  requiredInProduction = false
): string {
  const trimmedValue = value?.trim();

  if (trimmedValue) {
    return trimmedValue;
  }

  if (requiredInProduction && isProduction) {
    throw new Error(`Missing required frontend environment variable: ${name}`);
  }

  return fallback;
}

function normalizeUrl(value?: string): string {
  const trimmed = value?.trim();
  if (!trimmed) {
    return '';
  }
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

const defaultWebsiteUrl =
  normalizeUrl(
    process.env.NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL ||
      process.env.VERCEL_PROJECT_PRODUCTION_URL ||
      process.env.NEXT_PUBLIC_VERCEL_URL ||
      process.env.VERCEL_URL
  ) || 'http://localhost:3000';

// Core app configuration
export const NEXT_PUBLIC_API_URL = getPublicEnv(
  'NEXT_PUBLIC_API_URL',
  process.env.NEXT_PUBLIC_API_URL,
  'http://127.0.0.1:8000/api',
  true
).replace(/\/+$/, '');
export const NEXT_PUBLIC_WEBSITE_URL = getPublicEnv(
  'NEXT_PUBLIC_WEBSITE_URL',
  process.env.NEXT_PUBLIC_WEBSITE_URL,
  defaultWebsiteUrl,
  false
).replace(/\/+$/, '');

let defaultWebsiteName = 'logivis.com';
try {
  defaultWebsiteName = new URL(NEXT_PUBLIC_WEBSITE_URL).hostname || defaultWebsiteName;
} catch {
  // Keep default website name if URL parsing fails
}

// Company Information
export const NEXT_PUBLIC_COMPANY_NAME = getPublicEnv(
  'NEXT_PUBLIC_COMPANY_NAME',
  process.env.NEXT_PUBLIC_COMPANY_NAME,
  'Logivis Automotive',
  false
);
export const NEXT_PUBLIC_COMPANY_GENERAL_EMAIL = getPublicEnv(
  'NEXT_PUBLIC_COMPANY_GENERAL_EMAIL',
  process.env.NEXT_PUBLIC_COMPANY_GENERAL_EMAIL,
  'info@logivis.com',
  false
);
export const NEXT_PUBLIC_COMPANY_SUPPORT_EMAIL = getPublicEnv(
  'NEXT_PUBLIC_COMPANY_SUPPORT_EMAIL',
  process.env.NEXT_PUBLIC_COMPANY_SUPPORT_EMAIL,
  'info@logivis.com',
  false
);
export const NEXT_PUBLIC_WEBSITE_NAME = getPublicEnv(
  'NEXT_PUBLIC_WEBSITE_NAME',
  process.env.NEXT_PUBLIC_WEBSITE_NAME,
  defaultWebsiteName,
  false
);
export const NEXT_PUBLIC_COMPANY_ADDRESS = getPublicEnv(
  'NEXT_PUBLIC_COMPANY_ADDRESS',
  process.env.NEXT_PUBLIC_COMPANY_ADDRESS,
  'Island-Wide Delivery, Sri Lanka',
  false
);
export const NEXT_PUBLIC_COMPANY_PHONE = getPublicEnv(
  'NEXT_PUBLIC_COMPANY_PHONE',
  process.env.NEXT_PUBLIC_COMPANY_PHONE,
  '077 3700 121',
  false
);
export const NEXT_PUBLIC_COMPANY_CAREER_EMAIL = getPublicEnv(
  'NEXT_PUBLIC_COMPANY_CAREER_EMAIL',
  process.env.NEXT_PUBLIC_COMPANY_CAREER_EMAIL,
  'info@logivis.com',
  false
);

// EmailJS Configuration
export const NEXT_PUBLIC_EMAILJS_SERVICE_ID = getPublicEnv(
  'NEXT_PUBLIC_EMAILJS_SERVICE_ID',
  process.env.NEXT_PUBLIC_EMAILJS_SERVICE_ID,
  '',
  false
);
export const NEXT_PUBLIC_EMAILJS_TEMPLATE_ID = getPublicEnv(
  'NEXT_PUBLIC_EMAILJS_TEMPLATE_ID',
  process.env.NEXT_PUBLIC_EMAILJS_TEMPLATE_ID,
  '',
  false
);
export const NEXT_PUBLIC_EMAILJS_PUBLIC_KEY = getPublicEnv(
  'NEXT_PUBLIC_EMAILJS_PUBLIC_KEY',
  process.env.NEXT_PUBLIC_EMAILJS_PUBLIC_KEY,
  '',
  false
);

// Supabase Configuration
export const NEXT_PUBLIC_SUPABASE_STORAGE_BASE_URL = getPublicEnv(
  'NEXT_PUBLIC_SUPABASE_STORAGE_BASE_URL',
  process.env.NEXT_PUBLIC_SUPABASE_STORAGE_BASE_URL,
  '',
  false
);
export const NEXT_PUBLIC_SUPABASE_URL = getPublicEnv(
  'NEXT_PUBLIC_SUPABASE_URL',
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  '',
  false
);
export const NEXT_PUBLIC_SUPABASE_ANON_KEY = getPublicEnv(
  'NEXT_PUBLIC_SUPABASE_ANON_KEY',
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  '',
  false
);
