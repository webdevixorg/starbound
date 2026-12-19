'use client';

import React, { useState } from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  Download,
  RefreshCw,
  TrendingUp,
  Scale,
  Wallet,
  Clock,
} from 'lucide-react';
import {
  buildTrialBalanceCsv,
  FinancialReportsResponse,
  formatLkr,
} from '@/services/apiAccounting';

interface Props {
  reports: FinancialReportsResponse | null;
  loading: boolean;
  onRefresh: (params?: { date_from?: string; date_to?: string }) => Promise<void>;
}

export default function FinancialReportsTab({ reports, loading, onRefresh }: Props) {
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const handleApplyFilter = () => {
    onRefresh({
      date_from: dateFrom || undefined,
      date_to: dateTo || undefined,
    });
  };

  const handleExportCsv = () => {
    if (!reports) return;
    const csv = buildTrialBalanceCsv(
      reports.trial_balance.rows,
      reports.trial_balance.total_debit,
      reports.trial_balance.total_credit,
    );
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `logivis-trial-balance-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!reports) {
    return (
      <div className="p-8 bg-white rounded-2xl border border-gray-100 text-center text-gray-500">
        {loading ? 'Loading LKAS financial statements...' : 'No financial report data available.'}
      </div>
    );
  }

  const { summary, trial_balance, profit_and_loss, balance_sheet } = reports;

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-gray-500">
            <span>Net Profit (P&amp;L)</span>
            <TrendingUp className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-gray-900">
            {formatLkr(profit_and_loss.net_profit)}
          </p>
          <p className="mt-1 text-xs text-gray-500">
            Rev {formatLkr(profit_and_loss.total_revenue)} · Exp {formatLkr(profit_and_loss.total_expenses)}
          </p>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-gray-500">
            <span>Total Assets</span>
            <Scale className="w-4 h-4 text-blue-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-gray-900">
            {formatLkr(balance_sheet.total_assets)}
          </p>
          <p className="mt-1 text-xs flex items-center gap-1 text-emerald-600 font-medium">
            {balance_sheet.equation_balanced ? (
              <>
                <CheckCircle2 className="w-3.5 h-3.5" /> A = L + E Balanced
              </>
            ) : (
              <span className="text-red-600 flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5" /> Check Balance Sheet
              </span>
            )}
          </p>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-gray-500">
            <span>Unsettled COD (1020)</span>
            <Wallet className="w-4 h-4 text-amber-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-gray-900">
            {formatLkr(summary.unsettled_cod_total_lkr)}
          </p>
          <p className="mt-1 text-xs text-gray-500">
            {summary.unsettled_cod_count} parcel(s) awaiting courier remittance
          </p>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-gray-500">
            <span>Approval Queue</span>
            <Clock className="w-4 h-4 text-[#FF003E]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-gray-900">{summary.waiting_approvals_count}</p>
          <p className="mt-1 text-xs text-gray-500">
            {summary.journal_entries_count} posted journals · {summary.failed_workflows_count} failed runs
          </p>
        </div>
      </div>

      {/* Filter & Export Bar */}
      <div className="bg-white rounded-2xl p-4 border border-gray-100 shadow-sm flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">From Date</label>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="px-3 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#FF003E]/30"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">To / As-Of Date</label>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="px-3 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#FF003E]/30"
            />
          </div>
          <button
            onClick={handleApplyFilter}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-gray-900 text-white text-sm font-medium hover:bg-gray-800 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Apply Period
          </button>
        </div>

        <button
          onClick={handleExportCsv}
          className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg border border-gray-200 bg-white text-gray-700 text-sm font-medium hover:bg-gray-50"
        >
          <Download className="w-4 h-4" />
          Export Trial Balance CSV
        </button>
      </div>

      {/* Trial Balance */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
          <div>
            <h3 className="font-semibold text-gray-900">Trial Balance (LKAS Double-Entry)</h3>
            <p className="text-xs text-gray-500">
              Live PostgreSQL aggregation across all posted immutable journal lines
            </p>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold ${
              trial_balance.is_balanced
                ? 'bg-emerald-50 text-emerald-700'
                : 'bg-red-50 text-red-700'
            }`}
          >
            {trial_balance.is_balanced ? (
              <>
                <CheckCircle2 className="w-3.5 h-3.5" /> Balanced
              </>
            ) : (
              <>
                <AlertTriangle className="w-3.5 h-3.5" /> Out of Balance
              </>
            )}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-xs uppercase text-gray-500">
              <tr>
                <th className="px-5 py-3 text-left">Code</th>
                <th className="px-5 py-3 text-left">Account</th>
                <th className="px-5 py-3 text-left">Type</th>
                <th className="px-5 py-3 text-right">Debit (LKR)</th>
                <th className="px-5 py-3 text-right">Credit (LKR)</th>
                <th className="px-5 py-3 text-right">Net Balance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {trial_balance.rows.map((row) => (
                <tr key={row.account_id} className="hover:bg-gray-50/70">
                  <td className="px-5 py-2.5 font-mono font-semibold text-gray-800">{row.code}</td>
                  <td className="px-5 py-2.5 text-gray-900">{row.name}</td>
                  <td className="px-5 py-2.5">
                    <span className="px-2 py-0.5 text-[11px] font-medium rounded-full bg-gray-100 text-gray-700">
                      {row.account_type}
                    </span>
                  </td>
                  <td className="px-5 py-2.5 text-right font-mono text-gray-700">
                    {formatLkr(row.debit)}
                  </td>
                  <td className="px-5 py-2.5 text-right font-mono text-gray-700">
                    {formatLkr(row.credit)}
                  </td>
                  <td className="px-5 py-2.5 text-right font-mono font-semibold text-gray-900">
                    {formatLkr(row.net_balance)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="bg-gray-50 font-semibold border-t border-gray-200">
              <tr>
                <td colSpan={3} className="px-5 py-3 text-gray-900">
                  Total Posted Debits &amp; Credits
                </td>
                <td className="px-5 py-3 text-right font-mono text-gray-900">
                  {formatLkr(trial_balance.total_debit)}
                </td>
                <td className="px-5 py-3 text-right font-mono text-gray-900">
                  {formatLkr(trial_balance.total_credit)}
                </td>
                <td className="px-5 py-3 text-right text-xs text-gray-500">
                  {trial_balance.is_balanced ? 'SUM(Dr) = SUM(Cr)' : 'Mismatch'}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Profit & Loss + Balance Sheet Side-by-Side */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-4">
          <h3 className="font-semibold text-gray-900">Profit &amp; Loss Statement</h3>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700 mb-2">
              Revenue
            </p>
            <div className="space-y-1.5 text-sm">
              {profit_and_loss.revenue_accounts.map((row) => (
                <div key={row.account_id} className="flex justify-between">
                  <span className="text-gray-700">
                    <span className="font-mono text-xs text-gray-400 mr-2">{row.code}</span>
                    {row.name}
                  </span>
                  <span className="font-mono font-medium">{formatLkr(row.net_balance)}</span>
                </div>
              ))}
              <div className="flex justify-between pt-2 border-t border-gray-100 font-semibold">
                <span>Total Revenue</span>
                <span className="font-mono text-emerald-700">
                  {formatLkr(profit_and_loss.total_revenue)}
                </span>
              </div>
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-rose-700 mb-2">
              Cost of Goods Sold &amp; Operating Expenses
            </p>
            <div className="space-y-1.5 text-sm">
              {profit_and_loss.expense_accounts.map((row) => (
                <div key={row.account_id} className="flex justify-between">
                  <span className="text-gray-700">
                    <span className="font-mono text-xs text-gray-400 mr-2">{row.code}</span>
                    {row.name}
                  </span>
                  <span className="font-mono font-medium">{formatLkr(row.net_balance)}</span>
                </div>
              ))}
              <div className="flex justify-between pt-2 border-t border-gray-100 font-semibold">
                <span>Total Expenses</span>
                <span className="font-mono text-rose-700">
                  {formatLkr(profit_and_loss.total_expenses)}
                </span>
              </div>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-gray-900 text-white flex justify-between items-center">
            <span className="font-semibold">Net Profit / (Loss)</span>
            <span className="font-mono text-lg font-bold">
              {formatLkr(profit_and_loss.net_profit)}
            </span>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-4">
          <h3 className="font-semibold text-gray-900">Balance Sheet Snapshot</h3>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-blue-700 mb-2">
              Assets
            </p>
            <div className="space-y-1.5 text-sm">
              {balance_sheet.assets.map((row) => (
                <div key={row.account_id} className="flex justify-between">
                  <span className="text-gray-700">
                    <span className="font-mono text-xs text-gray-400 mr-2">{row.code}</span>
                    {row.name}
                  </span>
                  <span className="font-mono font-medium">{formatLkr(row.net_balance)}</span>
                </div>
              ))}
              <div className="flex justify-between pt-2 border-t border-gray-100 font-semibold">
                <span>Total Assets</span>
                <span className="font-mono text-blue-700">
                  {formatLkr(balance_sheet.total_assets)}
                </span>
              </div>
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-purple-700 mb-2">
              Liabilities &amp; Equity
            </p>
            <div className="space-y-1.5 text-sm">
              {balance_sheet.liabilities.map((row) => (
                <div key={row.account_id} className="flex justify-between">
                  <span className="text-gray-700">
                    <span className="font-mono text-xs text-gray-400 mr-2">{row.code}</span>
                    {row.name}
                  </span>
                  <span className="font-mono font-medium">{formatLkr(row.net_balance)}</span>
                </div>
              ))}
              {balance_sheet.equity.map((row) => (
                <div key={row.account_id} className="flex justify-between">
                  <span className="text-gray-700">
                    <span className="font-mono text-xs text-gray-400 mr-2">{row.code}</span>
                    {row.name}
                  </span>
                  <span className="font-mono font-medium">{formatLkr(row.net_balance)}</span>
                </div>
              ))}
              <div className="flex justify-between">
                <span className="text-gray-700 italic">Current Period Earnings</span>
                <span className="font-mono font-medium">
                  {formatLkr(balance_sheet.current_period_earnings)}
                </span>
              </div>
              <div className="flex justify-between pt-2 border-t border-gray-100 font-semibold">
                <span>Total Liabilities &amp; Equity</span>
                <span className="font-mono text-purple-700">
                  {formatLkr(balance_sheet.total_liabilities_and_equity)}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
