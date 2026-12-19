'use client';

import React, { useState } from 'react';
import { Plus, CheckCircle2, CreditCard, XCircle, Mail, Sparkles, Upload } from 'lucide-react';
import {
  AccountRecord,
  approveVendorBill,
  createVendorBill,
  extractApiError,
  formatLkr,
  markVendorBillPaid,
  parseVendorBillDocument,
  rejectVendorBill,
  VendorBillRecord,
  VendorBillStatus,
} from '@/services/apiAccounting';

interface Props {
  bills: VendorBillRecord[];
  accounts: AccountRecord[];
  onDataChanged: () => Promise<void>;
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}

const BILL_STATUS_STYLE: Record<VendorBillStatus, string> = {
  DRAFT: 'bg-gray-100 text-gray-700',
  WAITING_APPROVAL: 'bg-amber-50 text-amber-800 border border-amber-200',
  APPROVED: 'bg-blue-50 text-blue-700 border border-blue-200',
  PAID: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
  REJECTED: 'bg-red-50 text-red-700 border border-red-200',
};

export default function VendorBillsTab({ bills, accounts, onDataChanged, onNotify }: Props) {
  const [showForm, setShowForm] = useState(false);
  const [billNumber, setBillNumber] = useState('');
  const [vendorName, setVendorName] = useState('');
  const [vendorEmail, setVendorEmail] = useState('');
  const [billDate, setBillDate] = useState(new Date().toISOString().slice(0, 10));
  const [dueDate, setDueDate] = useState('');
  const [totalAmount, setTotalAmount] = useState('');
  const [expenseAccountId, setExpenseAccountId] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [aiFile, setAiFile] = useState<File | null>(null);
  const [aiText, setAiText] = useState('');
  const [scanningAi, setScanningAi] = useState(false);

  const expenseOrAssetAccounts = accounts.filter(
    (a) => a.account_type === 'EXPENSE' || a.account_type === 'ASSET',
  );

  const handleAiScan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiFile && !aiText.trim()) {
      onNotify('Upload a supplier PDF/image or paste invoice text to scan.', 'error');
      return;
    }
    try {
      setScanningAi(true);
      const res = await parseVendorBillDocument({ file: aiFile, text: aiText.trim() });
      onNotify(
        `AI extracted bill ${res.bill.bill_number} (${res.bill.vendor_name} · ${formatLkr(
          res.bill.total_amount,
        )}) and queued it for HITL approval.`,
      );
      setAiFile(null);
      setAiText('');
      await onDataChanged();
    } catch (err) {
      onNotify(extractApiError(err, 'AI bill extraction failed.'), 'error');
    } finally {
      setScanningAi(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      await createVendorBill({
        bill_number: billNumber.trim(),
        vendor_name: vendorName.trim(),
        vendor_email: vendorEmail.trim(),
        bill_date: billDate,
        due_date: dueDate || null,
        total_amount: totalAmount,
        expense_account: expenseAccountId || null,
        notes: notes.trim(),
      });
      onNotify(`Vendor bill ${billNumber.trim()} queued for admin approval.`);
      setBillNumber('');
      setVendorName('');
      setVendorEmail('');
      setTotalAmount('');
      setNotes('');
      setShowForm(false);
      await onDataChanged();
    } catch (err) {
      onNotify(extractApiError(err, 'Could not create vendor bill.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleApprove = async (bill: VendorBillRecord) => {
    try {
      setBusyId(bill.id);
      const updated = await approveVendorBill(bill.id);
      onNotify(
        `Approved ${bill.bill_number} and posted AP journal ${updated.ap_journal_reference} (Credit 2000 Accounts Payable).`,
      );
      await onDataChanged();
    } catch (err) {
      onNotify(extractApiError(err, 'Failed to approve vendor bill.'), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleMarkPaid = async (bill: VendorBillRecord) => {
    try {
      setBusyId(bill.id);
      const updated = await markVendorBillPaid(bill.id);
      onNotify(
        `Marked ${bill.bill_number} PAID and posted bank settlement ${updated.payment_journal_reference} (Credit 1010 Bank).`,
      );
      await onDataChanged();
    } catch (err) {
      onNotify(extractApiError(err, 'Failed to mark vendor bill paid.'), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async (bill: VendorBillRecord) => {
    try {
      setBusyId(bill.id);
      await rejectVendorBill(bill.id);
      onNotify(`Rejected vendor bill ${bill.bill_number}.`);
      await onDataChanged();
    } catch (err) {
      onNotify(extractApiError(err, 'Failed to reject vendor bill.'), 'error');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-semibold text-gray-900">
            Vendor Bills &amp; Human-in-the-Loop AP Queue ({bills.length})
          </h3>
          <p className="text-xs text-gray-500">
            Supplier invoices captured via Zoho Mail inbound webhooks, scanned by Gemini AI, or entered manually require approval before posting to Accounts Payable (2000).
          </p>
        </div>
        <button
          onClick={() => setShowForm((v) => !v)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-[#FF003E] to-orange-500 text-white text-xs font-semibold shadow-sm hover:opacity-95"
        >
          <Plus className="w-3.5 h-3.5" />
          Add Manual Bill
        </button>
      </div>

      {/* Gemini AI Supplier Invoice Scanner */}
      <form
        onSubmit={handleAiScan}
        className="p-4 rounded-xl bg-gradient-to-r from-indigo-50/80 to-rose-50/50 border border-indigo-100 space-y-2.5"
      >
        <div className="flex items-center gap-2 text-xs font-semibold text-indigo-900">
          <Sparkles className="w-4 h-4 text-[#FF003E]" />
          Gemini AI Supplier PDF / Image Bill Extractor (Queues at WAITING_APPROVAL)
        </div>
        <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center">
          <label className="md:col-span-4 flex items-center gap-2 px-3 py-2 text-xs bg-white border border-gray-200 rounded-lg cursor-pointer hover:bg-gray-50">
            <Upload className="w-4 h-4 text-gray-500 shrink-0" />
            <span className="truncate text-gray-700">
              {aiFile ? aiFile.name : 'Upload PDF / JPG / PNG Invoice'}
            </span>
            <input
              type="file"
              accept=".pdf,image/*"
              onChange={(e) => setAiFile(e.target.files?.[0] || null)}
              className="hidden"
            />
          </label>
          <input
            placeholder="Or paste raw supplier email / invoice text..."
            value={aiText}
            onChange={(e) => setAiText(e.target.value)}
            className="md:col-span-5 px-3 py-2 text-xs bg-white border border-gray-200 rounded-lg"
          />
          <button
            type="submit"
            disabled={scanningAi}
            className="md:col-span-3 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-gray-900 text-white text-xs font-semibold hover:bg-gray-800 disabled:opacity-50"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {scanningAi ? 'Extracting...' : 'Scan & Queue Bill'}
          </button>
        </div>
      </form>

      {showForm && (
        <form
          onSubmit={handleCreate}
          className="p-4 rounded-xl bg-slate-50 border border-gray-200 grid grid-cols-1 md:grid-cols-3 gap-3"
        >
          <input
            required
            placeholder="Bill / Invoice # (e.g. SUP-2026-019)"
            value={billNumber}
            onChange={(e) => setBillNumber(e.target.value)}
            className="px-3 py-2 text-sm bg-white border border-gray-200 rounded-lg font-mono"
          />
          <input
            required
            placeholder="Supplier / Vendor Name"
            value={vendorName}
            onChange={(e) => setVendorName(e.target.value)}
            className="px-3 py-2 text-sm bg-white border border-gray-200 rounded-lg"
          />
          <input
            type="email"
            placeholder="Vendor Email (optional)"
            value={vendorEmail}
            onChange={(e) => setVendorEmail(e.target.value)}
            className="px-3 py-2 text-sm bg-white border border-gray-200 rounded-lg"
          />
          <input
            required
            type="number"
            step="0.01"
            min="0.01"
            placeholder="Total Amount (LKR)"
            value={totalAmount}
            onChange={(e) => setTotalAmount(e.target.value)}
            className="px-3 py-2 text-sm bg-white border border-gray-200 rounded-lg font-mono"
          />
          <input
            required
            type="date"
            value={billDate}
            onChange={(e) => setBillDate(e.target.value)}
            className="px-3 py-2 text-sm bg-white border border-gray-200 rounded-lg"
          />
          <input
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            className="px-3 py-2 text-sm bg-white border border-gray-200 rounded-lg"
            title="Due Date"
          />
          <select
            value={expenseAccountId}
            onChange={(e) => setExpenseAccountId(e.target.value)}
            className="px-3 py-2 text-sm bg-white border border-gray-200 rounded-lg"
          >
            <option value="">Default Expense (5200 Operating Expenses)</option>
            {expenseOrAssetAccounts.map((acc) => (
              <option key={acc.id} value={acc.id}>
                {acc.code} — {acc.name}
              </option>
            ))}
          </select>
          <input
            placeholder="Notes / PO reference"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="px-3 py-2 text-sm bg-white border border-gray-200 rounded-lg"
          />
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 rounded-lg bg-gray-900 text-white text-sm font-semibold hover:bg-gray-800 disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Queue For Approval'}
          </button>
        </form>
      )}

      {bills.length === 0 ? (
        <div className="p-8 text-center text-sm text-gray-500 border border-dashed border-gray-200 rounded-xl">
          No vendor bills in queue. Incoming supplier bills from Zoho Mail webhooks will appear here automatically.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-xs uppercase text-gray-500">
              <tr>
                <th className="px-4 py-3 text-left">Bill # / Vendor</th>
                <th className="px-4 py-3 text-left">Dates</th>
                <th className="px-4 py-3 text-left">Debit Account</th>
                <th className="px-4 py-3 text-right">Amount</th>
                <th className="px-4 py-3 text-left">Status &amp; Journals</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {bills.map((bill) => (
                <tr key={bill.id} className="hover:bg-gray-50/70">
                  <td className="px-4 py-3">
                    <div className="font-mono text-xs font-bold text-gray-900">
                      {bill.bill_number}
                    </div>
                    <div className="font-medium text-gray-800">{bill.vendor_name}</div>
                    {bill.source_email_message_id && (
                      <div className="inline-flex items-center gap-1 text-[11px] text-indigo-600 mt-0.5">
                        <Mail className="w-3 h-3" /> Zoho Msg {bill.source_email_message_id.slice(-10)}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs text-gray-600">
                    <div>Bill: {bill.bill_date}</div>
                    {bill.due_date && <div>Due: {bill.due_date}</div>}
                  </td>
                  <td className="px-4 py-3 text-xs text-gray-700">
                    {bill.expense_account_code
                      ? `${bill.expense_account_code} - ${bill.expense_account_name}`
                      : '5200 - Operating Expenses'}
                  </td>
                  <td className="px-4 py-3 text-right font-mono font-semibold text-gray-900">
                    {formatLkr(bill.total_amount)}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                        BILL_STATUS_STYLE[bill.status]
                      }`}
                    >
                      {bill.status.replace('_', ' ')}
                    </span>
                    <div className="mt-1 space-y-0.5 text-[11px] font-mono text-gray-500">
                      {bill.ap_journal_reference && <div>AP: {bill.ap_journal_reference}</div>}
                      {bill.payment_journal_reference && (
                        <div>PAY: {bill.payment_journal_reference}</div>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex flex-wrap justify-end gap-1.5">
                      {(bill.status === 'DRAFT' || bill.status === 'WAITING_APPROVAL') && (
                        <>
                          <button
                            onClick={() => handleApprove(bill)}
                            disabled={busyId === bill.id}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-50"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Approve → AP
                          </button>
                          <button
                            onClick={() => handleReject(bill)}
                            disabled={busyId === bill.id}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-200 text-red-700 text-xs font-semibold hover:bg-red-50 disabled:opacity-50"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            Reject
                          </button>
                        </>
                      )}
                      {bill.status === 'APPROVED' && (
                        <button
                          onClick={() => handleMarkPaid(bill)}
                          disabled={busyId === bill.id}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-gray-900 text-white text-xs font-semibold hover:bg-gray-800 disabled:opacity-50"
                        >
                          <CreditCard className="w-3.5 h-3.5" />
                          Mark Paid (Bank)
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
