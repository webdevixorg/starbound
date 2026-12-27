'use client';

import React, { useEffect, useState } from 'react';
import {
  X,
  Printer,
  Package,
  Truck,
  FileText,
  MessageCircle,
  Mail,
  Phone,
  MapPin,
  CreditCard,
  Clock,
  Send,
  CheckCircle2,
  XCircle,
  Tag,
  StickyNote,
  Download,
} from 'lucide-react';
import { toast } from 'react-toastify';
import {
  AdminOrder,
  FulfillmentStatus,
  PaymentStatus,
  FULFILLMENT_PIPELINE,
  PAYMENT_STATUS_META,
  SRI_LANKA_COURIERS,
  getFulfillmentMeta,
  getPaymentMeta,
  getOrderCode,
  getOrderTotalAmount,
  getCustomerFullName,
  formatPaymentMethodLabel,
  buildCustomerWhatsAppUrl,
  updateAdminOrder,
  dispatchAdminOrder,
  addAdminOrderNote,
  extractOrderError,
} from '@/services/apiAdminOrders';
import { generateTaxInvoice, downloadTaxInvoicePdf } from '@/services/apiAccounting';
import type { StaffMember } from '@/services/apiStaff';

interface OrderDetailDrawerProps {
  order: AdminOrder;
  staffAgents: StaffMember[];
  formatPrice: (amount: number) => string;
  onClose: () => void;
  onOrderUpdated: (updated: AdminOrder) => void;
  onPrintInvoice: (order: AdminOrder) => void;
  onPrintPackingSlip: (order: AdminOrder) => void;
}

const PROGRESS_STEPS: FulfillmentStatus[] = [
  'pending',
  'confirmed',
  'processing',
  'shipped',
  'delivered',
];

function formatDateTime(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function OrderDetailDrawer({
  order,
  staffAgents,
  formatPrice,
  onClose,
  onOrderUpdated,
  onPrintInvoice,
  onPrintPackingSlip,
}: OrderDetailDrawerProps) {
  const [activeTab, setActiveTab] = useState<'overview' | 'dispatch' | 'timeline'>('overview');
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [updatingPayment, setUpdatingPayment] = useState(false);

  // Dispatch fields
  const [courier, setCourier] = useState(order.courier_provider || SRI_LANKA_COURIERS[0]);
  const [tracking, setTracking] = useState(order.tracking_number || '');
  const [eta, setEta] = useState(order.estimated_delivery || '');
  const [assignedStaffId, setAssignedStaffId] = useState(
    order.assigned_staff_id ? String(order.assigned_staff_id) : ''
  );
  const [savingDispatch, setSavingDispatch] = useState(false);

  // Internal notes
  const [noteText, setNoteText] = useState('');
  const [savingNote, setSavingNote] = useState(false);

  // Official LKAS PDF Tax Invoice
  const [generatingPdf, setGeneratingPdf] = useState(false);

  useEffect(() => {
    setCourier(order.courier_provider || SRI_LANKA_COURIERS[0]);
    setTracking(order.tracking_number || '');
    setEta(order.estimated_delivery || '');
    setAssignedStaffId(order.assigned_staff_id ? String(order.assigned_staff_id) : '');
  }, [order]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const orderCode = getOrderCode(order);
  const total = getOrderTotalAmount(order);
  const subtotal = typeof order.subtotal === 'number' ? order.subtotal : total;
  const discount = typeof order.discount_amount === 'number' ? order.discount_amount : 0;
  const fMeta = getFulfillmentMeta(order.fulfillment);
  const pMeta = getPaymentMeta(order.payment_status);
  const customerName = getCustomerFullName(order);
  const whatsappUrl = buildCustomerWhatsAppUrl(order, formatPrice(total));

  const currentStepIdx = PROGRESS_STEPS.indexOf(order.fulfillment);
  const shippingAddr =
    order.ship_to_different_address && order.shipping_data
      ? order.shipping_data
      : order.billing_data;

  const handleFulfillmentChange = async (nextStatus: FulfillmentStatus) => {
    if (nextStatus === order.fulfillment) return;
    setUpdatingStatus(true);
    try {
      const updated = await updateAdminOrder(order.id, { fulfillment: nextStatus });
      onOrderUpdated(updated);
      toast.success(`${orderCode} updated to ${getFulfillmentMeta(nextStatus).label}`);
    } catch (err) {
      toast.error(extractOrderError(err, 'Failed to update fulfillment status'));
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handlePaymentStatusChange = async (nextPay: PaymentStatus) => {
    if (nextPay === order.payment_status) return;
    setUpdatingPayment(true);
    try {
      const updated = await updateAdminOrder(order.id, { payment_status: nextPay });
      onOrderUpdated(updated);
      toast.success(`Payment status set to ${getPaymentMeta(nextPay).label}`);
    } catch (err) {
      toast.error(extractOrderError(err, 'Failed to update payment status'));
    } finally {
      setUpdatingPayment(false);
    }
  };

  const handleSaveDispatch = async (e: React.FormEvent, markShipped: boolean) => {
    e.preventDefault();
    setSavingDispatch(true);
    try {
      const selectedStaff = staffAgents.find((s) => String(s.id) === assignedStaffId);
      const updated = await dispatchAdminOrder(order.id, {
        courier_provider: courier.trim(),
        tracking_number: tracking.trim(),
        estimated_delivery: eta.trim(),
        assigned_staff_id: selectedStaff ? selectedStaff.id : null,
        assigned_staff_name: selectedStaff ? selectedStaff.full_name : '',
        mark_shipped: markShipped,
      });
      onOrderUpdated(updated);
      toast.success(
        markShipped
          ? `${orderCode} dispatched and marked Shipped`
          : `Courier details saved for ${orderCode}`
      );
    } catch (err) {
      toast.error(extractOrderError(err, 'Failed to save dispatch details'));
    } finally {
      setSavingDispatch(false);
    }
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = noteText.trim();
    if (!cleaned) return;
    setSavingNote(true);
    try {
      const updated = await addAdminOrderNote(order.id, cleaned);
      onOrderUpdated(updated);
      setNoteText('');
      toast.success('Internal note added to order log');
    } catch (err) {
      toast.error(extractOrderError(err, 'Failed to add internal note'));
    } finally {
      setSavingNote(false);
    }
  };

  const handleDownloadOfficialTaxInvoice = async () => {
    setGeneratingPdf(true);
    try {
      const inv = await generateTaxInvoice(order.id);
      await downloadTaxInvoicePdf(inv.id, inv.invoice_number);
      toast.success(`Downloaded LKAS Tax Invoice ${inv.invoice_number}.pdf`);
    } catch (err) {
      toast.error(extractOrderError(err, 'Could not generate official PDF tax invoice'));
    } finally {
      setGeneratingPdf(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#0B192C]/55 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="order-drawer-title"
    >
      {/* Clickable backdrop */}
      <div className="flex-1" onClick={onClose} />

      {/* Drawer panel */}
      <div className="w-full max-w-2xl bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col overflow-hidden">
        {/* Top Navy Header */}
        <div className="px-6 py-5 bg-[#0B192C] text-white flex items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 id="order-drawer-title" className="text-xl font-extrabold font-heading font-mono">
                {orderCode}
              </h2>
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold border ${fMeta.badgeClass}`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${fMeta.dotClass}`} />
                {fMeta.label}
              </span>
              <span
                className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold border ${pMeta.badgeClass}`}
              >
                {pMeta.label}
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-300">
              Placed {formatDateTime(order.created_at)} · {customerName}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close order details"
            className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Document & Action Toolbar */}
        <div className="px-6 py-3 bg-[#F8FAFC] border-b border-slate-200 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onPrintInvoice(order)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-semibold text-[#0B192C] hover:bg-slate-50"
          >
            <Printer className="w-3.5 h-3.5" />
            Print Invoice
          </button>
          <button
            type="button"
            onClick={() => onPrintPackingSlip(order)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-semibold text-[#0B192C] hover:bg-slate-50"
          >
            <Package className="w-3.5 h-3.5" />
            Packing Slip
          </button>
          <button
            type="button"
            onClick={handleDownloadOfficialTaxInvoice}
            disabled={generatingPdf}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B192C] text-white hover:bg-[#132945] disabled:opacity-50 text-xs font-semibold"
          >
            <Download className="w-3.5 h-3.5" />
            {generatingPdf ? 'Generating PDF…' : 'LKAS Tax PDF'}
          </button>
          {whatsappUrl && (
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="ml-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              WhatsApp Update
            </a>
          )}
        </div>

        {/* Drawer Tabs */}
        <div className="px-6 border-b border-slate-200 flex items-center gap-6 text-xs font-bold uppercase tracking-wider">
          {[
            { id: 'overview' as const, label: 'Order & Items', icon: FileText },
            { id: 'dispatch' as const, label: 'Fulfillment & Courier', icon: Truck },
            {
              id: 'timeline' as const,
              label: `Notes & Timeline (${(order.internal_notes || []).length})`,
              icon: Clock,
            },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`py-3.5 inline-flex items-center gap-1.5 border-b-2 transition-colors ${
                  active
                    ? 'border-[#ff003eeb] text-[#0B192C]'
                    : 'border-transparent text-slate-400 hover:text-slate-700'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Quick Fulfillment Pipeline Bar (Always visible in Overview & Dispatch) */}
          {activeTab !== 'timeline' && (
            <div className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Fulfillment Pipeline
                </span>
                {order.fulfillment !== 'cancelled' && (
                  <button
                    type="button"
                    disabled={updatingStatus}
                    onClick={() => handleFulfillmentChange('cancelled')}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#C2002F] hover:text-[#990025] disabled:opacity-50"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    Cancel Order
                  </button>
                )}
              </div>

              <div className="grid grid-cols-5 gap-1.5">
                {PROGRESS_STEPS.map((step, idx) => {
                  const meta = getFulfillmentMeta(step);
                  const reached = order.fulfillment !== 'cancelled' && currentStepIdx >= idx;
                  const isCurrent = order.fulfillment === step;
                  return (
                    <button
                      key={step}
                      type="button"
                      disabled={updatingStatus}
                      onClick={() => handleFulfillmentChange(step)}
                      className={`px-2 py-2 rounded-xl text-[11px] font-bold border transition-all text-center ${
                        isCurrent
                          ? 'bg-[#0B192C] text-white border-[#0B192C] shadow-xs'
                          : reached
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                            : 'bg-white text-slate-500 border-slate-200 hover:border-slate-400 hover:text-slate-800'
                      }`}
                    >
                      {meta.label}
                    </button>
                  );
                })}
              </div>

              {/* Payment status inline control */}
              <div className="pt-2 border-t border-slate-200/80 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs text-slate-600">
                  <CreditCard className="w-4 h-4 text-slate-400" />
                  <span>
                    Method:{' '}
                    <strong className="text-[#0B192C]">
                      {formatPaymentMethodLabel(order.selected_payment_method)}
                    </strong>
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <label
                    htmlFor="drawer-payment-status"
                    className="text-xs font-semibold text-slate-600"
                  >
                    Payment:
                  </label>
                  <select
                    id="drawer-payment-status"
                    value={order.payment_status}
                    disabled={updatingPayment}
                    onChange={(e) => handlePaymentStatusChange(e.target.value as PaymentStatus)}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-[#0B192C] focus:border-[#ff003eeb] outline-none"
                  >
                    {(Object.keys(PAYMENT_STATUS_META) as PaymentStatus[]).map((key) => (
                      <option key={key} value={key}>
                        {PAYMENT_STATUS_META[key].label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'overview' && (
            <>
              {/* Line Items Table */}
              <div className="rounded-2xl border border-slate-200 overflow-hidden">
                <div className="px-4 py-3 bg-[#F8FAFC] border-b border-slate-200 flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                    Order Items ({order.order_data.length})
                  </h3>
                  {order.coupon_code && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-[11px] font-bold text-emerald-800 font-mono">
                      <Tag className="w-3 h-3" />
                      {order.coupon_code}
                    </span>
                  )}
                </div>
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      <th className="py-2.5 px-4">Item</th>
                      <th className="py-2.5 px-3 text-center">Qty</th>
                      <th className="py-2.5 px-4 text-right">Line Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {order.order_data.map((item, idx) => (
                      <tr key={`${item.id}-${idx}`}>
                        <td className="py-3 px-4">
                          <p className="font-semibold text-[#0B1320]">{item.name}</p>
                          <p className="text-xs text-slate-500 tabular-nums">
                            {formatPrice(item.price)} each
                          </p>
                        </td>
                        <td className="py-3 px-3 text-center font-bold text-slate-700 tabular-nums">
                          ×{item.quantity}
                        </td>
                        <td className="py-3 px-4 text-right font-bold text-[#0B192C] tabular-nums whitespace-nowrap">
                          {formatPrice(item.price * item.quantity)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                {/* Financial Totals */}
                <div className="px-4 py-3.5 bg-[#F8FAFC] border-t border-slate-200 space-y-1.5 text-sm tabular-nums">
                  <div className="flex justify-between text-slate-600">
                    <span>Subtotal</span>
                    <span>{formatPrice(subtotal)}</span>
                  </div>
                  {discount > 0 && (
                    <div className="flex justify-between text-emerald-700 font-semibold">
                      <span>{order.discount_label || `Promo (${order.coupon_code})`}</span>
                      <span>-{formatPrice(discount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between items-center pt-2 border-t border-slate-200 font-extrabold text-base text-[#0B192C]">
                    <span>Grand Total (LKR)</span>
                    <span>{formatPrice(total)}</span>
                  </div>
                </div>
              </div>

              {/* Customer & Shipping Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="rounded-2xl border border-slate-200 p-4 space-y-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[#C2002F]" />
                    Billing &amp; Contact
                  </p>
                  <p className="text-sm font-bold text-[#0B192C]">{customerName}</p>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {[
                      order.billing_data?.address1,
                      order.billing_data?.address2,
                      order.billing_data?.city,
                      order.billing_data?.state,
                      order.billing_data?.postalCode || order.billing_data?.zipCode,
                      order.billing_data?.country,
                    ]
                      .filter(Boolean)
                      .join(', ')}
                  </p>
                  <div className="pt-2 border-t border-slate-100 space-y-1 text-xs">
                    {order.billing_data?.phone && (
                      <a
                        href={`tel:${order.billing_data.phone}`}
                        className="flex items-center gap-1.5 text-slate-700 hover:text-[#C2002F]"
                      >
                        <Phone className="w-3.5 h-3.5 text-slate-400" />
                        {order.billing_data.phone}
                      </a>
                    )}
                    {order.billing_data?.email && (
                      <a
                        href={`mailto:${order.billing_data.email}`}
                        className="flex items-center gap-1.5 text-slate-700 hover:text-[#C2002F]"
                      >
                        <Mail className="w-3.5 h-3.5 text-slate-400" />
                        {order.billing_data.email}
                      </a>
                    )}
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200 p-4 space-y-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                    <Truck className="w-3.5 h-3.5 text-[#C2002F]" />
                    Shipping Destination
                  </p>
                  <p className="text-sm font-bold text-[#0B192C]">
                    {[shippingAddr?.firstName, shippingAddr?.lastName].filter(Boolean).join(' ') ||
                      customerName}
                  </p>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {[
                      shippingAddr?.address1,
                      shippingAddr?.address2,
                      shippingAddr?.city,
                      shippingAddr?.state,
                      shippingAddr?.postalCode || shippingAddr?.zipCode,
                      shippingAddr?.country,
                    ]
                      .filter(Boolean)
                      .join(', ')}
                  </p>
                  {(order.courier_provider || order.tracking_number) && (
                    <div className="pt-2 border-t border-slate-100 text-xs space-y-0.5">
                      {order.courier_provider && (
                        <p className="text-slate-600">
                          Courier: <strong className="text-[#0B192C]">{order.courier_provider}</strong>
                        </p>
                      )}
                      {order.tracking_number && (
                        <p className="font-mono text-slate-700">
                          Tracking: <strong>{order.tracking_number}</strong>
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {order.notes && (
                <div className="rounded-xl bg-amber-50 border border-amber-200 p-3.5 text-xs text-amber-950">
                  <strong className="uppercase tracking-wider text-[10px] block mb-1 text-amber-800">
                    Customer Order Note
                  </strong>
                  {order.notes}
                </div>
              )}
            </>
          )}

          {activeTab === 'dispatch' && (
            <form
              onSubmit={(e) => handleSaveDispatch(e, true)}
              className="rounded-2xl border border-slate-200 p-5 space-y-4"
            >
              <h3 className="text-sm font-bold text-[#0B192C] flex items-center gap-2">
                <Truck className="w-4 h-4 text-[#C2002F]" />
                Courier &amp; Dispatch Assignment
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="drawer-courier"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Courier Provider
                  </label>
                  <select
                    id="drawer-courier"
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
                    htmlFor="drawer-tracking"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Tracking / Waybill #
                  </label>
                  <input
                    id="drawer-tracking"
                    type="text"
                    value={tracking}
                    onChange={(e) => setTracking(e.target.value)}
                    placeholder="e.g. DMX-2026-88412"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono text-[#0B1320] focus:border-[#ff003eeb] outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="drawer-eta"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Estimated Delivery Date
                  </label>
                  <input
                    id="drawer-eta"
                    type="date"
                    value={eta}
                    onChange={(e) => setEta(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-[#0B1320] focus:border-[#ff003eeb] outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="drawer-staff"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Assigned Delivery / Warehouse Staff
                  </label>
                  <select
                    id="drawer-staff"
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

              <div className="pt-2 flex flex-wrap items-center justify-end gap-2.5">
                <button
                  type="button"
                  disabled={savingDispatch}
                  onClick={(e) => handleSaveDispatch(e, false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-[#0B192C] hover:bg-slate-50"
                >
                  Save Details Only
                </button>
                <button
                  type="submit"
                  disabled={savingDispatch}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0B192C] hover:bg-[#132945] disabled:opacity-50 text-white text-xs font-semibold"
                >
                  <Send className="w-3.5 h-3.5" />
                  {savingDispatch ? 'Saving…' : 'Save & Mark Shipped'}
                </button>
              </div>
            </form>
          )}

          {activeTab === 'timeline' && (
            <div className="space-y-6">
              {/* Internal Notes Composer */}
              <form onSubmit={handleAddNote} className="rounded-2xl border border-slate-200 p-4 space-y-3">
                <label
                  htmlFor="order-internal-note"
                  className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5"
                >
                  <StickyNote className="w-3.5 h-3.5 text-[#C2002F]" />
                  Add Internal Staff Note (Not visible to customer)
                </label>
                <textarea
                  id="order-internal-note"
                  rows={2}
                  value={noteText}
                  onChange={(e) => setNoteText(e.target.value)}
                  placeholder="e.g. Verified chassis fitment by phone; packed with fragile sticker…"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-[#0B1320] focus:border-[#ff003eeb] outline-none resize-none"
                />
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={savingNote || !noteText.trim()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0B192C] hover:bg-[#132945] disabled:opacity-50 text-white text-xs font-semibold"
                  >
                    <Send className="w-3.5 h-3.5" />
                    {savingNote ? 'Saving…' : 'Add Note'}
                  </button>
                </div>
              </form>

              {/* Saved Internal Notes */}
              {(order.internal_notes || []).length > 0 && (
                <div className="space-y-2.5">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Internal Notes
                  </h3>
                  {(order.internal_notes || []).map((note) => (
                    <div
                      key={note.id}
                      className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-3.5"
                    >
                      <div className="flex items-center justify-between text-[11px] text-slate-500 mb-1">
                        <strong className="text-[#0B192C]">{note.author}</strong>
                        <span>{formatDateTime(note.created_at)}</span>
                      </div>
                      <p className="text-sm text-slate-700">{note.text}</p>
                    </div>
                  ))}
                </div>
              )}

              {/* Chronological Audit Timeline */}
              <div className="space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Order Activity Audit Trail
                </h3>
                <ol className="relative border-l-2 border-slate-200 ml-2.5 space-y-4">
                  {[...(order.timeline || [])].reverse().map((ev, idx) => (
                    <li key={`${ev.timestamp}-${idx}`} className="pl-5 relative">
                      <span className="absolute -left-[9px] top-1 h-4 w-4 rounded-full bg-white border-2 border-[#0B192C] flex items-center justify-center">
                        <CheckCircle2 className="w-2.5 h-2.5 text-[#0B192C]" />
                      </span>
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-bold text-[#0B192C] capitalize">
                          {ev.event.replace(/_/g, ' ')}
                        </span>
                        <span className="text-[11px] text-slate-400">
                          {formatDateTime(ev.timestamp)}
                        </span>
                      </div>
                      {ev.note && <p className="mt-0.5 text-xs text-slate-600">{ev.note}</p>}
                      <p className="mt-0.5 text-[11px] text-slate-400">By {ev.actor}</p>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
