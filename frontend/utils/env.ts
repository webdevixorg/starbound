// utils/env.ts

/**
 * Centralized frontend environment access.
 *
 * In production, required values fail fast so missing configuration is caught
 * during build or startup instead of being masked by local defaults.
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
  'http://localhost:3000',
  true
);

// Company Information
export const NEXT_PUBLIC_COMPANY_NAME = getPublicEnv(
  'NEXT_PUBLIC_COMPANY_NAME',
  process.env.NEXT_PUBLIC_COMPANY_NAME,
  'Starbound',
  true
);
export const NEXT_PUBLIC_COMPANY_GENERAL_EMAIL = getPublicEnv(
  'NEXT_PUBLIC_COMPANY_GENERAL_EMAIL',
  process.env.NEXT_PUBLIC_COMPANY_GENERAL_EMAIL,
  'info@starbound.com',
  true
);
export const NEXT_PUBLIC_COMPANY_SUPPORT_EMAIL = getPublicEnv(
  'NEXT_PUBLIC_COMPANY_SUPPORT_EMAIL',
  process.env.NEXT_PUBLIC_COMPANY_SUPPORT_EMAIL,
  'support@starbound.com',
  true
);
export const NEXT_PUBLIC_WEBSITE_NAME = getPublicEnv(
  'NEXT_PUBLIC_WEBSITE_NAME',
  process.env.NEXT_PUBLIC_WEBSITE_NAME,
  'starbound.com',
  true
);
export const NEXT_PUBLIC_COMPANY_ADDRESS = getPublicEnv(
  'NEXT_PUBLIC_COMPANY_ADDRESS',
  process.env.NEXT_PUBLIC_COMPANY_ADDRESS,
  '',
  true
);
export const NEXT_PUBLIC_COMPANY_PHONE = getPublicEnv(
  'NEXT_PUBLIC_COMPANY_PHONE',
  process.env.NEXT_PUBLIC_COMPANY_PHONE,
  '',
  true
);
export const NEXT_PUBLIC_COMPANY_CAREER_EMAIL = getPublicEnv(
  'NEXT_PUBLIC_COMPANY_CAREER_EMAIL',
  process.env.NEXT_PUBLIC_COMPANY_CAREER_EMAIL,
  'careers@starbound.com',
  true
);

// EmailJS Configuration
export const NEXT_PUBLIC_EMAILJS_SERVICE_ID = getPublicEnv(
  'NEXT_PUBLIC_EMAILJS_SERVICE_ID',
  process.env.NEXT_PUBLIC_EMAILJS_SERVICE_ID,
  'your_service_id',
  true
);
export const NEXT_PUBLIC_EMAILJS_TEMPLATE_ID = getPublicEnv(
  'NEXT_PUBLIC_EMAILJS_TEMPLATE_ID',
  process.env.NEXT_PUBLIC_EMAILJS_TEMPLATE_ID,
  'your_template_id',
  true
);
export const NEXT_PUBLIC_EMAILJS_PUBLIC_KEY = getPublicEnv(
  'NEXT_PUBLIC_EMAILJS_PUBLIC_KEY',
  process.env.NEXT_PUBLIC_EMAILJS_PUBLIC_KEY,
  'your_public_key',
  true
);

// Supabase Configuration
export const NEXT_PUBLIC_SUPABASE_STORAGE_BASE_URL = getPublicEnv(
  'NEXT_PUBLIC_SUPABASE_STORAGE_BASE_URL',
  process.env.NEXT_PUBLIC_SUPABASE_STORAGE_BASE_URL,
  '',
  true
);
export const NEXT_PUBLIC_SUPABASE_URL = getPublicEnv(
  'NEXT_PUBLIC_SUPABASE_URL',
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  '',
  true
);
export const NEXT_PUBLIC_SUPABASE_ANON_KEY = getPublicEnv(
  'NEXT_PUBLIC_SUPABASE_ANON_KEY',
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  '',
  true
);
