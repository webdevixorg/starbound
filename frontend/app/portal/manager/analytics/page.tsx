'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
  Users,
  DollarSign,
  Package,
  Wrench,
  Truck,
  CalendarDays,
  Activity,
} from 'lucide-react';
import Link from 'next/link';
import axiosInstance from '@/services/AxiosInstance';
import { formatCurrency } from '@/helpers/common';

interface ChartBucket {
  label: string;
  revenue: number;
  orders: number;
}

interface ActivityItem {
  id: string;
  type: 'job' | 'order';
  title: string;
  entity: string;
  time: string;
  amount: string | null;
}

const RANGE_DAYS: Record<string, number> = {
  '24h': 1,
  '7d': 7,
  '30d': 30,
  '1y': 365,
};

export default function ManagerAnalyticsDashboard() {
  const [timeRange, setTimeRange] = useState<'24h' | '7d' | '30d' | '1y'>('7d');
  const [orders, setOrders] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [requests, setRequests] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const fetchAnalytics = async () => {
      try {
        setLoading(true);
        const [ordersRes, productsRes, requestsRes] = await Promise.all([
          axiosInstance.get('/product-orders/', { params: { page_size: 200 } }).catch(() => ({ data: [] })),
          axiosInstance.get('/products/f/', { params: { page_size: 200 } }).catch(() => ({ data: [] })),
          axiosInstance.get('/admin-dashboard/service-requests/').catch(() => ({ data: [] })),
        ]);
        if (!active) return;
        setOrders(Array.isArray(ordersRes.data) ? ordersRes.data : ordersRes.data?.results || []);
        setProducts(Array.isArray(productsRes.data) ? productsRes.data : productsRes.data?.results || []);
        setRequests(Array.isArray(requestsRes.data) ? requestsRes.data : requestsRes.data?.results || []);
      } catch (err) {
        console.error('Failed to load manager analytics:', err);
      } finally {
        if (active) setLoading(false);
      }
    };
    fetchAnalytics();
    return () => {
      active = false;
    };
  }, []);

  const filteredOrders = useMemo(() => {
    const days = RANGE_DAYS[timeRange] || 7;
    const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
    return orders.filter((o) => {
      if (!o.created_at) return true;
      return new Date(o.created_at).getTime() >= cutoff;
    });
  }, [orders, timeRange]);

  const metrics = useMemo(() => {
    const revenue = filteredOrders.reduce(
      (sum, o) => sum + (parseFloat(o.total_amount ?? o.total_price ?? 0) || 0),
      0
    );
    const completedJobs = requests.filter(
      (r) => r.status === 'delivered' || r.status === 'completed'
    ).length;
    const uniqueCustomers = new Set(
      filteredOrders
        .map((o) => o.billing_info?.email || o.user || o.id)
        .filter(Boolean)
    ).size;
    const inventoryValue = products.reduce(
      (sum, p) => sum + (parseFloat(p.price || 0) || 0) * (Number(p.stock_quantity || 0)),
      0
    );

    return {
      revenue: formatCurrency(revenue),
      orderCount: filteredOrders.length,
      jobsCompleted: completedJobs,
      totalRequests: requests.length,
      activeCustomers: uniqueCustomers,
      inventoryValue: formatCurrency(inventoryValue),
      skuCount: products.length,
    };
  }, [filteredOrders, requests, products]);

  const chartBuckets = useMemo<ChartBucket[]>(() => {
    const days = timeRange === '24h' ? 1 : timeRange === '7d' ? 7 : timeRange === '30d' ? 7 : 6;
    const buckets: ChartBucket[] = [];
    const now = new Date();

    if (timeRange === '1y') {
      for (let i = days - 1; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const label = d.toLocaleDateString(undefined, { month: 'short' });
        const monthOrders = filteredOrders.filter((o) => {
          const od = new Date(o.created_at);
          return od.getFullYear() === d.getFullYear() && od.getMonth() === d.getMonth();
        });
        buckets.push({
          label,
          revenue: monthOrders.reduce((s, o) => s + (parseFloat(o.total_amount ?? o.total_price ?? 0) || 0), 0),
          orders: monthOrders.length,
        });
      }
      return buckets;
    }

    const spanDays = timeRange === '30d' ? 30 : 7;
    const step = timeRange === '30d' ? 5 : 1;
    for (let i = spanDays - step; i >= 0; i -= step) {
      const start = new Date(now.getTime() - (i + step) * 86400000);
      const end = new Date(now.getTime() - i * 86400000);
      const label =
        step === 1
          ? end.toLocaleDateString(undefined, { weekday: 'short' })
          : end.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
      const bucketOrders = filteredOrders.filter((o) => {
        const ts = new Date(o.created_at).getTime();
        return ts >= start.getTime() && ts <= end.getTime();
      });
      buckets.push({
        label,
        revenue: bucketOrders.reduce((s, o) => s + (parseFloat(o.total_amount ?? o.total_price ?? 0) || 0), 0),
        orders: bucketOrders.length,
      });
    }
    return buckets;
  }, [filteredOrders, timeRange]);

  const maxRevenue = useMemo(
    () => Math.max(1, ...chartBuckets.map((b) => b.revenue)),
    [chartBuckets]
  );
  const maxOrders = useMemo(
    () => Math.max(1, ...chartBuckets.map((b) => b.orders)),
    [chartBuckets]
  );

  const recentActivity = useMemo<ActivityItem[]>(() => {
    const orderItems: ActivityItem[] = orders.slice(0, 4).map((o) => ({
      id: `order-${o.id}`,
      type: 'order',
      title: `Order #${o.id} (${String(o.fulfillment_status || o.status || 'placed').replace(/_/g, ' ')})`,
      entity:
        [o.billing_info?.firstName, o.billing_info?.lastName].filter(Boolean).join(' ') ||
        o.billing_info?.city ||
        'Online Customer',
      time: o.created_at ? new Date(o.created_at).toLocaleDateString() : 'Recent',
      amount: formatCurrency(parseFloat(o.total_amount ?? o.total_price ?? 0) || 0),
    }));
    const reqItems: ActivityItem[] = requests.slice(0, 3).map((r) => ({
      id: `req-${r.id}`,
      type: 'job',
      title: r.part_name || 'Service Center Request',
      entity: r.service_center_name || 'Service Center',
      time: r.created_at ? new Date(r.created_at).toLocaleDateString() : 'Recent',
      amount: null,
    }));
    return [...orderItems, ...reqItems].slice(0, 6);
  }, [orders, requests]);

  return (
    <div className="space-y-8 pb-12">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight flex items-center gap-3">
            <div className="bg-indigo-100 p-2 rounded-xl">
              <Activity className="w-8 h-8 text-indigo-600" />
            </div>
            Operations Overview
          </h1>
          <p className="text-slate-500 mt-2 font-medium">
            Live analytics across orders, inventory valuation, and service center fulfillment.
          </p>
        </div>

        <div className="flex bg-slate-100/80 p-1 rounded-xl">
          {(['24h', '7d', '30d', '1y'] as const).map((range) => (
            <button
              key={range}
              onClick={() => setTimeRange(range)}
              className={`px-4 py-1.5 rounded-lg text-sm font-bold transition-all ${
                timeRange === range
                  ? 'bg-white text-indigo-600 shadow-sm'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              {range}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-200/80">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-full bg-emerald-50 flex items-center justify-center">
              <DollarSign className="w-5 h-5 text-emerald-500" />
            </div>
            <h3 className="font-bold text-slate-500 text-sm">Period Revenue</h3>
          </div>
          <p className="text-3xl font-black text-slate-900 mb-1">
            {loading ? '...' : metrics.revenue}
          </p>
          <p className="text-xs font-medium text-slate-500">
            Across {metrics.orderCount} order(s) in {timeRange}
          </p>
        </div>

        <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-200/80">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-full bg-sky-50 flex items-center justify-center">
              <Wrench className="w-5 h-5 text-sky-500" />
            </div>
            <h3 className="font-bold text-slate-500 text-sm">Completed Dispatch Jobs</h3>
          </div>
          <p className="text-3xl font-black text-slate-900 mb-1">
            {loading ? '...' : metrics.jobsCompleted}
          </p>
          <p className="text-xs font-medium text-slate-500">
            Of {metrics.totalRequests} total service requests
          </p>
        </div>

        <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-200/80">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-full bg-indigo-50 flex items-center justify-center">
              <Users className="w-5 h-5 text-indigo-500" />
            </div>
            <h3 className="font-bold text-slate-500 text-sm">Active Customers</h3>
          </div>
          <p className="text-3xl font-black text-slate-900 mb-1">
            {loading ? '...' : metrics.activeCustomers}
          </p>
          <p className="text-xs font-medium text-slate-500">Unique buyers in {timeRange}</p>
        </div>

        <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-200/80">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-full bg-rose-50 flex items-center justify-center">
              <Package className="w-5 h-5 text-rose-500" />
            </div>
            <h3 className="font-bold text-slate-500 text-sm">Inventory Value</h3>
          </div>
          <p className="text-3xl font-black text-slate-900 mb-1">
            {loading ? '...' : metrics.inventoryValue}
          </p>
          <p className="text-xs font-medium text-slate-500">{metrics.skuCount} active catalog SKUs</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-3xl shadow-sm border border-slate-200/80 p-6 sm:p-8 flex flex-col">
          <div className="flex justify-between items-center mb-8">
            <div>
              <h2 className="text-xl font-black text-slate-900">Revenue &amp; Order Volume</h2>
              <p className="text-slate-500 text-sm font-medium mt-1">
                Live breakdown from recorded orders ({timeRange})
              </p>
            </div>
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full bg-indigo-500" />
                <span className="text-xs font-bold text-slate-600">Revenue</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full bg-emerald-400" />
                <span className="text-xs font-bold text-slate-600">Orders</span>
              </div>
            </div>
          </div>

          <div className="flex-1 flex items-end gap-2 sm:gap-6 min-h-[250px] relative">
            {chartBuckets.map((bucket) => {
              const revHeight = Math.max(4, Math.round((bucket.revenue / maxRevenue) * 100));
              const orderHeight = Math.max(4, Math.round((bucket.orders / maxOrders) * 100));
              return (
                <div
                  key={bucket.label}
                  className="flex-1 flex flex-col justify-end items-center gap-2 relative z-10 h-full pb-8 group"
                  title={`${bucket.label}: ${formatCurrency(bucket.revenue)} (${bucket.orders} orders)`}
                >
                  <div className="w-full flex justify-center gap-1 sm:gap-2 items-end h-[210px]">
                    <div
                      className="w-1/2 max-w-[24px] bg-indigo-500 rounded-t-md transition-all duration-500 group-hover:bg-indigo-600"
                      style={{ height: `${revHeight}%` }}
                    />
                    <div
                      className="w-1/2 max-w-[24px] bg-emerald-400 rounded-t-md transition-all duration-500 group-hover:bg-emerald-500"
                      style={{ height: `${orderHeight}%` }}
                    />
                  </div>
                  <span className="absolute bottom-0 text-[10px] sm:text-xs font-bold text-slate-500 uppercase">
                    {bucket.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="bg-white rounded-3xl shadow-sm border border-slate-200/80 p-6 flex flex-col">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-lg font-black text-slate-900">Recent Activity</h2>
            <Link href="/admin/orders" className="text-indigo-600 text-xs font-bold hover:underline">
              View All
            </Link>
          </div>

          <div className="flex-1 flex flex-col gap-4">
            {loading ? (
              <p className="text-sm text-slate-400 animate-pulse">Loading activity...</p>
            ) : recentActivity.length === 0 ? (
              <p className="text-sm text-slate-400">No recent operational activity recorded.</p>
            ) : (
              recentActivity.map((activity) => (
                <div
                  key={activity.id}
                  className="flex gap-4 items-start p-2 -mx-2 rounded-xl hover:bg-slate-50 transition-colors"
                >
                  <div
                    className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                      activity.type === 'job'
                        ? 'bg-sky-100 text-sky-600'
                        : 'bg-emerald-100 text-emerald-600'
                    }`}
                  >
                    {activity.type === 'job' ? (
                      <Wrench className="w-4 h-4" />
                    ) : (
                      <Truck className="w-4 h-4" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex justify-between items-start gap-2">
                      <h4 className="font-bold text-slate-900 text-sm line-clamp-1">
                        {activity.title}
                      </h4>
                      {activity.amount && (
                        <span className="text-xs font-black whitespace-nowrap text-emerald-600">
                          {activity.amount}
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-medium text-slate-500 mt-0.5">{activity.entity}</p>
                    <p className="text-[10px] font-bold text-slate-400 mt-1 uppercase tracking-wider flex items-center gap-1">
                      <CalendarDays className="w-3 h-3" /> {activity.time}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
