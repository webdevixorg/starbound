'use client';

import React, { useEffect, useState } from 'react';
import {
  Truck,
  ShieldCheck,
  Save,
  CheckCircle2,
  AlertCircle,
  Copy,
  Check,
  Trash2,
  Link2,
} from 'lucide-react';
import {
  extractApiError,
  saveIntegrationCredentials,
  ZohoStatusResponse,
} from '@/services/apiWorkflows';

interface Props {
  zohoStatus: ZohoStatusResponse | null;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}

function generateStrongSecret(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  let out = 'lgv_';
  for (let i = 0; i < 32; i += 1) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export default function CourierAndAutomationKeysTab({
  zohoStatus,
  onRefresh,
  onNotify,
}: Props) {
  const creds = zohoStatus?.credentials;

  const [courierPartner, setCourierPartner] = useState('Logivis Island-Wide Courier');
  const [courierApiUrl, setCourierApiUrl] = useState('');
  const [courierApiKey, setCourierApiKey] = useState('');
  const [courierWebhookSecret, setCourierWebhookSecret] = useState('');
  const [adminAlertEmail, setAdminAlertEmail] = useState('info@logivis.com');
  const [refundThreshold, setRefundThreshold] = useState('10000.00');
  const [cronSecret, setCronSecret] = useState('');

  const [saving, setSaving] = useState(false);
  const [clearingField, setClearingField] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    if (!creds) return;
    setCourierPartner(creds.courier.partner_name || 'Logivis Island-Wide Courier');
    setCourierApiUrl(creds.courier.api_url || '');
    setAdminAlertEmail(creds.automation.admin_alert_email || 'info@logivis.com');
    setRefundThreshold(creds.automation.refund_hitl_threshold_lkr || '10000.00');
  }, [creds]);

  const apiBase = (
    process.env.NEXT_PUBLIC_API_URL ||
    (typeof window !== 'undefined' ? window.location.origin : 'https://api.logivis.com')
  )
    .replace(/\/+$/, '')
    .replace(/\/api$/, '');

  const webhookEndpoints = [
    {
      id: 'courier',
      label: 'Courier Delivery Status Webhook',
      url: `${apiBase}${zohoStatus?.courier_webhook_endpoint || '/api/webhooks/courier-status/'}`,
      header: 'X-Courier-Webhook-Secret',
    },
    {
      id: 'cron',
      label: '08:00 LKT Daily Ops Cron Webhook',
      url: `${apiBase}${zohoStatus?.daily_cron_endpoint || '/api/webhooks/daily-ops-cron/'}`,
      header: 'X-Cron-Secret',
    },
    {
      id: 'zoho',
      label: 'Zoho Inbound Email Webhook',
      url: `${apiBase}${zohoStatus?.webhook_endpoint || '/api/webhooks/zoho-inbound/'}`,
      header: 'X-Webhook-Secret',
    },
  ];

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      await saveIntegrationCredentials({
        courier_partner_name: courierPartner.trim(),
        courier_api_url: courierApiUrl.trim(),
        courier_api_key: courierApiKey.trim() || undefined,
        courier_webhook_secret: courierWebhookSecret.trim() || undefined,
        admin_alert_email: adminAlertEmail.trim(),
        refund_hitl_threshold_lkr: refundThreshold.trim(),
        automation_cron_secret: cronSecret.trim() || undefined,
      });
      setCourierApiKey('');
      setCourierWebhookSecret('');
      setCronSecret('');
      onNotify(
        'Courier & automation secrets encrypted (Fernet) and saved securely in Neon PostgreSQL.',
      );
      await onRefresh();
    } catch (err) {
      onNotify(extractApiError(err, 'Failed to save courier & automation keys.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleClearSecret = async (field: string, label: string) => {
    if (!window.confirm(`Clear stored ${label} from Neon DB?`)) return;
    try {
      setClearingField(field);
      await saveIntegrationCredentials({ [`clear_${field}`]: true });
      onNotify(`Cleared ${label} from Neon DB.`);
      await onRefresh();
    } catch (err) {
      onNotify(extractApiError(err, `Failed to clear ${label}.`), 'error');
    } finally {
      setClearingField(null);
    }
  };

  const handleCopyUrl = async (id: string, url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedKey(id);
      setTimeout(() => setCopiedKey(null), 2000);
      onNotify('Copied webhook URL to clipboard.');
    } catch {
      onNotify('Could not copy automatically; please select and copy manually.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      {/* Status Pills */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-4">
        <div>
          <h3 className="font-semibold text-gray-900 flex items-center gap-2">
            <Truck className="w-4 h-4 text-[#FF003E]" />
            Courier Bridge &amp; Automation Secrets Status
          </h3>
          <p className="text-xs text-gray-500">
            Configure courier API credentials, inbound webhook verification secrets, HITL guardrails,
            and the scheduled Daily Ops cron token.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
          {(
            [
              [
                'Courier API Key',
                creds?.courier.has_api_key,
                creds?.courier.api_key_hint,
                'courier_api_key',
              ],
              [
                'Courier Webhook Secret',
                creds?.courier.has_webhook_secret,
                creds?.courier.webhook_secret_hint,
                'courier_webhook_secret',
              ],
              [
                'Daily Cron Secret',
                creds?.automation.has_cron_secret,
                creds?.automation.cron_secret_hint,
                'automation_cron_secret',
              ],
              [
                'Admin Alert Email',
                Boolean(creds?.automation.admin_alert_email),
                creds?.automation.admin_alert_email,
                null,
              ],
            ] as Array<[string, boolean | undefined, string | undefined, string | null]>
          ).map(([label, ok, hint, clearableField]) => (
            <div
              key={label}
              className={`p-2.5 rounded-xl border ${
                ok
                  ? 'bg-emerald-50/50 border-emerald-200 text-emerald-900'
                  : 'bg-gray-50 border-gray-200 text-gray-600'
              }`}
            >
              <div className="flex items-center justify-between font-semibold">
                <span>{label}</span>
                <div className="flex items-center gap-1">
                  {ok && clearableField && (
                    <button
                      type="button"
                      disabled={clearingField === clearableField}
                      onClick={() => handleClearSecret(clearableField, label)}
                      className="text-gray-400 hover:text-red-600 disabled:opacity-50"
                      title={`Clear ${label}`}
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                  {ok ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <AlertCircle className="w-3.5 h-3.5 text-gray-400" />
                  )}
                </div>
              </div>
              <div className="mt-1 font-mono text-[11px] truncate opacity-80">
                {hint || 'Not set'}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Form */}
      <form
        onSubmit={handleSave}
        className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-5"
      >
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <h4 className="font-semibold text-gray-900 text-sm flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              Courier Partner, HITL Guardrails &amp; Cron Key Vault
            </h4>
            <p className="text-xs text-gray-500">
              Leave any secret input blank to keep its existing encrypted value in Neon DB.
            </p>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gray-900 text-white text-xs font-semibold hover:bg-gray-800 disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            {saving ? 'Encrypting & Saving...' : 'Save Courier & Automation Keys'}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">
              Courier Partner Name
            </label>
            <input
              value={courierPartner}
              onChange={(e) => setCourierPartner(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-gray-200 rounded-xl"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">
              Courier API Base URL
            </label>
            <input
              placeholder="https://api.courierpartner.lk/v1 (optional)"
              value={courierApiUrl}
              onChange={(e) => setCourierApiUrl(e.target.value)}
              className="w-full px-3 py-2 text-xs font-mono border border-gray-200 rounded-xl"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">
              Courier API Key {creds?.courier.api_key_hint && `(${creds.courier.api_key_hint})`}
            </label>
            <input
              type="password"
              autoComplete="new-password"
              placeholder="Leave blank to keep existing"
              value={courierApiKey}
              onChange={(e) => setCourierApiKey(e.target.value)}
              className="w-full px-3 py-2 text-xs font-mono border border-gray-200 rounded-xl"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">
              Courier Webhook Secret{' '}
              {creds?.courier.webhook_secret_hint && `(${creds.courier.webhook_secret_hint})`}
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Shared secret for X-Webhook-Secret"
                value={courierWebhookSecret}
                onChange={(e) => setCourierWebhookSecret(e.target.value)}
                className="flex-1 px-3 py-2 text-xs font-mono border border-gray-200 rounded-xl"
              />
              <button
                type="button"
                onClick={() => setCourierWebhookSecret(generateStrongSecret())}
                className="px-3 py-2 rounded-xl border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50"
              >
                Gen
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">
              Admin Escalation Alert Email
            </label>
            <input
              type="email"
              value={adminAlertEmail}
              onChange={(e) => setAdminAlertEmail(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-gray-200 rounded-xl"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">
              Refund HITL Threshold (LKR)
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={refundThreshold}
              onChange={(e) => setRefundThreshold(e.target.value)}
              className="w-full px-3 py-2 text-xs font-mono border border-gray-200 rounded-xl"
            />
          </div>

          <div className="md:col-span-2 lg:col-span-2">
            <label className="block text-xs font-medium text-gray-600 mb-1">
              Daily Ops Cron Secret{' '}
              {creds?.automation.cron_secret_hint && `(${creds.automation.cron_secret_hint})`}
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Shared secret for X-Cron-Secret header (GitHub Actions / Railway Cron)"
                value={cronSecret}
                onChange={(e) => setCronSecret(e.target.value)}
                className="flex-1 px-3 py-2 text-xs font-mono border border-gray-200 rounded-xl"
              />
              <button
                type="button"
                onClick={() => setCronSecret(generateStrongSecret())}
                className="px-3 py-2 rounded-xl border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50"
              >
                Generate
              </button>
            </div>
          </div>
        </div>
      </form>

      {/* Copyable Webhook Endpoints */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-3">
        <h4 className="font-semibold text-gray-900 text-sm flex items-center gap-2">
          <Link2 className="w-4 h-4 text-indigo-600" />
          Webhook Endpoint URLs
        </h4>
        <div className="space-y-2.5">
          {webhookEndpoints.map((ep) => (
            <div
              key={ep.id}
              className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 border border-gray-200/80 text-xs"
            >
              <div className="space-y-0.5 min-w-0">
                <div className="font-semibold text-gray-900">{ep.label}</div>
                <div className="font-mono text-gray-700 truncate">{ep.url}</div>
                <div className="text-[11px] text-gray-500">
                  Header: <code className="font-mono bg-white px-1 py-0.5 rounded border">{ep.header}</code>
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleCopyUrl(ep.id, ep.url)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-gray-200 bg-white text-xs font-semibold text-gray-700 hover:bg-gray-50 shrink-0"
              >
                {copiedKey === ep.id ? (
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                {copiedKey === ep.id ? 'Copied' : 'Copy URL'}
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
