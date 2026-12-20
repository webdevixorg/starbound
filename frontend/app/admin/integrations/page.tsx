'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  KeyRound,
  Sparkles,
  Mail,
  Truck,
  CreditCard,
  MessageSquare,
  Globe,
  RefreshCw,
  Workflow,
  ShieldCheck,
} from 'lucide-react';
import {
  AIAuditLogRecord,
  AIConfigurationRecord,
  PromotionRuleRecord,
  SupportedGeminiModel,
  fetchAIConfigurations,
  fetchPromotionRules,
} from '@/services/apiAiEngine';
import {
  extractApiError,
  fetchZohoStatus,
  ZohoStatusResponse,
} from '@/services/apiWorkflows';
import GeminiKeysTab from '@/components/Admin/Integrations/GeminiKeysTab';
import ZohoWebhooksTab from '@/components/Admin/Integrations/ZohoWebhooksTab';
import CourierAndAutomationKeysTab from '@/components/Admin/Integrations/CourierAndAutomationKeysTab';
import PaymentsGatewaysTab from '@/components/Admin/Integrations/PaymentsGatewaysTab';
import MessagingTab from '@/components/Admin/Integrations/MessagingTab';
import GrowthAndMonitoringTab from '@/components/Admin/Integrations/GrowthAndMonitoringTab';
import AiPromotionsAndAuditTab from '@/components/Admin/Integrations/AiPromotionsAndAuditTab';

type IntegrationTabKey =
  | 'ai'
  | 'zoho'
  | 'payments'
  | 'messaging'
  | 'growth'
  | 'courier'
  | 'ai-audit';

const VALID_TABS: IntegrationTabKey[] = [
  'ai',
  'zoho',
  'payments',
  'messaging',
  'growth',
  'courier',
  'ai-audit',
];

const DEFAULT_MODELS: SupportedGeminiModel[] = [
  { value: 'gemini-4-hydrogen', label: 'Gemini 4 Hydrogen (Recommended - Fast & Balanced)' },
  { value: 'gemini-4-neon', label: 'Gemini 4 Neon (Frontier Speed & Intelligence)' },
  { value: 'gemini-4-carbon', label: 'Gemini 4 Carbon (Deepest Reasoning)' },
  { value: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash-Lite (Ultra Low Latency)' },
  { value: 'gemini-3.1-flash-lite', label: 'Gemini 3.1 Flash-Lite (High Throughput)' },
];

function AdminIntegrationsContent() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const [activeTab, setActiveTab] = useState<IntegrationTabKey>('ai');
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' } | null>(null);

  const [aiConfigs, setAiConfigs] = useState<AIConfigurationRecord[]>([]);
  const [aiAuditLogs, setAiAuditLogs] = useState<AIAuditLogRecord[]>([]);
  const [promoRules, setPromoRules] = useState<PromotionRuleRecord[]>([]);
  const [aiModels, setAiModels] = useState<SupportedGeminiModel[]>(DEFAULT_MODELS);
  const [zohoStatus, setZohoStatus] = useState<ZohoStatusResponse | null>(null);

  const notify = useCallback((msg: string, type: 'success' | 'error' = 'success') => {
    setToast({ msg, type });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    const tabParam = searchParams.get('tab') as IntegrationTabKey | null;
    if (tabParam && VALID_TABS.includes(tabParam)) {
      setActiveTab(tabParam);
    } else if (!tabParam) {
      setActiveTab('ai');
    }
  }, [searchParams]);

  const handleSelectTab = (tab: IntegrationTabKey) => {
    setActiveTab(tab);
    const nextUrl = tab === 'ai' ? '/admin/integrations' : `/admin/integrations?tab=${tab}`;
    router.replace(nextUrl, { scroll: false });
  };

  const loadAllKeys = useCallback(async () => {
    try {
      setLoading(true);
      const [aiRes, rulesRes, zohoRes] = await Promise.allSettled([
        fetchAIConfigurations(),
        fetchPromotionRules(),
        fetchZohoStatus(),
      ]);

      if (aiRes.status === 'fulfilled') {
        setAiConfigs(aiRes.value.results || []);
        setAiAuditLogs(aiRes.value.audit_logs || []);
        if (aiRes.value.supported_models?.length) {
          setAiModels(aiRes.value.supported_models);
        }
      }
      if (rulesRes.status === 'fulfilled') {
        setPromoRules(rulesRes.value || []);
      }
      if (zohoRes.status === 'fulfilled') {
        setZohoStatus(zohoRes.value);
      }

      if (aiRes.status === 'rejected' && zohoRes.status === 'rejected') {
        notify(extractApiError(zohoRes.reason, 'Failed to load integration keys.'), 'error');
      }
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    loadAllKeys();
  }, [loadAllKeys]);

  const activeAiKeys = aiConfigs.filter((c) => c.is_active).length;
  const activePromoRules = promoRules.filter((r) => r.is_active).length;
  const zohoConfigured = Boolean(zohoStatus?.zoho.configured);
  const courierConfigured = Boolean(zohoStatus?.credentials?.courier.configured);
  const cronConfigured = Boolean(zohoStatus?.credentials?.automation.has_cron_secret);

  const payCreds = zohoStatus?.credentials?.payments;
  const paymentCount = [
    payCreds?.payhere.configured,
    payCreds?.koko.configured,
    payCreds?.mintpay.configured,
  ].filter(Boolean).length;

  const msgCreds = zohoStatus?.credentials?.messaging;
  const messagingCount = [msgCreds?.whatsapp.configured, msgCreds?.sms.configured].filter(Boolean).length;

  const growthCount = [
    zohoStatus?.credentials?.google_oauth?.configured,
    zohoStatus?.credentials?.analytics?.configured,
    zohoStatus?.credentials?.meta_social?.configured,
    zohoStatus?.credentials?.sentry?.configured,
  ].filter(Boolean).length;

  const tabs: Array<{
    key: IntegrationTabKey;
    label: string;
    icon: React.ReactNode;
    statusText: string;
    ok: boolean;
  }> = [
    {
      key: 'ai',
      label: 'Gemini AI Keys',
      icon: <Sparkles className="w-4 h-4" />,
      statusText: activeAiKeys > 0 ? `${activeAiKeys} active` : 'Not set',
      ok: activeAiKeys > 0,
    },
    {
      key: 'zoho',
      label: 'Zoho Mail & Webhooks',
      icon: <Mail className="w-4 h-4" />,
      statusText: zohoConfigured ? 'Connected' : 'Dry-run',
      ok: zohoConfigured,
    },
    {
      key: 'payments',
      label: 'Payments (PayHere/BNPL)',
      icon: <CreditCard className="w-4 h-4" />,
      statusText: paymentCount > 0 ? `${paymentCount}/3 live` : 'Setup',
      ok: paymentCount > 0,
    },
    {
      key: 'messaging',
      label: 'WhatsApp & SMS',
      icon: <MessageSquare className="w-4 h-4" />,
      statusText: messagingCount > 0 ? `${messagingCount}/2 live` : 'Setup',
      ok: messagingCount > 0,
    },
    {
      key: 'growth',
      label: 'OAuth, Analytics & Sentry',
      icon: <Globe className="w-4 h-4" />,
      statusText: growthCount > 0 ? `${growthCount}/4 live` : 'Setup',
      ok: growthCount > 0,
    },
    {
      key: 'courier',
      label: 'Courier & Cron Keys',
      icon: <Truck className="w-4 h-4" />,
      statusText: courierConfigured || cronConfigured ? 'Configured' : 'Setup',
      ok: courierConfigured && cronConfigured,
    },
    {
      key: 'ai-audit',
      label: 'AI Rules & Audit Log',
      icon: <ShieldCheck className="w-4 h-4" />,
      statusText: `${activePromoRules} rules`,
      ok: activePromoRules > 0,
    },
  ];

  return (
    <div className="min-h-screen bg-slate-50/50 pb-12">
      <div className="mx-auto space-y-6">
        {/* Header */}
        <div className="p-5 sm:p-6 rounded-2xl bg-white/80 backdrop-blur-2xl border border-white/60 shadow-[0_8px_30px_rgb(0,0,0,0.04)] relative overflow-hidden">
          <div className="absolute -top-24 -right-24 w-80 h-80 bg-teal-500/10 blur-3xl rounded-full pointer-events-none" />
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="flex items-center justify-center w-11 h-11 bg-gradient-to-r from-teal-600 to-indigo-600 rounded-xl shadow-md shadow-teal-500/20 text-white shrink-0">
                <KeyRound className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-2xl sm:text-3xl font-bold bg-gradient-to-r from-teal-600 to-indigo-600 bg-clip-text text-transparent">
                  Integrations &amp; API Key Vault
                </h1>
                <p className="mt-0.5 text-xs sm:text-sm text-gray-600">
                  Manage Fernet-encrypted keys for Gemini AI, Zoho Mail, PayHere/Koko/Mintpay,
                  WhatsApp/SMS, Google Sign-In, GA4/Meta Pixel, Meta Social, Courier, Cron &amp; Sentry.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/admin/mail"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-gray-200 bg-white text-gray-700 text-xs font-semibold hover:bg-gray-50"
              >
                <Mail className="w-3.5 h-3.5 text-[#FF003E]" />
                Mail
              </Link>
              <Link
                href="/admin/workflows"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-gray-200 bg-white text-gray-700 text-xs font-semibold hover:bg-gray-50"
              >
                <Workflow className="w-3.5 h-3.5 text-gray-500" />
                Workflows
              </Link>
              <button
                onClick={() => loadAllKeys()}
                disabled={loading}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-gray-200 bg-white text-gray-700 text-xs font-semibold hover:bg-gray-50 disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                Refresh All
              </button>
            </div>
          </div>
        </div>

        {/* Toast Banner */}
        {toast && (
          <div
            className={`px-4 py-3 rounded-xl text-sm font-medium border flex items-center justify-between ${
              toast.type === 'error'
                ? 'bg-red-50 border-red-200 text-red-800'
                : 'bg-emerald-50 border-emerald-200 text-emerald-800'
            }`}
          >
            <span>{toast.msg}</span>
            <button onClick={() => setToast(null)} className="text-xs underline ml-4">
              Dismiss
            </button>
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-1.5 bg-white p-2 rounded-2xl border border-gray-100 shadow-sm">
          {tabs.map((tab) => {
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                onClick={() => handleSelectTab(tab.key)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition ${
                  active
                    ? 'bg-gray-900 text-white shadow-sm'
                    : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
                <span
                  className={`px-2 py-0.5 text-[10px] rounded-full font-bold ${
                    active
                      ? tab.ok
                        ? 'bg-emerald-500 text-white'
                        : 'bg-white/20 text-white'
                      : tab.ok
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {tab.statusText}
                </span>
              </button>
            );
          })}
        </div>

        {activeTab === 'ai' && (
          <GeminiKeysTab
            configs={aiConfigs}
            models={aiModels}
            loading={loading}
            onRefresh={() => loadAllKeys()}
            onNotify={notify}
          />
        )}

        {activeTab === 'zoho' && (
          <ZohoWebhooksTab
            zohoStatus={zohoStatus}
            onRefresh={() => loadAllKeys()}
            onNotify={notify}
          />
        )}

        {activeTab === 'payments' && (
          <PaymentsGatewaysTab
            zohoStatus={zohoStatus}
            onRefresh={() => loadAllKeys()}
            onNotify={notify}
          />
        )}

        {activeTab === 'messaging' && (
          <MessagingTab
            zohoStatus={zohoStatus}
            onRefresh={() => loadAllKeys()}
            onNotify={notify}
          />
        )}

        {activeTab === 'growth' && (
          <GrowthAndMonitoringTab
            zohoStatus={zohoStatus}
            onRefresh={() => loadAllKeys()}
            onNotify={notify}
          />
        )}

        {activeTab === 'courier' && (
          <CourierAndAutomationKeysTab
            zohoStatus={zohoStatus}
            onRefresh={() => loadAllKeys()}
            onNotify={notify}
          />
        )}

        {activeTab === 'ai-audit' && (
          <AiPromotionsAndAuditTab
            promoRules={promoRules}
            auditLogs={aiAuditLogs}
            onRefresh={() => loadAllKeys()}
            onNotify={notify}
          />
        )}
      </div>
    </div>
  );
}

export default function AdminIntegrationsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-50/50 p-6">
          <div className="h-24 bg-gray-200/60 rounded-2xl animate-pulse" />
        </div>
      }
    >
      <AdminIntegrationsContent />
    </Suspense>
  );
}
