'use client';

import React, { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { CheckCircle2, Printer, ShoppingBag, ArrowRight, ShieldCheck } from 'lucide-react';
import { fetchOrder } from '@/services/apiProducts';
import { useSiteSettings } from '@/context/SiteSettingsContext';
import { LOGIVIS_BRAND } from '@/config/brand';
import { getPublicImageUrl } from '@/helpers/media';
import SafeImage from '@/components/UI/SafeImage';

interface OrderItem {
  id: string | number;
  quantity: number;
  image_url?: string;
  name: string;
  sku?: string;
  price: number;
}

interface AddressData {
  firstName: string;
  lastName: string;
  companyName?: string;
  address1: string;
  address2?: string;
  city: string;
  zipCode?: string;
  postalCode?: string;
  state: string;
  country: string;
  phone: string;
  email: string;
  _pricing?: {
    subtotal?: number;
    discount_amount?: number;
    discount_label?: string | null;
    total?: number;
  };
}

interface Order {
  id: number;
  order_number?: string;
  billing_data: AddressData;
  shipping_data?: AddressData;
  order_data: OrderItem[];
  selected_payment_method: string;
  coupon_code?: string | null;
  subtotal?: number;
  discount_amount?: number;
  discount_label?: string | null;
  total?: number;
  ship_to_different_address: boolean;
  created_at: string;
}

function formatPaymentMethod(method?: string): string {
  if (!method) return 'Standard Payment';
  const key = method.trim().toLowerCase();
  const map: Record<string, string> = {
    cod: 'Cash on Delivery (COD)',
    cash_on_delivery: 'Cash on Delivery (COD)',
    payhere: 'PayHere Online Payment',
    koko: 'Koko Pay (Installments)',
    mintpay: 'Mintpay',
    card: 'Credit / Debit Card',
    bank_transfer: 'Bank Transfer',
  };
  return map[key] || method.replace(/[_-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export default function OrderReceived() {
  const params = useParams();
  const orderId = params?.orderId as string;
  const { companyName, logoUrl, convertPrice } = useSiteSettings();

  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!orderId) {
      setError('Order ID not provided');
      setLoading(false);
      return;
    }

    const loadOrder = async () => {
      try {
        const orderData = await fetchOrder(Number(orderId));
        setOrder(orderData);
      } catch (err) {
        setError('Failed to load order details');
        console.error('Error fetching order:', err);
      } finally {
        setLoading(false);
      }
    };

    loadOrder();
  }, [orderId]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F4F7FB] flex items-center justify-center">
        <div className="text-center">
          <div className="h-10 w-10 rounded-full border-2 border-slate-200 border-t-[#ff003eeb] animate-spin mx-auto" />
          <p className="mt-4 text-sm font-medium text-slate-600">Loading your order receipt…</p>
        </div>
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="min-h-screen bg-[#F4F7FB] flex items-center justify-center px-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-8 max-w-md w-full text-center shadow-sm">
          <h2 className="text-xl font-bold text-[#0B192C] mb-2">Unable to load order</h2>
          <p className="text-sm text-slate-600">{error || 'Order not found'}</p>
          <Link
            href="/shop"
            className="mt-6 inline-flex items-center justify-center gap-2 bg-[#ff003eeb] text-white px-5 py-2.5 rounded-xl text-sm font-semibold hover:bg-[#C2002F] transition-colors"
          >
            Return to Shop
          </Link>
        </div>
      </div>
    );
  }

  const computedSubtotal = order.order_data.reduce(
    (sum, item) => sum + (Number(item.price) || 0) * (Number(item.quantity) || 0),
    0
  );
  const pricingSnap = order.billing_data?._pricing;
  const subtotal =
    typeof order.subtotal === 'number'
      ? order.subtotal
      : typeof pricingSnap?.subtotal === 'number'
        ? pricingSnap.subtotal
        : computedSubtotal;
  const discountAmount =
    typeof order.discount_amount === 'number'
      ? order.discount_amount
      : typeof pricingSnap?.discount_amount === 'number'
        ? pricingSnap.discount_amount
        : 0;
  const discountLabel =
    order.discount_label ||
    pricingSnap?.discount_label ||
    (order.coupon_code ? `Promo (${order.coupon_code})` : 'Discount');
  const orderTotal =
    typeof order.total === 'number'
      ? order.total
      : typeof pricingSnap?.total === 'number'
        ? pricingSnap.total
        : Math.max(0, subtotal - discountAmount);

  const orderCode = order.order_number || `LGV-${String(order.id).padStart(5, '0')}`;
  const orderDate = new Date(order.created_at).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
  const shippingAddr =
    order.ship_to_different_address && order.shipping_data
      ? order.shipping_data
      : order.billing_data;

  return (
    <div className="min-h-screen bg-[#F4F7FB] py-8 sm:py-12 px-4 sm:px-6 print:bg-white print:p-0">
      <div className="max-w-4xl mx-auto">
        {/* Screen-only confirmation bar */}
        <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 print:hidden">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-600">
              <CheckCircle2 className="w-6 h-6" />
            </span>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold font-heading text-[#0B192C]">
                Order Received
              </h1>
              <p className="text-sm text-slate-600">
                Thank you for shopping with {companyName}. Your receipt is ready below.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#0B192C] text-white hover:bg-[#132945] text-sm font-semibold shadow-sm transition-colors"
          >
            <Printer className="w-4 h-4" />
            Print / Save PDF
          </button>
        </div>

        {/* Printable Branded Receipt Sheet */}
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden print:border-none print:rounded-none print:shadow-none">
          {/* Midnight Navy + Crimson Brand Bar */}
          <div className="h-1.5 w-full bg-gradient-to-r from-[#0B192C] via-[#0B192C] to-[#C2002F]" />

          <div className="p-6 sm:p-10 print:p-4">
            {/* Branded Letterhead */}
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-6 pb-7 border-b border-slate-200">
              <div>
                <div className="flex items-center gap-3.5">
                  <img
                    src={logoUrl || '/logo.png'}
                    alt={`${companyName} Logo`}
                    className="h-12 w-auto max-w-[130px] object-contain"
                  />
                  <div>
                    <p className="text-lg font-extrabold font-heading tracking-tight text-[#0B192C]">
                      {companyName}
                    </p>
                    <p className="text-xs text-slate-500">
                      Genuine OEM Parts &amp; Tier-1 Car Care · Sri Lanka
                    </p>
                  </div>
                </div>
                <p className="mt-3 text-xs text-slate-500 leading-relaxed">
                  {LOGIVIS_BRAND.serviceArea} · Tel: {LOGIVIS_BRAND.phoneDisplay} ·{' '}
                  {LOGIVIS_BRAND.email} · logivis.com
                </p>
              </div>

              <div className="sm:text-right">
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#C2002F]">
                  Order Confirmation &amp; Receipt
                </p>
                <p className="mt-1 text-2xl font-extrabold font-heading text-[#0B192C] tabular-nums">
                  {orderCode}
                </p>
                <p className="mt-1 text-xs text-slate-500">Issued {orderDate}</p>
                <span className="mt-2.5 inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Confirmed
                </span>
              </div>
            </div>

            {/* Key Order Meta Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 my-6 p-4 rounded-xl bg-[#F8FAFC] border border-slate-200/80">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Order Number
                </p>
                <p className="mt-1 text-sm font-bold text-[#0B192C] font-mono">
                  #{order.id}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Order Date
                </p>
                <p className="mt-1 text-sm font-semibold text-[#0B192C]">{orderDate}</p>
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Payment Method
                </p>
                <p className="mt-1 text-sm font-semibold text-[#0B192C]">
                  {formatPaymentMethod(order.selected_payment_method)}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Total Paid / Due
                </p>
                <p className="mt-1 text-sm font-extrabold text-[#C2002F] tabular-nums">
                  {convertPrice(orderTotal).formatted}
                </p>
              </div>
            </div>

            {/* Billing & Shipping Addresses */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 mb-7">
              <div className="rounded-xl border border-slate-200/80 bg-[#F8FAFC] p-4 sm:p-5">
                <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2.5">
                  Billed To
                </h2>
                <address className="not-italic text-sm text-slate-700 space-y-0.5">
                  <div className="font-bold text-[#0B192C]">
                    {order.billing_data.firstName} {order.billing_data.lastName}
                  </div>
                  {order.billing_data.companyName && (
                    <div className="font-medium text-slate-700">
                      {order.billing_data.companyName}
                    </div>
                  )}
                  <div>{order.billing_data.address1}</div>
                  {order.billing_data.address2 && <div>{order.billing_data.address2}</div>}
                  <div>
                    {[order.billing_data.city, order.billing_data.state]
                      .filter(Boolean)
                      .join(', ')}{' '}
                    {order.billing_data.zipCode || order.billing_data.postalCode || ''}
                  </div>
                  <div>{order.billing_data.country}</div>
                  <div className="pt-2 mt-2 border-t border-dashed border-slate-300 text-xs text-slate-600 space-y-0.5">
                    {order.billing_data.phone && <div>Tel: {order.billing_data.phone}</div>}
                    {order.billing_data.email && <div>Email: {order.billing_data.email}</div>}
                  </div>
                </address>
              </div>

              <div className="rounded-xl border border-slate-200/80 bg-[#F8FAFC] p-4 sm:p-5">
                <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2.5">
                  Shipped To
                </h2>
                <address className="not-italic text-sm text-slate-700 space-y-0.5">
                  <div className="font-bold text-[#0B192C]">
                    {shippingAddr.firstName} {shippingAddr.lastName}
                  </div>
                  {shippingAddr.companyName && (
                    <div className="font-medium text-slate-700">
                      {shippingAddr.companyName}
                    </div>
                  )}
                  <div>{shippingAddr.address1}</div>
                  {shippingAddr.address2 && <div>{shippingAddr.address2}</div>}
                  <div>
                    {[shippingAddr.city, shippingAddr.state].filter(Boolean).join(', ')}{' '}
                    {shippingAddr.zipCode || shippingAddr.postalCode || ''}
                  </div>
                  <div>{shippingAddr.country}</div>
                </address>
              </div>
            </div>

            {/* Items Table */}
            <div className="overflow-x-auto rounded-xl border border-slate-200 mb-7">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#0B192C] text-white text-[11px] font-bold uppercase tracking-wider">
                    <th className="py-3 px-4 w-10 text-center">#</th>
                    <th className="py-3 px-4">Item Description</th>
                    <th className="py-3 px-4 text-center w-16">Qty</th>
                    <th className="py-3 px-4 text-right w-32">Unit Price</th>
                    <th className="py-3 px-4 text-right w-36">Line Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {order.order_data.map((item, idx) => (
                    <tr
                      key={`${item.id}-${idx}`}
                      className={idx % 2 === 1 ? 'bg-slate-50/70' : 'bg-white'}
                    >
                      <td className="py-3.5 px-4 text-center text-xs font-semibold text-slate-500 tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          {item.image_url && (
                            <div className="w-10 h-10 rounded-lg overflow-hidden border border-slate-200 bg-slate-50 flex-shrink-0 print:hidden">
                              <SafeImage
                                images={[
                                  {
                                    image_path: getPublicImageUrl(
                                      'products',
                                      Number(item.id),
                                      item.image_url
                                    ),
                                  },
                                ]}
                                alt={item.name}
                                width={40}
                                height={40}
                                className="w-full h-full object-cover"
                              />
                            </div>
                          )}
                          <div>
                            <p className="font-semibold text-[#0B1320]">{item.name}</p>
                            {item.sku && (
                              <p className="text-xs font-mono text-slate-500">
                                SKU: {item.sku}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-center font-semibold text-slate-700 tabular-nums">
                        {item.quantity}
                      </td>
                      <td className="py-3.5 px-4 text-right text-slate-600 tabular-nums whitespace-nowrap">
                        {convertPrice(item.price).formatted}
                      </td>
                      <td className="py-3.5 px-4 text-right font-bold text-[#0B192C] tabular-nums whitespace-nowrap">
                        {convertPrice(item.price * item.quantity).formatted}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Totals & Guarantee */}
            <div className="flex flex-col sm:flex-row justify-between items-start gap-6">
              <div className="flex-1 rounded-xl bg-[#F8FAFC] border border-slate-200/80 p-4 text-xs text-slate-600 leading-relaxed">
                <div className="flex items-center gap-2 font-bold text-[#0B192C] uppercase tracking-wider text-[11px] mb-1.5">
                  <ShieldCheck className="w-4 h-4 text-[#5CAA2E]" />
                  Genuine Parts &amp; Dispatch Guarantee
                </div>
                <p>
                  Every item supplied by {companyName} is verified genuine OEM or Tier-1
                  quality. Island-wide courier dispatch takes 1–2 business days. For fitment
                  help or exchanges, contact {LOGIVIS_BRAND.phoneDisplay} or{' '}
                  {LOGIVIS_BRAND.email}.
                </p>
              </div>

              <div className="w-full sm:w-72 space-y-2 text-sm tabular-nums">
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal</span>
                  <span>{convertPrice(subtotal).formatted}</span>
                </div>
                {discountAmount > 0 && (
                  <div className="flex justify-between font-semibold text-emerald-700">
                    <span>{discountLabel}</span>
                    <span>-{convertPrice(discountAmount).formatted}</span>
                  </div>
                )}
                <div className="flex justify-between text-slate-600">
                  <span>Courier Delivery</span>
                  <span>
                    {orderTotal >= LOGIVIS_BRAND.freeShippingThresholdLkr
                      ? 'Free'
                      : 'Calculated at Dispatch'}
                  </span>
                </div>
                <div className="flex justify-between items-center mt-3 px-4 py-3 rounded-xl bg-[#0B192C] text-white">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                    Total ({LOGIVIS_BRAND.currencyCode})
                  </span>
                  <span className="text-base font-extrabold">
                    {convertPrice(orderTotal).formatted}
                  </span>
                </div>
              </div>
            </div>

            {/* Document Footer */}
            <div className="mt-8 pt-5 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
              <span>Computer-generated receipt from {companyName} — no signature required.</span>
              <span className="font-semibold text-slate-700">
                100% Genuine Parts · logivis.com
              </span>
            </div>
          </div>
        </div>

        {/* Screen-only Navigation Actions */}
        <div className="mt-6 flex flex-col sm:flex-row gap-3 justify-center print:hidden">
          <Link
            href="/profile/my-orders"
            className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-[#ff003eeb] text-white rounded-xl shadow-sm hover:bg-[#C2002F] text-sm font-semibold transition-colors"
          >
            View All Orders
            <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            href="/shop"
            className="inline-flex items-center justify-center gap-2 px-6 py-3 border border-slate-300 rounded-xl bg-white text-[#0B192C] hover:bg-slate-50 text-sm font-semibold transition-colors"
          >
            <ShoppingBag className="w-4 h-4" />
            Continue Shopping
          </Link>
        </div>
      </div>
    </div>
  );
}
