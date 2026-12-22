'use client';

import React, { useEffect, useState } from 'react';
import {
  MessageSquare,
  Smartphone,
  Save,
  Send,
  CheckCircle2,
  AlertCircle,
  Copy,
  Check,
  Trash2,
  ShieldCheck,
  Sparkles,
  RefreshCw,
} from 'lucide-react';
import {
  extractApiError,
  saveIntegrationCredentials,
  ZohoStatusResponse,
} from '@/services/apiWorkflows';
import {
  createWhatsAppUtilityTemplate,
  fetchWhatsAppTemplates,
  registerWhatsAppPhone,
  sendSmsTest,
  sendWhatsAppTest,
  WhatsAppTemplateItem,
} from '@/services/apiIntegrations';

interface Props {
  zohoStatus: ZohoStatusResponse | null;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}

export default function MessagingTab({ zohoStatus, onRefresh, onNotify }: Props) {
  const msg = zohoStatus?.credentials?.messaging;

  const [waPhoneId, setWaPhoneId] = useState('');
  const [waBusinessId, setWaBusinessId] = useState('');
  const [waToken, setWaToken] = useState('');
  const [waVerifyToken, setWaVerifyToken] = useState('');

  const [smsProvider, setSmsProvider] = useState<'notify_lk' | 'text_lk' | 'dialog_esms'>('notify_lk');
  const [smsUserId, setSmsUserId] = useState('');
  const [smsApiKey, setSmsApiKey] = useState('');
  const [smsSenderId, setSmsSenderId] = useState('Logivis');

  const [saving, setSaving] = useState(false);
  const [copiedWebhook, setCopiedWebhook] = useState(false);

  const [waRegisterPin, setWaRegisterPin] = useState('');
  const [registeringWa, setRegisteringWa] = useState(false);
  const [waRegisterResult, setWaRegisterResult] = useState<{ ok: boolean; text: string } | null>(null);

  const [waTestPhone, setWaTestPhone] = useState('');
  const [waTestMode, setWaTestMode] = useState<'template' | 'text'>('text');
  const [waTemplateName, setWaTemplateName] = useState('logivis_order_alert');
  const [waTemplateLang, setWaTemplateLang] = useState('en_US');
  const [waTemplates, setWaTemplates] = useState<WhatsAppTemplateItem[]>([]);
  const [loadingTemplates, setLoadingTemplates] = useState(false);
  const [creatingTemplate, setCreatingTemplate] = useState(false);
  const [waTestBody, setWaTestBody] = useState('Hello from Logivis Automotive WhatsApp alerts!');
  const [sendingWa, setSendingWa] = useState(false);
  const [waResult, setWaResult] = useState<{ ok: boolean; text: string } | null>(null);

  const [smsTestPhone, setSmsTestPhone] = useState('');
  const [smsTestBody, setSmsTestBody] = useState('Logivis Automotive SMS gateway test message.');
  const [sendingSms, setSendingSms] = useState(false);
  const [smsResult, setSmsResult] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (!msg) return;
    setWaPhoneId(msg.whatsapp.phone_number_id || '');
    setWaBusinessId(msg.whatsapp.business_account_id || '');
    setSmsProvider(msg.sms.provider || 'notify_lk');
    setSmsUserId(msg.sms.user_id || '');
    setSmsSenderId(msg.sms.sender_id || 'Logivis');
  }, [msg]);

  const loadWaTemplates = async () => {
    if (!msg?.whatsapp.configured) return;
    try {
      setLoadingTemplates(true);
      const res = await fetchWhatsAppTemplates();
      const list = (res.templates || []).filter((t) => t.name !== 'hello_world');
      setWaTemplates(list);
      const approved = list.find((t) => t.status === 'APPROVED');
      if (approved) {
        setWaTemplateName(approved.name);
        setWaTemplateLang(approved.language || 'en_US');
      }
    } catch {
      // Non-blocking: user can still send Free Text or type a template name manually
    } finally {
      setLoadingTemplates(false);
    }
  };

  useEffect(() => {
    if (msg?.whatsapp.configured && msg.whatsapp.business_account_id) {
      loadWaTemplates();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [msg?.whatsapp.configured, msg?.whatsapp.business_account_id]);

  const handleCreateDefaultTemplate = async () => {
    setWaResult(null);
    try {
      setCreatingTemplate(true);
      const res = await createWhatsAppUtilityTemplate({
        name: waTemplateName.trim() || 'logivis_order_alert',
        language: waTemplateLang.trim() || 'en_US',
      });
      setWaTemplateName(res.name);
      setWaTemplateLang(res.language || 'en_US');
      setWaTestMode('template');
      const statusMsg =
        res.status === 'APPROVED'
          ? `Template "${res.name}" (${res.language}) is APPROVED and ready to send right now!`
          : `Template "${res.name}" (${res.language}) submitted to Meta (status: ${res.status}). Meta usually approves Utility templates in 1–2 minutes—click Refresh to check.`;
      setWaResult({ ok: true, text: statusMsg });
      onNotify(statusMsg, 'success');
      await loadWaTemplates();
    } catch (err) {
      const errMsg = extractApiError(err, 'Failed to create WhatsApp Utility template.');
      setWaResult({ ok: false, text: errMsg });
      onNotify(errMsg, 'error');
    } finally {
      setCreatingTemplate(false);
    }
  };

  const apiBase = (
    process.env.NEXT_PUBLIC_API_URL ||
    (typeof window !== 'undefined' ? window.location.origin : 'https://api.logivis.com')
  )
    .replace(/\/+$/, '')
    .replace(/\/api$/, '');
  const waWebhookUrl = `${apiBase}/api/webhooks/whatsapp/`;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      await saveIntegrationCredentials({
        whatsapp_phone_number_id: waPhoneId.trim(),
        whatsapp_business_account_id: waBusinessId.trim(),
        whatsapp_access_token: waToken.trim() || undefined,
        whatsapp_verify_token: waVerifyToken.trim() || undefined,
        sms_provider: smsProvider,
        sms_user_id: smsUserId.trim(),
        sms_api_key: smsApiKey.trim() || undefined,
        sms_sender_id: smsSenderId.trim() || 'Logivis',
      });
      setWaToken('');
      setWaVerifyToken('');
      setSmsApiKey('');
      onNotify('WhatsApp Cloud API & Sri Lankan SMS credentials encrypted and saved.');
      await onRefresh();
    } catch (err) {
      onNotify(extractApiError(err, 'Failed to save messaging credentials.'), 'error');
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

  const handleRegisterWa = async () => {
    const cleaned = waRegisterPin.replace(/\D+/g, '');
    if (cleaned.length !== 6) {
      const errMsg = 'Enter a 6-digit numeric two-step verification PIN (e.g. 123456).';
      setWaRegisterResult({ ok: false, text: errMsg });
      onNotify(errMsg, 'error');
      return;
    }
    setWaRegisterResult(null);
    try {
      setRegisteringWa(true);
      const res = await registerWhatsAppPhone(cleaned);
      const text = `Phone Number ID ${res.phone_number_id} registered with Meta Cloud API! You can now send test WhatsApp messages.`;
      setWaRegisterResult({ ok: true, text });
      setWaRegisterPin('');
      onNotify(text, 'success');
    } catch (err) {
      const errMsg = extractApiError(err, 'Failed to register WhatsApp phone number.');
      setWaRegisterResult({ ok: false, text: errMsg });
      onNotify(errMsg, 'error');
    } finally {
      setRegisteringWa(false);
    }
  };

  const handleTestWa = async (e: React.FormEvent) => {
    e.preventDefault();
    setWaResult(null);
    try {
      setSendingWa(true);
      const res = await sendWhatsAppTest(
        waTestMode === 'template'
          ? {
              to_phone: waTestPhone.trim(),
              template_name: waTemplateName.trim() || 'logivis_order_alert',
              language_code: waTemplateLang.trim() || 'en_US',
            }
          : {
              to_phone: waTestPhone.trim(),
              message: waTestBody.trim(),
            },
      );
      const text = res.dry_run
        ? `WhatsApp dry-run simulated to ${res.to} (save credentials above to send live).`
        : `WhatsApp sent live to ${res.to}! Message ID: ${res.message_id || 'accepted'}`;
      setWaResult({ ok: !res.dry_run, text });
      onNotify(text, res.dry_run ? 'error' : 'success');
    } catch (err) {
      const errMsg = extractApiError(err, 'Failed to send WhatsApp test.');
      setWaResult({ ok: false, text: errMsg });
      onNotify(errMsg, 'error');
    } finally {
      setSendingWa(false);
    }
  };

  const handleTestSms = async (e: React.FormEvent) => {
    e.preventDefault();
    setSmsResult(null);
    try {
      setSendingSms(true);
      const res = await sendSmsTest({ to_phone: smsTestPhone.trim(), message: smsTestBody.trim() });
      const text = res.dry_run
        ? `SMS (${res.provider}) dry-run simulated to ${res.to} (save credentials above to send live).`
        : `SMS sent live via ${res.provider} to ${res.to}!`;
      setSmsResult({ ok: !res.dry_run, text });
      onNotify(text, res.dry_run ? 'error' : 'success');
    } catch (err) {
      const errMsg = extractApiError(err, 'Failed to send test SMS.');
      setSmsResult({ ok: false, text: errMsg });
      onNotify(errMsg, 'error');
    } finally {
      setSendingSms(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Status */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
        <div
          className={`p-3.5 rounded-xl border ${
            msg?.whatsapp.configured
              ? 'bg-emerald-50/50 border-emerald-200 text-emerald-900'
              : 'bg-gray-50 border-gray-200 text-gray-600'
          }`}
        >
          <div className="flex items-center justify-between font-semibold">
            <span className="inline-flex items-center gap-1.5">
              <MessageSquare className="w-4 h-4 text-emerald-600" /> WhatsApp Business Cloud API
            </span>
            {msg?.whatsapp.configured ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            ) : (
              <AlertCircle className="w-4 h-4 text-gray-400" />
            )}
          </div>
          <div className="mt-1 font-mono text-[11px] opacity-80">
            {msg?.whatsapp.configured ? `Phone ID: ${msg.whatsapp.phone_number_id}` : 'Dry-run mode'}
          </div>
        </div>

        <div
          className={`p-3.5 rounded-xl border ${
            msg?.sms.configured
              ? 'bg-emerald-50/50 border-emerald-200 text-emerald-900'
              : 'bg-gray-50 border-gray-200 text-gray-600'
          }`}
        >
          <div className="flex items-center justify-between font-semibold">
            <span className="inline-flex items-center gap-1.5">
              <Smartphone className="w-4 h-4 text-indigo-600" /> Sri Lankan SMS Gateway (COD OTP &amp; Alerts)
            </span>
            {msg?.sms.configured ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            ) : (
              <AlertCircle className="w-4 h-4 text-gray-400" />
            )}
          </div>
          <div className="mt-1 font-mono text-[11px] opacity-80">
            {msg?.sms.configured
              ? `${msg.sms.provider} · Sender: ${msg.sms.sender_id}`
              : 'Dry-run mode'}
          </div>
        </div>
      </div>

      {/* Credentials Form */}
      <form
        onSubmit={handleSave}
        className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-5"
      >
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <h4 className="font-semibold text-gray-900 text-sm">WhatsApp &amp; SMS Credentials</h4>
            <p className="text-xs text-gray-500">
              Powers order confirmations, COD OTP verification (`/api/messaging/otp/send/`), and dispatch updates.
            </p>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gray-900 text-white text-xs font-semibold hover:bg-gray-800 disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            {saving ? 'Saving...' : 'Save Messaging Keys'}
          </button>
        </div>

        {/* WhatsApp */}
        <div className="p-4 rounded-xl bg-slate-50/70 border border-gray-100 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-gray-900">Meta WhatsApp Business Cloud API</span>
            <button
              type="button"
              onClick={async () => {
                await navigator.clipboard.writeText(waWebhookUrl);
                setCopiedWebhook(true);
                setTimeout(() => setCopiedWebhook(false), 2000);
                onNotify('Copied WhatsApp webhook callback URL.');
              }}
              className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-white border border-gray-200 text-gray-700 hover:bg-gray-50"
            >
              {copiedWebhook ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
              Webhook: {waWebhookUrl}
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Phone Number ID</label>
              <input
                placeholder="e.g. 1054298..."
                value={waPhoneId}
                onChange={(e) => setWaPhoneId(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono bg-white border border-gray-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">WABA ID (optional)</label>
              <input
                placeholder="Business Account ID"
                value={waBusinessId}
                onChange={(e) => setWaBusinessId(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono bg-white border border-gray-200 rounded-xl"
              />
            </div>
            <div>
              <label className="flex items-center justify-between text-xs font-medium text-gray-600 mb-1">
                <span>Access Token {msg?.whatsapp.access_token_hint && `(${msg.whatsapp.access_token_hint})`}</span>
                {msg?.whatsapp.has_access_token && (
                  <button type="button" onClick={() => handleClear('whatsapp_access_token', 'WhatsApp Access Token')} className="text-gray-400 hover:text-red-600">
                    <Trash2 className="w-3 h-3" />
                  </button>
                )}
              </label>
              <input
                type="password"
                autoComplete="new-password"
                placeholder="Permanent System User Token"
                value={waToken}
                onChange={(e) => setWaToken(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono bg-white border border-gray-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">
                Webhook Verify Token {msg?.whatsapp.verify_token_hint && `(${msg.whatsapp.verify_token_hint})`}
              </label>
              <input
                type="text"
                placeholder="e.g. logivis_wa_verify"
                value={waVerifyToken}
                onChange={(e) => setWaVerifyToken(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono bg-white border border-gray-200 rounded-xl"
              />
            </div>
          </div>

          {/* 1-Click Cloud API Registration (Fixes #133010 Pending Number) */}
          <div className="pt-2 border-t border-gray-200/70 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-[11px] text-gray-600">
                <strong className="text-gray-800">First-time activation (fixes #133010):</strong>{' '}
                Save Phone Number ID &amp; Access Token above, then enter a 6-digit two-step PIN and register with Meta Cloud API.
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  autoComplete="off"
                  placeholder="6-digit PIN"
                  value={waRegisterPin}
                  onChange={(e) => setWaRegisterPin(e.target.value.replace(/\D+/g, '').slice(0, 6))}
                  className="w-28 px-2.5 py-1.5 text-xs font-mono bg-white border border-gray-200 rounded-lg"
                />
                <button
                  type="button"
                  onClick={handleRegisterWa}
                  disabled={registeringWa || !msg?.whatsapp.configured}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-50"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  {registeringWa ? 'Registering...' : 'Register Number'}
                </button>
              </div>
            </div>
            {waRegisterResult && (
              <div
                className={`text-xs rounded-xl px-3 py-2 border break-words ${
                  waRegisterResult.ok
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-red-50 border-red-200 text-red-800'
                }`}
              >
                {waRegisterResult.text}
              </div>
            )}
          </div>
        </div>

        {/* SMS */}
        <div className="p-4 rounded-xl bg-slate-50/70 border border-gray-100 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-gray-900">Sri Lankan SMS Gateway</span>
            <span className="text-[11px] text-gray-500">
              {smsProvider === 'dialog_esms'
                ? 'Dialog Axiata eSMS (esms.dialog.lk)'
                : smsProvider === 'text_lk'
                ? 'Text.lk REST v3 (app.text.lk)'
                : 'Notify.lk REST v1 (app.notify.lk)'}
            </span>
          </div>
          <div className={`grid grid-cols-1 md:grid-cols-2 ${smsProvider === 'text_lk' ? 'lg:grid-cols-3' : 'lg:grid-cols-4'} gap-3`}>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Provider</label>
              <select
                value={smsProvider}
                onChange={(e) => setSmsProvider(e.target.value as typeof smsProvider)}
                className="w-full px-3 py-2 text-xs bg-white border border-gray-200 rounded-xl font-medium"
              >
                <option value="notify_lk">Notify.lk (Sri Lanka)</option>
                <option value="text_lk">Text.lk (Sri Lanka)</option>
                <option value="dialog_esms">Dialog eSMS (Sri Lanka)</option>
              </select>
            </div>
            {smsProvider !== 'text_lk' && (
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  {smsProvider === 'dialog_esms'
                    ? 'API Username (optional)'
                    : 'User ID (Notify.lk)'}
                </label>
                <input
                  placeholder={
                    smsProvider === 'dialog_esms'
                      ? 'Leave blank if using URL Key'
                      : 'e.g. 24519'
                  }
                  value={smsUserId}
                  onChange={(e) => setSmsUserId(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono bg-white border border-gray-200 rounded-xl"
                />
              </div>
            )}
            <div>
              <label className="flex items-center justify-between text-xs font-medium text-gray-600 mb-1">
                <span>
                  {smsProvider === 'dialog_esms'
                    ? smsUserId.trim()
                      ? 'API Password'
                      : 'URL Message Key (esmsqk)'
                    : smsProvider === 'text_lk'
                    ? 'API Bearer Token'
                    : 'API Key'}{' '}
                  {msg?.sms.api_key_hint && `(${msg.sms.api_key_hint})`}
                </span>
                {msg?.sms.has_api_key && (
                  <button type="button" onClick={() => handleClear('sms_api_key', 'SMS API Key')} className="text-gray-400 hover:text-red-600">
                    <Trash2 className="w-3 h-3" />
                  </button>
                )}
              </label>
              <input
                type="password"
                autoComplete="new-password"
                placeholder={
                  smsProvider === 'dialog_esms'
                    ? smsUserId.trim()
                      ? 'Dialog eSMS API Password'
                      : 'Dialog eSMS URL Message Key'
                    : smsProvider === 'text_lk'
                    ? 'Text.lk Bearer Token'
                    : 'Notify.lk API Key'
                }
                value={smsApiKey}
                onChange={(e) => setSmsApiKey(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono bg-white border border-gray-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">
                {smsProvider === 'dialog_esms' ? 'Mask / Sender ID (max 11 chars)' : 'Sender ID'}
              </label>
              <input
                placeholder={
                  smsProvider === 'dialog_esms'
                    ? 'Registered Dialog Mask (e.g. Logivis)'
                    : smsProvider === 'text_lk'
                    ? 'e.g. TextLKDemo or Logivis'
                    : 'e.g. NotifyDEMO or Logivis'
                }
                maxLength={smsProvider === 'dialog_esms' ? 11 : 20}
                value={smsSenderId}
                onChange={(e) => setSmsSenderId(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono bg-white border border-gray-200 rounded-xl"
              />
            </div>
          </div>
          {smsProvider === 'dialog_esms' && (
            <p className="text-[11px] text-gray-600 bg-white border border-gray-200/80 rounded-xl px-3 py-2 leading-relaxed">
              <strong>Dialog eSMS supports two modes:</strong>{' '}
              (1) <strong>URL Message Key (simplest):</strong> Leave <em>API Username</em> blank and paste your{' '}
              <code className="font-mono">esmsqk</code> URL Message Key from{' '}
              <span className="font-mono">esms.dialog.lk</span>.{' '}
              (2) <strong>API Login (v2 Token):</strong> Enter your Dialog eSMS <em>API Username</em> (without{' '}
              <code className="font-mono">-web</code>) and <em>API Password</em>. Mask/Sender ID must be registered and
              approved in your Dialog eSMS account (max 11 characters).
            </p>
          )}
        </div>
      </form>

      {/* Live Test Senders */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form onSubmit={handleTestWa} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h4 className="font-semibold text-gray-900 text-sm flex items-center gap-1.5">
              <MessageSquare className="w-4 h-4 text-emerald-600" /> Test WhatsApp Message
            </h4>
            <div className="inline-flex rounded-lg bg-gray-100 p-0.5 text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => setWaTestMode('text')}
                className={`px-2 py-0.5 rounded-md transition ${
                  waTestMode === 'text' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600'
                }`}
              >
                Free Text
              </button>
              <button
                type="button"
                onClick={() => {
                  setWaTestMode('template');
                  if (!waTemplates.length) loadWaTemplates();
                }}
                className={`px-2 py-0.5 rounded-md transition ${
                  waTestMode === 'template' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600'
                }`}
              >
                Utility Template
              </button>
            </div>
          </div>
          {!msg?.whatsapp.configured && (
            <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
              Enter Phone Number ID &amp; Access Token above and click <strong>Save Messaging Keys</strong> first.
            </p>
          )}
          <input
            required
            placeholder="Sri Lankan phone (e.g. 0773700121)"
            value={waTestPhone}
            onChange={(e) => setWaTestPhone(e.target.value)}
            className="w-full px-3 py-2 text-xs border border-gray-200 rounded-xl"
          />
          {waTestMode === 'template' ? (
            <div className="space-y-2">
              <div className="grid grid-cols-3 gap-2">
                <input
                  required
                  placeholder="Template name (e.g. logivis_order_alert)"
                  value={waTemplateName}
                  onChange={(e) => setWaTemplateName(e.target.value)}
                  className="col-span-2 px-3 py-2 text-xs font-mono border border-gray-200 rounded-xl"
                />
                <input
                  required
                  placeholder="en_US"
                  value={waTemplateLang}
                  onChange={(e) => setWaTemplateLang(e.target.value)}
                  className="px-3 py-2 text-xs font-mono border border-gray-200 rounded-xl"
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleCreateDefaultTemplate}
                  disabled={creatingTemplate || !msg?.whatsapp.configured}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900 text-white text-[11px] font-semibold hover:bg-slate-800 disabled:opacity-50"
                >
                  <Sparkles className="w-3 h-3" />
                  {creatingTemplate ? 'Creating...' : '1-Click Create Utility Template'}
                </button>
                <button
                  type="button"
                  onClick={loadWaTemplates}
                  disabled={loadingTemplates || !msg?.whatsapp.configured}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-gray-200 bg-white text-gray-700 text-[11px] font-semibold hover:bg-gray-50 disabled:opacity-50"
                >
                  <RefreshCw className={`w-3 h-3 ${loadingTemplates ? 'animate-spin' : ''}`} />
                  Refresh Templates
                </button>
              </div>
              {waTemplates.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {waTemplates.map((tpl) => (
                    <button
                      key={`${tpl.name}-${tpl.language}`}
                      type="button"
                      onClick={() => {
                        setWaTemplateName(tpl.name);
                        setWaTemplateLang(tpl.language || 'en_US');
                      }}
                      className={`text-[11px] px-2 py-0.5 rounded-full border font-mono transition ${
                        waTemplateName === tpl.name
                          ? 'bg-emerald-50 border-emerald-400 text-emerald-900 font-semibold'
                          : 'bg-gray-50 border-gray-200 text-gray-700 hover:bg-gray-100'
                      }`}
                    >
                      {tpl.name} ({tpl.status})
                    </button>
                  ))}
                </div>
              ) : (
                <p className="text-[11px] text-gray-500">
                  Production numbers cannot send Meta&apos;s sandbox <code>hello_world</code> template (#131058). Click{' '}
                  <strong>1-Click Create Utility Template</strong> above (approves in ~1–2 min) or use{' '}
                  <strong>Free Text</strong> right now.
                </p>
              )}
            </div>
          ) : (
            <div className="space-y-1">
              <textarea
                rows={2}
                value={waTestBody}
                onChange={(e) => setWaTestBody(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-gray-200 rounded-xl"
              />
              <p className="text-[11px] text-gray-500">
                Tip: Send &ldquo;Hi&rdquo; from your mobile to your WhatsApp Business number first so Meta opens the 24h
                reply window, then click <strong>Send Test WhatsApp</strong>.
              </p>
            </div>
          )}
          <button
            type="submit"
            disabled={sendingWa}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-50"
          >
            <Send className="w-3.5 h-3.5" />
            {sendingWa ? 'Sending...' : 'Send Test WhatsApp'}
          </button>
          {waResult && (
            <div
              className={`text-xs rounded-xl px-3 py-2 border break-words ${
                waResult.ok
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-red-50 border-red-200 text-red-800'
              }`}
            >
              {waResult.text}
            </div>
          )}
        </form>

        <form onSubmit={handleTestSms} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-3">
          <h4 className="font-semibold text-gray-900 text-sm flex items-center gap-1.5">
            <Smartphone className="w-4 h-4 text-indigo-600" /> Test Sri Lankan SMS
          </h4>
          {!msg?.sms.configured && (
            <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
              Enter your SMS credentials above and click <strong>Save Messaging Keys</strong> first.
            </p>
          )}
          <input
            required
            placeholder="Sri Lankan phone (e.g. 0773700121)"
            value={smsTestPhone}
            onChange={(e) => setSmsTestPhone(e.target.value)}
            className="w-full px-3 py-2 text-xs border border-gray-200 rounded-xl"
          />
          <textarea
            rows={2}
            value={smsTestBody}
            onChange={(e) => setSmsTestBody(e.target.value)}
            className="w-full px-3 py-2 text-xs border border-gray-200 rounded-xl"
          />
          <button
            type="submit"
            disabled={sendingSms}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 disabled:opacity-50"
          >
            <Send className="w-3.5 h-3.5" />
            {sendingSms ? 'Sending...' : 'Send Test SMS'}
          </button>
          {smsResult && (
            <div
              className={`text-xs rounded-xl px-3 py-2 border break-words ${
                smsResult.ok
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-red-50 border-red-200 text-red-800'
              }`}
            >
              {smsResult.text}
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
