'use client';

import React, { useState } from 'react';
import { Tag, ShieldCheck, RefreshCw } from 'lucide-react';
import {
  AIAuditLogRecord,
  PromotionRuleRecord,
  updatePromotionRule,
} from '@/services/apiAiEngine';
import { extractApiError } from '@/services/apiUtils';

interface Props {
  promoRules: PromotionRuleRecord[];
  auditLogs: AIAuditLogRecord[];
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}

const ACTION_BADGE_STYLES: Record<string, string> = {
  CREATED: 'bg-[#FFF0F3] text-[#C2002F] border-[#FF003E]/30',
  ROTATED: 'bg-amber-50 text-amber-800 border-amber-200',
  ACTIVATED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  DEACTIVATED: 'bg-rose-50 text-rose-700 border-rose-200',
  TESTED: 'bg-indigo-50 text-indigo-700 border-indigo-200',
};

export default function AiPromotionsAndAuditTab({
  promoRules,
  auditLogs,
  onRefresh,
  onNotify,
}: Props) {
  const [busyRuleId, setBusyRuleId] = useState<string | null>(null);

  const handleToggleRule = async (rule: PromotionRuleRecord) => {
    try {
      setBusyRuleId(rule.id);
      await updatePromotionRule(rule.id, { is_active: !rule.is_active });
      onNotify(
        `Promotion rule "${rule.rule_name}" ${rule.is_active ? 'paused' : 'activated'}.`,
      );
      await onRefresh();
    } catch (err) {
      onNotify(extractApiError(err, 'Failed to update promotion rule.'), 'error');
    } finally {
      setBusyRuleId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* AI Promotion Rules */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-4">
        <div>
          <h3 className="font-semibold text-gray-900 flex items-center gap-2">
            <Tag className="w-4 h-4 text-[#FF003E]" />
            Active Tiered &amp; Conversational Promotion Rules ({promoRules.length})
          </h3>
          <p className="text-xs text-gray-500 mt-0.5">
            Rules evaluated dynamically by the AI Sales Assistant and validated at Checkout.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-gray-50 text-gray-500 uppercase tracking-wider">
                <th className="py-2.5 px-3">Rule</th>
                <th className="py-2.5 px-3">Type</th>
                <th className="py-2.5 px-3">Promo Code</th>
                <th className="py-2.5 px-3">Min Items</th>
                <th className="py-2.5 px-3">Discount</th>
                <th className="py-2.5 px-3 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {promoRules.map((rule) => (
                <tr key={rule.id} className="hover:bg-gray-50/70">
                  <td className="py-2.5 px-3 font-semibold text-gray-900">{rule.rule_name}</td>
                  <td className="py-2.5 px-3 font-mono text-[#C2002F]">{rule.rule_type}</td>
                  <td className="py-2.5 px-3 font-mono font-bold text-gray-800">
                    {rule.promo_code || <span className="text-gray-400 font-normal">Auto-Tier</span>}
                  </td>
                  <td className="py-2.5 px-3 text-gray-700">{rule.min_items}</td>
                  <td className="py-2.5 px-3 font-semibold text-emerald-700">
                    {Number(rule.discount_percentage) > 0
                      ? `${Number(rule.discount_percentage)}%`
                      : `Rs. ${Number(rule.discount_value_lkr).toLocaleString()}`}
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    <button
                      type="button"
                      disabled={busyRuleId === rule.id}
                      onClick={() => handleToggleRule(rule)}
                      className={`rounded-full px-3 py-1 font-semibold border transition disabled:opacity-50 ${
                        rule.is_active
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                          : 'bg-gray-100 text-gray-600 border-gray-200 hover:bg-gray-200'
                      }`}
                    >
                      {rule.is_active ? 'Active' : 'Paused'}
                    </button>
                  </td>
                </tr>
              ))}
              {promoRules.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-gray-500">
                    No promotion rules configured yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Read-Only Credential Audit Trail */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-semibold text-gray-900 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              Read-Only AI Credential Audit Trail ({auditLogs.length})
            </h3>
            <p className="text-xs text-gray-500 mt-0.5">
              Immutable Neon DB log of every Gemini key creation, rotation, activation, deactivation,
              and diagnostic ping.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onRefresh()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh Logs
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-gray-50 text-gray-500 uppercase tracking-wider">
                <th className="py-2.5 px-3">Timestamp</th>
                <th className="py-2.5 px-3">Action</th>
                <th className="py-2.5 px-3">Key Profile</th>
                <th className="py-2.5 px-3">Admin</th>
                <th className="py-2.5 px-3">Diagnostic Metadata</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {auditLogs.map((log) => (
                <tr key={log.id} className="hover:bg-gray-50/70">
                  <td className="py-2.5 px-3 font-mono text-gray-500 whitespace-nowrap">
                    {new Date(log.timestamp).toLocaleString()}
                  </td>
                  <td className="py-2.5 px-3">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 font-semibold border ${
                        ACTION_BADGE_STYLES[log.action] ||
                        'bg-gray-50 text-gray-700 border-gray-200'
                      }`}
                    >
                      {log.action}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 font-semibold text-gray-900">
                    {log.config_key_name}
                  </td>
                  <td className="py-2.5 px-3 font-mono text-gray-700">
                    {log.performed_by_username}
                  </td>
                  <td className="py-2.5 px-3 font-mono text-[11px] text-gray-500 max-w-md truncate">
                    {JSON.stringify(log.details || {})}
                  </td>
                </tr>
              ))}
              {auditLogs.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-gray-500">
                    No audit events recorded yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
