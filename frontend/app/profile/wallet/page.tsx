'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowUpRight,
  ExternalLink,
  Receipt,
  RefreshCw,
  Search,
  ShoppingBag,
  Tag,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useSiteSettings } from '@/context/SiteSettingsContext';
import { fetchUserOrders } from '@/services/apiProducts';

interface OrderItemRecord {
  id: number;
  name?: string;
  price?: number | string;
  quantity?: number;
}

interface OrderRecord {
  id: number;
  order_number?: string;
  total?: number | string;
  selected_payment_method?: string;
  payment_status?: string;
  fulfillment?: string;
  coupon_code?: string | null;
  created_at?: string;
  order_data?: OrderItemRecord[];
}

type StatusBucket = 'completed' | 'pending' | 'cancelled';

interface RealTransaction {
  id: number;
  reference: string;
  description: string;
  itemCount: number;
  paymentMethod: string;
  couponCode: string | null;
  amount: number;
  dateIso: string;
  dateFormatted: string;
  rawStatus: string;
  bucket: StatusBucket;
  isRefundOrCancelled: boolean;
}

const PAYMENT_METHOD_LABELS: Record<string, string> = {
  cod: 'Cash on Delivery',
  cash_on_delivery: 'Cash on Delivery',
  payhere: 'PayHere',
  koko: 'Koko BNPL',
  mintpay: 'Mintpay',
  bank_transfer: 'Bank Transfer',
  card: 'Card Payment',
  credit_card: 'Card Payment',
};

function formatPaymentMethod(raw?: string): string {
  if (!raw || !raw.trim()) return 'Standard Payment';
  const normalized = raw.trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (PAYMENT_METHOD_LABELS[normalized]) {
    return PAYMENT_METHOD_LABELS[normalized];
  }
  return raw
    .trim()
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function formatTransactionDate(iso?: string): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}

function calculateOrderAmount(order: OrderRecord): number {
  if (order.total !== undefined && order.total !== null && order.total !== '') {
    const parsed = Number(order.total);
    if (Number.isFinite(parsed)) return parsed;
  }
  if (!Array.isArray(order.order_data)) return 0;
  return order.order_data.reduce((sum, item) => {
    const price = Number(item.price) || 0;
    const qty = Number(item.quantity) || 0;
    return sum + price * qty;
  }, 0);
}

function resolveStatus(order: OrderRecord): {
  rawStatus: string;
  bucket: StatusBucket;
  isRefundOrCancelled: boolean;
} {
  const payment = (order.payment_status || '').toLowerCase().trim();
  const fulfillment = (order.fulfillment || '').toLowerCase().trim();

  if (payment === 'refunded' || fulfillment === 'refunded') {
    return { rawStatus: 'Refunded', bucket: 'cancelled', isRefundOrCancelled: true };
  }
  if (payment === 'cancelled' || payment === 'failed' || fulfillment === 'cancelled') {
    return {
      rawStatus: payment === 'failed' ? 'Failed' : 'Cancelled',
      bucket: 'cancelled',
      isRefundOrCancelled: true,
    };
  }
  if (payment === 'paid' || fulfillment === 'delivered' || fulfillment === 'completed') {
    return {
      rawStatus: payment === 'paid' ? 'Paid' : 'Completed',
      bucket: 'completed',
      isRefundOrCancelled: false,
    };
  }
  const label = fulfillment
    ? fulfillment.charAt(0).toUpperCase() + fulfillment.slice(1)
    : 'Pending';
  return { rawStatus: label, bucket: 'pending', isRefundOrCancelled: false };
}

function mapOrderToTransaction(order: OrderRecord): RealTransaction {
  const items = Array.isArray(order.order_data) ? order.order_data : [];
  const itemCount = items.reduce((acc, item) => acc + (Number(item.quantity) || 1), 0);
  const firstItemName = items[0]?.name?.trim();
  const reference = order.order_number?.trim() || `ORD-${order.id}`;

  let description = `Order #${reference}`;
  if (firstItemName) {
    description =
      items.length > 1
        ? `${firstItemName} + ${items.length - 1} more item${items.length - 1 === 1 ? '' : 's'}`
        : firstItemName;
  }

  const { rawStatus, bucket, isRefundOrCancelled } = resolveStatus(order);

  return {
    id: order.id,
    reference,
    description,
    itemCount,
    paymentMethod: formatPaymentMethod(order.selected_payment_method),
    couponCode: order.coupon_code?.trim() || null,
    amount: calculateOrderAmount(order),
    dateIso: order.created_at || '',
    dateFormatted: formatTransactionDate(order.created_at),
    rawStatus,
    bucket,
    isRefundOrCancelled,
  };
}

const STATUS_BADGE_STYLES: Record<StatusBucket, string> = {
  completed: 'bg-emerald-50 text-[#3F7D1E] border-emerald-200/80',
  pending: 'bg-amber-50 text-amber-800 border-amber-200/80',
  cancelled: 'bg-slate-100 text-slate-600 border-slate-200/80',
};

export default function CustomerTransactionsPage() {
  const { user, loading: authLoading } = useAuth();
  const { baseCurrency, selectedCurrency, convertPrice } = useSiteSettings();
  const activeCurrency = selectedCurrency || baseCurrency || 'LKR';

  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'all' | StatusBucket>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const loadTransactions = useCallback(async () => {
    if (!user?.id) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const response = await fetchUserOrders(user.id);
      const rawOrders: OrderRecord[] = Array.isArray(response)
        ? response
        : Array.isArray(response?.results)
          ? response.results
          : [];
      setOrders(rawOrders);
    } catch (err) {
      console.error('Failed to load transactions:', err);
      setError('Unable to load your transaction history right now. Please try again.');
      setOrders([]);
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    if (!authLoading) {
      loadTransactions();
    }
  }, [authLoading, loadTransactions]);

  const transactions = useMemo(
    () => orders.map(mapOrderToTransaction),
    [orders]
  );

  const counts = useMemo(() => {
    return transactions.reduce(
      (acc, txn) => {
        acc.all += 1;
        acc[txn.bucket] += 1;
        return acc;
      },
      { all: 0, completed: 0, pending: 0, cancelled: 0 }
    );
  }, [transactions]);

  const totalSpent = useMemo(
    () =>
      transactions
        .filter((txn) => !txn.isRefundOrCancelled)
        .reduce((sum, txn) => sum + txn.amount, 0),
    [transactions]
  );

  const filteredTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return transactions.filter((txn) => {
      if (statusFilter !== 'all' && txn.bucket !== statusFilter) return false;
      if (!q) return true;
      return (
        txn.reference.toLowerCase().includes(q) ||
        txn.description.toLowerCase().includes(q) ||
        txn.paymentMethod.toLowerCase().includes(q) ||
        txn.rawStatus.toLowerCase().includes(q)
      );
    });
  }, [transactions, statusFilter, searchQuery]);

  const isBusy = authLoading || loading;

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200/80 pb-5">
        <div>
          <h1 className="font-heading text-2xl font-bold tracking-[-0.02em] text-[#0B1320] flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0B192C] text-white">
              <Receipt className="h-5 w-5" aria-hidden="true" />
            </span>
            Transaction History
          </h1>
          <p className="mt-1.5 text-sm text-[#475569]">
            All order payment transactions displayed in your base currency ({activeCurrency}).
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <span className="inline-flex items-center rounded-lg border border-slate-200/90 bg-white px-3 py-1.5 font-mono text-xs font-semibold text-[#0B1320]">
            {activeCurrency}
          </span>
          <button
            type="button"
            onClick={loadTransactions}
            disabled={isBusy}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200/90 bg-white px-3 py-1.5 text-xs font-semibold text-[#0B1320] hover:bg-slate-50 hover:border-slate-300 transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isBusy ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Transaction List Card */}
      <section className="rounded-2xl border border-slate-200/80 bg-white shadow-sm overflow-hidden">
        {/* Toolbar: Filters, Search & Real Totals */}
        <div className="border-b border-slate-100 bg-slate-50/60 p-4 sm:p-5 space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            {/* Status Filter Tabs */}
            <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Filter transactions by status">
              {(
                [
                  { key: 'all', label: 'All' },
                  { key: 'completed', label: 'Completed' },
                  { key: 'pending', label: 'Pending' },
                  { key: 'cancelled', label: 'Cancelled' },
                ] as const
              ).map((tab) => {
                const active = statusFilter === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setStatusFilter(tab.key)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                      active
                        ? 'bg-[#0B192C] text-white shadow-sm'
                        : 'bg-white text-slate-600 border border-slate-200/90 hover:border-slate-300 hover:text-[#0B1320]'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`rounded px-1.5 py-0.5 font-mono text-[10px] ${
                        active ? 'bg-white/15 text-white' : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {counts[tab.key]}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Search Input */}
            <div className="relative w-full md:w-64">
              <Search
                className="pointer-events-none h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search order, item, or method…"
                aria-label="Search transactions"
                className="w-full h-9 rounded-lg border border-slate-200/90 bg-white pl-8 pr-3 text-xs text-[#0B1320] placeholder:text-slate-400 focus:outline-none focus:border-[#0B192C] focus:ring-2 focus:ring-[#0B192C]/10"
              />
            </div>
          </div>

          {!isBusy && transactions.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/60 text-xs text-slate-500">
              <span>
                Showing <strong className="text-[#0B1320]">{filteredTransactions.length}</strong> of{' '}
                <strong className="text-[#0B1320]">{transactions.length}</strong> transaction
                {transactions.length === 1 ? '' : 's'}
              </span>
              <span>
                Total spent:{' '}
                <strong className="font-mono text-[#0B1320] tabular-nums">
                  {convertPrice(totalSpent).formatted}
                </strong>
              </span>
            </div>
          )}
        </div>

        {/* Error State */}
        {error && (
          <div
            role="alert"
            className="m-5 flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
          >
            <div className="flex items-center gap-2.5">
              <AlertCircle className="h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={loadTransactions}
              className="shrink-0 rounded-lg bg-white px-3 py-1 text-xs font-semibold text-red-700 border border-red-200 hover:bg-red-100 transition-colors"
            >
              Retry
            </button>
          </div>
        )}

        {/* Loading Skeleton */}
        {isBusy && (
          <div className="divide-y divide-slate-100" aria-busy="true" aria-label="Loading transactions">
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="p-5 flex items-center justify-between gap-4 animate-pulse">
                <div className="flex items-center gap-3.5 min-w-0 flex-1">
                  <div className="h-10 w-10 rounded-xl bg-slate-200/80 shrink-0" />
                  <div className="space-y-2 flex-1 max-w-md">
                    <div className="h-4 w-3/4 rounded bg-slate-200/80" />
                    <div className="h-3 w-1/2 rounded bg-slate-100" />
                  </div>
                </div>
                <div className="space-y-2 text-right">
                  <div className="h-4 w-24 rounded bg-slate-200/80 ml-auto" />
                  <div className="h-4 w-16 rounded bg-slate-100 ml-auto" />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Empty State (No Orders Yet) */}
        {!isBusy && !error && transactions.length === 0 && (
          <div className="px-6 py-14 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
              <ShoppingBag className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="mt-4 font-heading text-base font-bold text-[#0B1320]">
              No transactions yet
            </h2>
            <p className="mt-1.5 text-sm text-slate-500 max-w-sm mx-auto">
              Your order payments and refunds will appear here automatically once you place an order.
            </p>
            <div className="mt-6">
              <Link
                href="/shop"
                className="inline-flex items-center gap-2 rounded-xl bg-[#ff003eeb] hover:bg-[#C2002F] px-5 py-2.5 text-sm font-semibold text-white transition-colors"
              >
                <span>Browse parts</span>
              </Link>
            </div>
          </div>
        )}

        {/* Empty Search/Filter Result */}
        {!isBusy && !error && transactions.length > 0 && filteredTransactions.length === 0 && (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-semibold text-[#0B1320]">No matching transactions</p>
            <p className="mt-1 text-xs text-slate-500">
              Try adjusting your status filter or search query.
            </p>
            <button
              type="button"
              onClick={() => {
                setStatusFilter('all');
                setSearchQuery('');
              }}
              className="mt-4 rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-[#0B1320] hover:bg-slate-50 transition-colors"
            >
              Reset filters
            </button>
          </div>
        )}

        {/* Real Transaction List */}
        {!isBusy && !error && filteredTransactions.length > 0 && (
          <ul className="divide-y divide-slate-100">
            {filteredTransactions.map((txn) => (
              <li
                key={txn.id}
                className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors"
              >
                <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${
                      txn.isRefundOrCancelled
                        ? 'bg-slate-50 border-slate-200 text-slate-500'
                        : txn.bucket === 'completed'
                          ? 'bg-emerald-50 border-emerald-200/70 text-[#3F7D1E]'
                          : 'bg-amber-50 border-amber-200/70 text-amber-700'
                    }`}
                  >
                    {txn.isRefundOrCancelled ? (
                      <ArrowDownLeft className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <Link
                        href={`/orders/${txn.id}`}
                        className="font-semibold text-sm text-[#0B1320] hover:text-[#C2002F] transition-colors truncate max-w-full inline-flex items-center gap-1.5"
                      >
                        <span className="truncate">{txn.description}</span>
                        <ExternalLink className="h-3 w-3 shrink-0 text-slate-400" aria-hidden="true" />
                      </Link>
                    </div>

                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                      <span className="font-mono font-medium text-slate-600">{txn.reference}</span>
                      <span aria-hidden="true" className="text-slate-300">•</span>
                      <span>{txn.dateFormatted}</span>
                      <span aria-hidden="true" className="text-slate-300">•</span>
                      <span>{txn.paymentMethod}</span>
                      {txn.couponCode && (
                        <>
                          <span aria-hidden="true" className="text-slate-300">•</span>
                          <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-600">
                            <Tag className="h-2.5 w-2.5" aria-hidden="true" />
                            {txn.couponCode}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-center gap-1.5 pl-[54px] sm:pl-0 shrink-0">
                  <span
                    className={`font-mono text-base font-bold tabular-nums ${
                      txn.isRefundOrCancelled ? 'text-slate-400 line-through' : 'text-[#0B1320]'
                    }`}
                  >
                    {convertPrice(txn.amount).formatted}
                  </span>
                  <span
                    className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${STATUS_BADGE_STYLES[txn.bucket]}`}
                  >
                    {txn.rawStatus}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
