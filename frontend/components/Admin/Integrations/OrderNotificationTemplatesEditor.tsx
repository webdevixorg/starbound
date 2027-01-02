'use client';

import React, { useEffect, useState } from 'react';
import { Check, Copy, FileText, RotateCcw, Save } from 'lucide-react';
import {
  extractApiError,
  IntegrationCredentialsResponse,
  saveIntegrationCredentials,
} from '@/services/apiWorkflows';

type EventKey = 'placed' | 'shipped' | 'delivered';

interface EventTemplate {
  email_subject: string;
  email_body: string;
  messaging_body: string;
}

type TemplatesMap = Record<EventKey, EventTemplate>;

const EVENT_TABS: Array<{ key: EventKey; label: string; hint: string }> = [
  {
    key: 'placed',
    label: 'Order Placed',
    hint: 'Sent immediately when a customer submits a COD or Online order.',
  },
  {
    key: 'shipped',
    label: 'Order Shipped',
    hint: 'Sent when fulfillment status changes to Shipped with courier & tracking details.',
  },
  {
    key: 'delivered',
    label: 'Order Delivered',
    hint: 'Sent when fulfillment status changes to Delivered.',
  },
];

const VARIABLE_REFERENCE: Array<{ tag: string; label: string; description: string }> = [
  { tag: '[order_id]', label: 'Order Reference #', description: 'Unique order number (e.g. 1042)' },
  { tag: '[customer_name]', label: 'Customer Name', description: 'Buyer full name from billing details' },
  { tag: '[amount]', label: 'Order Total (LKR)', description: 'Formatted order total amount' },
  { tag: '[payment_method]', label: 'Payment Method', description: 'PayHere, Koko, Mintpay, or COD' },
  { tag: '[items]', label: 'Ordered Parts', description: 'Summary of purchased items & quantities' },
  { tag: '[courier]', label: 'Courier Partner', description: 'Assigned Sri Lankan courier service' },
  { tag: '[tracking_number]', label: 'Tracking / Waybill #', description: 'Courier waybill or tracking reference' },
  { tag: '[customer_phone]', label: 'Customer Phone', description: 'Customer mobile number' },
  { tag: '[customer_email]', label: 'Customer Email', description: 'Customer email address' },
];

const FALLBACK_TEMPLATES: TemplatesMap = {
  placed: {
    email_subject: 'Order #[order_id] Confirmed — Logivis Automotive (LKR [amount])',
    email_body:
      '<p>Dear [customer_name],</p><p>Your Order #[order_id] (LKR [amount] via [payment_method]) has been received.</p>',
    messaging_body:
      'Logivis Automotive: Hi [customer_name], your Order #[order_id] (LKR [amount] via [payment_method]) has been received!',
  },
  shipped: {
    email_subject: 'Order #[order_id] Dispatched — Logivis Automotive',
    email_body:
      '<p>Dear [customer_name],</p><p>Your Order #[order_id] has been dispatched via [courier]. Tracking: [tracking_number].</p>',
    messaging_body:
      'Logivis Automotive: Good news [customer_name]! Order #[order_id] has been dispatched via [courier] (Tracking: [tracking_number]).',
  },
  delivered: {
    email_subject: 'Order #[order_id] Delivered — Thank You from Logivis Automotive',
    email_body:
      '<p>Dear [customer_name],</p><p>Your Order #[order_id] has been delivered. Thank you for choosing Logivis Automotive!</p>',
    messaging_body:
      'Logivis Automotive: Your Order #[order_id] has been delivered! Thank you for choosing genuine parts.',
  },
};

interface Props {
  credentials: IntegrationCredentialsResponse | null;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}

export default function OrderNotificationTemplatesEditor({
  credentials,
  onRefresh,
  onNotify,
}: Props) {
  const [activeEvent, setActiveEvent] = useState<EventKey>('placed');
  const [templates, setTemplates] = useState<TemplatesMap>(FALLBACK_TEMPLATES);
  const [saving, setSaving] = useState(false);
  const [copiedTag, setCopiedTag] = useState<string | null>(null);

  const defaults = credentials?.messaging?.default_templates || FALLBACK_TEMPLATES;

  useEffect(() => {
    const incoming = credentials?.messaging?.templates;
    if (incoming) {
      setTemplates({
        placed: { ...FALLBACK_TEMPLATES.placed, ...(incoming.placed || {}) },
        shipped: { ...FALLBACK_TEMPLATES.shipped, ...(incoming.shipped || {}) },
        delivered: { ...FALLBACK_TEMPLATES.delivered, ...(incoming.delivered || {}) },
      });
    }
  }, [credentials]);

  const current = templates[activeEvent];

  const updateField = (field: keyof EventTemplate, value: string) => {
    setTemplates((prev) => ({
      ...prev,
      [activeEvent]: {
        ...prev[activeEvent],
        [field]: value,
      },
    }));
  };

  const handleCopyTag = async (tag: string) => {
    try {
      await navigator.clipboard.writeText(tag);
      setCopiedTag(tag);
      window.setTimeout(() => setCopiedTag(null), 1500);
    } catch {
      onNotify(`Variable: ${tag}`);
    }
  };

  const handleResetActive = () => {
    const def = defaults[activeEvent] || FALLBACK_TEMPLATES[activeEvent];
    setTemplates((prev) => ({
      ...prev,
      [activeEvent]: { ...def },
    }));
    onNotify(
      `Reset "${EVENT_TABS.find((t) => t.key === activeEvent)?.label}" template to default. Click Save Templates to apply.`
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      await saveIntegrationCredentials({
        order_notification_templates: templates,
      });
      onNotify('Automated order notification templates saved.');
      await onRefresh();
    } catch (err) {
      onNotify(extractApiError(err, 'Failed to save notification templates.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSave}
      className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-semibold text-gray-900 flex items-center gap-2 text-sm">
            <FileText className="w-4 h-4 text-[#C2002F]" />
            Automated Order Notification Templates (Zoho Mail, WhatsApp &amp; Dialog eSMS)
          </h3>
          <p className="text-xs text-gray-500 mt-0.5">
            Edit the message structure for each order stage using square-bracket merge tags like{' '}
            <code className="font-mono">[order_id]</code> and{' '}
            <code className="font-mono">[customer_name]</code>.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleResetActive}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-gray-700 text-xs font-semibold"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Tab
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gray-900 text-white text-xs font-semibold hover:bg-gray-800 disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            {saving ? 'Saving...' : 'Save Templates'}
          </button>
        </div>
      </div>

      {/* Event Selector Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-gray-100 pb-3">
        {EVENT_TABS.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveEvent(tab.key)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
              activeEvent === tab.key
                ? 'bg-[#ff003eeb] text-white shadow-xs'
                : 'bg-slate-100 text-gray-700 hover:bg-slate-200'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <p className="text-xs text-gray-600">
        {EVENT_TABS.find((t) => t.key === activeEvent)?.hint}
      </p>

      {/* Two-column layout: Template Fields (left) + Variable Reference Sidebar (right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-8 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">
              Zoho Mail Subject
            </label>
            <input
              type="text"
              value={current.email_subject}
              onChange={(e) => updateField('email_subject', e.target.value)}
              className="w-full px-3 py-2 text-xs font-mono bg-white border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#ff003eeb]/20 focus:border-[#ff003eeb]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">
              WhatsApp &amp; Dialog eSMS Message
            </label>
            <textarea
              rows={4}
              value={current.messaging_body}
              onChange={(e) => updateField('messaging_body', e.target.value)}
              className="w-full px-3 py-2 text-xs font-mono bg-white border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#ff003eeb]/20 focus:border-[#ff003eeb]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">
              Zoho Mail HTML Body
            </label>
            <textarea
              rows={7}
              value={current.email_body}
              onChange={(e) => updateField('email_body', e.target.value)}
              className="w-full px-3 py-2 text-xs font-mono bg-white border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#ff003eeb]/20 focus:border-[#ff003eeb]"
            />
          </div>
        </div>

        {/* Variable Reference Sidebar */}
        <aside className="lg:col-span-4 bg-slate-50 border border-gray-200/80 rounded-2xl p-4 space-y-2.5">
          <div>
            <h4 className="text-xs font-bold text-gray-900 uppercase tracking-wider">
              Available Variables
            </h4>
            <p className="text-[11px] text-gray-500 mt-0.5">
              Click any tag to copy and paste it into your subject, email, or WhatsApp message.
            </p>
          </div>
          <div className="divide-y divide-gray-200/70">
            {VARIABLE_REFERENCE.map((item) => (
              <div
                key={item.tag}
                className="py-2 flex items-start justify-between gap-2"
              >
                <div className="min-w-0">
                  <code className="text-[11px] font-mono font-bold text-[#C2002F] bg-white border border-gray-200 px-1.5 py-0.5 rounded">
                    {item.tag}
                  </code>
                  <p className="text-[11px] font-medium text-gray-800 mt-1">{item.label}</p>
                  <p className="text-[10px] text-gray-500 leading-snug">{item.description}</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopyTag(item.tag)}
                  className="shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white border border-gray-200 hover:border-gray-300 text-[10px] font-semibold text-gray-700"
                  title={`Copy ${item.tag}`}
                >
                  {copiedTag === item.tag ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-600" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      Copy
                    </>
                  )}
                </button>
              </div>
            ))}
          </div>
        </aside>
      </div>
    </form>
  );
}
