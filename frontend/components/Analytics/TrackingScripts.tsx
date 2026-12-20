'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { fetchPublicIntegrationConfig } from '@/services/apiIntegrations';
import { trackPageView } from '@/utils/analytics';
import { initFrontendSentry } from '@/utils/sentry';

function injectGa4(measurementId: string) {
  if (typeof document === 'undefined' || !measurementId) return;
  if (document.getElementById('logivis-ga4-script')) return;

  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag(...args: unknown[]) {
    window.dataLayer?.push(args);
  };
  window.gtag('js', new Date());
  window.gtag('config', measurementId, { send_page_view: false });

  const script = document.createElement('script');
  script.id = 'logivis-ga4-script';
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`;
  document.head.appendChild(script);
}

function injectMetaPixel(pixelId: string) {
  if (typeof document === 'undefined' || !pixelId) return;
  if (document.getElementById('logivis-meta-pixel-script')) return;

  if (!window.fbq) {
    const fbqFn: ((...args: unknown[]) => void) & {
      callMethod?: (...args: unknown[]) => void;
      queue?: unknown[];
      loaded?: boolean;
      version?: string;
      push?: (...args: unknown[]) => void;
    } = function (...args: unknown[]) {
      if (fbqFn.callMethod) {
        fbqFn.callMethod(...args);
      } else {
        fbqFn.queue?.push(args);
      }
    };
    fbqFn.queue = [];
    fbqFn.loaded = true;
    fbqFn.version = '2.0';
    fbqFn.push = fbqFn;
    window.fbq = fbqFn;
    window._fbq = fbqFn;
  }

  const script = document.createElement('script');
  script.id = 'logivis-meta-pixel-script';
  script.async = true;
  script.src = 'https://connect.facebook.net/en_US/fbevents.js';
  document.head.appendChild(script);

  window.fbq('init', pixelId);
}

export default function TrackingScripts() {
  const pathname = usePathname();
  const initializedRef = useRef(false);

  useEffect(() => {
    let active = true;

    async function bootstrap() {
      const envGa4 = process.env.NEXT_PUBLIC_GA4_MEASUREMENT_ID || '';
      const envPixel = process.env.NEXT_PUBLIC_META_PIXEL_ID || '';
      const envSentry = process.env.NEXT_PUBLIC_SENTRY_DSN || '';

      const cfg = await fetchPublicIntegrationConfig();
      if (!active) return;

      const ga4Id = cfg?.analytics?.ga4_measurement_id || envGa4;
      const pixelId = cfg?.analytics?.meta_pixel_id || envPixel;
      const sentryDsn = cfg?.sentry?.dsn || envSentry;
      const sentryEnv = cfg?.sentry?.environment || 'production';

      if (ga4Id) injectGa4(ga4Id);
      if (pixelId) injectMetaPixel(pixelId);
      if (sentryDsn) initFrontendSentry(sentryDsn, sentryEnv);

      initializedRef.current = true;
      if (pathname) {
        trackPageView(pathname);
      }
    }

    bootstrap();
    return () => {
      active = false;
    };
  }, [pathname]);

  useEffect(() => {
    if (!initializedRef.current || !pathname) return;
    trackPageView(pathname);
  }, [pathname]);

  return null;
}
