'use client';

import React, { useState } from 'react';
import {
  FileText,
  Download,
  RotateCcw,
  CheckCircle2,
  XCircle,
  ShieldAlert,
} from 'lucide-react';
import {
  approveRefundRequest,
  downloadTaxInvoicePdf,
  extractApiError,
  formatLkr,
  generateTaxInvoice,
  RefundRequestRecord,
  rejectRefundRequest,
  requestOrderRefund,
  TaxInvoiceRecord,
} from '@/services/apiAccounting';

interface Props {
  invoices: TaxInvoiceRecord[];
  refunds: RefundRequestRecord[];
  onDataChanged: () => Promise<void>;
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}

export default function InvoicesAndRefundsTab({
  invoices,
  refunds,
  onDataChanged,
  onNotify,
}: Props) {
  const [invOrderId, setInvOrderId] = useState('');
  const [generatingInv, setGeneratingInv] = useState(false);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const [refundOrderId, setRefundOrderId] = useState('');
  const [refundAmount, setRefundAmount] = useState('');
  const [refundReason, setRefundReason] = useState('');
  const [submittingRefund, setSubmittingRefund] = useState(false);
  const [busyRefundId, setBusyRefundId] = useState<string | null>(null);

  const handleGenerateInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    const oid = Number(invOrderId.trim());
    if (!Number.isInteger(oid) || oid <= 0) {
      onNotify('Enter a valid Order ID.', 'error');
      return;
    }
    try {
      setGeneratingInv(true);
      const inv = await generateTaxInvoice(oid);
      onNotify(`Generated LKAS Tax Invoice ${inv.invoice_number} for Order #${oid}.`);
      setInvOrderId('');
      await onDataChanged();
    } catch (err) {
      onNotify(extractApiError(err, 'Failed to generate PDF tax invoice.'), 'error');
    } finally {
      setGeneratingInv(false);
    }
  };

  const handleDownloadPdf = async (inv: TaxInvoiceRecord) => {
    try {
      setDownloadingId(inv.id);
      await downloadTaxInvoicePdf(inv.id, inv.invoice_number);
    } catch (err) {
      onNotify(extractApiError(err, 'Failed to download invoice PDF.'), 'error');
    } finally {
      setDownloadingId(null);
    }
  };

  const handleCreateRefund = async (e: React.FormEvent) => {
    e.preventDefault();
    const oid = Number(refundOrderId.trim());
    if (!Number.isInteger(oid) || oid <= 0) {
      onNotify('Enter a valid Order ID for the refund.', 'error');
      return;
    }
    try {
      setSubmittingRefund(true);
      const rfd = await requestOrderRefund({
        order_id: oid,
        amount_lkr: refundAmount.trim() || undefined,
        reason: refundReason.trim() || 'Customer cancellation / return',
      });
      onNotify(
        rfd.status === 'PROCESSED'
          ? `Refund ${rfd.refund_number} (<= Rs. 10,000) auto-approved & ledger reversed (${rfd.reversal_journal_reference}).`
          : `Refund ${rfd.refund_number} (> Rs. 10,000) paused at WAITING_APPROVAL for HITL sign-off.`,
      );
      setRefundOrderId('');
      setRefundAmount('');
      setRefundReason('');
      await onDataChanged();
    } catch (err) {
      onNotify(extractApiError(err, 'Could not submit refund request.'), 'error');
    } finally {
      setSubmittingRefund(false);
    }
  };

  const handleApproveRefund = async (rfd: RefundRequestRecord) => {
    try {
      setBusyRefundId(rfd.id);
      const updated = await approveRefundRequest(rfd.id);
      onNotify(
        `Approved refund ${updated.refund_number} & posted balanced reversal ${updated.reversal_journal_reference}.`,
      );
      await onDataChanged();
    } catch (err) {
      onNotify(extractApiError(err, 'Failed to approve refund.'), 'error');
    } finally {
      setBusyRefundId(null);
    }
  };

  const handleRejectRefund = async (rfd: RefundRequestRecord) => {
    const reason = window.prompt('Rejection reason (optional):', '') ?? '';
    try {
      setBusyRefundId(rfd.id);
      await rejectRefundRequest(rfd.id, reason);
      onNotify(`Rejected refund request ${rfd.refund_number}.`);
      await onDataChanged();
    } catch (err) {
      onNotify(extractApiError(err, 'Failed to reject refund.'), 'error');
    } finally {
      setBusyRefundId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Branded PDF Tax Invoices */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-semibold text-gray-900 flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#FF003E]" />
              Branded LKAS PDF Tax Invoices ({invoices.length})
            </h3>
            <p className="text-xs text-gray-500">
              Auto-generated during Order Fulfillment and downloadable as branded Logivis Automotive PDFs.
            </p>
          </div>
          <form onSubmit={handleGenerateInvoice} className="flex gap-2">
            <input
              type="number"
              min="1"
              placeholder="Order ID"
              value={invOrderId}
              onChange={(e) => setInvOrderId(e.target.value)}
              className="w-32 px-3 py-1.5 text-sm border border-gray-200 rounded-xl"
            />
            <button
              type="submit"
              disabled={generatingInv}
              className="px-3.5 py-1.5 rounded-xl bg-gray-900 text-white text-xs font-semibold hover:bg-gray-800 disabled:opacity-50"
            >
              {generatingInv ? 'Generating...' : 'Generate PDF'}
            </button>
          </form>
        </div>

        {invoices.length === 0 ? (
          <div className="p-6 text-center text-xs text-gray-500 border border-dashed border-gray-200 rounded-xl">
            No tax invoices generated yet. Run an Order Fulfillment workflow or generate one by Order ID above.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                <tr>
                  <th className="px-4 py-2.5 text-left">Invoice # / Order</th>
                  <th className="px-4 py-2.5 text-left">Customer</th>
                  <th className="px-4 py-2.5 text-left">Issue Date</th>
                  <th className="px-4 py-2.5 text-right">Total (LKR)</th>
                  <th className="px-4 py-2.5 text-left">Status</th>
                  <th className="px-4 py-2.5 text-right">PDF</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {invoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-gray-50/70">
                    <td className="px-4 py-2.5">
                      <div className="font-mono text-xs font-bold text-gray-900">
                        {inv.invoice_number}
                      </div>
                      <div className="text-xs text-gray-500">
                        Order #{inv.order} {inv.journal_reference && `· ${inv.journal_reference}`}
                      </div>
                    </td>
                    <td className="px-4 py-2.5 text-xs">
                      <div className="font-medium text-gray-900">{inv.customer_name}</div>
                      <div className="text-gray-500">{inv.customer_email || inv.customer_phone}</div>
                    </td>
                    <td className="px-4 py-2.5 text-xs text-gray-600">{inv.issue_date}</td>
                    <td className="px-4 py-2.5 text-right font-mono font-semibold text-gray-900">
                      {formatLkr(inv.total_lkr)}
                    </td>
                    <td className="px-4 py-2.5">
                      <span className="px-2 py-0.5 text-[11px] font-semibold rounded-full bg-slate-100 text-slate-700">
                        {inv.payment_status.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <button
                        onClick={() => handleDownloadPdf(inv)}
                        disabled={downloadingId === inv.id}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-100 disabled:opacity-50"
                      >
                        <Download className="w-3.5 h-3.5" />
                        {downloadingId === inv.id ? 'Downloading...' : 'PDF'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Refund & Order Cancellation HITL Queue */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-4">
        <div>
          <h3 className="font-semibold text-gray-900 flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-amber-600" />
            Order Refund &amp; Reversal HITL Gate ({refunds.length})
          </h3>
          <p className="text-xs text-gray-500">
            Refunds ≤ Rs. 10,000 auto-reverse into <span className="font-mono">4100 Sales Returns</span>; refunds &gt; Rs. 10,000 pause at{' '}
            <span className="font-mono">WAITING_APPROVAL</span> for human sign-off.
          </p>
        </div>

        <form
          onSubmit={handleCreateRefund}
          className="p-3.5 rounded-xl bg-slate-50 border border-gray-200 grid grid-cols-1 md:grid-cols-4 gap-2.5"
        >
          <input
            required
            type="number"
            min="1"
            placeholder="Order ID"
            value={refundOrderId}
            onChange={(e) => setRefundOrderId(e.target.value)}
            className="px-3 py-2 text-sm bg-white border border-gray-200 rounded-lg"
          />
          <input
            type="number"
            step="0.01"
            min="0.01"
            placeholder="Amount LKR (blank = full order)"
            value={refundAmount}
            onChange={(e) => setRefundAmount(e.target.value)}
            className="px-3 py-2 text-sm bg-white border border-gray-200 rounded-lg font-mono"
          />
          <input
            placeholder="Reason (e.g. Wrong fitment / Returned)"
            value={refundReason}
            onChange={(e) => setRefundReason(e.target.value)}
            className="px-3 py-2 text-sm bg-white border border-gray-200 rounded-lg"
          />
          <button
            type="submit"
            disabled={submittingRefund}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#FF003E] text-white text-xs font-semibold hover:bg-[#d90035] disabled:opacity-50"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            {submittingRefund ? 'Submitting...' : 'Submit Refund'}
          </button>
        </form>

        {refunds.length === 0 ? (
          <div className="p-6 text-center text-xs text-gray-500 border border-dashed border-gray-200 rounded-xl">
            No refund requests logged yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                <tr>
                  <th className="px-4 py-2.5 text-left">Refund # / Order</th>
                  <th className="px-4 py-2.5 text-left">Reason</th>
                  <th className="px-4 py-2.5 text-right">Amount</th>
                  <th className="px-4 py-2.5 text-left">Policy &amp; Status</th>
                  <th className="px-4 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {refunds.map((rfd) => (
                  <tr key={rfd.id}>
                    <td className="px-4 py-2.5">
                      <div className="font-mono text-xs font-bold text-gray-900">
                        {rfd.refund_number}
                      </div>
                      <div className="text-xs text-gray-500">Order #{rfd.order}</div>
                    </td>
                    <td className="px-4 py-2.5 text-xs text-gray-700 max-w-xs">{rfd.reason}</td>
                    <td className="px-4 py-2.5 text-right font-mono font-semibold text-gray-900">
                      {formatLkr(rfd.amount_lkr)}
                    </td>
                    <td className="px-4 py-2.5 text-xs">
                      <span
                        className={`px-2 py-0.5 rounded-full font-semibold ${
                          rfd.status === 'PROCESSED'
                            ? 'bg-emerald-50 text-emerald-700'
                            : rfd.status === 'WAITING_APPROVAL'
                            ? 'bg-amber-50 text-amber-800'
                            : 'bg-red-50 text-red-700'
                        }`}
                      >
                        {rfd.status.replace('_', ' ')}
                      </span>
                      <div className="text-[11px] text-gray-500 mt-0.5">
                        {rfd.is_auto_approved ? 'Auto-approved' : 'HITL Gate'}
                        {rfd.reversal_journal_reference && ` · ${rfd.reversal_journal_reference}`}
                      </div>
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      {rfd.status === 'WAITING_APPROVAL' && (
                        <div className="inline-flex gap-1.5">
                          <button
                            onClick={() => handleApproveRefund(rfd)}
                            disabled={busyRefundId === rfd.id}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-50"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                          </button>
                          <button
                            onClick={() => handleRejectRefund(rfd)}
                            disabled={busyRefundId === rfd.id}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-red-200 text-red-700 text-xs font-semibold hover:bg-red-50 disabled:opacity-50"
                          >
                            <XCircle className="w-3.5 h-3.5" /> Reject
                          </button>
                        </div>
                      )}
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
