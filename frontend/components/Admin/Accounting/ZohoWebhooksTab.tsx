'use client';

import React, { useState } from 'react';
import { Copy, Check, Send, Mail, CheckCircle2, AlertCircle } from 'lucide-react';
import {
  buildZohoDelugeScript,
  extractApiError,
  sendZohoTestEmail,
  ZohoStatusResponse,
} from '@/services/apiAccounting';

interface Props {
  zohoStatus: ZohoStatusResponse | null;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}

export default function ZohoWebhooksTab({ zohoStatus, onRefresh, onNotify }: Props) {
  const [copied, setCopied] = useState(false);
  const [toAddress, setToAddress] = useState('');
  const [subject, setSubject] = useState('Logivis Zoho Mail REST Automation Test');
  const [htmlContent, setHtmlContent] = useState(
    '<p>Hello from <b>Logivis Automotive</b> in-app workflow automation!</p>',
  );
  const [sending, setSending] = useState(false);

  const apiBase =
    process.env.NEXT_PUBLIC_API_URL ||
    (typeof window !== 'undefined' ? window.location.origin : 'https://your-backend-domain.com');
  const delugeScript = buildZohoDelugeScript(apiBase);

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
          ? `Dry-run simulated (Zoho OAuth env vars not yet set on Railway). Message ID: ${res.messageId}`
          : `Sent live Zoho Mail REST email! Message ID: ${res.messageId}`,
      );
      await onRefresh();
    } catch (err) {
      onNotify(extractApiError(err, 'Failed to send test email via Zoho Mail.'), 'error');
    } finally {
      setSending(false);
    }
  };

  const cfg = zohoStatus?.zoho;

  return (
    <div className="space-y-6">
      {/* Configuration Status */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-semibold text-gray-900 flex items-center gap-2">
              <Mail className="w-4 h-4 text-[#FF003E]" />
              Zoho Mail Forever-Free Integration Bridge
            </h3>
            <p className="text-xs text-gray-500">
              Push-and-Fetch architecture using Zoho Mail Filter Deluge <span className="font-mono">invokeUrl</span> + Zoho Mail REST API (no IMAP/paid webhook tier required).
            </p>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold ${
              cfg?.configured
                ? 'bg-emerald-50 text-emerald-700'
                : 'bg-amber-50 text-amber-800'
            }`}
          >
            {cfg?.configured ? (
              <>
                <CheckCircle2 className="w-3.5 h-3.5" /> Live OAuth Connected
              </>
            ) : (
              <>
                <AlertCircle className="w-3.5 h-3.5" /> Dry-Run Mode (Set Zoho Env Vars on Backend)
              </>
            )}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 text-xs">
          {[
            ['ZOHO_CLIENT_ID', cfg?.has_client_id],
            ['ZOHO_CLIENT_SECRET', cfg?.has_client_secret],
            ['ZOHO_REFRESH_TOKEN', cfg?.has_refresh_token],
            ['ZOHO_ACCOUNT_ID', cfg?.has_account_id],
            ['ZOHO_WEBHOOK_SECRET', cfg?.has_webhook_secret],
          ].map(([label, ok]) => (
            <div
              key={String(label)}
              className={`p-2.5 rounded-xl border flex items-center justify-between ${
                ok
                  ? 'bg-emerald-50/50 border-emerald-200 text-emerald-800'
                  : 'bg-gray-50 border-gray-200 text-gray-600'
              }`}
            >
              <span className="font-mono truncate">{label}</span>
              {ok ? <CheckCircle2 className="w-3.5 h-3.5 shrink-0" /> : <AlertCircle className="w-3.5 h-3.5 shrink-0" />}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs text-gray-600 bg-slate-50 p-3.5 rounded-xl">
          <div>
            <span className="font-semibold text-gray-800">Zoho Inbound Webhook:</span>{' '}
            <code className="font-mono text-gray-900">POST /api/webhooks/zoho-inbound/</code>
          </div>
          <div>
            <span className="font-semibold text-gray-800">Courier Status Webhook:</span>{' '}
            <code className="font-mono text-gray-900">POST /api/webhooks/courier-status/</code>
          </div>
        </div>
      </div>

      {/* Deluge Script + Test Sender */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h4 className="font-semibold text-gray-900 text-sm">
                Zoho Mail Filter Deluge Custom Function
              </h4>
              <p className="text-xs text-gray-500">
                Paste in Zoho Mail → Settings → Filters → Custom Function (ensure no higher filter stops processing).
              </p>
            </div>
            <button
              onClick={handleCopy}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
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
            <h4 className="font-semibold text-gray-900 text-sm">
              Test Outbound Zoho Mail REST Send
            </h4>
            <p className="text-xs text-gray-500">
              Sender: <span className="font-mono">{cfg?.from_address || 'orders@logivis.com'}</span> · Appears in Zoho Sent folder when OAuth is configured.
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
            No inbound Zoho webhook deliveries logged yet. Every incoming POST to <span className="font-mono">/api/webhooks/zoho-inbound/</span> is stored here immediately for auditability.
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
