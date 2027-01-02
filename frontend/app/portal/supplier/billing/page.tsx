'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { Receipt, DollarSign, Building2, CheckCircle2, ShieldCheck, Wallet, Clock } from 'lucide-react';
import { formatCurrency } from '@/helpers/common';
import axiosInstance from '@/services/AxiosInstance';
import { toast } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';

export default function SupplierBillingPage() {
  const [orders, setOrders] = useState<any[]>([]);
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [processingPayout, setProcessingPayout] = useState<string | null>(null);

  useEffect(() => {
    fetchOrders();
  }, []);

  const fetchOrders = async () => {
    try {
      setLoading(true);
      const [ordersRes, profileRes] = await Promise.all([
        axiosInstance.get('/supplier/orders/'),
        axiosInstance.get('/supplier/profile/').catch(() => ({ data: null })),
      ]);
      setOrders(Array.isArray(ordersRes.data) ? ordersRes.data : []);
      if (profileRes.data) setProfile(profileRes.data);
    } catch (err) {
      console.error(err);
      toast.error('Failed to load billing data');
    } finally {
      setLoading(false);
    }
  };

  const handleEarlyPayout = async (orderId: string) => {
    try {
      setProcessingPayout(orderId);
      await axiosInstance.post(`/supplier/orders/${orderId}/request-payout/`);
      toast.success('Payout settled successfully.');
      setOrders(prev => prev.map(o => o.id === orderId ? { ...o, payout_status: 'paid' } : o));
    } catch (err: any) {
      console.error(err);
      toast.error(err.response?.data?.detail || err.response?.data?.error || 'Failed to process payout request');
    } finally {
      setProcessingPayout(null);
    }
  };

  const financials = useMemo(() => {
    let gross = 0;
    let pending = 0;
    let completed = 0;

    orders.forEach(order => {
      const actualAmount = parseFloat(order.total_amount) || 0;
      gross += actualAmount;

      if (order.payout_status === 'paid') {
        completed += actualAmount;
      } else {
        pending += actualAmount;
      }
    });

    return { gross, pending, completed };
  }, [orders]);

  return (
    <div className="space-y-6">
      {/* Financial Overview Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-200/60 flex items-center justify-center shrink-0">
            <DollarSign className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block">Gross Revenue</span>
            <span className="text-2xl font-black text-slate-900 mt-0.5 block">
              {loading ? '...' : formatCurrency(financials.gross)}
            </span>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-600 border border-amber-200/60 flex items-center justify-center shrink-0">
            <Wallet className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block">Pending Settlement</span>
            <span className="text-2xl font-black text-amber-600 mt-0.5 block">
              {loading ? '...' : formatCurrency(financials.pending)}
            </span>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-200/60 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block">Completed Payouts</span>
            <span className="text-2xl font-black text-indigo-600 mt-0.5 block">
              {loading ? '...' : formatCurrency(financials.completed)}
            </span>
          </div>
        </div>
      </div>

      {/* Main Billing Card */}
      <div className="bg-white rounded-2xl shadow-xs border border-slate-200/80 overflow-hidden">
        <div className="p-6 border-b border-slate-100 bg-slate-50/50 flex justify-between items-center">
          <div>
            <h2 className="text-lg font-black text-slate-900 tracking-tight flex items-center gap-2">
              <Receipt className="w-5 h-5 text-orange-600" />
              Logivis Payouts & Settlement Accounts
            </h2>
            <p className="text-xs text-slate-500 font-medium">Manage bank accounts and view automated payout logs from Logivis</p>
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-extrabold border border-emerald-200/60">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            Payout Account Verified
          </span>
        </div>

        <div className="p-6 space-y-6">
          {/* Bank Account Info Card */}
          <div className="p-5 rounded-2xl border border-slate-200/90 bg-gradient-to-br from-slate-900 to-slate-950 text-white flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 shadow-md">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-orange-500/20 border border-orange-500/40 flex items-center justify-center text-orange-400 shrink-0">
                <Building2 className="w-6 h-6" />
              </div>
              <div>
                <span className="text-[10px] font-extrabold uppercase tracking-widest text-orange-400 block">PRIMARY SETTLEMENT ACCOUNT</span>
                <h3 className="font-bold text-base text-white mt-0.5">
                  {profile?.company_name || 'Verified Supplier Account'}
                </h3>
                <p className="text-xs text-slate-400 font-mono mt-0.5">
                  {profile?.user_email || profile?.phone || 'Configure settlement preferences in Supplier Settings'}
                </p>
              </div>
            </div>
            <a
              href="/portal/supplier/settings"
              className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold rounded-xl transition-colors border border-slate-700"
            >
              Update Account Details
            </a>
          </div>

          {/* Transaction Ledger Table */}
          <div className="border border-slate-200/80 rounded-2xl overflow-hidden">
            <div className="p-4 bg-slate-50 border-b border-slate-100 flex justify-between items-center">
              <h4 className="font-bold text-slate-900 text-xs uppercase tracking-wider">Recent Payout Settlements</h4>
              <span className="text-xs text-slate-500 font-medium">Automatic Weekly Payouts</span>
            </div>
            <div className="divide-y divide-slate-100 text-xs">
              {loading ? (
                <div className="p-8 text-center text-slate-400 animate-pulse">Loading settlements...</div>
              ) : orders.length === 0 ? (
                <div className="p-8 text-center text-slate-400">No transactions found.</div>
              ) : (
                orders.map((order, idx) => {
                  const actualAmount = parseFloat(order.total_amount) || 0;
                  const isPaid = order.payout_status === 'paid';

                  return (
                    <div key={`${order.id}-${idx}`} className="p-4 flex justify-between items-center hover:bg-slate-50/50 transition-colors">
                      <div>
                        <p className="font-bold text-slate-900">
                          {order.order_type === 'logivis_b2b' ? 'B2B Fulfillment' : 'Walk-in Sale'} 
                          <span className="text-slate-400 font-mono text-[10px] ml-2">#{order.id.substring(0, 8).toUpperCase()}</span>
                        </p>
                        <p className="text-slate-400 mt-0.5">
                          {order.created_at ? new Date(order.created_at).toLocaleDateString() : 'Recent'} • {order.quantity} Items
                        </p>
                      </div>
                      <div className="text-right flex flex-col items-end">
                        <span className="font-black text-emerald-600 text-sm block">+{formatCurrency(actualAmount)}</span>
                        {isPaid ? (
                          <span className="px-2 py-0.5 bg-emerald-50 text-emerald-700 font-bold rounded-full text-[10px] inline-flex items-center gap-1 mt-0.5 border border-emerald-200/60">
                            <CheckCircle2 className="w-3 h-3" /> SETTLED
                          </span>
                        ) : (
                          <div className="flex flex-col items-end gap-1 mt-1">
                            <span className="px-2 py-0.5 bg-amber-50 text-amber-700 font-bold rounded-full text-[10px] inline-flex items-center gap-1 border border-amber-200/60">
                              <Clock className="w-3 h-3" /> PENDING
                            </span>
                            <button 
                              onClick={() => handleEarlyPayout(order.id)}
                              disabled={processingPayout === order.id}
                              className="text-[10px] font-bold text-indigo-600 hover:text-indigo-700 disabled:opacity-50 mt-1"
                            >
                              {processingPayout === order.id ? 'Processing...' : 'Request Early Payout'}
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

        </div>
      </div>

    </div>
  );
}

