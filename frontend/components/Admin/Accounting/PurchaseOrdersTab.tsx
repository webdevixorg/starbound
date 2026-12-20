'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { PackageCheck, Send, XCircle, ShoppingBag } from 'lucide-react';
import {
  approveSendPurchaseOrder,
  cancelPurchaseOrder,
  extractApiError,
  formatLkr,
  PurchaseOrderRecord,
  PurchaseOrderStatus,
  receivePurchaseOrder,
} from '@/services/apiAccounting';

interface Props {
  purchaseOrders: PurchaseOrderRecord[];
  onDataChanged: () => Promise<void>;
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}

const PO_BADGE: Record<PurchaseOrderStatus, string> = {
  DRAFT: 'bg-gray-100 text-gray-700',
  WAITING_APPROVAL: 'bg-amber-50 text-amber-800 border border-amber-200',
  SENT: 'bg-blue-50 text-blue-700 border border-blue-200',
  RECEIVED: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
  CANCELLED: 'bg-red-50 text-red-700 border border-red-200',
};

export default function PurchaseOrdersTab({
  purchaseOrders,
  onDataChanged,
  onNotify,
}: Props) {
  const [busyId, setBusyId] = useState<string | null>(null);

  const handleApproveSend = async (po: PurchaseOrderRecord) => {
    try {
      setBusyId(po.id);
      await approveSendPurchaseOrder(po.id);
      onNotify(
        `Approved ${po.po_number} and dispatched Purchase Order email to ${
          po.supplier_email || po.supplier_name
        } via Zoho Mail.`,
      );
      await onDataChanged();
    } catch (err) {
      onNotify(extractApiError(err, 'Failed to approve & send PO.'), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleReceive = async (po: PurchaseOrderRecord) => {
    try {
      setBusyId(po.id);
      const updated = await receivePurchaseOrder(po.id);
      onNotify(
        `Received ${po.po_number} into stock and posted ${
          updated.inventory_journal_reference || 'Inventory / AP journal'
        } (Dr 1200 / Cr 2000).`,
      );
      await onDataChanged();
    } catch (err) {
      onNotify(extractApiError(err, 'Failed to receive PO into inventory.'), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleCancel = async (po: PurchaseOrderRecord) => {
    try {
      setBusyId(po.id);
      await cancelPurchaseOrder(po.id);
      onNotify(`Cancelled ${po.po_number}.`);
      await onDataChanged();
    } catch (err) {
      onNotify(extractApiError(err, 'Failed to cancel PO.'), 'error');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-4">
      <div>
        <h3 className="font-semibold text-gray-900 flex items-center gap-2">
          <ShoppingBag className="w-4 h-4 text-[#FF003E]" />
          Auto-Drafted Low-Stock Supplier Purchase Orders ({purchaseOrders.length})
        </h3>
        <p className="text-xs text-gray-500">
          Daily Ops scans low-stock SKUs (≤5) and drafts POs at <span className="font-mono">WAITING_APPROVAL</span>. Approving emails the supplier via Zoho Mail; marking received increments stock and posts{' '}
          <span className="font-mono">Dr 1200 Inventory / Cr 2000 AP</span>.
        </p>
      </div>

      {purchaseOrders.length === 0 ? (
        <div className="p-8 text-center text-sm text-gray-500 border border-dashed border-gray-200 rounded-xl">
          No purchase orders drafted yet. Run Daily Ops Audit in the{' '}
          <Link href="/admin/workflows" className="font-semibold text-[#FF003E] hover:underline">
            Workflows
          </Link>{' '}
          section to auto-draft POs for low-stock SKUs.
        </div>
      ) : (
        <div className="space-y-3">
          {purchaseOrders.map((po) => (
            <div key={po.id} className="rounded-xl border border-gray-200 p-4 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-gray-900">
                      {po.po_number}
                    </span>
                    <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${PO_BADGE[po.status]}`}>
                      {po.status.replace('_', ' ')}
                    </span>
                    <span className="font-semibold text-sm text-gray-900">{po.supplier_name}</span>
                  </div>
                  <p className="text-xs text-gray-500 mt-1">
                    {po.supplier_email || 'No supplier email configured'} · Total:{' '}
                    <span className="font-mono font-semibold text-gray-900">
                      {formatLkr(po.total_amount)}
                    </span>
                    {po.inventory_journal_reference && (
                      <span className="ml-2 font-mono text-emerald-700">
                        Journal: {po.inventory_journal_reference}
                      </span>
                    )}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  {(po.status === 'DRAFT' || po.status === 'WAITING_APPROVAL') && (
                    <>
                      <button
                        onClick={() => handleApproveSend(po)}
                        disabled={busyId === po.id}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-50"
                      >
                        <Send className="w-3.5 h-3.5" /> Approve &amp; Email Supplier
                      </button>
                      <button
                        onClick={() => handleCancel(po)}
                        disabled={busyId === po.id}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-red-200 text-red-700 text-xs font-semibold hover:bg-red-50 disabled:opacity-50"
                      >
                        <XCircle className="w-3.5 h-3.5" /> Cancel
                      </button>
                    </>
                  )}
                  {po.status === 'SENT' && (
                    <button
                      onClick={() => handleReceive(po)}
                      disabled={busyId === po.id}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-gray-900 text-white text-xs font-semibold hover:bg-gray-800 disabled:opacity-50"
                    >
                      <PackageCheck className="w-3.5 h-3.5" /> Mark Received → Stock &amp; AP
                    </button>
                  )}
                </div>
              </div>

              {po.items && po.items.length > 0 && (
                <div className="bg-slate-50 rounded-lg p-2.5 text-xs divide-y divide-gray-200/70">
                  {po.items.map((item, idx) => (
                    <div key={idx} className="py-1.5 flex items-center justify-between gap-2">
                      <div className="truncate">
                        <span className="font-mono text-gray-500 mr-2">{item.sku}</span>
                        <span className="font-medium text-gray-800">{item.title}</span>
                      </div>
                      <div className="font-mono text-gray-700 shrink-0">
                        Qty {item.qty} × {formatLkr(item.unit_cost_lkr)} ={' '}
                        <b>{formatLkr(item.line_total_lkr)}</b>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
