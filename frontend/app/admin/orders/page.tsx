'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ShoppingBag,
  TrendingUp,
  Clock,
  CheckCircle2,
  Banknote,
  Search,
  RefreshCw,
  Download,
  Printer,
  Package,
  Truck,
  Eye,
  MessageCircle,
  X,
  ArrowUpDown,
  FileSpreadsheet,
  Tag,
} from 'lucide-react';
import { toast } from 'react-toastify';
import { useSiteSettings } from '@/context/SiteSettingsContext';
import {
  AdminOrder,
  FulfillmentStatus,
  PaymentStatus,
  OrderAnalyticsSummary,
  FULFILLMENT_PIPELINE,
  PAYMENT_STATUS_META,
  getFulfillmentMeta,
  getPaymentMeta,
  getOrderCode,
  getOrderTotalAmount,
  getCustomerFullName,
  formatPaymentMethodLabel,
  buildCustomerWhatsAppUrl,
  buildOrdersCsv,
  computeLocalAnalytics,
  extractOrderError,
  fetchAdminOrders,
  fetchOrderAnalytics,
  updateAdminOrder,
  bulkUpdateAdminOrders,
} from '@/services/apiAdminOrders';
import { fetchAdminStaff, type StaffMember } from '@/services/apiStaff';
import {
  openBrandedInvoicePrintWindow,
  openBrandedPackingSlipPrintWindow,
} from '@/utils/printInvoice';
import OrderDetailDrawer from '@/components/Admin/Orders/OrderDetailDrawer';
import OrderDispatchModal from '@/components/Admin/Orders/OrderDispatchModal';

type DateRangeFilter = 'all' | 'today' | '7d' | '30d';
type SortOption = 'newest' | 'oldest' | 'total_desc' | 'total_asc';

function formatShortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function formatShortTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function AdminOrdersManagementPage() {
  const { companyName, logoUrl, convertPrice } = useSiteSettings();
  const formatPrice = useCallback(
    (amount: number) => convertPrice(amount).formatted,
    [convertPrice]
  );

  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [analytics, setAnalytics] = useState<OrderAnalyticsSummary | null>(null);
  const [staffAgents, setStaffAgents] = useState<StaffMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Filters & sorting
  const [statusTab, setStatusTab] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [paymentStatusFilter, setPaymentStatusFilter] = useState<string>('all');
  const [paymentMethodFilter, setPaymentMethodFilter] = useState<string>('all');
  const [dateRange, setDateRange] = useState<DateRangeFilter>('all');
  const [sortBy, setSortBy] = useState<SortOption>('newest');

  // Selection & bulk actions
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [bulkFulfillment, setBulkFulfillment] = useState<FulfillmentStatus>('processing');
  const [bulkPayment, setBulkPayment] = useState<PaymentStatus>('paid');
  const [bulkSaving, setBulkSaving] = useState(false);

  // Inline update state & overlays
  const [updatingOrderId, setUpdatingOrderId] = useState<number | null>(null);
  const [activeDrawerOrder, setActiveDrawerOrder] = useState<AdminOrder | null>(null);
  const [dispatchModalOrder, setDispatchModalOrder] = useState<AdminOrder | null>(null);

  const loadOrders = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const [ordersList, analyticsRes] = await Promise.all([
        fetchAdminOrders(),
        fetchOrderAnalytics().catch(() => null),
      ]);
      setOrders(ordersList);
      setAnalytics(analyticsRes || computeLocalAnalytics(ordersList));
    } catch (err) {
      const msg = extractOrderError(err, 'Failed to load orders.');
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadOrders();
    fetchAdminStaff()
      .then((res) => setStaffAgents(res.results || []))
      .catch(() => setStaffAgents([]));
  }, [loadOrders]);

  const effectiveAnalytics = useMemo(
    () => analytics || computeLocalAnalytics(orders),
    [analytics, orders]
  );

  const paymentMethodsAvailable = useMemo(() => {
    const set = new Set<string>();
    for (const o of orders) {
      if (o.selected_payment_method) set.add(o.selected_payment_method.toLowerCase());
    }
    return Array.from(set).sort();
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const now = Date.now();
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const list = orders.filter((order) => {
      if (statusTab !== 'all' && order.fulfillment !== statusTab) return false;
      if (paymentStatusFilter !== 'all' && order.payment_status !== paymentStatusFilter) return false;
      if (
        paymentMethodFilter !== 'all' &&
        (order.selected_payment_method || '').toLowerCase() !== paymentMethodFilter
      ) {
        return false;
      }

      if (dateRange !== 'all') {
        const ts = new Date(order.created_at).getTime();
        if (dateRange === 'today' && ts < todayStart.getTime()) return false;
        if (dateRange === '7d' && ts < now - 7 * 24 * 60 * 60 * 1000) return false;
        if (dateRange === '30d' && ts < now - 30 * 24 * 60 * 60 * 1000) return false;
      }

      if (!q) return true;
      const code = getOrderCode(order).toLowerCase();
      const customer = getCustomerFullName(order).toLowerCase();
      const email = (order.billing_data?.email || order.user_info?.email || '').toLowerCase();
      const phone = (order.billing_data?.phone || '').toLowerCase();
      const city = (order.billing_data?.city || '').toLowerCase();
      const tracking = (order.tracking_number || '').toLowerCase();
      const promo = (order.coupon_code || '').toLowerCase();
      const itemMatch = (order.order_data || []).some((it) =>
        (it.name || '').toLowerCase().includes(q)
      );

      return (
        code.includes(q) ||
        String(order.id).includes(q) ||
        customer.includes(q) ||
        email.includes(q) ||
        phone.includes(q) ||
        city.includes(q) ||
        tracking.includes(q) ||
        promo.includes(q) ||
        itemMatch
      );
    });

    const sorted = [...list];
    sorted.sort((a, b) => {
      switch (sortBy) {
        case 'oldest':
          return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
        case 'total_desc':
          return getOrderTotalAmount(b) - getOrderTotalAmount(a);
        case 'total_asc':
          return getOrderTotalAmount(a) - getOrderTotalAmount(b);
        case 'newest':
        default:
          return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      }
    });

    return sorted;
  }, [orders, statusTab, searchQuery, paymentStatusFilter, paymentMethodFilter, dateRange, sortBy]);

  const allVisibleSelected =
    filteredOrders.length > 0 && filteredOrders.every((o) => selectedIds.includes(o.id));

  const toggleSelectAll = () => {
    if (allVisibleSelected) setSelectedIds([]);
    else setSelectedIds(filteredOrders.map((o) => o.id));
  };

  const toggleSelectOne = (id: number) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const syncSingleOrder = useCallback((updated: AdminOrder) => {
    setOrders((prev) => {
      const next = prev.map((o) => (o.id === updated.id ? updated : o));
      setAnalytics(computeLocalAnalytics(next));
      return next;
    });
    setActiveDrawerOrder((curr) => (curr?.id === updated.id ? updated : curr));
  }, []);

  const handleQuickFulfillmentChange = async (order: AdminOrder, nextStatus: FulfillmentStatus) => {
    if (nextStatus === order.fulfillment) return;
    setUpdatingOrderId(order.id);
    try {
      const updated = await updateAdminOrder(order.id, { fulfillment: nextStatus });
      syncSingleOrder(updated);
      toast.success(`${getOrderCode(order)} → ${getFulfillmentMeta(nextStatus).label}`);
    } catch (err) {
      toast.error(extractOrderError(err, 'Failed to update order status'));
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const handleBulkUpdate = async (payload: {
    fulfillment?: FulfillmentStatus;
    payment_status?: PaymentStatus;
  }) => {
    if (selectedIds.length === 0) return;
    setBulkSaving(true);
    try {
      const res = await bulkUpdateAdminOrders({
        order_ids: selectedIds,
        ...payload,
      });
      toast.success(`Updated ${res.updated_count} order${res.updated_count === 1 ? '' : 's'}`);
      setSelectedIds([]);
      loadOrders(true);
    } catch (err) {
      toast.error(extractOrderError(err, 'Bulk update failed'));
    } finally {
      setBulkSaving(false);
    }
  };

  const handlePrintInvoice = useCallback(
    (order: AdminOrder) => {
      const opened = openBrandedInvoicePrintWindow(order, {
        companyName,
        logoUrl,
        fulfillmentLabel: getFulfillmentMeta(order.fulfillment).label,
        formatPrice,
      });
      if (!opened) {
        toast.error('Please allow pop-ups in your browser to print invoices.');
      }
    },
    [companyName, logoUrl, formatPrice]
  );

  const handlePrintPackingSlip = useCallback(
    (order: AdminOrder) => {
      const opened = openBrandedPackingSlipPrintWindow(order, {
        companyName,
        logoUrl,
        formatPrice,
      });
      if (!opened) {
        toast.error('Please allow pop-ups in your browser to print packing slips.');
      }
    },
    [companyName, logoUrl, formatPrice]
  );

  const handleExportCsv = (subset?: AdminOrder[]) => {
    const target = subset && subset.length > 0 ? subset : filteredOrders;
    const csv = buildOrdersCsv(target);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `logivis-orders-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success(`Exported ${target.length} order${target.length === 1 ? '' : 's'} to CSV`);
  };

  const deliveredCount = effectiveAnalytics.by_fulfillment?.delivered || 0;
  const completionRate =
    effectiveAnalytics.total_orders > 0
      ? Math.round((deliveredCount / effectiveAnalytics.total_orders) * 100)
      : 0;

  return (
    <div className="space-y-6">
      {/* Executive Midnight Navy Header */}
      <div className="rounded-2xl bg-[#0B192C] text-white p-6 sm:p-8 shadow-sm border border-slate-800/60">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-rose-400">
              Logivis Order Management System
            </p>
            <h1 className="mt-1.5 text-2xl sm:text-3xl font-extrabold font-heading tracking-tight">
              Orders &amp; Fulfillment Operations
            </h1>
            <p className="mt-1.5 text-sm text-slate-300 max-w-2xl">
              Track customer orders, reconcile COD &amp; online payments, assign Sri Lankan
              couriers with tracking numbers, print branded invoices &amp; packing slips, and send
              WhatsApp updates.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => loadOrders(true)}
              disabled={refreshing}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-sm font-semibold text-white transition-colors"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <button
              type="button"
              onClick={() => handleExportCsv()}
              disabled={filteredOrders.length === 0}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 disabled:opacity-40 border border-white/15 text-sm font-semibold text-white transition-colors"
            >
              <Download className="w-4 h-4" />
              Export CSV
            </button>
            <Link
              href="/admin/accounting"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#ff003eeb] hover:bg-[#C2002F] text-sm font-semibold text-white shadow-sm transition-colors"
            >
              <FileSpreadsheet className="w-4 h-4" />
              LKAS Invoices
            </Link>
          </div>
        </div>
      </div>

      {/* KPI Metrics Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Gross Revenue
            </span>
            <span className="h-9 w-9 rounded-xl bg-slate-100 text-[#0B192C] flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </span>
          </div>
          <p className="mt-3 text-2xl sm:text-3xl font-extrabold font-heading text-[#0B192C] tabular-nums">
            {formatPrice(effectiveAnalytics.gross_revenue_lkr)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            AOV: {formatPrice(effectiveAnalytics.average_order_value_lkr)} ·{' '}
            {effectiveAnalytics.today_orders} today
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Active Pipeline
            </span>
            <span className="h-9 w-9 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center">
              <Clock className="w-4 h-4" />
            </span>
          </div>
          <p className="mt-3 text-2xl sm:text-3xl font-extrabold font-heading text-amber-700 tabular-nums">
            {effectiveAnalytics.active_orders}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {effectiveAnalytics.by_fulfillment?.pending || 0} pending ·{' '}
            {effectiveAnalytics.by_fulfillment?.processing || 0} processing
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Delivered Orders
            </span>
            <span className="h-9 w-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4" />
            </span>
          </div>
          <p className="mt-3 text-2xl sm:text-3xl font-extrabold font-heading text-emerald-700 tabular-nums">
            {deliveredCount}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {completionRate}% completion · {effectiveAnalytics.by_fulfillment?.shipped || 0} in
            transit
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              COD Pending Collection
            </span>
            <span className="h-9 w-9 rounded-xl bg-[#FFF0F3] text-[#C2002F] flex items-center justify-center">
              <Banknote className="w-4 h-4" />
            </span>
          </div>
          <p className="mt-3 text-2xl sm:text-3xl font-extrabold font-heading text-[#C2002F] tabular-nums">
            {formatPrice(effectiveAnalytics.cod_pending_lkr)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            Settled Paid: {formatPrice(effectiveAnalytics.paid_revenue_lkr)}
          </p>
        </div>
      </div>

      {/* Main Orders Operations Table Card */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
        {/* Status Pipeline Tabs */}
        <div className="px-5 pt-4 border-b border-slate-200 flex items-center gap-2 overflow-x-auto scrollbar-thin">
          <button
            type="button"
            onClick={() => setStatusTab('all')}
            className={`pb-3 px-3 text-xs font-bold border-b-2 whitespace-nowrap transition-colors ${
              statusTab === 'all'
                ? 'border-[#ff003eeb] text-[#0B192C]'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            All Orders ({effectiveAnalytics.total_orders})
          </button>
          {FULFILLMENT_PIPELINE.map((stage) => {
            const count = effectiveAnalytics.by_fulfillment?.[stage.value] || 0;
            const active = statusTab === stage.value;
            return (
              <button
                key={stage.value}
                type="button"
                onClick={() => setStatusTab(stage.value)}
                className={`pb-3 px-3 inline-flex items-center gap-1.5 text-xs font-bold border-b-2 whitespace-nowrap transition-colors ${
                  active
                    ? 'border-[#ff003eeb] text-[#0B192C]'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <span className={`h-2 w-2 rounded-full ${stage.dotClass}`} />
                {stage.label} ({count})
              </button>
            );
          })}
        </div>

        {/* Search & Advanced Filters Toolbar */}
        <div className="p-5 border-b border-slate-200 flex flex-col xl:flex-row gap-3 items-stretch xl:items-center justify-between">
          <div className="relative flex-1 max-w-lg">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search order #, customer, phone, city, tracking #, promo, or part…"
              aria-label="Search orders"
              className="w-full pl-10 pr-9 py-2.5 rounded-xl border border-slate-300 text-sm text-[#0B1320] placeholder:text-slate-400 focus:border-[#ff003eeb] focus:ring-2 focus:ring-[#ff003eeb]/15 outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={paymentStatusFilter}
              onChange={(e) => setPaymentStatusFilter(e.target.value)}
              aria-label="Filter by payment status"
              className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-700 focus:border-[#ff003eeb] outline-none"
            >
              <option value="all">Payment: All</option>
              {(Object.keys(PAYMENT_STATUS_META) as PaymentStatus[]).map((st) => (
                <option key={st} value={st}>
                  {PAYMENT_STATUS_META[st].label}
                </option>
              ))}
            </select>

            <select
              value={paymentMethodFilter}
              onChange={(e) => setPaymentMethodFilter(e.target.value)}
              aria-label="Filter by payment method"
              className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-700 focus:border-[#ff003eeb] outline-none"
            >
              <option value="all">Method: All</option>
              {paymentMethodsAvailable.map((m) => (
                <option key={m} value={m}>
                  {formatPaymentMethodLabel(m)}
                </option>
              ))}
            </select>

            <select
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value as DateRangeFilter)}
              aria-label="Filter by date range"
              className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-700 focus:border-[#ff003eeb] outline-none"
            >
              <option value="all">All Dates</option>
              <option value="today">Today</option>
              <option value="7d">Last 7 Days</option>
              <option value="30d">Last 30 Days</option>
            </select>

            <div className="relative inline-flex items-center">
              <ArrowUpDown className="w-3.5 h-3.5 text-slate-400 absolute left-3 pointer-events-none" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                aria-label="Sort orders"
                className="pl-8 pr-7 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-700 focus:border-[#ff003eeb] outline-none"
              >
                <option value="newest">Newest First</option>
                <option value="oldest">Oldest First</option>
                <option value="total_desc">Highest Value</option>
                <option value="total_asc">Lowest Value</option>
              </select>
            </div>
          </div>
        </div>

        {/* Contextual Bulk Operations Bar */}
        {selectedIds.length > 0 && (
          <div className="px-5 py-3 bg-[#0B192C] text-white flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs font-semibold flex items-center gap-2">
              <span className="px-2 py-0.5 rounded-md bg-[#ff003eeb] text-white font-bold">
                {selectedIds.length}
              </span>
              order{selectedIds.length === 1 ? '' : 's'} selected
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5">
                <select
                  value={bulkFulfillment}
                  onChange={(e) => setBulkFulfillment(e.target.value as FulfillmentStatus)}
                  aria-label="Bulk fulfillment status"
                  className="px-2.5 py-1.5 rounded-lg bg-white/10 border border-white/20 text-xs text-white focus:outline-none"
                >
                  {FULFILLMENT_PIPELINE.map((st) => (
                    <option key={st.value} value={st.value} className="text-slate-900">
                      Status: {st.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={bulkSaving}
                  onClick={() => handleBulkUpdate({ fulfillment: bulkFulfillment })}
                  className="px-3 py-1.5 rounded-lg bg-white text-[#0B192C] hover:bg-slate-100 text-xs font-semibold disabled:opacity-50"
                >
                  Apply Status
                </button>
              </div>

              <div className="flex items-center gap-1.5 pl-2 border-l border-white/20">
                <select
                  value={bulkPayment}
                  onChange={(e) => setBulkPayment(e.target.value as PaymentStatus)}
                  aria-label="Bulk payment status"
                  className="px-2.5 py-1.5 rounded-lg bg-white/10 border border-white/20 text-xs text-white focus:outline-none"
                >
                  {(Object.keys(PAYMENT_STATUS_META) as PaymentStatus[]).map((st) => (
                    <option key={st} value={st} className="text-slate-900">
                      Payment: {PAYMENT_STATUS_META[st].label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={bulkSaving}
                  onClick={() => handleBulkUpdate({ payment_status: bulkPayment })}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-50"
                >
                  Apply Payment
                </button>
              </div>

              <button
                type="button"
                onClick={() =>
                  handleExportCsv(orders.filter((o) => selectedIds.includes(o.id)))
                }
                className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-semibold"
              >
                Export Selected
              </button>

              <button
                type="button"
                onClick={() => setSelectedIds([])}
                aria-label="Clear selection"
                className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Orders Table Body */}
        {loading && orders.length === 0 ? (
          <div className="p-6 space-y-3 animate-pulse">
            {[...Array(6)].map((_, idx) => (
              <div key={idx} className="h-16 bg-slate-100 rounded-xl" />
            ))}
          </div>
        ) : error && orders.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-semibold text-[#C2002F]">{error}</p>
            <button
              type="button"
              onClick={() => loadOrders()}
              className="mt-4 px-4 py-2 rounded-xl bg-[#0B192C] text-white text-xs font-semibold"
            >
              Retry
            </button>
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="py-16 px-6 text-center">
            <ShoppingBag className="w-11 h-11 text-slate-300 mx-auto mb-3" />
            <p className="text-sm font-bold text-[#0B192C]">No orders match your filters</p>
            <p className="mt-1 text-xs text-slate-500">
              Try clearing your search query, status tab, or payment filters.
            </p>
            {orders.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setStatusTab('all');
                  setSearchQuery('');
                  setPaymentStatusFilter('all');
                  setPaymentMethodFilter('all');
                  setDateRange('all');
                }}
                className="mt-4 px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Reset All Filters
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[980px]">
              <thead>
                <tr className="bg-[#F8FAFC] border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-3.5 pl-5 pr-2 w-10">
                    <input
                      type="checkbox"
                      aria-label="Select all visible orders"
                      checked={allVisibleSelected}
                      onChange={toggleSelectAll}
                      className="rounded border-slate-300 text-[#ff003eeb] focus:ring-[#ff003eeb]"
                    />
                  </th>
                  <th className="py-3.5 px-3">Order &amp; Date</th>
                  <th className="py-3.5 px-3">Customer &amp; City</th>
                  <th className="py-3.5 px-3">Items &amp; Promo</th>
                  <th className="py-3.5 px-3">Total &amp; Payment</th>
                  <th className="py-3.5 px-3">Fulfillment &amp; Courier</th>
                  <th className="py-3.5 pl-3 pr-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredOrders.map((order) => {
                  const code = getOrderCode(order);
                  const total = getOrderTotalAmount(order);
                  const customer = getCustomerFullName(order);
                  const fMeta = getFulfillmentMeta(order.fulfillment);
                  const pMeta = getPaymentMeta(order.payment_status);
                  const isSelected = selectedIds.includes(order.id);
                  const totalQty = (order.order_data || []).reduce(
                    (acc, it) => acc + (Number(it.quantity) || 0),
                    0
                  );
                  const firstItem = order.order_data?.[0]?.name || 'Order items';
                  const extraItems = Math.max(0, (order.order_data?.length || 0) - 1);
                  const waUrl = buildCustomerWhatsAppUrl(order, formatPrice(total));

                  return (
                    <tr
                      key={order.id}
                      className={`transition-colors ${
                        isSelected ? 'bg-rose-50/40' : 'hover:bg-slate-50/80'
                      }`}
                    >
                      <td className="py-4 pl-5 pr-2 align-middle">
                        <input
                          type="checkbox"
                          aria-label={`Select order ${code}`}
                          checked={isSelected}
                          onChange={() => toggleSelectOne(order.id)}
                          className="rounded border-slate-300 text-[#ff003eeb] focus:ring-[#ff003eeb]"
                        />
                      </td>

                      {/* Order Ref & Timestamp */}
                      <td className="py-4 px-3">
                        <button
                          type="button"
                          onClick={() => setActiveDrawerOrder(order)}
                          className="font-mono font-extrabold text-[#0B192C] hover:text-[#C2002F] transition-colors text-left"
                        >
                          {code}
                        </button>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {formatShortDate(order.created_at)} · {formatShortTime(order.created_at)}
                        </div>
                      </td>

                      {/* Customer */}
                      <td className="py-4 px-3">
                        <div className="font-semibold text-[#0B1320]">{customer}</div>
                        <div className="text-xs text-slate-500">
                          {order.billing_data?.phone || order.billing_data?.email || 'No contact'}
                          {order.billing_data?.city ? ` · ${order.billing_data.city}` : ''}
                        </div>
                      </td>

                      {/* Items & Promo */}
                      <td className="py-4 px-3 max-w-[240px]">
                        <p className="text-xs font-semibold text-slate-800 truncate" title={firstItem}>
                          {firstItem}
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                          <span>
                            {totalQty} unit{totalQty === 1 ? '' : 's'}
                            {extraItems > 0 ? ` (+${extraItems} more)` : ''}
                          </span>
                          {order.coupon_code && (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 font-mono font-bold text-[10px]">
                              <Tag className="w-2.5 h-2.5" />
                              {order.coupon_code}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Total & Payment */}
                      <td className="py-4 px-3">
                        <div className="font-extrabold text-[#0B192C] tabular-nums whitespace-nowrap">
                          {formatPrice(total)}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10.5px] font-bold border ${pMeta.badgeClass}`}
                          >
                            {pMeta.label}
                          </span>
                          <span className="text-[11px] text-slate-500">
                            {formatPaymentMethodLabel(order.selected_payment_method)}
                          </span>
                        </div>
                      </td>

                      {/* Fulfillment inline selector + courier */}
                      <td className="py-4 px-3">
                        <select
                          value={order.fulfillment}
                          disabled={updatingOrderId === order.id}
                          aria-label={`Fulfillment status for ${code}`}
                          onChange={(e) =>
                            handleQuickFulfillmentChange(
                              order,
                              e.target.value as FulfillmentStatus
                            )
                          }
                          className={`px-2.5 py-1 rounded-lg text-xs font-bold border outline-none cursor-pointer transition-colors disabled:opacity-50 ${fMeta.badgeClass}`}
                        >
                          {FULFILLMENT_PIPELINE.map((st) => (
                            <option
                              key={st.value}
                              value={st.value}
                              className="bg-white text-slate-900"
                            >
                              {st.label}
                            </option>
                          ))}
                        </select>
                        {order.tracking_number ? (
                          <div className="mt-1 text-[11px] font-mono text-slate-600 flex items-center gap-1">
                            <Truck className="w-3 h-3 text-slate-400" />
                            <span>{order.tracking_number}</span>
                          </div>
                        ) : order.courier_provider ? (
                          <div className="mt-1 text-[11px] text-slate-500">
                            {order.courier_provider}
                          </div>
                        ) : null}
                      </td>

                      {/* Quick Actions */}
                      <td className="py-4 pl-3 pr-5 text-right">
                        <div className="inline-flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => setActiveDrawerOrder(order)}
                            title="Inspect order, timeline & notes"
                            aria-label={`Inspect order ${code}`}
                            className="p-2 rounded-lg text-slate-500 hover:text-[#0B192C] hover:bg-slate-100 transition-colors"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDispatchModalOrder(order)}
                            title="Dispatch & tracking number"
                            aria-label={`Dispatch order ${code}`}
                            className="p-2 rounded-lg text-slate-500 hover:text-blue-700 hover:bg-blue-50 transition-colors"
                          >
                            <Truck className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handlePrintInvoice(order)}
                            title="Print branded invoice"
                            aria-label={`Print invoice for ${code}`}
                            className="p-2 rounded-lg text-slate-500 hover:text-[#C2002F] hover:bg-[#FFF0F3] transition-colors"
                          >
                            <Printer className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handlePrintPackingSlip(order)}
                            title="Print warehouse packing slip"
                            aria-label={`Print packing slip for ${code}`}
                            className="p-2 rounded-lg text-slate-500 hover:text-amber-700 hover:bg-amber-50 transition-colors"
                          >
                            <Package className="w-4 h-4" />
                          </button>
                          {waUrl && (
                            <a
                              href={waUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="Send WhatsApp update to customer"
                              aria-label={`WhatsApp customer for ${code}`}
                              className="p-2 rounded-lg text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 transition-colors"
                            >
                              <MessageCircle className="w-4 h-4" />
                            </a>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Footer summary */}
        {!loading && orders.length > 0 && (
          <div className="px-5 py-3.5 bg-[#F8FAFC] border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <span>
              Showing <strong className="text-[#0B192C]">{filteredOrders.length}</strong> of{' '}
              <strong className="text-[#0B192C]">{orders.length}</strong> orders
            </span>
            <span>Click any Order # to open full pipeline, notes, LKAS Tax PDF &amp; audit trail</span>
          </div>
        )}
      </div>

      {/* Order Detail Slide-Over Drawer */}
      {activeDrawerOrder && (
        <OrderDetailDrawer
          order={activeDrawerOrder}
          staffAgents={staffAgents}
          formatPrice={formatPrice}
          onClose={() => setActiveDrawerOrder(null)}
          onOrderUpdated={syncSingleOrder}
          onPrintInvoice={handlePrintInvoice}
          onPrintPackingSlip={handlePrintPackingSlip}
        />
      )}

      {/* Quick Dispatch Modal */}
      {dispatchModalOrder && (
        <OrderDispatchModal
          order={dispatchModalOrder}
          staffAgents={staffAgents}
          formatPrice={formatPrice}
          onClose={() => setDispatchModalOrder(null)}
          onDispatched={(updated) => {
            syncSingleOrder(updated);
            setDispatchModalOrder(null);
          }}
        />
      )}
    </div>
  );
}
