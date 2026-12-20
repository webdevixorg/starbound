'use client';

import React, { useEffect, useState } from 'react';
import {
  CreditCard,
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

export default function PaymentsGatewaysTab({ zohoStatus, onRefresh, onNotify }: Props) {
  const pay = zohoStatus?.credentials?.payments;

  const [payhereMerchantId, setPayhereMerchantId] = useState('');
  const [payhereSecret, setPayhereSecret] = useState('');
  const [payhereSandbox, setPayhereSandbox] = useState(true);

  const [kokoMerchantId, setKokoMerchantId] = useState('');
  const [kokoApiKey, setKokoApiKey] = useState('');
  const [kokoPrivateKey, setKokoPrivateKey] = useState('');
  const [kokoSandbox, setKokoSandbox] = useState(true);

  const [mintpayMerchantId, setMintpayMerchantId] = useState('');
  const [mintpaySecretKey, setMintpaySecretKey] = useState('');
  const [mintpaySandbox, setMintpaySandbox] = useState(true);

  const [saving, setSaving] = useState(false);
  const [clearingField, setClearingField] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    if (!pay) return;
    setPayhereMerchantId(pay.payhere.merchant_id || '');
    setPayhereSandbox(Boolean(pay.payhere.sandbox));
    setKokoMerchantId(pay.koko.merchant_id || '');
    setKokoSandbox(Boolean(pay.koko.sandbox));
    setMintpayMerchantId(pay.mintpay.merchant_id || '');
    setMintpaySandbox(Boolean(pay.mintpay.sandbox));
  }, [pay]);

  const apiBase = (
    process.env.NEXT_PUBLIC_API_URL ||
    (typeof window !== 'undefined' ? window.location.origin : 'https://api.logivis.com')
  )
    .replace(/\/+$/, '')
    .replace(/\/api$/, '');

  const webhooks = [
    { id: 'payhere', label: 'PayHere Server Notify (IPN) URL', url: `${apiBase}/api/webhooks/payhere-notify/` },
    { id: 'koko', label: 'Koko BNPL Response Callback URL', url: `${apiBase}/api/webhooks/koko-notify/` },
    { id: 'mintpay', label: 'Mintpay BNPL Callback URL', url: `${apiBase}/api/webhooks/mintpay-notify/` },
  ];

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      await saveIntegrationCredentials({
        payhere_merchant_id: payhereMerchantId.trim(),
        payhere_merchant_secret: payhereSecret.trim() || undefined,
        payhere_sandbox: payhereSandbox,
        koko_merchant_id: kokoMerchantId.trim(),
        koko_api_key: kokoApiKey.trim() || undefined,
        koko_private_key: kokoPrivateKey.trim() || undefined,
        koko_sandbox: kokoSandbox,
        mintpay_merchant_id: mintpayMerchantId.trim(),
        mintpay_secret_key: mintpaySecretKey.trim() || undefined,
        mintpay_sandbox: mintpaySandbox,
      });
      setPayhereSecret('');
      setKokoApiKey('');
      setKokoPrivateKey('');
      setMintpaySecretKey('');
      onNotify('Payment gateway credentials encrypted (Fernet) and saved to Neon DB.');
      await onRefresh();
    } catch (err) {
      onNotify(extractApiError(err, 'Failed to save payment gateway credentials.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleClear = async (field: string, label: string) => {
    if (!window.confirm(`Clear stored ${label} from Neon DB?`)) return;
    try {
      setClearingField(field);
      await saveIntegrationCredentials({ [`clear_${field}`]: true });
      onNotify(`Cleared ${label}.`);
      await onRefresh();
    } catch (err) {
      onNotify(extractApiError(err, `Failed to clear ${label}.`), 'error');
    } finally {
      setClearingField(null);
    }
  };

  const handleCopy = async (id: string, url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
      onNotify('Copied webhook URL.');
    } catch {
      onNotify('Copy failed; please copy manually.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      {/* Status Summary */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-4">
        <div>
          <h3 className="font-semibold text-gray-900 flex items-center gap-2">
            <CreditCard className="w-4 h-4 text-[#FF003E]" />
            Sri Lankan Payment Gateways — PayHere, Koko &amp; Mintpay BNPL
          </h3>
          <p className="text-xs text-gray-500">
            Verified payment callbacks auto-confirm orders, trigger LKAS accounting journals, send
            WhatsApp/SMS receipts, and report Purchase conversions to Meta CAPI.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          {[
            {
              title: 'PayHere (Cards / LankaQR)',
              ok: Boolean(pay?.payhere.configured),
              detail: pay?.payhere.configured
                ? `${pay.payhere.sandbox ? 'Sandbox' : 'Live'} · ${pay.payhere.merchant_id}`
                : 'Not configured',
            },
            {
              title: 'Koko BNPL (3 Installments)',
              ok: Boolean(pay?.koko.configured),
              detail: pay?.koko.configured
                ? `${pay.koko.sandbox ? 'Sandbox' : 'Live'} · ${pay.koko.merchant_id}`
                : 'Not configured',
            },
            {
              title: 'Mintpay BNPL (3 Installments)',
              ok: Boolean(pay?.mintpay.configured),
              detail: pay?.mintpay.configured
                ? `${pay.mintpay.sandbox ? 'Sandbox' : 'Live'} · ${pay.mintpay.merchant_id}`
                : 'Not configured',
            },
          ].map((card) => (
            <div
              key={card.title}
              className={`p-3 rounded-xl border ${
                card.ok
                  ? 'bg-emerald-50/50 border-emerald-200 text-emerald-900'
                  : 'bg-gray-50 border-gray-200 text-gray-600'
              }`}
            >
              <div className="flex items-center justify-between font-semibold">
                <span>{card.title}</span>
                {card.ok ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <AlertCircle className="w-3.5 h-3.5 text-gray-400" />
                )}
              </div>
              <div className="mt-1 font-mono text-[11px] truncate opacity-80">{card.detail}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Vault Form */}
      <form
        onSubmit={handleSave}
        className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-6"
      >
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <h4 className="font-semibold text-gray-900 text-sm">Payment Gateway Key Vault</h4>
            <p className="text-xs text-gray-500">
              Leave any secret box blank to preserve its encrypted value in Neon DB.
            </p>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gray-900 text-white text-xs font-semibold hover:bg-gray-800 disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            {saving ? 'Encrypting & Saving...' : 'Save Payment Keys'}
          </button>
        </div>

        {/* PayHere */}
        <div className="p-4 rounded-xl bg-slate-50/70 border border-gray-100 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-gray-900">1. PayHere Checkout API v2</span>
            <label className="inline-flex items-center gap-2 text-xs font-medium text-gray-700">
              <input
                type="checkbox"
                checked={payhereSandbox}
                onChange={(e) => setPayhereSandbox(e.target.checked)}
                className="rounded border-gray-300"
              />
              Sandbox Mode
            </label>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">
                PayHere Merchant ID
              </label>
              <input
                placeholder="e.g. 122XXXX"
                value={payhereMerchantId}
                onChange={(e) => setPayhereMerchantId(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono bg-white border border-gray-200 rounded-xl"
              />
            </div>
            <div>
              <label className="flex items-center justify-between text-xs font-medium text-gray-600 mb-1">
                <span>
                  PayHere Merchant Secret{' '}
                  {pay?.payhere.merchant_secret_hint && `(${pay.payhere.merchant_secret_hint})`}
                </span>
                {pay?.payhere.has_merchant_secret && (
                  <button
                    type="button"
                    disabled={clearingField === 'payhere_merchant_secret'}
                    onClick={() => handleClear('payhere_merchant_secret', 'PayHere Merchant Secret')}
                    className="text-gray-400 hover:text-red-600"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                )}
              </label>
              <input
                type="password"
                autoComplete="new-password"
                placeholder="Paste PayHere Merchant Secret"
                value={payhereSecret}
                onChange={(e) => setPayhereSecret(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono bg-white border border-gray-200 rounded-xl"
              />
            </div>
          </div>
        </div>

        {/* Koko */}
        <div className="p-4 rounded-xl bg-slate-50/70 border border-gray-100 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-gray-900">2. Koko BNPL (3 Installments)</span>
            <label className="inline-flex items-center gap-2 text-xs font-medium text-gray-700">
              <input
                type="checkbox"
                checked={kokoSandbox}
                onChange={(e) => setKokoSandbox(e.target.checked)}
                className="rounded border-gray-300"
              />
              Sandbox Mode
            </label>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">
                Koko Merchant ID
              </label>
              <input
                placeholder="Merchant ID"
                value={kokoMerchantId}
                onChange={(e) => setKokoMerchantId(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono bg-white border border-gray-200 rounded-xl"
              />
            </div>
            <div>
              <label className="flex items-center justify-between text-xs font-medium text-gray-600 mb-1">
                <span>Koko API Key {pay?.koko.api_key_hint && `(${pay.koko.api_key_hint})`}</span>
                {pay?.koko.has_api_key && (
                  <button
                    type="button"
                    onClick={() => handleClear('koko_api_key', 'Koko API Key')}
                    className="text-gray-400 hover:text-red-600"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                )}
              </label>
              <input
                type="password"
                autoComplete="new-password"
                placeholder="Koko API Key"
                value={kokoApiKey}
                onChange={(e) => setKokoApiKey(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono bg-white border border-gray-200 rounded-xl"
              />
            </div>
            <div>
              <label className="flex items-center justify-between text-xs font-medium text-gray-600 mb-1">
                <span>
                  Koko RSA Private Key {pay?.koko.private_key_hint && `(${pay.koko.private_key_hint})`}
                </span>
                {pay?.koko.has_private_key && (
                  <button
                    type="button"
                    onClick={() => handleClear('koko_private_key', 'Koko Private Key')}
                    className="text-gray-400 hover:text-red-600"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                )}
              </label>
              <input
                type="password"
                autoComplete="new-password"
                placeholder="PEM Private Key (optional)"
                value={kokoPrivateKey}
                onChange={(e) => setKokoPrivateKey(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono bg-white border border-gray-200 rounded-xl"
              />
            </div>
          </div>
        </div>

        {/* Mintpay */}
        <div className="p-4 rounded-xl bg-slate-50/70 border border-gray-100 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-gray-900">3. Mintpay BNPL (3 Installments)</span>
            <label className="inline-flex items-center gap-2 text-xs font-medium text-gray-700">
              <input
                type="checkbox"
                checked={mintpaySandbox}
                onChange={(e) => setMintpaySandbox(e.target.checked)}
                className="rounded border-gray-300"
              />
              Sandbox Mode
            </label>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">
                Mintpay Merchant ID
              </label>
              <input
                placeholder="Merchant ID"
                value={mintpayMerchantId}
                onChange={(e) => setMintpayMerchantId(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono bg-white border border-gray-200 rounded-xl"
              />
            </div>
            <div>
              <label className="flex items-center justify-between text-xs font-medium text-gray-600 mb-1">
                <span>
                  Mintpay Secret Token{' '}
                  {pay?.mintpay.secret_key_hint && `(${pay.mintpay.secret_key_hint})`}
                </span>
                {pay?.mintpay.has_secret_key && (
                  <button
                    type="button"
                    onClick={() => handleClear('mintpay_secret_key', 'Mintpay Secret Key')}
                    className="text-gray-400 hover:text-red-600"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                )}
              </label>
              <input
                type="password"
                autoComplete="new-password"
                placeholder="Mintpay Authorization Token"
                value={mintpaySecretKey}
                onChange={(e) => setMintpaySecretKey(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono bg-white border border-gray-200 rounded-xl"
              />
            </div>
          </div>
        </div>
      </form>

      {/* Callback URLs */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-3">
        <h4 className="font-semibold text-gray-900 text-sm flex items-center gap-2">
          <Link2 className="w-4 h-4 text-indigo-600" />
          Payment Gateway Callback / IPN URLs
        </h4>
        <div className="space-y-2">
          {webhooks.map((w) => (
            <div
              key={w.id}
              className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 border border-gray-200/80 text-xs"
            >
              <div className="min-w-0">
                <div className="font-semibold text-gray-900">{w.label}</div>
                <div className="font-mono text-gray-600 truncate">{w.url}</div>
              </div>
              <button
                type="button"
                onClick={() => handleCopy(w.id, w.url)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-gray-200 bg-white text-xs font-semibold text-gray-700 hover:bg-gray-50"
              >
                {copiedId === w.id ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedId === w.id ? 'Copied' : 'Copy'}
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
