'use client';

import React, { useState } from 'react';
import { 
  Wallet, 
  CreditCard, 
  ArrowUpRight, 
  ArrowDownRight,
  History,
  ShieldCheck,
  Plus,
  ArrowRight
} from 'lucide-react';
import Link from 'next/link';

export default function CustomerWalletPage() {
  const [promoCredits, setPromoCredits] = useState(50.00);

  const transactions = [
    { id: 'TXN-001', type: 'debit', amount: 500.00, date: 'Oct 1, 2024', description: 'Payment for Parts (Order #ORD-9912) - To: Starbound Central', status: 'completed' },
    { id: 'TXN-003', type: 'credit', amount: 50.00, date: 'Sep 15, 2024', description: 'Promotional Cashback', status: 'completed' },
    { id: 'TXN-004', type: 'refund', amount: 120.00, date: 'Sep 12, 2024', description: 'Refund to VISA ****4242 (Order Cancelled)', status: 'completed' },
  ];

  return (
    <div className="space-y-8 pb-12">
      
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-slate-200 pb-6">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-3">
            <div className="bg-indigo-100 p-2 rounded-xl">
              <Wallet className="w-6 h-6 text-indigo-600" />
            </div>
            Payments & Credits
          </h1>
          <p className="text-slate-500 mt-1 font-medium">Manage your payment methods, promotional credits, and view payment history.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Promotional Credits Card */}
        <div className="lg:col-span-1 bg-gradient-to-br from-indigo-900 via-slate-900 to-indigo-950 rounded-3xl p-8 text-white shadow-xl relative overflow-hidden flex flex-col justify-between min-h-[250px]">
          <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-500 rounded-full blur-3xl opacity-20 -mr-20 -mt-20"></div>
          
          <div className="relative z-10 flex justify-between items-start mb-6">
            <span className="flex items-center gap-2 bg-indigo-500/20 px-3 py-1.5 rounded-lg border border-indigo-500/30 text-xs font-bold text-indigo-200">
              <ShieldCheck className="w-4 h-4 text-emerald-400" /> Reward Points
            </span>
            <Wallet className="w-8 h-8 text-indigo-400/50" />
          </div>

          <div className="relative z-10">
            <p className="text-indigo-200 text-sm font-bold uppercase tracking-wider mb-1">Promotional Credits</p>
            <h2 className="text-4xl sm:text-5xl font-black tracking-tight">${promoCredits.toFixed(2)}</h2>
          </div>
        </div>

        {/* Quick Actions & Summary */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-200/80">
            <h3 className="font-black text-slate-900 mb-6 flex items-center gap-2">
              <CreditCard className="w-5 h-5 text-indigo-500" /> Payment Methods
            </h3>
            
            <div className="flex flex-col sm:flex-row gap-4">
              <div className="flex-1 border-2 border-indigo-500 bg-indigo-50/50 rounded-2xl p-5 relative overflow-hidden group cursor-pointer transition-all">
                <div className="absolute top-0 right-0 w-16 h-16 bg-indigo-500/10 rounded-bl-full"></div>
                <div className="flex justify-between items-start mb-4">
                  <div className="w-10 h-6 bg-slate-800 rounded flex items-center justify-center">
                    <span className="text-[8px] text-white font-bold italic">VISA</span>
                  </div>
                  <CheckCircle2 className="w-5 h-5 text-indigo-500" />
                </div>
                <p className="text-sm font-mono font-bold text-slate-700 tracking-widest">**** **** **** 4242</p>
                <p className="text-xs text-slate-500 mt-1 font-bold">Primary Card</p>
              </div>

              <div className="flex-1 border-2 border-dashed border-slate-200 rounded-2xl p-5 flex flex-col items-center justify-center text-slate-400 hover:bg-slate-50 hover:text-indigo-600 hover:border-indigo-200 transition-colors cursor-pointer group">
                <Plus className="w-6 h-6 mb-2 group-hover:scale-110 transition-transform" />
                <span className="text-sm font-bold">Add Payment Method</span>
              </div>
            </div>
          </div>
        </div>

      </div>

      {/* Transaction History */}
      <div className="bg-white rounded-3xl shadow-sm border border-slate-200/80 overflow-hidden">
        <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
          <h2 className="text-lg font-black text-slate-900 flex items-center gap-2">
            <History className="w-5 h-5 text-slate-400" />
            Transaction History
          </h2>
          <button className="text-sm font-bold text-indigo-600 hover:text-indigo-700 flex items-center gap-1">
            View All <ArrowRight className="w-4 h-4" />
          </button>
        </div>
        
        <div className="divide-y divide-slate-100">
          {transactions.map(txn => (
            <div key={txn.id} className="p-5 flex items-center justify-between hover:bg-slate-50 transition-colors">
              <div className="flex items-center gap-4">
                <div className={`w-12 h-12 rounded-full flex items-center justify-center shrink-0 ${
                  txn.type === 'credit' ? 'bg-emerald-100 text-emerald-600' : 
                  txn.type === 'refund' ? 'bg-sky-100 text-sky-600' : 'bg-slate-100 text-slate-600'
                }`}>
                  {txn.type === 'credit' ? <ArrowDownRight className="w-5 h-5" /> : 
                   txn.type === 'refund' ? <History className="w-5 h-5" /> : <ArrowUpRight className="w-5 h-5" />}
                </div>
                <div>
                  <h4 className="font-bold text-slate-900">{txn.description}</h4>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="text-xs font-mono font-bold text-slate-400">{txn.id}</span>
                    <span className="text-slate-300">•</span>
                    <span className="text-xs font-medium text-slate-500">{txn.date}</span>
                  </div>
                </div>
              </div>
              
              <div className="text-right">
                <span className={`text-lg font-black block ${
                  txn.type === 'credit' || txn.type === 'refund' ? 'text-emerald-600' : 'text-slate-900'
                }`}>
                  {txn.type === 'credit' || txn.type === 'refund' ? '+' : '-'}${txn.amount.toFixed(2)}
                </span>
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 bg-slate-100 px-2 py-0.5 rounded mt-1 inline-block">
                  {txn.status}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
