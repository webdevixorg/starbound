'use client';

import React, { useEffect, useState } from 'react';
import {
  Copy,
  Check,
  Send,
  Mail,
  CheckCircle2,
  AlertCircle,
  KeyRound,
  ShieldCheck,
  Sparkles,
  PlugZap,
  Save,
  RefreshCw,
} from 'lucide-react';
import {
  buildZohoDelugeScript,
  exchangeZohoGrantCode,
  extractApiError,
  saveIntegrationCredentials,
  sendZohoTestEmail,
  testZohoConnection,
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

export default function ZohoWebhooksTab({ zohoStatus, onRefresh, onNotify }: Props) {
  const creds = zohoStatus?.credentials;
  const cfg = zohoStatus?.zoho;

  // Zoho form state (secret inputs remain empty unless rotating/entering new value)
  const [zohoRegion, setZohoRegion] = useState<'com' | 'in' | 'eu' | 'com.au' | 'jp'>('com');
  const [zohoClientId, setZohoClientId] = useState('');
  const [zohoClientSecret, setZohoClientSecret] = useState('');
  const [zohoRefreshToken, setZohoRefreshToken] = useState('');
  const [zohoAccountId, setZohoAccountId] = useState('');
  const [zohoFromAddress, setZohoFromAddress] = useState('orders@logivis.com');
  const [zohoWebhookSecret, setZohoWebhookSecret] = useState('');
  const [grantCode, setGrantCode] = useState('');

  // Courier & HITL form state
  const [courierPartner, setCourierPartner] = useState('Logivis Island-Wide Courier');
  const [courierApiUrl, setCourierApiUrl] = useState('');
  const [courierApiKey, setCourierApiKey] = useState('');
  const [courierWebhookSecret, setCourierWebhookSecret] = useState('');
  const [adminAlertEmail, setAdminAlertEmail] = useState('info@logivis.com');
  const [refundThreshold, setRefundThreshold] = useState('10000.00');
  const [cronSecret, setCronSecret] = useState('');

  const [savingKeys, setSavingKeys] = useState(false);
  const [exchanging, setExchanging] = useState(false);
  const [testingConn, setTestingConn] = useState(false);

  const [copied, setCopied] = useState(false);
  const [toAddress, setToAddress] = useState('');
  const [subject, setSubject] = useState('Logivis Zoho Mail REST Automation Test');
  const [htmlContent, setHtmlContent] = useState(
    '<p>Hello from <b>Logivis Automotive</b> in-app workflow automation!</p>',
  );
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!creds) return;
    setZohoRegion(creds.zoho.region || 'com');
    setZohoAccountId(creds.zoho.account_id || '');
    setZohoFromAddress(creds.zoho.from_address || 'orders@logivis.com');
    setCourierPartner(creds.courier.partner_name || 'Logivis Island-Wide Courier');
    setCourierApiUrl(creds.courier.api_url || '');
    setAdminAlertEmail(creds.automation.admin_alert_email || 'info@logivis.com');
    setRefundThreshold(creds.automation.refund_hitl_threshold_lkr || '10000.00');
  }, [creds]);

  const apiBase =
    process.env.NEXT_PUBLIC_API_URL ||
    (typeof window !== 'undefined' ? window.location.origin : 'https://api.logivis.com');
  const delugeScript = buildZohoDelugeScript(
    apiBase,
    zohoWebhookSecret || 'your_saved_webhook_secret',
  );

  const handleExchangeCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!grantCode.trim()) {
      onNotify('Paste the 10-minute Self Client code generated in Zoho API Console.', 'error');
      return;
    }
    try {
      setExchanging(true);
      const res = await exchangeZohoGrantCode({
        zoho_region: zohoRegion,
        zoho_client_id: zohoClientId.trim() || undefined,
        zoho_client_secret: zohoClientSecret.trim() || undefined,
        grant_code: grantCode.trim(),
      });
      setGrantCode('');
      setZohoClientId('');
      setZohoClientSecret('');
      onNotify(
        `Zoho OAuth connected & encrypted in Neon DB! Auto-detected Account ID ${
          res.account_id || '(check below)'
        } (${res.from_address}).`,
      );
      await onRefresh();
    } catch (err) {
      onNotify(extractApiError(err, 'Failed to exchange Zoho authorization code.'), 'error');
    } finally {
      setExchanging(false);
    }
  };

  const handleSaveCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSavingKeys(true);
      await saveIntegrationCredentials({
        zoho_region: zohoRegion,
        zoho_client_id: zohoClientId.trim() || undefined,
        zoho_client_secret: zohoClientSecret.trim() || undefined,
        zoho_refresh_token: zohoRefreshToken.trim() || undefined,
        zoho_account_id: zohoAccountId.trim(),
        zoho_from_address: zohoFromAddress.trim(),
        zoho_webhook_secret: zohoWebhookSecret.trim() || undefined,
        courier_partner_name: courierPartner.trim(),
        courier_api_url: courierApiUrl.trim(),
        courier_api_key: courierApiKey.trim() || undefined,
        courier_webhook_secret: courierWebhookSecret.trim() || undefined,
        admin_alert_email: adminAlertEmail.trim(),
        refund_hitl_threshold_lkr: refundThreshold.trim(),
        automation_cron_secret: cronSecret.trim() || undefined,
      });
      // Clear sensitive input boxes after persisting encrypted ciphertext
      setZohoClientId('');
      setZohoClientSecret('');
      setZohoRefreshToken('');
      setZohoWebhookSecret('');
      setCourierApiKey('');
      setCourierWebhookSecret('');
      setCronSecret('');
      onNotify('All integration keys encrypted (Fernet) and saved securely in Neon PostgreSQL.');
      await onRefresh();
    } catch (err) {
      onNotify(extractApiError(err, 'Failed to save integration keys.'), 'error');
    } finally {
      setSavingKeys(false);
    }
  };

  const handleTestConnection = async () => {
    try {
      setTestingConn(true);
      const res = await testZohoConnection();
      const mailboxes = res.accounts.map((a) => `${a.email} (${a.account_id})`).join(', ');
      onNotify(`Live Zoho OAuth Verified (${res.region})! Connected mailbox: ${mailboxes || 'OK'}`);
    } catch (err) {
      onNotify(extractApiError(err, 'Zoho OAuth connection test failed.'), 'error');
    } finally {
      setTestingConn(false);
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(delugeScript);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      onNotify('Copied Zoho Mail Filter Deluge script to clipboard.');
    } catch {
      onNotify('Could not copy script automatically; please select and copy manually.', 'error');
    }
  };

  const handleSendTest = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSending(true);
      const res = await sendZohoTestEmail({
        to_address: toAddress.trim(),
        subject: subject.trim(),
        html_content: htmlContent,
      });
      onNotify(
        res.dry_run
          ? `Dry-run simulated (save Zoho keys above to send live). Message ID: ${res.messageId}`
          : `Sent live Zoho Mail REST email! Message ID: ${res.messageId}`,
      );
      await onRefresh();
    } catch (err) {
      onNotify(extractApiError(err, 'Failed to send test email via Zoho Mail.'), 'error');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Status Banner */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-semibold text-gray-900 flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-[#FF003E]" />
              Encrypted Integration Keys (Saved in Neon DB)
            </h3>
            <p className="text-xs text-gray-500">
              All secrets are encrypted at rest with Fernet (AES-128-CBC + HMAC-SHA256) in Neon
              PostgreSQL — zero keys hardcoded in Python.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold ${
                cfg?.configured
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'bg-amber-50 text-amber-800'
              }`}
            >
              {cfg?.configured ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5" /> Zoho Live OAuth Connected
                </>
              ) : (
                <>
                  <AlertCircle className="w-3.5 h-3.5" /> Zoho Dry-Run Mode
                </>
              )}
            </span>
            <button
              type="button"
              onClick={handleTestConnection}
              disabled={testingConn}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
            >
              <PlugZap className="w-3.5 h-3.5 text-emerald-600" />
              {testingConn ? 'Testing...' : 'Test Live Zoho OAuth'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 text-xs">
          {[
            ['Client ID', creds?.zoho.has_client_id, creds?.zoho.client_id_hint],
            ['Client Secret', creds?.zoho.has_client_secret, creds?.zoho.client_secret_hint],
            ['Refresh Token', creds?.zoho.has_refresh_token, creds?.zoho.refresh_token_hint],
            ['Account ID', creds?.zoho.has_account_id, creds?.zoho.account_id],
            ['Webhook Secret', creds?.zoho.has_webhook_secret, creds?.zoho.webhook_secret_hint],
          ].map(([label, ok, hint]) => (
            <div
              key={String(label)}
              className={`p-2.5 rounded-xl border ${
                ok
                  ? 'bg-emerald-50/50 border-emerald-200 text-emerald-900'
                  : 'bg-gray-50 border-gray-200 text-gray-600'
              }`}
            >
              <div className="flex items-center justify-between font-semibold">
                <span>{label}</span>
                {ok ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <AlertCircle className="w-3.5 h-3.5 text-gray-400" />
                )}
              </div>
              <div className="mt-1 font-mono text-[11px] truncate opacity-80">
                {hint ? String(hint) : 'Not set'}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 1-Click Self Client Code Exchange (Zero curl needed!) */}
      <form
        onSubmit={handleExchangeCode}
        className="bg-gradient-to-r from-indigo-50/80 via-white to-rose-50/50 rounded-2xl border border-indigo-100 shadow-sm p-5 space-y-3"
      >
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <h4 className="font-semibold text-gray-900 text-sm flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#FF003E]" />
              1-Click Zoho Self-Client Connect (No Terminal / curl Needed)
            </h4>
            <p className="text-xs text-gray-600 mt-0.5">
              In Zoho API Console → Self Client → Generate Code with scope{' '}
              <code className="font-mono bg-white px-1.5 py-0.5 rounded border">
                ZohoMail.accounts.READ,ZohoMail.folders.READ,ZohoMail.messages.ALL
              </code>
              , then paste the 10-minute code below. We auto-fetch your Refresh Token &amp; Account
              ID and save them encrypted in Neon DB.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
          <select
            value={zohoRegion}
            onChange={(e) => setZohoRegion(e.target.value as typeof zohoRegion)}
            className="md:col-span-2 px-3 py-2 text-xs bg-white border border-gray-200 rounded-xl font-medium"
          >
            <option value="com">Zoho .com (Global)</option>
            <option value="in">Zoho .in (India)</option>
            <option value="eu">Zoho .eu (Europe)</option>
            <option value="com.au">Zoho .com.au</option>
            <option value="jp">Zoho .jp</option>
          </select>
          <input
            placeholder={
              creds?.zoho.client_id_hint
                ? `Client ID (${creds.zoho.client_id_hint})`
                : 'Zoho Client ID'
            }
            value={zohoClientId}
            onChange={(e) => setZohoClientId(e.target.value)}
            className="md:col-span-3 px-3 py-2 text-xs bg-white border border-gray-200 rounded-xl font-mono"
          />
          <input
            type="password"
            placeholder={
              creds?.zoho.client_secret_hint
                ? `Client Secret (${creds.zoho.client_secret_hint})`
                : 'Zoho Client Secret'
            }
            value={zohoClientSecret}
            onChange={(e) => setZohoClientSecret(e.target.value)}
            className="md:col-span-3 px-3 py-2 text-xs bg-white border border-gray-200 rounded-xl font-mono"
          />
          <input
            placeholder="Paste 10-min Self Client Code..."
            value={grantCode}
            onChange={(e) => setGrantCode(e.target.value)}
            className="md:col-span-2 px-3 py-2 text-xs bg-white border border-gray-200 rounded-xl font-mono"
          />
          <button
            type="submit"
            disabled={exchanging}
            className="md:col-span-2 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-gradient-to-r from-[#FF003E] to-orange-500 text-white text-xs font-semibold hover:opacity-95 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${exchanging ? 'animate-spin' : ''}`} />
            {exchanging ? 'Connecting...' : 'Exchange & Save'}
          </button>
        </div>
      </form>

      {/* Manual Key Management Form (Saved Encrypted in Neon DB) */}
      <form
        onSubmit={handleSaveCredentials}
        className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-5"
      >
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <h4 className="font-semibold text-gray-900 text-sm flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              Direct Key Vault (Zoho Mail, Courier &amp; HITL Automation)
            </h4>
            <p className="text-xs text-gray-500">
              Leave any secret box blank to keep its existing encrypted value in Neon DB.
              {creds?.updated_at && (
                <span>
                  {' '}
                  Last updated {new Date(creds.updated_at).toLocaleString()}
                  {creds.updated_by ? ` by ${creds.updated_by}` : ''}.
                </span>
              )}
            </p>
          </div>
          <button
            type="submit"
            disabled={savingKeys}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gray-900 text-white text-xs font-semibold hover:bg-gray-800 disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            {savingKeys ? 'Encrypting & Saving...' : 'Save Encrypted to Neon DB'}
          </button>
        </div>

        {/* Zoho Fields */}
        <div className="space-y-3">
          <p className="text-xs font-bold uppercase tracking-wider text-gray-500">
            Zoho Mail Credentials (Saved Encrypted in Neon DB)
          </p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Zoho Region</label>
              <select
                value={zohoRegion}
                onChange={(e) => setZohoRegion(e.target.value as typeof zohoRegion)}
                className="w-full px-3 py-2 text-xs bg-white border border-gray-200 rounded-xl font-medium"
              >
                <option value="com">Zoho .com (Global)</option>
                <option value="in">Zoho .in (India)</option>
                <option value="eu">Zoho .eu (Europe)</option>
                <option value="com.au">Zoho .com.au</option>
                <option value="jp">Zoho .jp</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">
                Zoho Client ID {creds?.zoho.client_id_hint && `(${creds.zoho.client_id_hint})`}
              </label>
              <input
                placeholder="Paste Zoho Client ID (e.g. 1000.XXXX)"
                value={zohoClientId}
                onChange={(e) => setZohoClientId(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono border border-gray-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">
                Zoho Client Secret{' '}
                {creds?.zoho.client_secret_hint && `(${creds.zoho.client_secret_hint})`}
              </label>
              <input
                type="password"
                placeholder="Paste Zoho Client Secret to save/rotate"
                value={zohoClientSecret}
                onChange={(e) => setZohoClientSecret(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono border border-gray-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">
                Zoho Refresh Token{' '}
                {creds?.zoho.refresh_token_hint && `(${creds.zoho.refresh_token_hint})`}
              </label>
              <input
                type="password"
                placeholder="Paste permanent refresh_token to update"
                value={zohoRefreshToken}
                onChange={(e) => setZohoRefreshToken(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono border border-gray-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">
                Zoho Account ID
              </label>
              <input
                placeholder="e.g. 542189000000008002"
                value={zohoAccountId}
                onChange={(e) => setZohoAccountId(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono border border-gray-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">
                From Mailbox Address
              </label>
              <input
                type="email"
                placeholder="orders@logivis.com"
                value={zohoFromAddress}
                onChange={(e) => setZohoFromAddress(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-gray-200 rounded-xl"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-gray-600 mb-1">
                Zoho Inbound Webhook Secret{' '}
                {creds?.zoho.webhook_secret_hint && `(${creds.zoho.webhook_secret_hint})`}
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Shared secret for X-Webhook-Secret header"
                  value={zohoWebhookSecret}
                  onChange={(e) => setZohoWebhookSecret(e.target.value)}
                  className="flex-1 px-3 py-2 text-xs font-mono border border-gray-200 rounded-xl"
                />
                <button
                  type="button"
                  onClick={() => setZohoWebhookSecret(generateStrongSecret())}
                  className="px-3 py-2 rounded-xl border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                >
                  Generate
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Courier & HITL Automation Fields */}
        <div className="pt-4 border-t border-gray-100 space-y-3">
          <p className="text-xs font-bold uppercase tracking-wider text-gray-500">
            Courier Partner &amp; HITL Guardrails
          </p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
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
                placeholder="Leave blank to keep existing"
                value={courierApiKey}
                onChange={(e) => setCourierApiKey(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono border border-gray-200 rounded-xl"
              />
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
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">
                Daily Cron Secret{' '}
                {creds?.automation.cron_secret_hint && `(${creds.automation.cron_secret_hint})`}
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="For X-Cron-Secret header"
                  value={cronSecret}
                  onChange={(e) => setCronSecret(e.target.value)}
                  className="flex-1 px-3 py-2 text-xs font-mono border border-gray-200 rounded-xl"
                />
                <button
                  type="button"
                  onClick={() => setCronSecret(generateStrongSecret())}
                  className="px-3 py-2 rounded-xl border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                >
                  Gen
                </button>
              </div>
            </div>
          </div>
        </div>
      </form>

      {/* Deluge Script + Test Sender */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h4 className="font-semibold text-gray-900 text-sm">
                Zoho Mail Filter Deluge Custom Function
              </h4>
              <p className="text-xs text-gray-500">
                Paste in Zoho Mail → Settings → Filters → Custom Function (ensure no higher filter
                stops processing).
              </p>
            </div>
            <button
              onClick={handleCopy}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50"
            >
              {copied ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              {copied ? 'Copied' : 'Copy Script'}
            </button>
          </div>
          <pre className="p-3.5 rounded-xl bg-slate-900 text-emerald-300 text-xs overflow-x-auto leading-relaxed">
            {delugeScript}
          </pre>
        </div>

        <form
          onSubmit={handleSendTest}
          className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-3"
        >
          <div>
            <h4 className="font-semibold text-gray-900 text-sm flex items-center gap-1.5">
              <Mail className="w-4 h-4 text-[#FF003E]" />
              Test Outbound Zoho Mail REST Send
            </h4>
            <p className="text-xs text-gray-500">
              Sender: <span className="font-mono">{cfg?.from_address || 'orders@logivis.com'}</span>{' '}
              · Appears in Zoho Sent folder when connected.
            </p>
          </div>

          <input
            required
            type="email"
            placeholder="Recipient email (e.g. info@logivis.com)"
            value={toAddress}
            onChange={(e) => setToAddress(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl"
          />
          <input
            required
            placeholder="Subject"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl"
          />
          <textarea
            rows={4}
            value={htmlContent}
            onChange={(e) => setHtmlContent(e.target.value)}
            className="w-full px-3 py-2 text-xs font-mono border border-gray-200 rounded-xl"
          />
          <button
            type="submit"
            disabled={sending}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gray-900 text-white text-sm font-semibold hover:bg-gray-800 disabled:opacity-50"
          >
            <Send className="w-4 h-4" />
            {sending ? 'Sending...' : 'Send Test Email'}
          </button>
        </form>
      </div>

      {/* Diagnostic Inbound Logs */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-3">
        <h4 className="font-semibold text-gray-900 text-sm">
          Inbound Zoho Webhook Diagnostic Log ({zohoStatus?.inbound_logs.length || 0})
        </h4>
        {!zohoStatus || zohoStatus.inbound_logs.length === 0 ? (
          <div className="p-6 text-center text-xs text-gray-500 border border-dashed border-gray-200 rounded-xl">
            No inbound Zoho webhook deliveries logged yet. Every incoming POST to{' '}
            <span className="font-mono">/api/webhooks/zoho-inbound/</span> is stored here
            immediately for auditability.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-gray-50 uppercase text-gray-500">
                <tr>
                  <th className="px-3 py-2.5 text-left">Message ID</th>
                  <th className="px-3 py-2.5 text-left">Sender / Subject</th>
                  <th className="px-3 py-2.5 text-left">Status</th>
                  <th className="px-3 py-2.5 text-left">Vendor Bill</th>
                  <th className="px-3 py-2.5 text-left">Received</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {zohoStatus.inbound_logs.map((log) => (
                  <tr key={log.id}>
                    <td className="px-3 py-2.5 font-mono text-gray-800">{log.message_id}</td>
                    <td className="px-3 py-2.5">
                      <div className="font-medium text-gray-900">{log.sender || 'Unknown'}</div>
                      <div className="text-gray-500">{log.subject || '(No subject)'}</div>
                    </td>
                    <td className="px-3 py-2.5">
                      <span className="px-2 py-0.5 rounded-full bg-gray-100 font-semibold text-gray-700">
                        {log.status}
                      </span>
                      {log.error_message && (
                        <div className="text-red-600 mt-0.5">{log.error_message}</div>
                      )}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-gray-700">
                      {log.vendor_bill_number || '—'}
                    </td>
                    <td className="px-3 py-2.5 text-gray-500">
                      {new Date(log.created_at).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
