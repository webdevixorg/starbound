// app/(main)/shop/checkout/order-received/page.tsx
import React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { fetchOrder } from '@/services/apiProducts';
import { formatCurrency } from '@/helpers/common';
import { LOGIVIS_BRAND } from '@/config/brand';
import BreadcrumbsComponent from '@/components/Common/Breadcrumbs';
import PrintButton from './[orderId]/PrintButton';
import { Metadata } from 'next';
import { notFound } from 'next/navigation';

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
  coupon_code: string | null;
  subtotal?: number;
  discount_amount?: number;
  discount_label?: string | null;
  total?: number;
  ship_to_different_address: boolean;
  created_at: string;
}

export const generateMetadata = async ({
  params,
}: {
  params: Promise<{ orderId: string }>;
}): Promise<Metadata> => {
  const { orderId } = await params;
  return {
    title: `Order Confirmation #${orderId} | Logivis Automotive`,
    description: `Order confirmation for order #${orderId}. View your order details, shipping information, and payment confirmation.`,
    robots: { index: false, follow: false },
  };
};

export default async function OrderReceived({
  params,
}: {
  params: Promise<{ orderId: string }>;
}) {
  const { orderId } = await params;
  const orderIdNumber = Number(orderId);

  if (!orderIdNumber) return notFound();

  let order: Order | null = null;

  try {
    order = await fetchOrder(orderIdNumber);
  } catch {
    return (
      <OrderError message="Failed to load order details. Please try again later." />
    );
  }

  if (!order) return <OrderError message="Order not found" />;

  const computedSubtotal = order.order_data.reduce(
    (sum, item) => sum + item.price * item.quantity,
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
  const formattedDate = new Date(order.created_at).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const addressData =
    order.ship_to_different_address && order.shipping_data
      ? order.shipping_data
      : order.billing_data;

  return (
    <div className="container mx-auto py-8 px-4 sm:px-6 max-w-4xl print:p-0 print:max-w-none">
      {/* Breadcrumb (hidden on print) */}
      <div className="mb-4 print:hidden">
        <BreadcrumbsComponent optional="Order Received" />
      </div>

      {/* Screen-only action header */}
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 print:hidden">
        <h1 className="text-2xl sm:text-3xl font-bold font-heading text-[#0B192C]">
          Order Received
        </h1>
        <div className="flex items-center gap-3">
          <PrintButton />
          <Link
            href="/profile/my-orders"
            className="px-4 py-2.5 bg-[#ff003eeb] text-white rounded-xl shadow-sm hover:bg-[#C2002F] text-sm font-semibold transition-colors"
          >
            View All Orders
          </Link>
        </div>
      </div>

      {/* Branded Printable Receipt Sheet */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden print:border-none print:rounded-none print:shadow-none">
        <div className="h-1.5 w-full bg-gradient-to-r from-[#0B192C] via-[#0B192C] to-[#C2002F]" />

        <div className="p-6 sm:p-10 print:p-4">
          {/* Letterhead with Logo */}
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-6 pb-6 border-b border-slate-200">
            <div>
              <div className="flex items-center gap-3.5">
                <img
                  src="/logo.png"
                  alt={`${LOGIVIS_BRAND.name} Logo`}
                  className="h-12 w-auto max-w-[130px] object-contain"
                />
                <div>
                  <p className="text-lg font-extrabold font-heading text-[#0B192C]">
                    {LOGIVIS_BRAND.name}
                  </p>
                  <p className="text-xs text-slate-500">
                    Genuine OEM Parts &amp; Tier-1 Car Care · Sri Lanka
                  </p>
                </div>
              </div>
              <p className="mt-2.5 text-xs text-slate-500">
                {LOGIVIS_BRAND.serviceArea} · Tel: {LOGIVIS_BRAND.phoneDisplay} ·{' '}
                {LOGIVIS_BRAND.email}
              </p>
            </div>
            <div className="sm:text-right">
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#C2002F]">
                Order Confirmation &amp; Receipt
              </p>
              <p className="mt-1 text-2xl font-extrabold font-heading text-[#0B192C]">
                {orderCode}
              </p>
              <p className="mt-1 text-xs text-slate-500">Issued {formattedDate}</p>
            </div>
          </div>

          {/* Meta Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 my-6 p-4 rounded-xl bg-[#F8FAFC] border border-slate-200/80">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Order Number
              </p>
              <p className="mt-1 text-sm font-bold text-[#0B192C]">#{order.id}</p>
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Date
              </p>
              <p className="mt-1 text-sm font-semibold text-[#0B192C]">{formattedDate}</p>
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Payment Method
              </p>
              <p className="mt-1 text-sm font-semibold text-[#0B192C] capitalize">
                {order.selected_payment_method}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Total
              </p>
              <p className="mt-1 text-sm font-extrabold text-[#C2002F]">
                {formatCurrency(orderTotal)}
              </p>
            </div>
          </div>

          {/* Order Details Table */}
          <OrderDetailsTable
            order={order}
            subtotal={subtotal}
            discountAmount={discountAmount}
            discountLabel={discountLabel}
            orderTotal={orderTotal}
          />

          {/* Address Section */}
          <section className="grid grid-cols-1 sm:grid-cols-2 gap-5 mt-7">
            <AddressCard
              title="Billed To"
              data={order.billing_data}
              showContact
            />
            <AddressCard title="Shipped To" data={addressData} />
          </section>

          {/* Receipt Footer */}
          <div className="mt-8 pt-5 border-t border-slate-200 flex flex-col sm:flex-row justify-between items-center gap-2 text-xs text-slate-500">
            <span>
              Computer-generated receipt from {LOGIVIS_BRAND.name} — no signature required.
            </span>
            <span className="font-semibold text-slate-700">
              100% Genuine Parts · logivis.com
            </span>
          </div>
        </div>
      </div>

      {/* Screen-only Footer Actions */}
      <div className="mt-6 flex flex-col sm:flex-row items-center justify-between gap-3 print:hidden">
        <p className="text-sm text-slate-500">
          Need help? Contact us at{' '}
          <a
            href={`mailto:${LOGIVIS_BRAND.email}`}
            className="text-[#C2002F] font-semibold hover:underline"
          >
            {LOGIVIS_BRAND.email}
          </a>
        </p>
        <Link
          href="/shop"
          className="px-4 py-2 bg-white border border-slate-300 text-[#0B192C] rounded-xl hover:bg-slate-50 text-sm font-semibold"
        >
          Continue Shopping
        </Link>
      </div>
    </div>
  );
}

const OrderError = ({ message }: { message: string }) => (
  <div className="bg-red-50 border-l-4 border-red-400 p-4 my-6 rounded">
    <p className="text-red-700 font-semibold">{message}</p>
  </div>
);

const OrderDetailsTable = ({
  order,
  subtotal,
  discountAmount,
  discountLabel,
  orderTotal,
}: {
  order: Order;
  subtotal: number;
  discountAmount: number;
  discountLabel: string;
  orderTotal: number;
}) => (
  <section className="mb-6">
    <div className="overflow-x-auto rounded-xl border border-slate-200">
      <table className="w-full text-left border-collapse">
        <thead>
          <tr className="bg-[#0B192C] text-white text-[11px] font-bold uppercase tracking-wider">
            <th className="py-3 px-4">Product</th>
            <th className="py-3 px-4 text-center w-16">Qty</th>
            <th className="py-3 px-4 text-right w-36">Total</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200 text-sm">
          {order.order_data.map((item, idx) => (
            <tr key={`${item.id}-${idx}`} className={idx % 2 === 1 ? 'bg-slate-50/70' : 'bg-white'}>
              <td className="py-3.5 px-4 flex items-center gap-3">
                {item.image_url && (
                  <Image
                    src={item.image_url}
                    alt={item.name}
                    width={44}
                    height={44}
                    className="rounded-lg border border-slate-200 object-cover print:hidden"
                  />
                )}
                <div>
                  <Link
                    href={`/shop/products/${item.id}`}
                    className="font-semibold text-[#0B192C] hover:text-[#C2002F] print:no-underline"
                  >
                    {item.name}
                  </Link>
                  <div className="text-xs text-slate-500">
                    {formatCurrency(item.price)} each
                  </div>
                </div>
              </td>
              <td className="py-3.5 px-4 text-center font-semibold text-slate-700">
                {item.quantity}
              </td>
              <td className="py-3.5 px-4 text-right font-bold text-[#0B192C]">
                {formatCurrency(item.price * item.quantity)}
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot className="bg-[#F8FAFC] text-sm border-t border-slate-200">
          <tr>
            <th colSpan={2} className="py-2.5 px-4 text-right font-medium text-slate-600">
              Subtotal
            </th>
            <td className="py-2.5 px-4 text-right font-semibold text-[#0B192C]">
              {formatCurrency(subtotal)}
            </td>
          </tr>
          {discountAmount > 0 && (
            <tr className="text-emerald-700">
              <th colSpan={2} className="py-2.5 px-4 text-right font-semibold">
                {discountLabel}
              </th>
              <td className="py-2.5 px-4 text-right font-bold">
                -{formatCurrency(discountAmount)}
              </td>
            </tr>
          )}
          <tr className="bg-[#0B192C] text-white">
            <th colSpan={2} className="py-3 px-4 text-right text-xs uppercase tracking-wider font-bold">
              Grand Total ({LOGIVIS_BRAND.currencyCode})
            </th>
            <td className="py-3 px-4 text-right text-base font-extrabold">
              {formatCurrency(orderTotal)}
            </td>
          </tr>
        </tfoot>
      </table>
    </div>
  </section>
);

const AddressCard = ({
  title,
  data,
  showContact,
}: {
  title: string;
  data: AddressData;
  showContact?: boolean;
}) => (
  <div className="bg-[#F8FAFC] border border-slate-200/80 rounded-xl p-5">
    <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2.5">
      {title}
    </h2>
    <address className="not-italic text-sm text-slate-700 space-y-0.5">
      <div className="font-bold text-[#0B192C]">
        {data.firstName} {data.lastName}
      </div>
      {data.companyName && <div>{data.companyName}</div>}
      <div>{data.address1}</div>
      {data.address2 && <div>{data.address2}</div>}
      <div>
        {data.city}, {data.state} {data.zipCode || data.postalCode || ''}
      </div>
      <div>{data.country}</div>
      {showContact && (
        <div className="pt-2 mt-2 border-t border-dashed border-slate-300 text-xs text-slate-600 space-y-0.5">
          {data.phone && <div>Tel: {data.phone}</div>}
          {data.email && <div>Email: {data.email}</div>}
        </div>
      )}
    </address>
  </div>
);
