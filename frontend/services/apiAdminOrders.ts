import axiosInstance from '@/services/AxiosInstance';
import { LOGIVIS_BRAND } from '@/config/brand';

export type FulfillmentStatus =
  | 'pending'
  | 'confirmed'
  | 'processing'
  | 'shipped'
  | 'delivered'
  | 'cancelled';

export type PaymentStatus =
  | 'pending'
  | 'paid'
  | 'cod_pending'
  | 'failed'
  | 'refunded'
  | 'cancelled';

export interface AdminOrderItem {
  id: number;
  name: string;
  sku?: string;
  price: number;
  quantity: number;
  image_url?: string | null;
}

export interface OrderAddress {
  firstName?: string;
  lastName?: string;
  companyName?: string;
  email?: string;
  phone?: string;
  address1?: string;
  address2?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  zipCode?: string;
  country?: string;
  _pricing?: {
    subtotal?: number;
    discount_amount?: number;
    discount_label?: string | null;
    total?: number;
  };
}

export interface OrderTimelineEvent {
  event: string;
  status?: string;
  actor: string;
  note?: string;
  timestamp: string;
}

export interface OrderInternalNote {
  id: string;
  author: string;
  text: string;
  created_at: string;
}

export interface AdminOrder {
  id: number;
  order_number?: string;
  user?: string;
  user_info?: {
    id: number;
    username: string;
    first_name: string;
    last_name: string;
    email: string;
  };
  billing_data: OrderAddress;
  shipping_data?: OrderAddress | null;
  ship_to_different_address: boolean;
  order_data: AdminOrderItem[];
  selected_payment_method: string;
  coupon_code?: string | null;
  subtotal?: number;
  discount_amount?: number;
  discount_label?: string | null;
  total?: number;
  fulfillment: FulfillmentStatus;
  payment_status: PaymentStatus;
  courier_provider?: string;
  tracking_number?: string;
  estimated_delivery?: string;
  assigned_staff_id?: number | null;
  assigned_staff_name?: string;
  notes?: string;
  internal_notes?: OrderInternalNote[];
  timeline?: OrderTimelineEvent[];
  created_at: string;
}

export interface OrderAnalyticsSummary {
  total_orders: number;
  active_orders: number;
  gross_revenue_lkr: number;
  paid_revenue_lkr: number;
  cod_pending_lkr: number;
  discount_total_lkr: number;
  average_order_value_lkr: number;
  today_orders: number;
  today_revenue_lkr: number;
  week_orders: number;
  week_revenue_lkr: number;
  by_fulfillment: Record<string, number>;
  by_payment: Record<string, number>;
}

export const FULFILLMENT_PIPELINE: Array<{
  value: FulfillmentStatus;
  label: string;
  badgeClass: string;
  dotClass: string;
}> = [
  {
    value: 'pending',
    label: 'Pending',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    dotClass: 'bg-amber-500',
  },
  {
    value: 'confirmed',
    label: 'Confirmed',
    badgeClass: 'bg-sky-50 text-sky-800 border-sky-200',
    dotClass: 'bg-sky-500',
  },
  {
    value: 'processing',
    label: 'Processing',
    badgeClass: 'bg-indigo-50 text-indigo-800 border-indigo-200',
    dotClass: 'bg-indigo-500',
  },
  {
    value: 'shipped',
    label: 'Shipped',
    badgeClass: 'bg-blue-50 text-blue-800 border-blue-200',
    dotClass: 'bg-blue-600',
  },
  {
    value: 'delivered',
    label: 'Delivered',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    dotClass: 'bg-emerald-500',
  },
  {
    value: 'cancelled',
    label: 'Cancelled',
    badgeClass: 'bg-[#FFF0F3] text-[#991B1B] border-rose-200',
    dotClass: 'bg-[#C2002F]',
  },
];

export const PAYMENT_STATUS_META: Record<
  PaymentStatus,
  { label: string; badgeClass: string }
> = {
  paid: { label: 'Paid', badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
  cod_pending: { label: 'COD Pending', badgeClass: 'bg-amber-50 text-amber-800 border-amber-200' },
  pending: { label: 'Pending', badgeClass: 'bg-slate-100 text-slate-700 border-slate-200' },
  failed: { label: 'Failed', badgeClass: 'bg-rose-50 text-rose-800 border-rose-200' },
  refunded: { label: 'Refunded', badgeClass: 'bg-purple-50 text-purple-800 border-purple-200' },
  cancelled: { label: 'Cancelled', badgeClass: 'bg-slate-100 text-slate-500 border-slate-200' },
};

export const SRI_LANKA_COURIERS = [
  'Domex Courier',
  'PromptX Express',
  'Pronto Lanka',
  'Koombiyo Delivery',
  'Certis Lanka',
  'Logivis Fleet',
  'Store Pickup',
] as const;

export function getFulfillmentMeta(status?: string) {
  return (
    FULFILLMENT_PIPELINE.find((item) => item.value === status) || FULFILLMENT_PIPELINE[0]
  );
}

export function getPaymentMeta(status?: string) {
  return (
    PAYMENT_STATUS_META[(status as PaymentStatus) || 'pending'] || PAYMENT_STATUS_META.pending
  );
}

export function getOrderCode(order: Pick<AdminOrder, 'id' | 'order_number'>): string {
  return order.order_number || `LGV-${String(order.id).padStart(5, '0')}`;
}

export function getOrderTotalAmount(order: AdminOrder): number {
  if (typeof order.total === 'number' && Number.isFinite(order.total)) return order.total;
  const snapTotal = order.billing_data?._pricing?.total;
  if (typeof snapTotal === 'number' && Number.isFinite(snapTotal)) return snapTotal;
  return (order.order_data || []).reduce(
    (sum, item) => sum + (Number(item.price) || 0) * (Number(item.quantity) || 0),
    0
  );
}

export function formatPaymentMethodLabel(method?: string): string {
  if (!method) return 'Standard';
  const normalized = method.trim().toLowerCase();
  const map: Record<string, string> = {
    cod: 'Cash on Delivery',
    cash_on_delivery: 'Cash on Delivery',
    payhere: 'PayHere',
    koko: 'Koko Pay',
    mintpay: 'Mintpay',
    card: 'Card',
    bank_transfer: 'Bank Transfer',
  };
  return map[normalized] || method.replace(/[_-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export function getCustomerFullName(order: AdminOrder): string {
  const first = order.billing_data?.firstName || order.user_info?.first_name || '';
  const last = order.billing_data?.lastName || order.user_info?.last_name || '';
  const combined = `${first} ${last}`.trim();
  return combined || order.user_info?.username || order.user || 'Customer';
}

export function buildCustomerWhatsAppUrl(order: AdminOrder, formattedTotal: string): string | null {
  const rawPhone = (order.billing_data?.phone || order.shipping_data?.phone || '').replace(/[^\d+]/g, '');
  if (!rawPhone) return null;
  let phoneDigits = rawPhone.replace(/^\+/, '');
  if (phoneDigits.startsWith('0') && phoneDigits.length === 10) {
    phoneDigits = `94${phoneDigits.slice(1)}`;
  }

  const orderCode = getOrderCode(order);
  const name = getCustomerFullName(order);
  const statusLabel = getFulfillmentMeta(order.fulfillment).label;
  const lines = [
    `Hello ${name}, this is ${LOGIVIS_BRAND.name}.`,
    `Order ${orderCode} (${formattedTotal}) is currently: *${statusLabel}*.`,
  ];
  if (order.tracking_number) {
    lines.push(
      `Tracking #: ${order.tracking_number}` +
        (order.courier_provider ? ` via ${order.courier_provider}` : '')
    );
  }
  if (order.estimated_delivery) {
    lines.push(`Estimated Delivery: ${order.estimated_delivery}`);
  }
  lines.push(`Need help? Reply here or call ${LOGIVIS_BRAND.phoneDisplay}.`);

  return `https://wa.me/${phoneDigits}?text=${encodeURIComponent(lines.join('\n'))}`;
}

export function buildOrdersCsv(orders: AdminOrder[]): string {
  const headers = [
    'Order Ref',
    'Order ID',
    'Date',
    'Customer',
    'Email',
    'Phone',
    'City',
    'Items Count',
    'Subtotal (LKR)',
    'Discount (LKR)',
    'Promo Code',
    'Total (LKR)',
    'Payment Method',
    'Payment Status',
    'Fulfillment',
    'Courier',
    'Tracking Number',
  ];

  const escapeCsv = (val: unknown) => {
    const str = val == null ? '' : String(val);
    if (/[",\n]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
    return str;
  };

  const rows = orders.map((o) => {
    const total = getOrderTotalAmount(o);
    const subtotal = typeof o.subtotal === 'number' ? o.subtotal : total;
    const discount = typeof o.discount_amount === 'number' ? o.discount_amount : 0;
    const qtyCount = (o.order_data || []).reduce((acc, it) => acc + (Number(it.quantity) || 0), 0);
    return [
      getOrderCode(o),
      o.id,
      o.created_at,
      getCustomerFullName(o),
      o.billing_data?.email || o.user_info?.email || '',
      o.billing_data?.phone || '',
      o.billing_data?.city || '',
      qtyCount,
      subtotal.toFixed(2),
      discount.toFixed(2),
      o.coupon_code || '',
      total.toFixed(2),
      formatPaymentMethodLabel(o.selected_payment_method),
      getPaymentMeta(o.payment_status).label,
      getFulfillmentMeta(o.fulfillment).label,
      o.courier_provider || '',
      o.tracking_number || '',
    ];
  });

  return [headers, ...rows].map((row) => row.map(escapeCsv).join(',')).join('\n');
}

export function computeLocalAnalytics(orders: AdminOrder[]): OrderAnalyticsSummary {
  const by_fulfillment: Record<string, number> = {
    pending: 0,
    confirmed: 0,
    processing: 0,
    shipped: 0,
    delivered: 0,
    cancelled: 0,
  };
  const by_payment: Record<string, number> = {
    pending: 0,
    paid: 0,
    cod_pending: 0,
    failed: 0,
    refunded: 0,
    cancelled: 0,
  };

  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const weekAgo = now.getTime() - 7 * 24 * 60 * 60 * 1000;

  let gross = 0;
  let paid = 0;
  let codPending = 0;
  let discountTotal = 0;
  let todayOrders = 0;
  let todayRev = 0;
  let weekOrders = 0;
  let weekRev = 0;

  for (const o of orders) {
    const f = o.fulfillment || 'pending';
    const p = o.payment_status || 'pending';
    const total = getOrderTotalAmount(o);
    const discount = Number(o.discount_amount) || 0;

    by_fulfillment[f] = (by_fulfillment[f] || 0) + 1;
    by_payment[p] = (by_payment[p] || 0) + 1;

    if (f !== 'cancelled') {
      gross += total;
      discountTotal += discount;
      if (p === 'paid') paid += total;
      if (p === 'cod_pending') codPending += total;

      const createdTs = new Date(o.created_at).getTime();
      if (createdTs >= todayStart) {
        todayOrders += 1;
        todayRev += total;
      }
      if (createdTs >= weekAgo) {
        weekOrders += 1;
        weekRev += total;
      }
    }
  }

  const nonCancelled = orders.length - (by_fulfillment.cancelled || 0);
  return {
    total_orders: orders.length,
    active_orders:
      (by_fulfillment.pending || 0) +
      (by_fulfillment.confirmed || 0) +
      (by_fulfillment.processing || 0),
    gross_revenue_lkr: Math.round(gross * 100) / 100,
    paid_revenue_lkr: Math.round(paid * 100) / 100,
    cod_pending_lkr: Math.round(codPending * 100) / 100,
    discount_total_lkr: Math.round(discountTotal * 100) / 100,
    average_order_value_lkr: nonCancelled > 0 ? Math.round((gross / nonCancelled) * 100) / 100 : 0,
    today_orders: todayOrders,
    today_revenue_lkr: Math.round(todayRev * 100) / 100,
    week_orders: weekOrders,
    week_revenue_lkr: Math.round(weekRev * 100) / 100,
    by_fulfillment,
    by_payment,
  };
}

export function extractOrderError(err: any, fallback = 'Order action failed. Please try again.'): string {
  const data = err?.response?.data;
  if (!data) return err?.message || fallback;
  if (typeof data === 'string') return data;
  if (typeof data.error === 'string') return data.error;
  if (typeof data.detail === 'string') return data.detail;
  return fallback;
}

export async function fetchAdminOrders(): Promise<AdminOrder[]> {
  const response = await axiosInstance.get('/product-orders/');
  const data = response.data;
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.results)) return data.results;
  return [];
}

export async function fetchOrderAnalytics(): Promise<OrderAnalyticsSummary> {
  const response = await axiosInstance.get('/product-orders/analytics/');
  return response.data;
}

export async function updateAdminOrder(
  orderId: number,
  payload: Partial<{
    fulfillment: FulfillmentStatus;
    payment_status: PaymentStatus;
    courier_provider: string;
    tracking_number: string;
    estimated_delivery: string;
    assigned_staff_id: number | null;
    assigned_staff_name: string;
    notes: string;
  }>
): Promise<AdminOrder> {
  const response = await axiosInstance.patch(`/product-orders/${orderId}/`, payload);
  return response.data;
}

export async function dispatchAdminOrder(
  orderId: number,
  payload: {
    courier_provider: string;
    tracking_number: string;
    estimated_delivery?: string;
    assigned_staff_id?: number | null;
    assigned_staff_name?: string;
    mark_shipped?: boolean;
  }
): Promise<AdminOrder> {
  const response = await axiosInstance.post(`/product-orders/${orderId}/dispatch/`, payload);
  return response.data;
}

export async function addAdminOrderNote(
  orderId: number,
  text: string
): Promise<AdminOrder> {
  const response = await axiosInstance.post(`/product-orders/${orderId}/add-note/`, { text });
  return response.data;
}

export async function bulkUpdateAdminOrders(payload: {
  order_ids: number[];
  fulfillment?: FulfillmentStatus;
  payment_status?: PaymentStatus;
}): Promise<{ updated_count: number; updated_ids: number[] }> {
  const response = await axiosInstance.post('/product-orders/bulk-update/', payload);
  return response.data;
}
