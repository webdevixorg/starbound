'use client';

import React from 'react';
import { Receipt, DollarSign, Building2, CheckCircle2, ShieldCheck, Wallet } from 'lucide-react';
import { formatCurrency } from '@/helpers/common';

export default function SupplierBillingPage() {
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
            <span className="text-2xl font-black text-slate-900 mt-0.5 block">{formatCurrency(12450)}</span>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-600 border border-amber-200/60 flex items-center justify-center shrink-0">
            <Wallet className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block">Pending Settlement</span>
            <span className="text-2xl font-black text-amber-600 mt-0.5 block">{formatCurrency(1820.5)}</span>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-200/60 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block">Completed Payouts</span>
            <span className="text-2xl font-black text-indigo-600 mt-0.5 block">{formatCurrency(10629.5)}</span>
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
                <span className="text-[10px] font-extrabold uppercase tracking-widest text-orange-400 block">PRIMARY SETTLEMENT BANK</span>
                <h3 className="font-bold text-base text-white mt-0.5">First National Commercial Bank</h3>
                <p className="text-xs text-slate-400 font-mono mt-0.5">Account: **** **** **** 8842 | Routing: 122000049</p>
              </div>
            </div>
            <button className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold rounded-xl transition-colors border border-slate-700">
              Update Bank Details
            </button>
          </div>

          {/* Transaction Ledger Table */}
          <div className="border border-slate-200/80 rounded-2xl overflow-hidden">
            <div className="p-4 bg-slate-50 border-b border-slate-100 flex justify-between items-center">
              <h4 className="font-bold text-slate-900 text-xs uppercase tracking-wider">Recent Payout Settlements</h4>
              <span className="text-xs text-slate-500 font-medium">Automatic Weekly Payouts</span>
            </div>
            <div className="divide-y divide-slate-100 text-xs">
              <div className="p-4 flex justify-between items-center hover:bg-slate-50/50 transition-colors">
                <div>
                  <p className="font-bold text-slate-900">Payout Settlement #PO-98421</p>
                  <p className="text-slate-400 mt-0.5">Sep 28, 2026 • Direct ACH Deposit</p>
                </div>
                <div className="text-right">
                  <span className="font-black text-emerald-600 text-sm block">+{formatCurrency(3420)}</span>
                  <span className="px-2 py-0.5 bg-emerald-50 text-emerald-700 font-bold rounded-full text-[10px] inline-block mt-0.5">SETTLED</span>
                </div>
              </div>

              <div className="p-4 flex justify-between items-center hover:bg-slate-50/50 transition-colors">
                <div>
                  <p className="font-bold text-slate-900">Payout Settlement #PO-97104</p>
                  <p className="text-slate-400 mt-0.5">Sep 21, 2026 • Direct ACH Deposit</p>
                </div>
                <div className="text-right">
                  <span className="font-black text-emerald-600 text-sm block">+{formatCurrency(4209.5)}</span>
                  <span className="px-2 py-0.5 bg-emerald-50 text-emerald-700 font-bold rounded-full text-[10px] inline-block mt-0.5">SETTLED</span>
                </div>
              </div>

              <div className="p-4 flex justify-between items-center hover:bg-slate-50/50 transition-colors">
                <div>
                  <p className="font-bold text-slate-900">Payout Settlement #PO-96210</p>
                  <p className="text-slate-400 mt-0.5">Sep 14, 2026 • Direct ACH Deposit</p>
                </div>
                <div className="text-right">
                  <span className="font-black text-emerald-600 text-sm block">+{formatCurrency(3000)}</span>
                  <span className="px-2 py-0.5 bg-emerald-50 text-emerald-700 font-bold rounded-full text-[10px] inline-block mt-0.5">SETTLED</span>
                </div>
              </div>
            </div>
          </div>

        </div>
      </div>

    </div>
  );
}

