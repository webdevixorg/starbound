'use client';

import React, { useState } from 'react';
import { Truck, CheckCircle2, Banknote, FileSpreadsheet, AlertTriangle } from 'lucide-react';
import {
  buildSampleCodCsv,
  CodCsvReconcileResponse,
  CourierShipmentRecord,
  CourierShipmentStatus,
  extractApiError,
  formatLkr,
  reconcileCodCsvStatement,
  settleShipmentCod,
  updateShipmentStatus,
} from '@/services/apiAccounting';

interface Props {
  shipments: CourierShipmentRecord[];
  onDataChanged: () => Promise<void>;
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}

const STATUS_OPTIONS: CourierShipmentStatus[] = [
  'BOOKED',
  'PICKED_UP',
  'IN_TRANSIT',
  'DELIVERED',
  'RETURNED',
  'CANCELLED',
];

export default function CourierCodTab({ shipments, onDataChanged, onNotify }: Props) {
  const [filterMode, setFilterMode] = useState<'ALL' | 'COD' | 'UNSETTLED'>('ALL');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [showCsvPanel, setShowCsvPanel] = useState(false);
  const [csvText, setCsvText] = useState(buildSampleCodCsv());
  const [reconcilingCsv, setReconcilingCsv] = useState(false);
  const [csvResult, setCsvResult] = useState<CodCsvReconcileResponse | null>(null);

  const visible = shipments.filter((s) => {
    if (filterMode === 'COD') return s.is_cod;
    if (filterMode === 'UNSETTLED') return s.is_cod && !s.cod_settled && s.status !== 'CANCELLED';
    return true;
  });

  const handleBatchCsvReconcile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setReconcilingCsv(true);
      const res = await reconcileCodCsvStatement(csvText);
      setCsvResult(res);
      onNotify(
        `Batch COD CSV: ${res.auto_settled_count} exact match(es) auto-settled, ${res.discrepancies_count} discrepancy row(s) flagged for HITL.`,
        res.discrepancies_count > 0 ? 'error' : 'success',
      );
      await onDataChanged();
    } catch (err) {
      onNotify(extractApiError(err, 'Failed to reconcile COD CSV statement.'), 'error');
    } finally {
      setReconcilingCsv(false);
    }
  };

  const handleSettleCod = async (shipment: CourierShipmentRecord) => {
    const feeInput = window.prompt(
      `Reconcile COD remittance for ${shipment.tracking_id} (Order #${shipment.order})\n` +
        `COD Amount: ${formatLkr(shipment.cod_amount)}\n` +
        `Confirm Courier Delivery Fee (LKR) to expense into 5100:`,
      shipment.courier_fee_lkr || '550.00',
    );
    if (feeInput === null) return;
    try {
      setBusyId(shipment.id);
      const res = await settleShipmentCod(shipment.id, feeInput.trim());
      onNotify(
        `Reconciled COD ${shipment.tracking_id} → Journal ${res.journal_reference} cleared 1020 into 1010 Operating Bank.`,
      );
      await onDataChanged();
    } catch (err) {
      onNotify(extractApiError(err, 'Failed to settle COD remittance.'), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleStatusChange = async (
    shipment: CourierShipmentRecord,
    newStatus: CourierShipmentStatus,
  ) => {
    try {
      setBusyId(shipment.id);
      await updateShipmentStatus(shipment.id, newStatus);
      onNotify(
        `Updated ${shipment.tracking_id} to ${newStatus}${
          newStatus === 'DELIVERED' ? ' & triggered post-delivery lifecycle workflow.' : '.'
        }`,
      );
      await onDataChanged();
    } catch (err) {
      onNotify(extractApiError(err, 'Failed to update courier status.'), 'error');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-semibold text-gray-900 flex items-center gap-2">
            <Truck className="w-4 h-4 text-[#FF003E]" />
            Courier Waybills &amp; 1020 COD Clearing Reconciliation
          </h3>
          <p className="text-xs text-gray-500">
            COD parcels debit <span className="font-mono">1020 Courier COD Receivable</span> on dispatch and clear into{' '}
            <span className="font-mono">1010 Operating Bank</span> (net of <span className="font-mono">5100 Courier Fees</span>) upon settlement.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setShowCsvPanel((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gray-900 text-white text-xs font-semibold hover:bg-gray-800"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Batch COD CSV Reconcile
          </button>
          <div className="flex gap-1.5">
            {(['ALL', 'COD', 'UNSETTLED'] as const).map((mode) => (
              <button
                key={mode}
                onClick={() => setFilterMode(mode)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold ${
                  filterMode === mode
                    ? 'bg-gray-900 text-white'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                {mode === 'ALL' ? 'All Shipments' : mode === 'COD' ? 'COD Only' : 'Unsettled COD'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {showCsvPanel && (
        <form
          onSubmit={handleBatchCsvReconcile}
          className="p-4 rounded-xl bg-slate-50 border border-gray-200 space-y-3"
        >
          <div className="text-xs text-gray-600">
            Paste courier settlement CSV (<span className="font-mono">tracking_id,cod_collected,courier_fee</span>). Exact COD matches with fee variance ≤ Rs. 150 auto-settle into{' '}
            <span className="font-mono">1010 Bank + 5100 Fees</span>; mismatches pause for HITL review.
          </div>
          <textarea
            rows={4}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            className="w-full p-3 text-xs font-mono bg-white border border-gray-200 rounded-xl"
          />
          <div className="flex items-center justify-between gap-3">
            <button
              type="submit"
              disabled={reconcilingCsv}
              className="px-4 py-2 rounded-xl bg-[#FF003E] text-white text-xs font-semibold hover:bg-[#d90035] disabled:opacity-50"
            >
              {reconcilingCsv ? 'Reconciling...' : 'Run Batch Reconciliation'}
            </button>
            {csvResult && (
              <span className="text-xs font-medium text-gray-700">
                Settled: <b>{csvResult.auto_settled_count}</b> · Discrepancies:{' '}
                <b className={csvResult.discrepancies_count > 0 ? 'text-red-600' : 'text-emerald-700'}>
                  {csvResult.discrepancies_count}
                </b>
              </span>
            )}
          </div>
          {csvResult && csvResult.discrepancies.length > 0 && (
            <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs space-y-1">
              <div className="font-semibold text-amber-900 flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5" /> Flagged Discrepancies (HITL Required)
              </div>
              {csvResult.discrepancies.map((d, i) => (
                <div key={i} className="text-amber-800 font-mono">
                  Row {d.row} ({d.tracking_id}): {d.issue}
                </div>
              ))}
            </div>
          )}
        </form>
      )}

      {visible.length === 0 ? (
        <div className="p-8 text-center text-sm text-gray-500 border border-dashed border-gray-200 rounded-xl">
          No courier shipments found. Run an Order Fulfillment workflow to book a waybill automatically.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-xs uppercase text-gray-500">
              <tr>
                <th className="px-4 py-3 text-left">Tracking / Order</th>
                <th className="px-4 py-3 text-left">Recipient</th>
                <th className="px-4 py-3 text-left">Parcel Status</th>
                <th className="px-4 py-3 text-right">COD Amount</th>
                <th className="px-4 py-3 text-right">Courier Fee</th>
                <th className="px-4 py-3 text-right">COD Reconciliation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {visible.map((s) => (
                <tr key={s.id} className="hover:bg-gray-50/70">
                  <td className="px-4 py-3">
                    <div className="font-mono text-xs font-bold text-gray-900">{s.tracking_id}</div>
                    <div className="text-xs text-gray-500">
                      Order #{s.order} · {s.courier_partner} ({s.weight_kg} kg)
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <div className="font-medium text-gray-900">{s.recipient_name}</div>
                    <div className="text-gray-500">{s.recipient_phone}</div>
                    <div className="text-gray-400 truncate max-w-xs">{s.shipping_address}</div>
                  </td>
                  <td className="px-4 py-3">
                    <select
                      value={s.status}
                      disabled={busyId === s.id}
                      onChange={(e) =>
                        handleStatusChange(s, e.target.value as CourierShipmentStatus)
                      }
                      className="px-2.5 py-1 text-xs font-semibold rounded-lg border border-gray-200 bg-white"
                    >
                      {STATUS_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt.replace('_', ' ')}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-4 py-3 text-right font-mono font-semibold text-gray-900">
                    {s.is_cod ? formatLkr(s.cod_amount) : <span className="text-gray-400">Prepaid</span>}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-gray-700">
                    {formatLkr(s.courier_fee_lkr)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {!s.is_cod ? (
                      <span className="text-xs text-gray-400">Cleared via Bank</span>
                    ) : s.cod_settled ? (
                      <div className="inline-flex flex-col items-end">
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Reconciled
                        </span>
                        <span className="font-mono text-[11px] text-gray-500">
                          {s.settlement_journal_reference}
                        </span>
                      </div>
                    ) : (
                      <button
                        onClick={() => handleSettleCod(s)}
                        disabled={busyId === s.id}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-50"
                      >
                        <Banknote className="w-3.5 h-3.5" />
                        Settle COD → Bank
                      </button>
                    )}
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
