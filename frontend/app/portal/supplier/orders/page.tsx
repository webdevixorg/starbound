'use client';

import React, { useState, useEffect, useMemo } from 'react';
import axiosInstance from '@/services/AxiosInstance';
import { toast } from 'react-toastify';
import { ShoppingCart, TrendingUp, DollarSign } from 'lucide-react';
import { formatCurrency } from '@/helpers/common';

export default function SupplierOrdersPage() {
  const [orders, setOrders] = useState<any[]>([]);
  const [filter, setFilter] = useState<'all' | 'wholesale' | 'retail'>('all');
  
  useEffect(() => {
    fetchOrders();
  }, []);

  const fetchOrders = async () => {
    try {
      const res = await axiosInstance.get('/supplier/orders/');
      setOrders(res.data);
    } catch (err) {
      console.error(err);
      toast.error('Failed to load orders');
    }
  };

  const filteredOrders = useMemo(() => {
    if (filter === 'wholesale') return orders.filter(o => o.order_type === 'logivis_b2b');
    if (filter === 'retail') return orders.filter(o => o.order_type === 'pos_walkin');
    return orders;
  }, [orders, filter]);

  const stats = useMemo(() => {
    const totalCount = orders.length;
    const wholesaleCount = orders.filter(o => o.order_type === 'logivis_b2b').length;
    const retailCount = orders.filter(o => o.order_type === 'pos_walkin').length;
    const totalRevenue = orders.reduce((sum, o) => sum + (parseFloat(o.total_amount) || 0), 0);
    return { totalCount, wholesaleCount, retailCount, totalRevenue };
  }, [orders]);

  return (
    <div className="space-y-6">

      {/* Overview Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-orange-50 text-orange-600 border border-orange-200/60 flex items-center justify-center shrink-0">
            <ShoppingCart className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block">Total Sales Count</span>
            <span className="text-2xl font-black text-slate-900 mt-0.5 block">{stats.totalCount} Orders</span>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-200/60 flex items-center justify-center shrink-0">
            <TrendingUp className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block">B2B Wholesale</span>
            <span className="text-2xl font-black text-indigo-600 mt-0.5 block">{stats.wholesaleCount} Orders</span>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-200/60 flex items-center justify-center shrink-0">
            <DollarSign className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block">Total Sales Volume</span>
            <span className="text-2xl font-black text-emerald-600 mt-0.5 block">{formatCurrency(stats.totalRevenue)}</span>
          </div>
        </div>
      </div>

      {/* Main Orders Table Card */}
      <div className="bg-white rounded-2xl shadow-xs border border-slate-200/80 overflow-hidden">
        
        {/* Header Toolbar */}
        <div className="p-6 border-b border-slate-100 bg-slate-50/50 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h2 className="text-lg font-black text-slate-900 tracking-tight">All Sales & Orders History</h2>
            <p className="text-xs text-slate-500 font-medium mt-0.5">Track B2B wholesale fulfillments and POS walk-in transactions</p>
          </div>
          
          {/* Filter Pills */}
          <div className="flex bg-slate-200/60 p-1 rounded-xl">
            <button 
              onClick={() => setFilter('all')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-extrabold transition-all ${
                filter === 'all' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All ({stats.totalCount})
            </button>
            <button 
              onClick={() => setFilter('wholesale')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-extrabold transition-all ${
                filter === 'wholesale' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Wholesale ({stats.wholesaleCount})
            </button>
            <button 
              onClick={() => setFilter('retail')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-extrabold transition-all ${
                filter === 'retail' ? 'bg-orange-500 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Retail POS ({stats.retailCount})
            </button>
          </div>
        </div>
        
        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/80 text-slate-400 text-[11px] font-extrabold uppercase tracking-wider border-b border-slate-100">
                <th className="py-3.5 px-5">Type</th>
                <th className="py-3.5 px-5">Order Reference</th>
                <th className="py-3.5 px-5">Date</th>
                <th className="py-3.5 px-5">Quantity</th>
                <th className="py-3.5 px-5">Total Amount</th>
                <th className="py-3.5 px-5">Status</th>
                <th className="py-3.5 px-5">Payout</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredOrders.map((order: any) => (
                <tr key={order.id} className="hover:bg-slate-50/60 transition-colors">
                  <td className="py-4 px-5">
                    <span className={`px-2.5 py-1 rounded-full text-[10px] font-black tracking-wider uppercase ${
                      order.order_type === 'logivis_b2b' 
                        ? 'bg-indigo-100 text-indigo-700' 
                        : 'bg-orange-100 text-orange-700'
                    }`}>
                      {order.label || (order.order_type === 'logivis_b2b' ? 'B2B Wholesale' : 'POS Walk-in')}
                    </span>
                  </td>
                  <td className="py-4 px-5">
                    <span className="font-mono text-slate-700 font-bold text-xs bg-slate-100 px-2 py-0.5 rounded-md">
                      {order.id?.substring(0, 12)}
                    </span>
                  </td>
                  <td className="py-4 px-5 text-slate-600 text-xs font-semibold">
                    {new Date(order.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                  </td>
                  <td className="py-4 px-5 text-slate-900 font-extrabold">{order.quantity} Pcs</td>
                  <td className="py-4 px-5 text-slate-900 font-black">
                    {order.total_amount ? formatCurrency(parseFloat(order.total_amount)) : '-'}
                  </td>
                  <td className="py-4 px-5">
                    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-extrabold ${
                      order.status === 'reserved' 
                        ? 'bg-amber-100 text-amber-700' :
                      order.status === 'picked_up' || order.status === 'completed' 
                        ? 'bg-emerald-100 text-emerald-700' 
                        : 'bg-rose-100 text-rose-700'
                    }`}>
                      <span className="w-1.5 h-1.5 rounded-full bg-current" />
                      {(order.status || 'NEW').replace('_', ' ').toUpperCase()}
                    </span>
                  </td>
                  <td className="py-4 px-5">
                    <span className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase ${
                      order.payout_status === 'paid' 
                        ? 'bg-emerald-100 text-emerald-700' 
                        : 'bg-slate-100 text-slate-600'
                    }`}>
                      {order.payout_status ? order.payout_status.toUpperCase() : 'UNPAID'}
                    </span>
                  </td>
                </tr>
              ))}

              {filteredOrders.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-16 text-center text-slate-400">
                    <ShoppingCart className="w-10 h-10 mx-auto text-slate-300 mb-2" />
                    <p className="font-semibold text-slate-600">No orders found for the selected filter</p>
                    <p className="text-xs text-slate-400 mt-1">Transactions will appear here as orders are processed.</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

    </div>
  );
}

