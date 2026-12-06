import React from 'react';
import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import { SpeedInsights } from '@vercel/speed-insights/next';
import { Analytics } from '@vercel/analytics/next';
import '@/app/globals.css';
import '@/styles/main.scss';
import Providers from '@/components/Providers';
import 'react-toastify/dist/ReactToastify.css';
import ScrollToTopButton from '@/components/Common/ScrollToTopButton';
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

export const metadata: Metadata = {
  metadataBase: new URL(NEXT_PUBLIC_WEBSITE_URL || 'https://logivis.com'),
  title: {
    template: '%s | Logivis Automotive',
    default: 'Logivis Automotive - Premium Auto Services & Parts',
  },
  description: 'Logivis Automotive stands at the forefront of automotive excellence, offering a comprehensive range of services including high-quality spare parts, expert repairs, vehicle optimization, EV charging, detailing, and tire care.',
  keywords: ['automotive', 'car repair', 'spare parts', 'EV charging', 'auto detailing', 'tires'],
  authors: [{ name: 'Logivis Automotive' }],
  openGraph: {
    title: 'Logivis Automotive - Premium Auto Services & Parts',
    description: 'Offering a comprehensive range of services including high-quality spare parts, expert repairs, vehicle optimization, and more.',
    url: 'https://logivis.com',
    siteName: 'Logivis Automotive',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Logivis Automotive',
    description: 'Premium Auto Services & Parts',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${inter.variable} overflow-x-hidden`}>
      <head>
        {apiOrigin && <link rel="preconnect" href={apiOrigin} crossOrigin="anonymous" />}
        {supabaseOrigin && <link rel="preconnect" href={supabaseOrigin} crossOrigin="anonymous" />}
        {supabaseOrigin && <link rel="dns-prefetch" href={supabaseOrigin} />}
      </head>
      <body className="font-sans antialiased bg-gray-50 text-gray-900 overflow-x-hidden" suppressHydrationWarning={true}>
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
                "@context": "https://schema.org",
                "@type": "LocalBusiness",
                "name": "Logivis Automotive",
                "image": "https://logivis.com/logo.png",
                "url": "https://logivis.com",
                "telephone": "+15550192834",
                "address": {
                  "@type": "PostalAddress",
                  "streetAddress": "123 Auto Boulevard",
                  "addressLocality": "Suite A",
                  "addressCountry": "USA"
                }
              })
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
