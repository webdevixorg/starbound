'use client';

import React, { useState } from 'react';
import {
  Plus,
  RotateCcw,
  ShieldCheck,
  Database,
  Trash2,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import {
  AccountRecord,
  AccountType,
  createAccount,
  createJournalEntry,
  extractApiError,
  formatLkr,
  JournalEntryRecord,
  JournalLineDraft,
  reverseJournalEntry,
  seedDefaultAccounts,
  validateBalancedJournalLines,
} from '@/services/apiAccounting';

interface Props {
  accounts: AccountRecord[];
  journals: JournalEntryRecord[];
  onDataChanged: () => Promise<void>;
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}

const ACCOUNT_TYPES: AccountType[] = ['ASSET', 'LIABILITY', 'EQUITY', 'REVENUE', 'EXPENSE'];

export default function LedgerAndAccountsTab({
  accounts,
  journals,
  onDataChanged,
  onNotify,
}: Props) {
  const [seeding, setSeeding] = useState(false);
  const [showNewAccount, setShowNewAccount] = useState(false);
  const [accCode, setAccCode] = useState('');
  const [accName, setAccName] = useState('');
  const [accType, setAccType] = useState<AccountType>('EXPENSE');
  const [accDesc, setAccDesc] = useState('');
  const [savingAcc, setSavingAcc] = useState(false);

  const [showNewJournal, setShowNewJournal] = useState(false);
  const [jRef, setJRef] = useState(`MAN-${Date.now().toString().slice(-6)}`);
  const [jDate, setJDate] = useState(new Date().toISOString().slice(0, 10));
  const [jDesc, setJDesc] = useState('');
  const [jLines, setJLines] = useState<JournalLineDraft[]>([
    { account_code: '1010', debit: '', credit: '', memo: '' },
    { account_code: '4000', debit: '', credit: '', memo: '' },
  ]);
  const [postingJournal, setPostingJournal] = useState(false);
  const [reversingId, setReversingId] = useState<string | null>(null);

  const validation = validateBalancedJournalLines(jLines);

  const handleSeed = async () => {
    try {
      setSeeding(true);
      const res = await seedDefaultAccounts();
      onNotify(
        `LKAS Chart of Accounts verified (${res.created_count} new, ${res.total_accounts} total).`,
      );
      await onDataChanged();
    } catch (err) {
      onNotify(extractApiError(err, 'Failed to seed Chart of Accounts.'), 'error');
    } finally {
      setSeeding(false);
    }
  };

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSavingAcc(true);
      await createAccount({
        code: accCode.trim(),
        name: accName.trim(),
        account_type: accType,
        description: accDesc.trim(),
      });
      onNotify(`Account ${accCode.trim()} - ${accName.trim()} created.`);
      setAccCode('');
      setAccName('');
      setAccDesc('');
      setShowNewAccount(false);
      await onDataChanged();
    } catch (err) {
      onNotify(extractApiError(err, 'Could not create account.'), 'error');
    } finally {
      setSavingAcc(false);
    }
  };

  const handlePostJournal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validation.isBalanced) {
      onNotify(validation.error || 'Journal entry must balance.', 'error');
      return;
    }
    try {
      setPostingJournal(true);
      const res = await createJournalEntry({
        reference: jRef.trim(),
        date: jDate,
        description: jDesc.trim(),
        source_model: 'Manual',
        lines: jLines.map((l) => ({
          account_code: l.account_code,
          debit: l.debit ? String(l.debit) : '0.00',
          credit: l.credit ? String(l.credit) : '0.00',
          memo: l.memo || '',
        })),
      });
      onNotify(
        res.created
          ? `Posted balanced immutable journal ${res.entry.reference}.`
          : `Idempotent match: ${res.entry.reference} was already posted.`,
      );
      setJRef(`MAN-${Date.now().toString().slice(-6)}`);
      setJDesc('');
      setJLines([
        { account_code: '1010', debit: '', credit: '', memo: '' },
        { account_code: '4000', debit: '', credit: '', memo: '' },
      ]);
      setShowNewJournal(false);
      await onDataChanged();
    } catch (err) {
      onNotify(extractApiError(err, 'Failed to post journal entry.'), 'error');
    } finally {
      setPostingJournal(false);
    }
  };

  const handleReverse = async (entry: JournalEntryRecord) => {
    const reason = window.prompt(
      `Post an immutable reversing journal entry for ${entry.reference}?\nEnter reason (optional):`,
      'Correction / Refund',
    );
    if (reason === null) return;
    try {
      setReversingId(entry.id);
      const rev = await reverseJournalEntry(entry.id, reason);
      onNotify(`Posted reversing entry ${rev.reference} with swapped debits & credits.`);
      await onDataChanged();
    } catch (err) {
      onNotify(extractApiError(err, 'Failed to reverse journal entry.'), 'error');
    } finally {
      setReversingId(null);
    }
  };

  const updateLine = (idx: number, patch: Partial<JournalLineDraft>) => {
    setJLines((prev) => prev.map((line, i) => (i === idx ? { ...line, ...patch } : line)));
  };

  return (
    <div className="space-y-6">
      {/* Chart of Accounts Section */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-semibold text-gray-900">Chart of Accounts (LKAS)</h3>
            <p className="text-xs text-gray-500">
              Standard Sri Lanka Accounting Standards account categories ({accounts.length} active)
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={handleSeed}
              disabled={seeding}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
            >
              <Database className="w-3.5 h-3.5" />
              {seeding ? 'Seeding...' : 'Seed LKAS Baseline'}
            </button>
            <button
              onClick={() => setShowNewAccount((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gray-900 text-white text-xs font-semibold hover:bg-gray-800"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Account
            </button>
          </div>
        </div>

        {showNewAccount && (
          <form
            onSubmit={handleCreateAccount}
            className="p-4 rounded-xl bg-slate-50 border border-gray-200 grid grid-cols-1 md:grid-cols-4 gap-3"
          >
            <input
              required
              placeholder="Code (e.g. 5300)"
              value={accCode}
              onChange={(e) => setAccCode(e.target.value)}
              className="px-3 py-2 text-sm bg-white border border-gray-200 rounded-lg"
            />
            <input
              required
              placeholder="Account Name"
              value={accName}
              onChange={(e) => setAccName(e.target.value)}
              className="px-3 py-2 text-sm bg-white border border-gray-200 rounded-lg"
            />
            <select
              value={accType}
              onChange={(e) => setAccType(e.target.value as AccountType)}
              className="px-3 py-2 text-sm bg-white border border-gray-200 rounded-lg"
            >
              {ACCOUNT_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
            <div className="flex gap-2">
              <input
                placeholder="Description (optional)"
                value={accDesc}
                onChange={(e) => setAccDesc(e.target.value)}
                className="flex-1 px-3 py-2 text-sm bg-white border border-gray-200 rounded-lg"
              />
              <button
                type="submit"
                disabled={savingAcc}
                className="px-4 py-2 rounded-lg bg-[#FF003E] text-white text-sm font-semibold hover:bg-[#d90035] disabled:opacity-50"
              >
                Save
              </button>
            </div>
          </form>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {accounts.map((acc) => (
            <div
              key={acc.id}
              className="p-3.5 rounded-xl border border-gray-100 bg-gray-50/60 flex items-start justify-between gap-2"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-gray-900 text-white">
                    {acc.code}
                  </span>
                  <span className="text-sm font-semibold text-gray-900">{acc.name}</span>
                </div>
                {acc.description && (
                  <p className="mt-1 text-xs text-gray-500 line-clamp-2">{acc.description}</p>
                )}
              </div>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white border border-gray-200 text-gray-600 shrink-0">
                {acc.account_type}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Immutable Journal Ledger Section */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-semibold text-gray-900 flex items-center gap-2">
              Immutable General Ledger Journals
              <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700">
                <ShieldCheck className="w-3 h-3" /> Append-Only Audit Lock
              </span>
            </h3>
            <p className="text-xs text-gray-500">
              Posted entries cannot be edited or deleted; use Reverse Entry to post swapped debits/credits.
            </p>
          </div>
          <button
            onClick={() => setShowNewJournal((v) => !v)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-[#FF003E] to-orange-500 text-white text-xs font-semibold shadow-sm hover:opacity-95"
          >
            <Plus className="w-3.5 h-3.5" />
            Post Balanced Journal
          </button>
        </div>

        {showNewJournal && (
          <form
            onSubmit={handlePostJournal}
            className="p-4 rounded-xl bg-slate-50 border border-gray-200 space-y-4"
          >
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  Idempotency Reference *
                </label>
                <input
                  required
                  value={jRef}
                  onChange={(e) => setJRef(e.target.value)}
                  placeholder="e.g. MAN-2026-001"
                  className="w-full px-3 py-2 text-sm bg-white border border-gray-200 rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Date *</label>
                <input
                  required
                  type="date"
                  value={jDate}
                  onChange={(e) => setJDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-gray-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Description *</label>
                <input
                  required
                  value={jDesc}
                  onChange={(e) => setJDesc(e.target.value)}
                  placeholder="e.g. Opening capital injection"
                  className="w-full px-3 py-2 text-sm bg-white border border-gray-200 rounded-lg"
                />
              </div>
            </div>

            <div className="space-y-2">
              {jLines.map((line, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                  <select
                    value={line.account_code}
                    onChange={(e) => updateLine(idx, { account_code: e.target.value })}
                    className="col-span-4 px-2.5 py-2 text-sm bg-white border border-gray-200 rounded-lg"
                  >
                    <option value="">Select Account</option>
                    {accounts.map((a) => (
                      <option key={a.id} value={a.code}>
                        {a.code} — {a.name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="Debit LKR"
                    value={line.debit}
                    onChange={(e) =>
                      updateLine(idx, {
                        debit: e.target.value,
                        credit: e.target.value ? '' : line.credit,
                      })
                    }
                    className="col-span-2 px-2.5 py-2 text-sm bg-white border border-gray-200 rounded-lg font-mono"
                  />
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="Credit LKR"
                    value={line.credit}
                    onChange={(e) =>
                      updateLine(idx, {
                        credit: e.target.value,
                        debit: e.target.value ? '' : line.debit,
                      })
                    }
                    className="col-span-2 px-2.5 py-2 text-sm bg-white border border-gray-200 rounded-lg font-mono"
                  />
                  <input
                    placeholder="Line memo"
                    value={line.memo || ''}
                    onChange={(e) => updateLine(idx, { memo: e.target.value })}
                    className="col-span-3 px-2.5 py-2 text-sm bg-white border border-gray-200 rounded-lg"
                  />
                  <button
                    type="button"
                    onClick={() => setJLines((prev) => prev.filter((_, i) => i !== idx))}
                    disabled={jLines.length <= 2}
                    className="col-span-1 p-2 text-gray-400 hover:text-red-600 disabled:opacity-30"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-gray-200">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() =>
                    setJLines((prev) => [
                      ...prev,
                      { account_code: '', debit: '', credit: '', memo: '' },
                    ])
                  }
                  className="text-xs font-semibold text-gray-700 hover:text-gray-900"
                >
                  + Add Line
                </button>
                <span
                  className={`inline-flex items-center gap-1 text-xs font-semibold ${
                    validation.isBalanced ? 'text-emerald-700' : 'text-amber-700'
                  }`}
                >
                  {validation.isBalanced ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" /> Balanced: Dr {formatLkr(validation.totalDebit)} = Cr{' '}
                      {formatLkr(validation.totalCredit)}
                    </>
                  ) : (
                    <>
                      <AlertCircle className="w-3.5 h-3.5" /> {validation.error}
                    </>
                  )}
                </span>
              </div>

              <button
                type="submit"
                disabled={!validation.isBalanced || postingJournal}
                className="px-4 py-2 rounded-lg bg-[#FF003E] text-white text-sm font-semibold hover:bg-[#d90035] disabled:opacity-50"
              >
                {postingJournal ? 'Posting...' : 'Commit Immutable Journal'}
              </button>
            </div>
          </form>
        )}

        {journals.length === 0 ? (
          <div className="p-8 text-center text-sm text-gray-500 border border-dashed border-gray-200 rounded-xl">
            No journal entries posted yet. Confirm an order, approve a vendor bill, or post a manual balanced journal above.
          </div>
        ) : (
          <div className="space-y-3">
            {journals.map((entry) => (
              <div
                key={entry.id}
                className="rounded-xl border border-gray-200 overflow-hidden bg-white"
              >
                <div className="px-4 py-3 bg-gray-50/80 flex flex-wrap items-center justify-between gap-2 border-b border-gray-100">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-gray-900 bg-white px-2 py-0.5 rounded border border-gray-200">
                      {entry.reference}
                    </span>
                    <span className="text-xs text-gray-500">{entry.date}</span>
                    <span className="text-xs px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 font-medium">
                      {entry.source_model}
                    </span>
                    <span className="text-sm font-medium text-gray-900">{entry.description}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    {entry.reversed_by_reference ? (
                      <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-amber-50 text-amber-700">
                        Reversed by {entry.reversed_by_reference}
                      </span>
                    ) : (
                      <button
                        onClick={() => handleReverse(entry)}
                        disabled={reversingId === entry.id}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-gray-200 text-xs font-medium text-gray-700 hover:bg-gray-100 disabled:opacity-50"
                      >
                        <RotateCcw className="w-3 h-3" />
                        {reversingId === entry.id ? 'Reversing...' : 'Reverse'}
                      </button>
                    )}
                  </div>
                </div>
                <div className="divide-y divide-gray-100 text-xs">
                  {entry.lines.map((line) => (
                    <div
                      key={line.id}
                      className="px-4 py-2 grid grid-cols-12 items-center gap-2"
                    >
                      <div className="col-span-5 font-medium text-gray-800">
                        <span className="font-mono text-gray-500 mr-2">{line.account_code}</span>
                        {line.account_name}
                      </div>
                      <div className="col-span-3 text-gray-500 truncate">{line.memo}</div>
                      <div className="col-span-2 text-right font-mono text-gray-900">
                        {Number(line.debit) > 0 ? `Dr ${formatLkr(line.debit)}` : '—'}
                      </div>
                      <div className="col-span-2 text-right font-mono text-gray-900">
                        {Number(line.credit) > 0 ? `Cr ${formatLkr(line.credit)}` : '—'}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
