'use client';

import React, { useState, useEffect, useMemo } from 'react';
import axiosInstance from '@/services/AxiosInstance';
import { toast } from 'react-toastify';
import { Truck, Navigation, Package, AlertTriangle, MapPin, Building2, Grid, List } from 'lucide-react';

export default function SupplierRequestsPage() {
  const [requests, setRequests] = useState<any[]>([]);
  const [isProcessing, setIsProcessing] = useState<string | null>(null);
  const [urgencyFilter, setUrgencyFilter] = useState<'all' | 'urgent' | 'normal'>('all');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  useEffect(() => {
    fetchRequests();
  }, []);

  const fetchRequests = async () => {
    try {
      const res = await axiosInstance.get('/supplier/order-requests/');
      setRequests(res.data);
    } catch (err) {
      console.error(err);
      toast.error('Failed to load order requests');
    }
  };

  const filteredRequests = useMemo(() => {
    if (urgencyFilter === 'urgent') return requests.filter(r => r.urgency === 'urgent');
    if (urgencyFilter === 'normal') return requests.filter(r => r.urgency !== 'urgent');
    return requests;
  }, [requests, urgencyFilter]);

  const stats = useMemo(() => {
    const total = requests.length;
    const urgent = requests.filter(r => r.urgency === 'urgent').length;
    const normal = total - urgent;
    return { total, urgent, normal };
  }, [requests]);

  const claimRequest = async (requestId: string, deliveryMethod: 'agent' | 'courier') => {
    setIsProcessing(requestId);
    try {
      await axiosInstance.post(`/supplier/claim-request/${requestId}/`, {
        delivery_method: deliveryMethod
      });
      toast.success('Job claimed! Item reserved in inventory and order initiated.');
      fetchRequests();
    } catch (err: any) {
      console.error(err);
      toast.error(err.response?.data?.error || 'Failed to claim request');
    } finally {
      setIsProcessing(null);
    }
  };

  return (
    <div className="space-y-6">
      
      {/* Metrics Header Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-orange-50 text-orange-600 border border-orange-200/60 flex items-center justify-center shrink-0">
            <Package className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block">Open Job Requests</span>
            <span className="text-2xl font-black text-slate-900 mt-0.5 block">{stats.total} Requests</span>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-rose-50 text-rose-600 border border-rose-200/60 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block">Urgent Demands</span>
            <span className="text-2xl font-black text-rose-600 mt-0.5 block">{stats.urgent} Critical</span>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-200/60 flex items-center justify-center shrink-0">
            <Building2 className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block">Standard Requests</span>
            <span className="text-2xl font-black text-slate-900 mt-0.5 block">{stats.normal} Orders</span>
          </div>
        </div>
      </div>

      {/* Main Job Board Section */}
      <div className="bg-white rounded-2xl shadow-xs border border-slate-200/80 overflow-hidden">
        
        {/* Header Toolbar */}
        <div className="p-6 border-b border-slate-100 bg-slate-50/50 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h2 className="text-lg font-black text-slate-900 tracking-tight">Job Board: Service Center Requests</h2>
            <p className="text-xs text-slate-500 font-medium mt-0.5">
              Fulfill urgent demand from nearby Service Centers for items available in your stock.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-3">
            {/* View Mode Toggle */}
            <div className="flex bg-slate-200/60 p-1 rounded-xl">
              <button
                onClick={() => setViewMode('grid')}
                className={`p-1.5 rounded-lg transition-all ${
                  viewMode === 'grid' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-900'
                }`}
                title="Grid View"
              >
                <Grid className="w-4 h-4" />
              </button>
              <button
                onClick={() => setViewMode('list')}
                className={`p-1.5 rounded-lg transition-all ${
                  viewMode === 'list' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-900'
                }`}
                title="List View"
              >
                <List className="w-4 h-4" />
              </button>
            </div>
            
            {/* Urgency Filter Pills */}
            <div className="flex bg-slate-200/60 p-1 rounded-xl">
              <button
                onClick={() => setUrgencyFilter('all')}
                className={`px-3.5 py-1.5 text-xs font-extrabold rounded-lg transition-all ${
                  urgencyFilter === 'all' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                All ({stats.total})
              </button>
              <button
                onClick={() => setUrgencyFilter('urgent')}
                className={`px-3.5 py-1.5 text-xs font-extrabold rounded-lg transition-all ${
                  urgencyFilter === 'urgent' ? 'bg-rose-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Urgent ({stats.urgent})
              </button>
              <button
                onClick={() => setUrgencyFilter('normal')}
                className={`px-3.5 py-1.5 text-xs font-extrabold rounded-lg transition-all ${
                  urgencyFilter === 'normal' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Normal ({stats.normal})
              </button>
            </div>
          </div>
        </div>
        
        {/* Request Cards / List */}
        {viewMode === 'grid' ? (
          <div className="p-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredRequests.map((req) => (
              <div 
                key={req.id} 
                className="border border-slate-200/90 rounded-2xl p-5 hover:border-orange-400 hover:shadow-md transition-all bg-white flex flex-col justify-between group"
              >
                <div>
                  <div className="flex justify-between items-start mb-3">
                    <span className={`px-2.5 py-1 rounded-full text-[10px] font-black tracking-wider uppercase ${
                      req.urgency === 'urgent' 
                        ? 'bg-rose-100 text-rose-700 animate-pulse' 
                        : 'bg-indigo-100 text-indigo-700'
                    }`}>
                      {req.urgency === 'urgent' ? '⚡ URGENT REQ' : 'NORMAL REQ'}
                    </span>
                    
                    <div className="bg-slate-100 rounded-xl px-3 py-1 text-center shrink-0 border border-slate-200/60">
                      <span className="block text-[10px] text-slate-400 font-extrabold uppercase tracking-wider">Qty</span>
                      <span className="block text-base font-black text-slate-900 leading-none">{req.quantity} Pcs</span>
                    </div>
                  </div>

                  <h3 className="font-bold text-slate-900 text-base leading-snug line-clamp-2 group-hover:text-orange-600 transition-colors">
                    {req.part_name}
                  </h3>
                  
                  <div className="flex items-center gap-2 mt-2">
                    <span className="text-xs font-mono text-slate-500 font-semibold bg-slate-50 px-2 py-0.5 rounded-md border border-slate-200/60">
                      SKU: {req.oem_or_sku}
                    </span>
                  </div>
                </div>
                
                <div className="mt-5 space-y-3 pt-3 border-t border-slate-100">
                  <div className="flex items-center gap-2 text-xs text-slate-600 bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                    <MapPin className="w-4 h-4 text-orange-500 shrink-0" />
                    <span className="font-semibold line-clamp-1">Service Center Req #{req.id.substring(0, 8)}</span>
                  </div>
                  
                  <div className="space-y-2">
                    <button
                      onClick={() => claimRequest(req.id, 'courier')}
                      disabled={isProcessing === req.id}
                      className="w-full py-2.5 rounded-xl font-black text-xs bg-slate-900 hover:bg-slate-800 text-white transition-all flex justify-center items-center gap-2 shadow-xs disabled:opacity-50"
                    >
                      <Truck className="w-4 h-4 text-orange-400" />
                      Claim & Dispatch Courier
                    </button>
                    <button
                      onClick={() => claimRequest(req.id, 'agent')}
                      disabled={isProcessing === req.id}
                      className="w-full py-2.5 rounded-xl font-extrabold text-xs bg-orange-50 hover:bg-orange-500 text-orange-700 hover:text-white transition-all flex justify-center items-center gap-2 border border-orange-200/60 disabled:opacity-50"
                    >
                      <Navigation className="w-4 h-4" />
                      Claim & Request Agent Pickup
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-0 overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/70 border-b border-slate-200/80 text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                  <th className="p-4 pl-6">Urgency</th>
                  <th className="p-4">Part Details</th>
                  <th className="p-4">Qty</th>
                  <th className="p-4">Location</th>
                  <th className="p-4 text-right pr-6">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredRequests.map((req) => (
                  <tr key={req.id} className="hover:bg-slate-50/50 transition-colors group">
                    <td className="p-4 pl-6">
                      <span className={`px-2.5 py-1 rounded-full text-[10px] font-black tracking-wider uppercase whitespace-nowrap ${
                        req.urgency === 'urgent' 
                          ? 'bg-rose-100 text-rose-700 animate-pulse' 
                          : 'bg-indigo-100 text-indigo-700'
                      }`}>
                        {req.urgency === 'urgent' ? '⚡ URGENT' : 'NORMAL'}
                      </span>
                    </td>
                    <td className="p-4 max-w-[250px]">
                      <div className="font-bold text-slate-900 text-sm truncate group-hover:text-orange-600 transition-colors">{req.part_name}</div>
                      <div className="text-slate-500 font-mono text-[10px] mt-0.5">SKU: {req.oem_or_sku}</div>
                    </td>
                    <td className="p-4">
                      <div className="font-black text-slate-900">{req.quantity} Pcs</div>
                    </td>
                    <td className="p-4">
                      <div className="flex items-center gap-1.5 text-slate-600">
                        <MapPin className="w-3.5 h-3.5 text-orange-500 shrink-0" />
                        <span className="font-semibold truncate">Req #{req.id.substring(0, 8)}</span>
                      </div>
                    </td>
                    <td className="p-4 pr-6">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => claimRequest(req.id, 'courier')}
                          disabled={isProcessing === req.id}
                          className="px-3 py-2 rounded-xl font-bold text-[11px] bg-slate-900 hover:bg-slate-800 text-white transition-all flex items-center gap-1.5 disabled:opacity-50"
                          title="Claim & Dispatch Courier"
                        >
                          <Truck className="w-3.5 h-3.5 text-orange-400" />
                          Courier
                        </button>
                        <button
                          onClick={() => claimRequest(req.id, 'agent')}
                          disabled={isProcessing === req.id}
                          className="px-3 py-2 rounded-xl font-bold text-[11px] bg-orange-50 hover:bg-orange-500 text-orange-700 hover:text-white transition-all flex items-center gap-1.5 border border-orange-200/60 disabled:opacity-50"
                          title="Claim & Request Agent Pickup"
                        >
                          <Navigation className="w-3.5 h-3.5" />
                          Agent
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        
        {filteredRequests.length === 0 && (
          <div className="py-16 text-center flex flex-col items-center justify-center border-t border-slate-200 bg-slate-50/40">
            <div className="w-14 h-14 rounded-full bg-slate-100 flex items-center justify-center text-slate-300 mb-3">
              <Package className="w-7 h-7" />
            </div>
            <h3 className="text-base font-bold text-slate-800 mb-1">No Open Requests</h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              There are currently no active Service Center job requests matching your available inventory SKUs.
            </p>
          </div>
        )}
      </div>

    </div>
  );
}

