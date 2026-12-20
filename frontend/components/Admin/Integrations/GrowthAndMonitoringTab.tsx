'use client';

import React, { useEffect, useState } from 'react';
import {
  Globe,
  BarChart3,
  Share2,
  Bug,
  Save,
  PlugZap,
  CheckCircle2,
  AlertCircle,
  Trash2,
} from 'lucide-react';
import {
  extractApiError,
  saveIntegrationCredentials,
  ZohoStatusResponse,
} from '@/services/apiWorkflows';
import { testBackendSentry, testMetaSocialConnection } from '@/services/apiIntegrations';

interface Props {
  zohoStatus: ZohoStatusResponse | null;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}

export default function GrowthAndMonitoringTab({ zohoStatus, onRefresh, onNotify }: Props) {
  const creds = zohoStatus?.credentials;

  const [googleClientId, setGoogleClientId] = useState('');
  const [googleClientSecret, setGoogleClientSecret] = useState('');

  const [ga4Id, setGa4Id] = useState('');
  const [metaPixelId, setMetaPixelId] = useState('');
  const [metaCapiToken, setMetaCapiToken] = useState('');

  const [metaPageId, setMetaPageId] = useState('');
  const [metaIgId, setMetaIgId] = useState('');
  const [metaPageToken, setMetaPageToken] = useState('');

  const [sentryBackend, setSentryBackend] = useState('');
  const [sentryFrontend, setSentryFrontend] = useState('');
  const [sentryEnv, setSentryEnv] = useState('production');

  const [saving, setSaving] = useState(false);
  const [testingMeta, setTestingMeta] = useState(false);
  const [testingSentry, setTestingSentry] = useState(false);

  useEffect(() => {
    if (!creds) return;
    setGoogleClientId(creds.google_oauth?.client_id || '');
    setGa4Id(creds.analytics?.ga4_measurement_id || '');
    setMetaPixelId(creds.analytics?.meta_pixel_id || '');
    setMetaPageId(creds.meta_social?.page_id || '');
    setMetaIgId(creds.meta_social?.instagram_account_id || '');
    setSentryBackend(creds.sentry?.dsn_backend || '');
    setSentryFrontend(creds.sentry?.dsn_frontend || '');
    setSentryEnv(creds.sentry?.environment || 'production');
  }, [creds]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      await saveIntegrationCredentials({
        google_oauth_client_id: googleClientId.trim(),
        google_oauth_client_secret: googleClientSecret.trim() || undefined,
        ga4_measurement_id: ga4Id.trim(),
        meta_pixel_id: metaPixelId.trim(),
        meta_capi_access_token: metaCapiToken.trim() || undefined,
        meta_page_id: metaPageId.trim(),
        meta_instagram_account_id: metaIgId.trim(),
        meta_page_access_token: metaPageToken.trim() || undefined,
        sentry_dsn_backend: sentryBackend.trim(),
        sentry_dsn_frontend: sentryFrontend.trim(),
        sentry_environment: sentryEnv.trim() || 'production',
      });
      setGoogleClientSecret('');
      setMetaCapiToken('');
      setMetaPageToken('');
      onNotify('Google OAuth, Analytics, Meta Social & Sentry settings saved live to Neon DB.');
      await onRefresh();
    } catch (err) {
      onNotify(extractApiError(err, 'Failed to save settings.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleClear = async (field: string, label: string) => {
    if (!window.confirm(`Clear ${label} from Neon DB?`)) return;
    try {
      await saveIntegrationCredentials({ [`clear_${field}`]: true });
      onNotify(`Cleared ${label}.`);
      await onRefresh();
    } catch (err) {
      onNotify(extractApiError(err, `Failed to clear ${label}.`), 'error');
    }
  };

  const handleTestMeta = async () => {
    try {
      setTestingMeta(true);
      const res = await testMetaSocialConnection();
      onNotify(
        `Connected Facebook Page "${res.page_name}" (${res.page_id})${
          res.instagram_username ? ` · Instagram @${res.instagram_username}` : ''
        }`,
      );
    } catch (err) {
      onNotify(extractApiError(err, 'Meta Graph API connection test failed.'), 'error');
    } finally {
      setTestingMeta(false);
    }
  };

  const handleTestSentry = async () => {
    try {
      setTestingSentry(true);
      const res = await testBackendSentry();
      onNotify(`Sentry test event captured! Event ID: ${res.event_id}`);
    } catch (err) {
      onNotify(extractApiError(err, 'Sentry test failed.'), 'error');
    } finally {
      setTestingSentry(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Status Grid */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        {[
          {
            label: 'Google Sign-In',
            ok: Boolean(creds?.google_oauth?.configured),
            detail: creds?.google_oauth?.configured ? 'OAuth active' : 'Not set',
          },
          {
            label: 'GA4 & Meta Pixel',
            ok: Boolean(creds?.analytics?.configured),
            detail:
              [creds?.analytics?.ga4_measurement_id, creds?.analytics?.meta_pixel_id]
                .filter(Boolean)
                .join(' · ') || 'Not set',
          },
          {
            label: 'Meta FB/IG Publisher',
            ok: Boolean(creds?.meta_social?.configured),
            detail: creds?.meta_social?.configured ? `Page ${creds.meta_social.page_id}` : 'Not set',
          },
          {
            label: 'Sentry Monitoring',
            ok: Boolean(creds?.sentry?.configured),
            detail: creds?.sentry?.configured ? creds.sentry.environment : 'Not set',
          },
        ].map((item) => (
          <div
            key={item.label}
            className={`p-3 rounded-xl border ${
              item.ok
                ? 'bg-emerald-50/50 border-emerald-200 text-emerald-900'
                : 'bg-gray-50 border-gray-200 text-gray-600'
            }`}
          >
            <div className="flex items-center justify-between font-semibold">
              <span>{item.label}</span>
              {item.ok ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <AlertCircle className="w-3.5 h-3.5 text-gray-400" />
              )}
            </div>
            <div className="mt-1 font-mono text-[11px] truncate opacity-80">{item.detail}</div>
          </div>
        ))}
      </div>

      {/* Form */}
      <form
        onSubmit={handleSave}
        className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-6"
      >
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <h4 className="font-semibold text-gray-900 text-sm">
              Google Sign-In, Analytics, Meta Publishing &amp; Sentry Vault
            </h4>
            <p className="text-xs text-gray-500">
              Changes take effect immediately across the storefront &amp; Admin without redeploying Vercel.
            </p>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gray-900 text-white text-xs font-semibold hover:bg-gray-800 disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            {saving ? 'Saving...' : 'Save All Settings'}
          </button>
        </div>

        {/* 1. Google OAuth */}
        <div className="p-4 rounded-xl bg-slate-50/70 border border-gray-100 space-y-3">
          <div className="text-xs font-bold text-gray-900 flex items-center gap-1.5">
            <Globe className="w-3.5 h-3.5 text-blue-600" /> 1. Google Sign-In (OAuth 2.0)
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">
                Google OAuth Client ID (Web)
              </label>
              <input
                placeholder="123456789-xxxx.apps.googleusercontent.com"
                value={googleClientId}
                onChange={(e) => setGoogleClientId(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono bg-white border border-gray-200 rounded-xl"
              />
            </div>
            <div>
              <label className="flex items-center justify-between text-xs font-medium text-gray-600 mb-1">
                <span>
                  Google Client Secret{' '}
                  {creds?.google_oauth?.client_secret_hint && `(${creds.google_oauth.client_secret_hint})`}
                </span>
                {creds?.google_oauth?.has_client_secret && (
                  <button type="button" onClick={() => handleClear('google_oauth_client_secret', 'Google Client Secret')} className="text-gray-400 hover:text-red-600">
                    <Trash2 className="w-3 h-3" />
                  </button>
                )}
              </label>
              <input
                type="password"
                autoComplete="new-password"
                placeholder="Optional (for server-side code flows)"
                value={googleClientSecret}
                onChange={(e) => setGoogleClientSecret(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono bg-white border border-gray-200 rounded-xl"
              />
            </div>
          </div>
        </div>

        {/* 2. GA4 & Meta Pixel / CAPI */}
        <div className="p-4 rounded-xl bg-slate-50/70 border border-gray-100 space-y-3">
          <div className="text-xs font-bold text-gray-900 flex items-center gap-1.5">
            <BarChart3 className="w-3.5 h-3.5 text-amber-600" /> 2. Google Analytics 4 &amp; Meta Pixel / CAPI
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">GA4 Measurement ID</label>
              <input
                placeholder="G-XXXXXXXXXX"
                value={ga4Id}
                onChange={(e) => setGa4Id(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono bg-white border border-gray-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Meta Pixel ID</label>
              <input
                placeholder="e.g. 123456789012345"
                value={metaPixelId}
                onChange={(e) => setMetaPixelId(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono bg-white border border-gray-200 rounded-xl"
              />
            </div>
            <div>
              <label className="flex items-center justify-between text-xs font-medium text-gray-600 mb-1">
                <span>
                  Meta CAPI Token{' '}
                  {creds?.analytics?.meta_capi_token_hint && `(${creds.analytics.meta_capi_token_hint})`}
                </span>
                {creds?.analytics?.has_meta_capi_token && (
                  <button type="button" onClick={() => handleClear('meta_capi_access_token', 'Meta CAPI Token')} className="text-gray-400 hover:text-red-600">
                    <Trash2 className="w-3 h-3" />
                  </button>
                )}
              </label>
              <input
                type="password"
                autoComplete="new-password"
                placeholder="Server-side Conversions API token"
                value={metaCapiToken}
                onChange={(e) => setMetaCapiToken(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono bg-white border border-gray-200 rounded-xl"
              />
            </div>
          </div>
        </div>

        {/* 3. Meta Graph Social Auto-Publishing */}
        <div className="p-4 rounded-xl bg-slate-50/70 border border-gray-100 space-y-3">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <span className="text-xs font-bold text-gray-900 flex items-center gap-1.5">
              <Share2 className="w-3.5 h-3.5 text-pink-600" /> 3. Meta Graph API (Facebook Page &amp; Instagram Auto-Publish)
            </span>
            <button
              type="button"
              disabled={testingMeta}
              onClick={handleTestMeta}
              className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-white border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
            >
              <PlugZap className="w-3.5 h-3.5 text-emerald-600" />
              {testingMeta ? 'Testing...' : 'Test Meta Page'}
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Facebook Page ID</label>
              <input
                placeholder="e.g. 109283746501"
                value={metaPageId}
                onChange={(e) => setMetaPageId(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono bg-white border border-gray-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">
                Instagram Business Account ID
              </label>
              <input
                placeholder="e.g. 17841400..."
                value={metaIgId}
                onChange={(e) => setMetaIgId(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono bg-white border border-gray-200 rounded-xl"
              />
            </div>
            <div>
              <label className="flex items-center justify-between text-xs font-medium text-gray-600 mb-1">
                <span>
                  Page Access Token{' '}
                  {creds?.meta_social?.page_access_token_hint && `(${creds.meta_social.page_access_token_hint})`}
                </span>
                {creds?.meta_social?.has_page_access_token && (
                  <button type="button" onClick={() => handleClear('meta_page_access_token', 'Meta Page Access Token')} className="text-gray-400 hover:text-red-600">
                    <Trash2 className="w-3 h-3" />
                  </button>
                )}
              </label>
              <input
                type="password"
                autoComplete="new-password"
                placeholder="Long-lived Page Access Token"
                value={metaPageToken}
                onChange={(e) => setMetaPageToken(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono bg-white border border-gray-200 rounded-xl"
              />
            </div>
          </div>
        </div>

        {/* 4. Sentry Error Monitoring */}
        <div className="p-4 rounded-xl bg-slate-50/70 border border-gray-100 space-y-3">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <span className="text-xs font-bold text-gray-900 flex items-center gap-1.5">
              <Bug className="w-3.5 h-3.5 text-rose-600" /> 4. Sentry Error Monitoring
            </span>
            <button
              type="button"
              disabled={testingSentry}
              onClick={handleTestSentry}
              className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-white border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
            >
              <PlugZap className="w-3.5 h-3.5 text-rose-600" />
              {testingSentry ? 'Sending...' : 'Send Test Event'}
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">
                Backend Sentry DSN (also set `SENTRY_DSN` on Railway)
              </label>
              <input
                placeholder="https://key@o0.ingest.sentry.io/123"
                value={sentryBackend}
                onChange={(e) => setSentryBackend(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono bg-white border border-gray-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">
                Frontend Sentry DSN (live via public config)
              </label>
              <input
                placeholder="https://key@o0.ingest.sentry.io/456"
                value={sentryFrontend}
                onChange={(e) => setSentryFrontend(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono bg-white border border-gray-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Environment</label>
              <input
                placeholder="production"
                value={sentryEnv}
                onChange={(e) => setSentryEnv(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono bg-white border border-gray-200 rounded-xl"
              />
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}
