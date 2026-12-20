'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AIAuditLogRecord,
  AIConfigurationRecord,
  AITestResult,
  PromotionRuleRecord,
  SupportedGeminiModel,
  createAIConfiguration,
  deleteAIConfiguration,
  fetchAIConfigurations,
  fetchPromotionRules,
  testAIConfiguration,
  updateAIConfiguration,
  updatePromotionRule,
} from '@/services/apiAiEngine';

const DEFAULT_MODELS: SupportedGeminiModel[] = [
  { value: 'gemini-4-hydrogen', label: 'Gemini 4 Hydrogen (Recommended - Fast & Balanced)' },
  { value: 'gemini-4-neon', label: 'Gemini 4 Neon (Frontier Speed & Intelligence)' },
  { value: 'gemini-4-carbon', label: 'Gemini 4 Carbon (Deepest Reasoning)' },
  { value: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash-Lite (Ultra Low Latency)' },
  { value: 'gemini-3.1-flash-lite', label: 'Gemini 3.1 Flash-Lite (High Throughput)' },
];

const ACTION_BADGE_STYLES: Record<string, string> = {
  CREATED: 'bg-[#FFF0F3] text-[#C2002F] border-[#FF003E]/30',
  ROTATED: 'bg-amber-50 text-amber-800 border-amber-200',
  ACTIVATED: 'bg-emerald-50 text-[#047857] border-emerald-200',
  DEACTIVATED: 'bg-rose-50 text-rose-700 border-rose-200',
  TESTED: 'bg-indigo-50 text-indigo-700 border-indigo-200',
};

export default function AdminAIConfigPage() {
  const [configs, setConfigs] = useState<AIConfigurationRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AIAuditLogRecord[]>([]);
  const [models, setModels] = useState<SupportedGeminiModel[]>(DEFAULT_MODELS);
  const [promoRules, setPromoRules] = useState<PromotionRuleRecord[]>([]);

  const [loading, setLoading] = useState(true);
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [activeSection, setActiveSection] = useState<'keys' | 'promotions' | 'audit'>('keys');

  // Create new key form state
  const [keyName, setKeyName] = useState('');
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [modelName, setModelName] = useState('gemini-4-hydrogen');
  const [dailyLimit, setDailyLimit] = useState(1000000);
  const [activateOnSave, setActivateOnSave] = useState(true);
  const [verifyBeforeSave, setVerifyBeforeSave] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Per-row action states
  const [testingId, setTestingId] = useState<string | null>(null);
  const [testResults, setTestResults] = useState<Record<string, AITestResult>>({});
  const [rotatingId, setRotatingId] = useState<string | null>(null);
  const [rotateKeyValue, setRotateKeyValue] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    try {
      setLoading(true);
      const [configRes, rulesRes] = await Promise.all([
        fetchAIConfigurations(),
        fetchPromotionRules().catch(() => []),
      ]);
      setConfigs(configRes.results || []);
      setAuditLogs(configRes.audit_logs || []);
      if (configRes.supported_models?.length) {
        setModels(configRes.supported_models);
      }
      setPromoRules(rulesRes || []);
    } catch (err: any) {
      setStatusMessage({
        type: 'error',
        text: err?.response?.data?.detail || 'Failed to load AI configurations. Superadmin access is required.',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleCreateKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!keyName.trim() || !apiKeyInput.trim()) return;
    setSubmitting(true);
    setStatusMessage(null);
    try {
      await createAIConfiguration({
        key_name: keyName.trim(),
        encrypted_api_key: apiKeyInput.trim(),
        model_name: modelName,
        daily_token_limit: Number(dailyLimit) || 1000000,
        is_active: activateOnSave,
        verify_before_save: verifyBeforeSave,
      });
      setKeyName('');
      setApiKeyInput('');
      setStatusMessage({
        type: 'success',
        text: 'Gemini API key encrypted in Neon DB and runtime cache invalidated.',
      });
      await loadAll();
    } catch (err: any) {
      setStatusMessage({
        type: 'error',
        text:
          err?.response?.data?.detail ||
          err?.response?.data?.encrypted_api_key?.[0] ||
          'Unable to register API key.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleActive = async (cfg: AIConfigurationRecord) => {
    setBusyId(cfg.id);
    setStatusMessage(null);
    try {
      const updated = await updateAIConfiguration(cfg.id, { is_active: !cfg.is_active });
      setStatusMessage({
        type: 'success',
        text: `${updated.key_name} ${updated.is_active ? 'activated' : 'deactivated (kill-switch)'} — cache purged instantly.`,
      });
      await loadAll();
    } catch (err: any) {
      setStatusMessage({
        type: 'error',
        text: err?.response?.data?.detail || 'Failed to toggle key status.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleUpdateModelOrLimit = async (
    cfg: AIConfigurationRecord,
    updates: { model_name?: string; daily_token_limit?: number }
  ) => {
    setBusyId(cfg.id);
    try {
      await updateAIConfiguration(cfg.id, updates);
      setStatusMessage({
        type: 'success',
        text: `Updated configuration for ${cfg.key_name}.`,
      });
      await loadAll();
    } catch (err: any) {
      setStatusMessage({
        type: 'error',
        text: err?.response?.data?.detail || 'Failed to update configuration.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleRotateKey = async (cfgId: string) => {
    if (!rotateKeyValue.trim()) return;
    setBusyId(cfgId);
    setStatusMessage(null);
    try {
      await updateAIConfiguration(cfgId, { encrypted_api_key: rotateKeyValue.trim() });
      setRotatingId(null);
      setRotateKeyValue('');
      setStatusMessage({
        type: 'success',
        text: 'API key rotated with zero downtime and cache flushed.',
      });
      await loadAll();
    } catch (err: any) {
      setStatusMessage({
        type: 'error',
        text: err?.response?.data?.encrypted_api_key?.[0] || 'Failed to rotate API key.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleTestConnection = async (cfg: AIConfigurationRecord) => {
    setTestingId(cfg.id);
    setStatusMessage(null);
    try {
      const result = await testAIConfiguration(cfg.id);
      setTestResults((prev) => ({ ...prev, [cfg.id]: result }));
      setStatusMessage({
        type: result.ok ? 'success' : 'error',
        text: result.ok
          ? `Diagnostics PASSED for ${cfg.key_name} (${result.model_used}) in ${result.latency_ms} ms.`
          : `Diagnostics FAILED for ${cfg.key_name}: ${result.error || 'Connection error'}`,
      });
      await loadAll();
    } catch (err: any) {
      setStatusMessage({
        type: 'error',
        text: err?.message || 'Test connection request failed.',
      });
    } finally {
      setTestingId(null);
    }
  };

  const handleDeleteConfig = async (cfg: AIConfigurationRecord) => {
    if (!window.confirm(`Permanently remove "${cfg.key_name}" (${cfg.key_hint})?`)) return;
    setBusyId(cfg.id);
    try {
      await deleteAIConfiguration(cfg.id);
      setStatusMessage({ type: 'success', text: `Deleted ${cfg.key_name}.` });
      await loadAll();
    } catch (err: any) {
      setStatusMessage({
        type: 'error',
        text: err?.response?.data?.detail || 'Unable to delete configuration.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleRule = async (rule: PromotionRuleRecord) => {
    try {
      await updatePromotionRule(rule.id, { is_active: !rule.is_active });
      await loadAll();
    } catch {
      setStatusMessage({ type: 'error', text: 'Failed to update promotion rule.' });
    }
  };

  const activeCount = configs.filter((c) => c.is_active).length;
  const totalUsage = configs.reduce((sum, c) => sum + (c.usage_count || 0), 0);

  return (
    <div className="space-y-6 pb-12">
      {/* Header Banner */}
      <div className="rounded-3xl bg-white/90 backdrop-blur-xl border border-[#DCE4EE] p-6 sm:p-8 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.18em] text-[#C2002F]">
              <span className="w-2 h-2 rounded-full bg-[#06B6D4]" />
              Logivis AI Control Plane • Zero-Downtime Rotation
            </span>
            <h1 className="font-heading text-2xl sm:text-3xl font-bold text-[#0F172A] mt-1">
              Gemini AI Engine &amp; Encrypted Key Management
            </h1>
            <p className="text-sm text-[#475569] mt-1 max-w-2xl">
              Manage Fernet-encrypted Gemini API credentials stored in Neon DB, toggle instant kill-switches,
              monitor daily token budgets, and audit every credential operation without redeploying.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              href="/admin/integrations"
              className="rounded-xl bg-gray-900 hover:bg-gray-800 text-white px-3.5 py-2.5 text-xs font-semibold transition-colors"
            >
              All Integration Keys →
            </Link>
            <div className="rounded-2xl bg-[#F4F7FB] border border-[#DCE4EE] px-4 py-2.5 text-center">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#475569]">Active Keys</div>
              <div className="font-heading text-xl font-extrabold text-[#047857]">{activeCount}</div>
            </div>
            <div className="rounded-2xl bg-[#F4F7FB] border border-[#DCE4EE] px-4 py-2.5 text-center">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#475569]">Today&apos;s Tokens</div>
              <div className="font-heading text-xl font-extrabold text-[#C2002F]">
                {totalUsage.toLocaleString()}
              </div>
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2 mt-6 pt-5 border-t border-[#E8EEF5]">
          {[
            { id: 'keys', label: `API Keys & Diagnostics (${configs.length})` },
            { id: 'promotions', label: `Promotion Rules (${promoRules.length})` },
            { id: 'audit', label: `Audit Log (${auditLogs.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveSection(tab.id as any)}
              className={`px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all ${
                activeSection === tab.id
                  ? 'bg-[#ff003eeb] text-white shadow-xs'
                  : 'bg-[#F4F7FB] text-[#334155] border border-[#DCE4EE] hover:bg-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {statusMessage && (
        <div
          className={`rounded-2xl px-4 py-3 text-sm font-medium border flex items-center justify-between ${
            statusMessage.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-rose-50 border-rose-200 text-rose-900'
          }`}
        >
          <span>{statusMessage.text}</span>
          <button
            type="button"
            onClick={() => setStatusMessage(null)}
            className="text-xs font-bold uppercase opacity-70 hover:opacity-100 ml-4"
          >
            Dismiss
          </button>
        </div>
      )}

      {activeSection === 'keys' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          {/* Register New Key Form */}
          <div className="xl:col-span-4 rounded-3xl bg-white/90 border border-[#DCE4EE] p-6 shadow-sm h-fit">
            <h2 className="font-heading text-lg font-bold text-[#0F172A]">Register Gemini API Key</h2>
            <p className="text-xs text-[#475569] mt-1 mb-5">
              Encrypted at rest with AES-Fernet (<code className="font-mono">FIELD_ENCRYPTION_KEY</code>).
              Plaintext keys are never returned after saving.
            </p>

            <form onSubmit={handleCreateKey} className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#334155] mb-1">
                  Key Profile Name
                </label>
                <input
                  type="text"
                  required
                  value={keyName}
                  onChange={(e) => setKeyName(e.target.value)}
                  placeholder="e.g. Primary Production Key"
                  className="w-full rounded-xl border border-[#DCE4EE] bg-[#F4F7FB] px-3.5 py-2.5 text-sm text-[#0F172A] focus:bg-white focus:border-[#ff003eeb] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#334155] mb-1">
                  Gemini API Key (Masked Input)
                </label>
                <input
                  type="password"
                  required
                  autoComplete="new-password"
                  value={apiKeyInput}
                  onChange={(e) => setApiKeyInput(e.target.value)}
                  placeholder="AIzaSy••••••••••••••••••••"
                  className="w-full rounded-xl border border-[#DCE4EE] bg-[#F4F7FB] px-3.5 py-2.5 text-sm font-mono text-[#0F172A] focus:bg-white focus:border-[#ff003eeb] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#334155] mb-1">
                  Target Gemini Model
                </label>
                <select
                  value={modelName}
                  onChange={(e) => setModelName(e.target.value)}
                  className="w-full rounded-xl border border-[#DCE4EE] bg-[#F4F7FB] px-3.5 py-2.5 text-sm text-[#0F172A] focus:bg-white focus:border-[#ff003eeb] focus:outline-none"
                >
                  {models.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#334155] mb-1">
                  Daily Token Budget Ceiling
                </label>
                <input
                  type="number"
                  min={10000}
                  step={50000}
                  value={dailyLimit}
                  onChange={(e) => setDailyLimit(Number(e.target.value))}
                  className="w-full rounded-xl border border-[#DCE4EE] bg-[#F4F7FB] px-3.5 py-2.5 text-sm font-mono text-[#0F172A] focus:bg-white focus:border-[#ff003eeb] focus:outline-none"
                />
              </div>

              <div className="space-y-2.5 pt-1">
                <label className="flex items-center gap-2.5 text-xs font-semibold text-[#334155] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={activateOnSave}
                    onChange={(e) => setActivateOnSave(e.target.checked)}
                    className="rounded border-slate-300 text-[#C2002F]"
                  />
                  <span>Activate immediately for live storefront traffic</span>
                </label>
                <label className="flex items-center gap-2.5 text-xs font-semibold text-[#334155] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={verifyBeforeSave}
                    onChange={(e) => setVerifyBeforeSave(e.target.checked)}
                    className="rounded border-slate-300 text-[#C2002F]"
                  />
                  <span>Verify live Gemini connectivity before saving</span>
                </label>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-xl bg-[#ff003eeb] hover:bg-[#C2002F] disabled:opacity-50 text-white font-heading font-bold text-xs uppercase tracking-wider py-3 transition-colors shadow-xs"
              >
                {submitting ? 'Encrypting & Saving...' : 'Encrypt & Register Key'}
              </button>
            </form>
          </div>

          {/* Registered Keys List */}
          <div className="xl:col-span-8 space-y-4">
            {loading ? (
              <div className="rounded-3xl bg-white/80 border border-[#DCE4EE] p-10 text-center text-sm text-[#475569]">
                Loading encrypted AI configurations...
              </div>
            ) : configs.length === 0 ? (
              <div className="rounded-3xl bg-white/80 border border-dashed border-[#DCE4EE] p-10 text-center">
                <p className="font-heading font-bold text-base text-[#0F172A]">
                  No Gemini API Keys Registered Yet
                </p>
                <p className="text-xs text-[#475569] mt-1">
                  Add your first encrypted key on the left. Until a key is activated, the PDP assistant operates in
                  catalog-grounded fallback mode.
                </p>
              </div>
            ) : (
              configs.map((cfg) => {
                const liveTest = testResults[cfg.id];
                const lastStatus = liveTest?.status || cfg.last_test_status;
                const lastLatency = liveTest?.latency_ms ?? cfg.last_test_latency_ms;
                const usagePct = Math.min(100, cfg.usage_percent || 0);

                return (
                  <div
                    key={cfg.id}
                    className={`rounded-3xl bg-white/95 border p-5 sm:p-6 shadow-sm transition-all ${
                      cfg.is_active ? 'border-[#FF003E]/50 ring-1 ring-[#FF003E]/15' : 'border-[#DCE4EE]'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-heading text-base sm:text-lg font-bold text-[#0F172A]">
                            {cfg.key_name}
                          </h3>
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider border ${
                              cfg.is_active
                                ? 'bg-emerald-50 text-[#047857] border-emerald-200'
                                : 'bg-slate-100 text-slate-600 border-slate-200'
                            }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                cfg.is_active ? 'bg-emerald-500' : 'bg-slate-400'
                              }`}
                            />
                            {cfg.is_active ? 'Active' : 'Standby / Off'}
                          </span>
                          {lastStatus && (
                            <span
                              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold border ${
                                lastStatus === 'PASSED'
                                  ? 'bg-[#FFF0F3] text-[#C2002F] border-[#FF003E]/30'
                                  : 'bg-rose-50 text-rose-700 border-rose-200'
                              }`}
                            >
                              {lastStatus}
                              {lastLatency !== null && lastLatency !== undefined ? ` • ${lastLatency} ms` : ''}
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-3 mt-2 text-xs text-[#475569]">
                          <span className="font-mono bg-[#F4F7FB] border border-[#DCE4EE] px-2.5 py-1 rounded-lg text-[#0F172A]">
                            Key: {cfg.encrypted_api_key || cfg.key_hint}
                          </span>
                          <span className="font-mono text-[#C2002F] font-semibold">
                            Model: {cfg.resolved_model_name || cfg.model_name}
                          </span>
                        </div>
                      </div>

                      {/* Kill-Switch & Actions */}
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={testingId === cfg.id}
                          onClick={() => handleTestConnection(cfg)}
                          className="rounded-xl bg-[#F4F7FB] hover:bg-[#FFF0F3] border border-[#DCE4EE] hover:border-sky-300 text-[#C2002F] font-bold text-xs px-3.5 py-2 transition-colors disabled:opacity-50"
                        >
                          {testingId === cfg.id ? 'Pinging Gemini...' : 'Test Connection'}
                        </button>
                        <button
                          type="button"
                          disabled={busyId === cfg.id}
                          onClick={() => handleToggleActive(cfg)}
                          className={`rounded-xl font-bold text-xs px-3.5 py-2 transition-colors disabled:opacity-50 ${
                            cfg.is_active
                              ? 'bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200'
                              : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                          }`}
                        >
                          {cfg.is_active ? 'Deactivate (Kill-Switch)' : 'Activate Key'}
                        </button>
                      </div>
                    </div>

                    {/* Daily Token Meter + Inline Controls */}
                    <div className="mt-5 pt-4 border-t border-[#E8EEF5] grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
                      <div className="md:col-span-5">
                        <div className="flex items-center justify-between text-xs mb-1.5">
                          <span className="font-semibold text-[#334155]">Daily Token Budget</span>
                          <span className="font-mono text-[#0F172A]">
                            {cfg.usage_count.toLocaleString()} / {cfg.daily_token_limit.toLocaleString()} ({usagePct}%)
                          </span>
                        </div>
                        <div className="w-full h-2.5 rounded-full bg-[#E8EEF5] overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all ${
                              usagePct > 85 ? 'bg-rose-500' : usagePct > 60 ? 'bg-amber-500' : 'bg-[#ff003eeb]'
                            }`}
                            style={{ width: `${Math.max(2, usagePct)}%` }}
                          />
                        </div>
                      </div>

                      <div className="md:col-span-4">
                        <label className="block text-[10px] font-bold uppercase tracking-wider text-[#475569] mb-1">
                          Runtime Model
                        </label>
                        <select
                          value={cfg.model_name}
                          disabled={busyId === cfg.id}
                          onChange={(e) => handleUpdateModelOrLimit(cfg, { model_name: e.target.value })}
                          className="w-full rounded-xl border border-[#DCE4EE] bg-[#F4F7FB] px-3 py-1.5 text-xs font-semibold text-[#0F172A]"
                        >
                          {models.map((m) => (
                            <option key={m.value} value={m.value}>
                              {m.value}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="md:col-span-3 flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setRotatingId(rotatingId === cfg.id ? null : cfg.id);
                            setRotateKeyValue('');
                          }}
                          className="text-xs font-bold text-[#C2002F] hover:underline"
                        >
                          Rotate Key
                        </button>
                        <span className="text-slate-300">|</span>
                        <button
                          type="button"
                          onClick={() => handleDeleteConfig(cfg)}
                          className="text-xs font-bold text-rose-600 hover:underline"
                        >
                          Delete
                        </button>
                      </div>
                    </div>

                    {/* Inline Manual Key Rotation Box */}
                    {rotatingId === cfg.id && (
                      <div className="mt-4 rounded-2xl bg-[#F4F7FB] border border-[#DCE4EE] p-4 flex flex-col sm:flex-row gap-2.5">
                        <input
                          type="password"
                          autoComplete="new-password"
                          value={rotateKeyValue}
                          onChange={(e) => setRotateKeyValue(e.target.value)}
                          placeholder="Enter replacement Gemini API key..."
                          className="flex-1 rounded-xl border border-[#DCE4EE] bg-white px-3.5 py-2 text-xs font-mono text-[#0F172A] focus:outline-none focus:border-[#ff003eeb]"
                        />
                        <button
                          type="button"
                          disabled={busyId === cfg.id || !rotateKeyValue.trim()}
                          onClick={() => handleRotateKey(cfg.id)}
                          className="rounded-xl bg-[#ff003eeb] hover:bg-[#C2002F] text-white font-bold text-xs px-4 py-2 disabled:opacity-50"
                        >
                          Save Rotated Key
                        </button>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {activeSection === 'promotions' && (
        <div className="rounded-3xl bg-white/95 border border-[#DCE4EE] p-6 shadow-sm">
          <h2 className="font-heading text-lg font-bold text-[#0F172A] mb-1">
            Active Tiered &amp; Conversational Promotion Rules
          </h2>
          <p className="text-xs text-[#475569] mb-5">
            Rules evaluated dynamically by the AI Sales Assistant and validated at Checkout.
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E8EEF5] text-[#475569] uppercase tracking-wider">
                  <th className="py-3 px-3">Rule</th>
                  <th className="py-3 px-3">Type</th>
                  <th className="py-3 px-3">Promo Code</th>
                  <th className="py-3 px-3">Min Items</th>
                  <th className="py-3 px-3">Discount</th>
                  <th className="py-3 px-3 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8EEF5]">
                {promoRules.map((rule) => (
                  <tr key={rule.id} className="hover:bg-[#F4F7FB]/60">
                    <td className="py-3 px-3 font-semibold text-[#0F172A]">{rule.rule_name}</td>
                    <td className="py-3 px-3 font-mono text-[#C2002F]">{rule.rule_type}</td>
                    <td className="py-3 px-3 font-mono font-bold">
                      {rule.promo_code || <span className="text-slate-400">Auto-Tier</span>}
                    </td>
                    <td className="py-3 px-3">{rule.min_items}</td>
                    <td className="py-3 px-3 font-semibold text-[#047857]">
                      {Number(rule.discount_percentage) > 0
                        ? `${Number(rule.discount_percentage)}%`
                        : `Rs. ${Number(rule.discount_value_lkr).toLocaleString()}`}
                    </td>
                    <td className="py-3 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleToggleRule(rule)}
                        className={`rounded-full px-3 py-1 font-bold border ${
                          rule.is_active
                            ? 'bg-emerald-50 text-[#047857] border-emerald-200'
                            : 'bg-slate-100 text-slate-600 border-slate-200'
                        }`}
                      >
                        {rule.is_active ? 'Active' : 'Paused'}
                      </button>
                    </td>
                  </tr>
                ))}
                {promoRules.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-[#475569]">
                      No promotion rules configured yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeSection === 'audit' && (
        <div className="rounded-3xl bg-white/95 border border-[#DCE4EE] p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-heading text-lg font-bold text-[#0F172A]">
                Read-Only Credential Audit Trail
              </h2>
              <p className="text-xs text-[#475569]">
                Immutable Neon DB log of every key creation, rotation, activation, deactivation, and diagnostic ping.
              </p>
            </div>
            <button
              type="button"
              onClick={loadAll}
              className="rounded-xl bg-[#F4F7FB] hover:bg-white border border-[#DCE4EE] px-3.5 py-2 text-xs font-bold text-[#C2002F]"
            >
              Refresh Logs
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E8EEF5] text-[#475569] uppercase tracking-wider">
                  <th className="py-3 px-3">Timestamp</th>
                  <th className="py-3 px-3">Action</th>
                  <th className="py-3 px-3">Key Profile</th>
                  <th className="py-3 px-3">Admin</th>
                  <th className="py-3 px-3">Diagnostic Metadata</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8EEF5]">
                {auditLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-[#F4F7FB]/60">
                    <td className="py-3 px-3 font-mono text-[#475569] whitespace-nowrap">
                      {new Date(log.timestamp).toLocaleString()}
                    </td>
                    <td className="py-3 px-3">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 font-bold border ${
                          ACTION_BADGE_STYLES[log.action] || 'bg-slate-50 text-slate-700 border-slate-200'
                        }`}
                      >
                        {log.action}
                      </span>
                    </td>
                    <td className="py-3 px-3 font-semibold text-[#0F172A]">{log.config_key_name}</td>
                    <td className="py-3 px-3 font-mono text-[#334155]">{log.performed_by_username}</td>
                    <td className="py-3 px-3 font-mono text-[11px] text-[#475569] max-w-md truncate">
                      {JSON.stringify(log.details || {})}
                    </td>
                  </tr>
                ))}
                {auditLogs.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-[#475569]">
                      No audit events recorded yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
