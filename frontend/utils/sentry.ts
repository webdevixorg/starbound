'use client';

interface ParsedSentryDsn {
  endpoint: string;
  publicKey: string;
  dsn: string;
}

let activeSentry: (ParsedSentryDsn & { environment: string }) | null = null;
let listenersBound = false;

export function parseSentryDsn(rawDsn?: string): ParsedSentryDsn | null {
  if (!rawDsn) return null;
  try {
    const parsed = new URL(rawDsn.trim());
    const publicKey = parsed.username;
    const projectId = parsed.pathname.replace(/^\/+/, '').split('/')[0];
    if (!publicKey || !projectId || !parsed.host) return null;
    const endpoint = `${parsed.protocol}//${parsed.host}/api/${projectId}/envelope/?sentry_key=${encodeURIComponent(publicKey)}&sentry_version=7`;
    return { endpoint, publicKey, dsn: rawDsn.trim() };
  } catch {
    return null;
  }
}

export function initFrontendSentry(dsn?: string, environment = 'production'): void {
  if (typeof window === 'undefined') return;
  const parsed = parseSentryDsn(dsn || process.env.NEXT_PUBLIC_SENTRY_DSN);
  if (!parsed) return;
  activeSentry = { ...parsed, environment };

  if (!listenersBound) {
    listenersBound = true;
    window.addEventListener('error', (event) => {
      if (event.error) {
        captureFrontendException(event.error, { source: 'window.error' });
      }
    });
    window.addEventListener('unhandledrejection', (event) => {
      const reason =
        event.reason instanceof Error
          ? event.reason
          : new Error(String(event.reason || 'Unhandled promise rejection'));
      captureFrontendException(reason, { source: 'unhandledrejection' });
    });
  }
}

export function captureFrontendException(
  error: unknown,
  extra?: Record<string, unknown>,
): void {
  if (typeof window === 'undefined' || !activeSentry) return;
  const err = error instanceof Error ? error : new Error(String(error));
  const eventId = `${Date.now().toString(16)}${Math.random().toString(16).slice(2, 18)}`.slice(0, 32).padEnd(32, '0');

  const envelopeHeader = JSON.stringify({
    event_id: eventId,
    sent_at: new Date().toISOString(),
    dsn: activeSentry.dsn,
  });
  const itemHeader = JSON.stringify({ type: 'event' });
  const eventPayload = JSON.stringify({
    event_id: eventId,
    timestamp: Date.now() / 1000,
    platform: 'javascript',
    level: 'error',
    environment: activeSentry.environment,
    request: {
      url: window.location.href,
      headers: { 'User-Agent': navigator.userAgent },
    },
    exception: {
      values: [
        {
          type: err.name || 'Error',
          value: err.message || 'Unknown frontend error',
        },
      ],
    },
    extra: {
      ...(extra || {}),
      stack: err.stack?.slice(0, 2000),
    },
  });

  const body = `${envelopeHeader}\n${itemHeader}\n${eventPayload}`;
  try {
    if (navigator.sendBeacon) {
      navigator.sendBeacon(activeSentry.endpoint, body);
    } else {
      fetch(activeSentry.endpoint, {
        method: 'POST',
        body,
        keepalive: true,
      }).catch(() => {});
    }
  } catch {
    // Never break app execution from error telemetry
  }
}
