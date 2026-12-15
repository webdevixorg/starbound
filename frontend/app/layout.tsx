import React from 'react';
import type { Metadata } from 'next';
import { Inter, Plus_Jakarta_Sans, JetBrains_Mono } from 'next/font/google';
import { SpeedInsights } from '@vercel/speed-insights/next';
import { Analytics } from '@vercel/analytics/next';
import '@/app/globals.css';
import '@/styles/main.scss';
import Providers from '@/components/Providers';
import 'react-toastify/dist/ReactToastify.css';
import ScrollToTopButton from '@/components/Common/ScrollToTopButton';
import { LOGIVIS_BRAND } from '@/config/brand';
import {
  NEXT_PUBLIC_API_URL,
  NEXT_PUBLIC_SUPABASE_URL,
  NEXT_PUBLIC_WEBSITE_URL,
} from '@/utils/env';

function getOrigin(url?: string): string | null {
  if (!url) return null;
  try {
    return new URL(url).origin;
  } catch {
    return null;
  }
}

const apiOrigin = getOrigin(NEXT_PUBLIC_API_URL);
const supabaseOrigin = getOrigin(NEXT_PUBLIC_SUPABASE_URL);

const inter = Inter({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-inter',
  preload: true,
  adjustFontFallback: true,
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['600', '700', '800'],
  display: 'swap',
  variable: '--font-plus-jakarta',
  preload: true,
  adjustFontFallback: true,
});

const jetBrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  display: 'swap',
  variable: '--font-jetbrains-mono',
  preload: true,
  adjustFontFallback: true,
});

export const metadata: Metadata = {
  metadataBase: new URL(NEXT_PUBLIC_WEBSITE_URL || LOGIVIS_BRAND.domain),
  title: {
    template: `%s | ${LOGIVIS_BRAND.name}`,
    default: `${LOGIVIS_BRAND.name} — Genuine Auto Parts & Car Care in Sri Lanka`,
  },
  description: LOGIVIS_BRAND.description,
  keywords: [
    'Logivis Automotive',
    'genuine auto parts Sri Lanka',
    'Toyota parts Sri Lanka',
    'Honda Vezel parts Kandy',
    'Nissan parts Sri Lanka',
    'Suzuki Wagon R parts',
    'Liqui Moly Sri Lanka',
    'Sonax Sri Lanka',
    'Soft99 Sri Lanka',
    'car care essentials Kandy',
  ],
  authors: [{ name: 'Logivis Technical Team' }],
  openGraph: {
    title: `${LOGIVIS_BRAND.name} — Genuine Auto Parts & Car Care in Sri Lanka`,
    description: LOGIVIS_BRAND.description,
    url: LOGIVIS_BRAND.domain,
    siteName: LOGIVIS_BRAND.name,
    locale: 'en_LK',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: LOGIVIS_BRAND.name,
    description: LOGIVIS_BRAND.tagline,
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${plusJakartaSans.variable} ${jetBrainsMono.variable} overflow-x-hidden`}
    >
      <head>
        {apiOrigin && <link rel="preconnect" href={apiOrigin} crossOrigin="anonymous" />}
        {supabaseOrigin && <link rel="preconnect" href={supabaseOrigin} crossOrigin="anonymous" />}
        {supabaseOrigin && <link rel="dns-prefetch" href={supabaseOrigin} />}
      </head>
      <body
        className="font-sans antialiased bg-[#F8FAFC] text-[#0F172A] overflow-x-hidden"
        suppressHydrationWarning={true}
      >
        <div id="root" className="overflow-x-hidden">
          <script
            dangerouslySetInnerHTML={{
              __html: `
                if (typeof window !== 'undefined') {
                  window.__REACT_DEVTOOLS_GLOBAL_HOOK__ = { isDisabled: true };
                }
              `,
            }}
          />
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{
              __html: JSON.stringify({
                '@context': 'https://schema.org',
                '@type': 'AutoPartsStore',
                name: LOGIVIS_BRAND.name,
                image: `${LOGIVIS_BRAND.domain}/logo.png`,
                url: LOGIVIS_BRAND.domain,
                telephone: '+94773700121',
                email: LOGIVIS_BRAND.email,
                priceRange: 'LKR',
                currenciesAccepted: 'LKR',
                areaServed: {
                  '@type': 'Country',
                  name: 'Sri Lanka',
                },
                address: {
                  '@type': 'PostalAddress',
                  addressLocality: 'Kandy',
                  addressRegion: 'Central Province',
                  addressCountry: 'LK',
                },
              }),
            }}
          />
          <Providers>{children}</Providers>
          <ScrollToTopButton />
        </div>
        <SpeedInsights />
        <Analytics />
      </body>
    </html>
  );
}
