'use client';

import React, { useEffect, useState } from 'react';
import { Truck, X, Send, Calendar, UserCheck, MessageCircle } from 'lucide-react';
import { toast } from 'react-toastify';
import {
  AdminOrder,
  SRI_LANKA_COURIERS,
  dispatchAdminOrder,
  extractOrderError,
  getOrderCode,
  getCustomerFullName,
  buildCustomerWhatsAppUrl,
  getOrderTotalAmount,
} from '@/services/apiAdminOrders';
import type { StaffMember } from '@/services/apiStaff';

interface OrderDispatchModalProps {
  order: AdminOrder;
  staffAgents: StaffMember[];
  formatPrice: (amount: number) => string;
  onClose: () => void;
  onDispatched: (updated: AdminOrder) => void;
}

export default function OrderDispatchModal({
  order,
  staffAgents,
  formatPrice,
  onClose,
  onDispatched,
}: OrderDispatchModalProps) {
  const [courier, setCourier] = useState(order.courier_provider || SRI_LANKA_COURIERS[0]);
  const [trackingNumber, setTrackingNumber] = useState(order.tracking_number || '');
  const [eta, setEta] = useState(order.estimated_delivery || '');
  const [assignedStaffId, setAssignedStaffId] = useState<string>(
    order.assigned_staff_id ? String(order.assigned_staff_id) : ''
  );
  const [markShipped, setMarkShipped] = useState(order.fulfillment !== 'delivered');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, saving]);

  const orderCode = getOrderCode(order);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const selectedStaff = staffAgents.find((s) => String(s.id) === assignedStaffId);
      const updated = await dispatchAdminOrder(order.id, {
        courier_provider: courier.trim(),
        tracking_number: trackingNumber.trim(),
        estimated_delivery: eta.trim(),
        assigned_staff_id: selectedStaff ? selectedStaff.id : null,
        assigned_staff_name: selectedStaff ? selectedStaff.full_name : '',
        mark_shipped: markShipped,
      });
      toast.success(`Dispatch details saved for ${orderCode}`);
      onDispatched(updated);
    } catch (err) {
      toast.error(extractOrderError(err, 'Failed to save dispatch details'));
    } finally {
      setSaving(false);
    }
  };

  const previewOrder: AdminOrder = {
    ...order,
    fulfillment: markShipped ? 'shipped' : order.fulfillment,
    courier_provider: courier,
    tracking_number: trackingNumber,
    estimated_delivery: eta,
  };
  const whatsappUrl = buildCustomerWhatsAppUrl(
    previewOrder,
    formatPrice(getOrderTotalAmount(order))
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B192C]/60 backdrop-blur-sm auth-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="order-dispatch-modal-title"
    >
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden auth-modal-in">
        <div className="px-6 py-5 bg-[#0B192C] text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="h-10 w-10 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center">
              <Truck className="w-5 h-5" />
            </span>
            <div>
              <h2 id="order-dispatch-modal-title" className="text-lg font-bold font-heading">
                Dispatch Order {orderCode}
              </h2>
              <p className="text-xs text-slate-300">
                {getCustomerFullName(order)} · {order.billing_data?.city || 'Sri Lanka'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Close dispatch modal"
            className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-white/10"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="p-6 space-y-4">
            <div>
              <label
                htmlFor="dispatch-courier"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Courier Provider
              </label>
              <select
                id="dispatch-courier"
                value={courier}
                onChange={(e) => setCourier(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm text-[#0B1320] focus:border-[#ff003eeb] outline-none"
              >
                {SRI_LANKA_COURIERS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="dispatch-tracking"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Waybill / Tracking Number
              </label>
              <input
                id="dispatch-tracking"
                type="text"
                value={trackingNumber}
                onChange={(e) => setTrackingNumber(e.target.value)}
                placeholder="e.g. DMX-2026-88412"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono text-[#0B1320] focus:border-[#ff003eeb] outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="dispatch-eta"
                  className="block text-xs font-semibold text-slate-700 mb-1.5 flex items-center gap-1"
                >
                  <Calendar className="w-3.5 h-3.5 text-slate-400" />
                  Estimated Delivery
                </label>
                <input
                  id="dispatch-eta"
                  type="date"
                  value={eta}
                  onChange={(e) => setEta(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-[#0B1320] focus:border-[#ff003eeb] outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="dispatch-agent"
                  className="block text-xs font-semibold text-slate-700 mb-1.5 flex items-center gap-1"
                >
                  <UserCheck className="w-3.5 h-3.5 text-slate-400" />
                  Assigned Staff (Optional)
                </label>
                <select
                  id="dispatch-agent"
                  value={assignedStaffId}
                  onChange={(e) => setAssignedStaffId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm text-[#0B1320] focus:border-[#ff003eeb] outline-none"
                >
                  <option value="">Unassigned</option>
                  {staffAgents.map((agent) => (
                    <option key={agent.id} value={String(agent.id)}>
                      {agent.full_name} (@{agent.username})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <label className="flex items-center gap-2.5 pt-2 cursor-pointer">
              <input
                type="checkbox"
                checked={markShipped}
                onChange={(e) => setMarkShipped(e.target.checked)}
                className="rounded border-slate-300 text-[#ff003eeb] focus:ring-[#ff003eeb]"
              />
              <span className="text-sm font-medium text-slate-700">
                Automatically mark order status as <strong>Shipped</strong>
              </span>
            </label>
          </div>

          <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2.5">
            {whatsappUrl ? (
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 text-xs font-semibold transition-colors"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                WhatsApp Customer
              </a>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                disabled={saving}
                className="px-4 py-2 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0B192C] hover:bg-[#132945] disabled:opacity-60 text-white text-sm font-semibold"
              >
                <Send className="w-4 h-4" />
                {saving ? 'Saving…' : 'Save Dispatch'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
