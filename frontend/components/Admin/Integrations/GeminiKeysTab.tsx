'use client';

import React, { useState } from 'react';
import {
  Sparkles,
  KeyRound,
  CheckCircle2,
  RefreshCw,
  Trash2,
  Power,
  PlugZap,
} from 'lucide-react';
import {
  AIConfigurationRecord,
  AITestResult,
  SupportedGeminiModel,
  createAIConfiguration,
  deleteAIConfiguration,
  testAIConfiguration,
  updateAIConfiguration,
} from '@/services/apiAiEngine';
import { extractApiError } from '@/services/apiUtils';

interface Props {
  configs: AIConfigurationRecord[];
  models: SupportedGeminiModel[];
  loading: boolean;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}

export default function GeminiKeysTab({
  configs,
  models,
  loading,
  onRefresh,
  onNotify,
}: Props) {
  const [keyName, setKeyName] = useState('');
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [modelName, setModelName] = useState(models[0]?.value || 'gemini-4-hydrogen');
  const [dailyLimit, setDailyLimit] = useState(1000000);
  const [activateOnSave, setActivateOnSave] = useState(true);
  const [verifyBeforeSave, setVerifyBeforeSave] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [testingId, setTestingId] = useState<string | null>(null);
  const [testResults, setTestResults] = useState<Record<string, AITestResult>>({});
  const [rotatingId, setRotatingId] = useState<string | null>(null);
  const [rotateKeyValue, setRotateKeyValue] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const handleCreateKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!keyName.trim() || !apiKeyInput.trim()) return;
    setSubmitting(true);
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
      onNotify('Gemini API key encrypted in Neon DB and runtime cache invalidated.');
      await onRefresh();
    } catch (err) {
      onNotify(extractApiError(err, 'Unable to register Gemini API key.'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleActive = async (cfg: AIConfigurationRecord) => {
    setBusyId(cfg.id);
    try {
      const updated = await updateAIConfiguration(cfg.id, { is_active: !cfg.is_active });
      onNotify(
        `${updated.key_name} ${
          updated.is_active ? 'activated' : 'deactivated (kill-switch)'
        } — cache purged instantly.`,
      );
      await onRefresh();
    } catch (err) {
      onNotify(extractApiError(err, 'Failed to toggle key status.'), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleUpdateModel = async (cfg: AIConfigurationRecord, nextModel: string) => {
    setBusyId(cfg.id);
    try {
      await updateAIConfiguration(cfg.id, { model_name: nextModel });
      onNotify(`Updated model for ${cfg.key_name} to ${nextModel}.`);
      await onRefresh();
    } catch (err) {
      onNotify(extractApiError(err, 'Failed to update runtime model.'), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleRotateKey = async (cfgId: string) => {
    if (!rotateKeyValue.trim()) return;
    setBusyId(cfgId);
    try {
      await updateAIConfiguration(cfgId, { encrypted_api_key: rotateKeyValue.trim() });
      setRotatingId(null);
      setRotateKeyValue('');
      onNotify('Gemini API key rotated with zero downtime and cache flushed.');
      await onRefresh();
    } catch (err) {
      onNotify(extractApiError(err, 'Failed to rotate API key.'), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleTestConnection = async (cfg: AIConfigurationRecord) => {
    setTestingId(cfg.id);
    try {
      const result = await testAIConfiguration(cfg.id);
      setTestResults((prev) => ({ ...prev, [cfg.id]: result }));
      onNotify(
        result.ok
          ? `Diagnostics PASSED for ${cfg.key_name} (${result.model_used}) in ${result.latency_ms} ms.`
          : `Diagnostics FAILED for ${cfg.key_name}: ${result.error || 'Connection error'}`,
        result.ok ? 'success' : 'error',
      );
      await onRefresh();
    } catch (err) {
      onNotify(extractApiError(err, 'Test connection request failed.'), 'error');
    } finally {
      setTestingId(null);
    }
  };

  const handleDeleteConfig = async (cfg: AIConfigurationRecord) => {
    if (!window.confirm(`Permanently remove "${cfg.key_name}" (${cfg.key_hint})?`)) return;
    setBusyId(cfg.id);
    try {
      await deleteAIConfiguration(cfg.id);
      onNotify(`Deleted ${cfg.key_name}.`);
      await onRefresh();
    } catch (err) {
      onNotify(extractApiError(err, 'Unable to delete Gemini key configuration.'), 'error');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
      {/* Register New Key Form */}
      <div className="xl:col-span-4 rounded-2xl bg-white border border-gray-100 p-5 shadow-sm h-fit space-y-4">
        <div>
          <h3 className="font-semibold text-gray-900 flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#FF003E]" />
            Add Gemini API Key
          </h3>
          <p className="text-xs text-gray-500 mt-1">
            Encrypted at rest with AES-Fernet (<code className="font-mono">FIELD_ENCRYPTION_KEY</code>
            ) in Neon DB. Used by AI Sales Assistant, Bill Parser, and Video Studio.
          </p>
        </div>

        <form onSubmit={handleCreateKey} className="space-y-3.5">
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">
              Key Profile Name
            </label>
            <input
              type="text"
              required
              value={keyName}
              onChange={(e) => setKeyName(e.target.value)}
              placeholder="e.g. Primary Production Key"
              className="w-full rounded-xl border border-gray-200 px-3 py-2 text-xs text-gray-900 focus:border-[#FF003E] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">
              Gemini API Key
            </label>
            <input
              type="password"
              required
              autoComplete="new-password"
              value={apiKeyInput}
              onChange={(e) => setApiKeyInput(e.target.value)}
              placeholder="AIzaSy••••••••••••••••••••"
              className="w-full rounded-xl border border-gray-200 px-3 py-2 text-xs font-mono text-gray-900 focus:border-[#FF003E] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">
              Target Gemini Model
            </label>
            <select
              value={modelName}
              onChange={(e) => setModelName(e.target.value)}
              className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs text-gray-900 focus:border-[#FF003E] focus:outline-none"
            >
              {models.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">
              Daily Token Budget Ceiling
            </label>
            <input
              type="number"
              min={10000}
              step={50000}
              value={dailyLimit}
              onChange={(e) => setDailyLimit(Number(e.target.value))}
              className="w-full rounded-xl border border-gray-200 px-3 py-2 text-xs font-mono text-gray-900 focus:border-[#FF003E] focus:outline-none"
            />
          </div>

          <div className="space-y-2 pt-1">
            <label className="flex items-center gap-2 text-xs text-gray-700 cursor-pointer">
              <input
                type="checkbox"
                checked={activateOnSave}
                onChange={(e) => setActivateOnSave(e.target.checked)}
                className="rounded border-gray-300 text-[#FF003E]"
              />
              <span>Activate immediately for live traffic</span>
            </label>
            <label className="flex items-center gap-2 text-xs text-gray-700 cursor-pointer">
              <input
                type="checkbox"
                checked={verifyBeforeSave}
                onChange={(e) => setVerifyBeforeSave(e.target.checked)}
                className="rounded border-gray-300 text-[#FF003E]"
              />
              <span>Verify live Gemini connectivity before saving</span>
            </label>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#FF003E] to-orange-500 text-white font-semibold text-xs py-2.5 hover:opacity-95 disabled:opacity-50"
          >
            <KeyRound className="w-3.5 h-3.5" />
            {submitting ? 'Encrypting & Saving...' : 'Encrypt & Register Key'}
          </button>
        </form>
      </div>

      {/* Registered Keys List */}
      <div className="xl:col-span-8 space-y-4">
        {loading ? (
          <div className="rounded-2xl bg-white border border-gray-100 p-8 text-center text-xs text-gray-500">
            Loading encrypted Gemini API keys...
          </div>
        ) : configs.length === 0 ? (
          <div className="rounded-2xl bg-white border border-dashed border-gray-200 p-8 text-center">
            <p className="font-semibold text-sm text-gray-900">No Gemini API Keys Added Yet</p>
            <p className="text-xs text-gray-500 mt-1">
              Register your first encrypted Gemini API key using the form on the left.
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
                className={`rounded-2xl bg-white border p-5 shadow-sm space-y-4 ${
                  cfg.is_active ? 'border-emerald-200 ring-1 ring-emerald-500/15' : 'border-gray-100'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="font-semibold text-gray-900 text-sm">{cfg.key_name}</h4>
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                          cfg.is_active
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-gray-100 text-gray-600 border-gray-200'
                        }`}
                      >
                        {cfg.is_active && <CheckCircle2 className="w-3 h-3" />}
                        {cfg.is_active ? 'Active' : 'Standby / Off'}
                      </span>
                      {lastStatus && (
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                            lastStatus === 'PASSED'
                              ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                              : 'bg-red-50 text-red-700 border-red-200'
                          }`}
                        >
                          {lastStatus}
                          {lastLatency !== null && lastLatency !== undefined
                            ? ` · ${lastLatency} ms`
                            : ''}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 mt-1.5 text-xs text-gray-500">
                      <span className="font-mono bg-gray-50 border border-gray-200 px-2 py-0.5 rounded-lg text-gray-800">
                        {cfg.encrypted_api_key || cfg.key_hint}
                      </span>
                      <span className="font-mono text-gray-700">
                        {cfg.resolved_model_name || cfg.model_name}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      disabled={testingId === cfg.id}
                      onClick={() => handleTestConnection(cfg)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                    >
                      <PlugZap className="w-3.5 h-3.5 text-emerald-600" />
                      {testingId === cfg.id ? 'Testing...' : 'Test'}
                    </button>
                    <button
                      type="button"
                      disabled={busyId === cfg.id}
                      onClick={() => handleToggleActive(cfg)}
                      className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold disabled:opacity-50 ${
                        cfg.is_active
                          ? 'bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100'
                          : 'bg-emerald-600 text-white hover:bg-emerald-700'
                      }`}
                    >
                      <Power className="w-3.5 h-3.5" />
                      {cfg.is_active ? 'Deactivate' : 'Activate'}
                    </button>
                    <button
                      type="button"
                      disabled={busyId === cfg.id}
                      onClick={() => handleDeleteConfig(cfg)}
                      className="p-1.5 rounded-xl border border-gray-200 text-gray-500 hover:text-red-600 hover:border-red-200 disabled:opacity-50"
                      title="Delete key"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Usage Bar + Model + Rotate */}
                <div className="pt-3 border-t border-gray-100 grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                  <div className="md:col-span-5">
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="text-gray-600 font-medium">Daily Tokens</span>
                      <span className="font-mono text-gray-800">
                        {cfg.usage_count.toLocaleString()} / {cfg.daily_token_limit.toLocaleString()}{' '}
                        ({usagePct}%)
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-gray-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          usagePct > 85
                            ? 'bg-red-500'
                            : usagePct > 60
                              ? 'bg-amber-500'
                              : 'bg-emerald-500'
                        }`}
                        style={{ width: `${Math.max(2, usagePct)}%` }}
                      />
                    </div>
                  </div>

                  <div className="md:col-span-4">
                    <label className="block text-[11px] font-medium text-gray-500 mb-1">
                      Runtime Model
                    </label>
                    <select
                      value={cfg.model_name}
                      disabled={busyId === cfg.id}
                      onChange={(e) => handleUpdateModel(cfg, e.target.value)}
                      className="w-full rounded-xl border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-medium text-gray-800"
                    >
                      {models.map((m) => (
                        <option key={m.value} value={m.value}>
                          {m.value}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="md:col-span-3 flex justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        setRotatingId(rotatingId === cfg.id ? null : cfg.id);
                        setRotateKeyValue('');
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                    >
                      <RefreshCw className="w-3 h-3" />
                      {rotatingId === cfg.id ? 'Cancel Rotate' : 'Rotate Key'}
                    </button>
                  </div>
                </div>

                {rotatingId === cfg.id && (
                  <div className="flex flex-wrap gap-2 pt-2">
                    <input
                      type="password"
                      autoComplete="new-password"
                      placeholder="Paste replacement Gemini API key..."
                      value={rotateKeyValue}
                      onChange={(e) => setRotateKeyValue(e.target.value)}
                      className="flex-1 min-w-[200px] px-3 py-1.5 text-xs font-mono border border-gray-200 rounded-xl"
                    />
                    <button
                      type="button"
                      disabled={busyId === cfg.id || !rotateKeyValue.trim()}
                      onClick={() => handleRotateKey(cfg.id)}
                      className="px-3.5 py-1.5 rounded-xl bg-gray-900 text-white text-xs font-semibold hover:bg-gray-800 disabled:opacity-50"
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
  );
}
