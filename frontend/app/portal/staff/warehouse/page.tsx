'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
  Boxes,
  Package,
  ArrowRightLeft,
  AlertTriangle,
  Search,
  Filter,
  Clock,
  Truck,
} from 'lucide-react';
import Link from 'next/link';
import axiosInstance from '@/services/AxiosInstance';
import { toast } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';

interface InventoryRow {
  id: number | string;
  sku: string;
  name: string;
  qty: number;
  min_qty: number;
  location: string;
}

interface DispatchRow {
  id: string;
  destination: string;
  partName: string;
  status: string;
  priority: string;
  items: number;
  createdAt: string;
}

interface OrderRow {
  id: string | number;
  customer: string;
  status: string;
  items: number;
  createdAt: string;
}

export default function WarehouseDashboardPage() {
  const [activeTab, setActiveTab] = useState<'inventory' | 'inbound' | 'outbound'>('inventory');
  const [inventoryItems, setInventoryItems] = useState<InventoryRow[]>([]);
  const [inboundOrders, setInboundOrders] = useState<OrderRow[]>([]);
  const [outboundRequests, setOutboundRequests] = useState<DispatchRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const fetchWarehouseData = async () => {
    try {
      setLoading(true);
      const [productsRes, queueRes, ordersRes] = await Promise.all([
        axiosInstance.get('/products/f/', { params: { page_size: 100 } }).catch(() => ({ data: [] })),
        axiosInstance.get('/staff/dispatch/queue/').catch(() => ({ data: [] })),
        axiosInstance.get('/product-orders/', { params: { page_size: 50 } }).catch(() => ({ data: [] })),
      ]);

      const rawProducts = Array.isArray(productsRes.data)
        ? productsRes.data
        : productsRes.data?.results || [];
      setInventoryItems(
        rawProducts.map((p: any) => ({
          id: p.id,
          sku: p.sku || p.part_number || `SKU-${p.id}`,
          name: p.title || 'Unnamed Part',
          qty: Number(p.stock_quantity ?? 0),
          min_qty: 10,
          location: p.location?.name || p.location_name || 'Central Warehouse',
        }))
      );

      const rawQueue = Array.isArray(queueRes.data)
        ? queueRes.data
        : queueRes.data?.results || [];
      setOutboundRequests(
        rawQueue.map((r: any) => ({
          id: String(r.id),
          destination: r.service_center_name || r.service_center?.center_name || 'Service Center',
          partName: r.part_name || 'Parts Request',
          status: r.status || 'pending',
          priority: r.urgency || 'standard',
          items: Number(r.quantity || 1),
          createdAt: r.created_at || '',
        }))
      );

      const rawOrders = Array.isArray(ordersRes.data)
        ? ordersRes.data
        : ordersRes.data?.results || [];
      setInboundOrders(
        rawOrders.map((o: any) => ({
          id: o.id,
          customer:
            [o.billing_info?.firstName, o.billing_info?.lastName].filter(Boolean).join(' ') ||
            o.billing_info?.email ||
            `Order #${o.id}`,
          status: o.fulfillment_status || o.status || 'processing',
          items: Array.isArray(o.items) ? o.items.reduce((sum: number, i: any) => sum + (Number(i.quantity) || 1), 0) : 1,
          createdAt: o.created_at || '',
        }))
      );
    } catch (err) {
      console.error('Failed to load warehouse dashboard:', err);
      toast.error('Failed to load live warehouse data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchWarehouseData();
  }, []);

  const filteredInventory = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return inventoryItems.filter((item) => {
      if (lowStockOnly && item.qty > item.min_qty) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.sku.toLowerCase().includes(q) ||
        item.location.toLowerCase().includes(q)
      );
    });
  }, [inventoryItems, searchTerm, lowStockOnly]);

  const lowStockCount = useMemo(
    () => inventoryItems.filter((i) => i.qty <= i.min_qty).length,
    [inventoryItems]
  );

  const handleAdvanceOutbound = async (req: DispatchRow) => {
    const nextStatus =
      req.status === 'pending'
        ? 'sourced'
        : req.status === 'sourced' || req.status === 'assigned_to_staff'
          ? 'in_transit'
          : 'delivered';
    try {
      setUpdatingId(req.id);
      await axiosInstance.patch(`/staff/dispatch/${req.id}/ops-update-status/`, {
        status: nextStatus,
      });
      toast.success(`Request ${req.id.slice(0, 8).toUpperCase()} updated to ${nextStatus.replace('_', ' ')}.`);
      await fetchWarehouseData();
    } catch (err: any) {
      console.error(err);
      toast.error(err.response?.data?.detail || 'Unable to update request status.');
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="space-y-6 pb-12">
      <div className="bg-slate-900 rounded-3xl p-6 lg:p-8 text-white shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-6 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-emerald-500 rounded-full blur-3xl opacity-20 -mr-20 -mt-20" />

        <div className="flex items-center gap-5 relative z-10">
          <div className="w-14 h-14 rounded-2xl bg-emerald-500 flex items-center justify-center text-white shadow-lg shadow-emerald-500/25 shrink-0">
            <Boxes className="w-7 h-7" />
          </div>
          <div>
            <h1 className="text-2xl lg:text-3xl font-black tracking-tight">Central Warehouse</h1>
            <p className="text-slate-400 text-sm mt-1">
              Manage live catalog inventory levels, track customer orders, and fulfill service center requests.
            </p>
          </div>
        </div>

        <div className="flex gap-3 w-full md:w-auto relative z-10">
          <Link
            href="/portal/staff/warehouse/scan"
            className="flex-1 md:flex-none px-5 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 font-bold text-xs transition-colors flex items-center justify-center gap-2 border border-slate-700"
          >
            <Package className="w-4 h-4" />
            Scan Package
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-500 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div>
            <p className="text-slate-400 text-xs font-bold uppercase tracking-wider mb-0.5">Low Stock Alerts</p>
            <p className="text-2xl font-black text-slate-900">
              {loading ? '...' : `${lowStockCount} Items`}
            </p>
          </div>
        </div>
        <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-sky-50 text-sky-500 flex items-center justify-center shrink-0">
            <Truck className="w-6 h-6" />
          </div>
          <div>
            <p className="text-slate-400 text-xs font-bold uppercase tracking-wider mb-0.5">Customer Orders</p>
            <p className="text-2xl font-black text-slate-900">
              {loading ? '...' : `${inboundOrders.length} Total`}
            </p>
          </div>
        </div>
        <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-500 flex items-center justify-center shrink-0">
            <ArrowRightLeft className="w-6 h-6" />
          </div>
          <div>
            <p className="text-slate-400 text-xs font-bold uppercase tracking-wider mb-0.5">Dispatch Queue</p>
            <p className="text-2xl font-black text-slate-900">
              {loading ? '...' : `${outboundRequests.length} Requests`}
            </p>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-3xl shadow-xs border border-slate-200/80 overflow-hidden">
        <div className="flex border-b border-slate-100 bg-slate-50/50 p-2 gap-2 overflow-x-auto">
          <button
            onClick={() => setActiveTab('inventory')}
            className={`px-5 py-2.5 rounded-xl text-sm font-bold transition-all whitespace-nowrap ${
              activeTab === 'inventory'
                ? 'bg-white text-slate-900 shadow-sm border border-slate-200/60'
                : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            Inventory Master ({inventoryItems.length})
          </button>
          <button
            onClick={() => setActiveTab('inbound')}
            className={`px-5 py-2.5 rounded-xl text-sm font-bold transition-all whitespace-nowrap flex items-center gap-2 ${
              activeTab === 'inbound'
                ? 'bg-white text-slate-900 shadow-sm border border-slate-200/60'
                : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            Order Fulfillment
            <span className="bg-sky-100 text-sky-700 px-1.5 py-0.5 rounded text-[10px]">
              {inboundOrders.length}
            </span>
          </button>
          <button
            onClick={() => setActiveTab('outbound')}
            className={`px-5 py-2.5 rounded-xl text-sm font-bold transition-all whitespace-nowrap flex items-center gap-2 ${
              activeTab === 'outbound'
                ? 'bg-white text-slate-900 shadow-sm border border-slate-200/60'
                : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            Service Center Dispatch
            <span className="bg-emerald-100 text-emerald-700 px-1.5 py-0.5 rounded text-[10px]">
              {outboundRequests.length}
            </span>
          </button>
        </div>

        <div className="p-6">
          {activeTab === 'inventory' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row justify-between gap-4">
                <div className="relative flex-1 max-w-md">
                  <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Search by SKU or Name..."
                    className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
                  />
                </div>
                <button
                  onClick={() => setLowStockOnly((v) => !v)}
                  className={`px-4 py-2 text-sm font-bold rounded-xl flex items-center gap-2 transition-colors ${
                    lowStockOnly
                      ? 'bg-amber-100 text-amber-800 border border-amber-200'
                      : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                  }`}
                >
                  <Filter className="w-4 h-4" />
                  {lowStockOnly ? 'Showing Low Stock Only' : 'Filter Low Stock'}
                </button>
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-sm whitespace-nowrap">
                  <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider text-[10px] font-bold">
                    <tr>
                      <th className="p-4">SKU / Item</th>
                      <th className="p-4">Location</th>
                      <th className="p-4 text-right">Quantity</th>
                      <th className="p-4 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {loading ? (
                      <tr>
                        <td colSpan={4} className="p-8 text-center text-slate-400">
                          Loading inventory...
                        </td>
                      </tr>
                    ) : filteredInventory.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="p-8 text-center text-slate-400">
                          No matching inventory items found.
                        </td>
                      </tr>
                    ) : (
                      filteredInventory.map((item) => (
                        <tr key={item.id} className="hover:bg-slate-50/50 transition-colors">
                          <td className="p-4">
                            <div className="font-bold text-slate-900">{item.name}</div>
                            <div className="text-slate-500 font-mono text-xs">{item.sku}</div>
                          </td>
                          <td className="p-4 font-medium text-slate-600">{item.location}</td>
                          <td className="p-4 text-right">
                            <span className="font-black text-slate-900">{item.qty}</span>
                            <span className="text-slate-400 text-xs ml-1">/ {item.min_qty} min</span>
                          </td>
                          <td className="p-4 text-right">
                            {item.qty <= item.min_qty ? (
                              <span className="bg-amber-100 text-amber-700 px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider">
                                Low Stock
                              </span>
                            ) : (
                              <span className="bg-emerald-100 text-emerald-700 px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider">
                                In Stock
                              </span>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'inbound' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {inboundOrders.length === 0 ? (
                <div className="col-span-2 p-8 text-center text-slate-400">
                  No active customer orders in warehouse queue.
                </div>
              ) : (
                inboundOrders.map((order) => (
                  <div
                    key={order.id}
                    className="border border-slate-200 rounded-2xl p-5 shadow-xs hover:border-sky-300 transition-colors bg-white"
                  >
                    <div className="flex justify-between items-start mb-4">
                      <span className="font-mono text-xs font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
                        ORDER #{order.id}
                      </span>
                      <span className="bg-sky-100 text-sky-700 px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider flex items-center gap-1">
                        <Truck className="w-3 h-3" /> {String(order.status).replace(/_/g, ' ')}
                      </span>
                    </div>
                    <h3 className="font-bold text-slate-900 text-lg mb-1">{order.customer}</h3>
                    <div className="flex items-center gap-4 text-sm font-medium text-slate-600">
                      <span className="flex items-center gap-1">
                        <Package className="w-4 h-4 text-slate-400" /> {order.items} Items
                      </span>
                      <span className="flex items-center gap-1">
                        <Clock className="w-4 h-4 text-slate-400" />{' '}
                        {order.createdAt ? new Date(order.createdAt).toLocaleDateString() : 'Recent'}
                      </span>
                    </div>
                    <div className="mt-5 pt-4 border-t border-slate-100 flex gap-2">
                      <Link
                        href={`/orders/${order.id}`}
                        className="flex-1 text-center bg-slate-900 hover:bg-slate-800 text-white py-2 rounded-xl text-xs font-bold transition-colors"
                      >
                        View Order
                      </Link>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === 'outbound' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {outboundRequests.length === 0 ? (
                <div className="col-span-2 p-8 text-center text-slate-400">
                  No pending service center dispatch requests.
                </div>
              ) : (
                outboundRequests.map((req) => (
                  <div
                    key={req.id}
                    className="border border-slate-200 rounded-2xl p-5 shadow-xs hover:border-emerald-300 transition-colors bg-white"
                  >
                    <div className="flex justify-between items-start mb-4">
                      <span className="font-mono text-xs font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
                        #{req.id.slice(0, 8).toUpperCase()}
                      </span>
                      <span
                        className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider flex items-center gap-1 ${
                          req.priority === 'urgent'
                            ? 'bg-rose-100 text-rose-700'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {req.priority === 'urgent' && <AlertTriangle className="w-3 h-3" />}
                        {req.priority}
                      </span>
                    </div>
                    <h3 className="font-bold text-slate-900 text-lg mb-1">{req.destination}</h3>
                    <p className="text-sm text-slate-600 mb-2">{req.partName}</p>
                    <div className="flex items-center gap-4 text-sm font-medium text-slate-600 mb-2">
                      <span className="flex items-center gap-1">
                        <Package className="w-4 h-4 text-slate-400" /> {req.items} Items Required
                      </span>
                    </div>
                    <p className="text-xs text-emerald-600 font-bold mb-4 bg-emerald-50 inline-block px-2 py-1 rounded">
                      Status: {req.status.replace(/_/g, ' ')}
                    </p>

                    <div className="mt-2 pt-4 border-t border-slate-100 flex gap-2">
                      <button
                        onClick={() => handleAdvanceOutbound(req)}
                        disabled={updatingId === req.id || req.status === 'delivered'}
                        className="flex-1 bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50 text-white py-2 rounded-xl text-xs font-bold transition-colors shadow-sm shadow-emerald-500/20"
                      >
                        {updatingId === req.id
                          ? 'Updating...'
                          : req.status === 'delivered'
                            ? 'Delivered'
                            : 'Advance Dispatch Status'}
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
