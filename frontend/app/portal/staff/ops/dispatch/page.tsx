'use client';

import React, { useState, useEffect } from 'react';
import { Briefcase, UserPlus, X, Box, Filter, Truck, CheckCircle2 } from 'lucide-react';
import axiosInstance from '@/services/AxiosInstance';
import { toast, ToastContainer } from 'react-toastify';
import Skeleton from 'react-loading-skeleton';
import 'react-toastify/dist/ReactToastify.css';
import 'react-loading-skeleton/dist/skeleton.css';

export default function DispatchControlPage() {
  return (
    <>
      <DispatchControlContent />
      <ToastContainer position="top-right" autoClose={3000} hideProgressBar theme="colored" />
    </>
  );
}

function DispatchControlContent() {
  const [requests, setRequests] = useState<any[]>([]);
  const [agents, setAgents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  
  const [filter, setFilter] = useState('all');

  // 3rd Party Agent Modal State
  const [isThirdPartyModalOpen, setIsThirdPartyModalOpen] = useState(false);
  const [selectedReqIdFor3rdParty, setSelectedReqIdFor3rdParty] = useState<string | null>(null);
  const [thirdPartyForm, setThirdPartyForm] = useState({
    service_name: 'PickMe',
    custom_service: '',
    tracking_id: ''
  });

  // Cancellation Modal State
  const [isCancelModalOpen, setIsCancelModalOpen] = useState(false);
  const [selectedReqIdForCancel, setSelectedReqIdForCancel] = useState<string | null>(null);
  const [cancelReason, setCancelReason] = useState('');

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const res = await axiosInstance.get('/staff/dispatch/ops-overview/');
      setRequests(res.data.requests);
      setAgents(res.data.agents);
    } catch (err: any) {
      console.error(err);
      toast.error(err.response?.data?.error || "Failed to load dispatch data.");
    } finally {
      setLoading(false);
    }
  };

  const handleAssign = async (reqId: string, agentId: string) => {
    if (agentId === 'third_party') {
      setSelectedReqIdFor3rdParty(reqId);
      setThirdPartyForm({ service_name: 'PickMe', custom_service: '', tracking_id: '' });
      setIsThirdPartyModalOpen(true);
      return;
    }

    setActionLoading(reqId);
    try {
      await axiosInstance.patch(`/staff/dispatch/${reqId}/ops-assign-agent/`, {
        agent_id: agentId === 'unassign' ? null : agentId
      });
      toast.success(agentId === 'unassign' ? "Agent unassigned successfully." : "Agent assigned successfully.");
      await fetchData();
    } catch (err: any) {
      console.error(err);
      toast.error(err.response?.data?.error || "Failed to update assignment.");
    } finally {
      setActionLoading(null);
    }
  };

  const handleThirdPartySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedReqIdFor3rdParty) return;

    setActionLoading(selectedReqIdFor3rdParty);
    try {
      const finalServiceName = thirdPartyForm.service_name === 'Other' ? thirdPartyForm.custom_service : thirdPartyForm.service_name;
      
      await axiosInstance.patch(`/staff/dispatch/${selectedReqIdFor3rdParty}/ops-assign-agent/`, {
        third_party_delivery: true,
        third_party_service_name: finalServiceName,
        third_party_tracking_id: thirdPartyForm.tracking_id
      });
      toast.success(`Assigned to ${finalServiceName} successfully.`);
      setIsThirdPartyModalOpen(false);
      await fetchData();
    } catch (err: any) {
      console.error(err);
      toast.error(err.response?.data?.error || "Failed to assign 3rd party agent.");
    } finally {
      setActionLoading(null);
    }
  };

  const handleStatusUpdate = async (reqId: string, newStatus: string) => {
    if (newStatus === 'cancelled') {
      setSelectedReqIdForCancel(reqId);
      setCancelReason('');
      setIsCancelModalOpen(true);
      return;
    }

    setActionLoading(reqId);
    try {
      await axiosInstance.patch(`/staff/dispatch/${reqId}/ops-update-status/`, {
        status: newStatus
      });
      toast.success("Status updated successfully.");
      await fetchData();
    } catch (err: any) {
      console.error(err);
      toast.error(err.response?.data?.error || "Failed to update status.");
    } finally {
      setActionLoading(null);
    }
  };

  const handleCancelSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedReqIdForCancel) return;
    
    setActionLoading(selectedReqIdForCancel);
    try {
      await axiosInstance.patch(`/staff/dispatch/${selectedReqIdForCancel}/ops-update-status/`, {
        status: 'cancelled',
        cancellation_reason: cancelReason
      });
      toast.success("Request cancelled successfully.");
      setIsCancelModalOpen(false);
      await fetchData();
    } catch (err: any) {
      console.error(err);
      toast.error(err.response?.data?.error || "Failed to cancel request.");
    } finally {
      setActionLoading(null);
    }
  };

  const filteredRequests = requests.filter(req => {
    if (filter === 'all') return true;
    if (filter === 'unassigned') return !req.assigned_staff && !req.third_party_delivery && req.status !== 'delivered' && req.status !== 'cancelled';
    if (filter === 'assigned') return (req.assigned_staff || req.third_party_delivery) && req.status !== 'delivered';
    if (filter === 'completed') return req.status === 'delivered';
    return true;
  });

  const getStatusBadge = (req: any) => {
    const getStyle = (status: string) => {
      switch (status) {
        case 'pending': return 'bg-gray-100 text-gray-700 border-gray-200';
        case 'assigned_to_staff': return 'bg-blue-50 text-blue-700 border-blue-100';
        case 'sourced': return 'bg-orange-50 text-[#e05c0b] border-orange-100';
        case 'in_transit': return 'bg-purple-50 text-purple-700 border-purple-100';
        case 'delivered': return 'bg-emerald-50 text-emerald-700 border-emerald-100';
        case 'cancelled': return 'bg-red-50 text-red-700 border-red-100';
        default: return 'bg-gray-100 text-gray-700 border-gray-200';
      }
    };

    const STATUS_ORDER: Record<string, number> = {
      'pending': 0,
      'sourced': 1,
      'assigned_to_staff': 2,
      'in_transit': 3,
      'delivered': 4,
      'cancelled': 99
    };
    
    const currentOrder = STATUS_ORDER[req.status] ?? 0;

    return (
      <div className="relative inline-block w-full min-w-[120px]">
        <select
          value={req.status}
          onChange={(e) => handleStatusUpdate(req.id, e.target.value)}
          disabled={actionLoading === req.id || req.status === 'delivered' || req.status === 'cancelled'}
          className={`appearance-none w-full px-3 py-1.5 rounded-full text-[11px] font-extrabold border focus:ring-2 focus:ring-emerald-500 outline-none cursor-pointer disabled:opacity-50 transition-colors uppercase tracking-wider ${getStyle(req.status)}`}
        >
          <option value="pending" disabled={currentOrder > 0}>PENDING</option>
          <option value="sourced" disabled={currentOrder > 1}>SOURCED</option>
          {req.status === 'assigned_to_staff' && <option value="assigned_to_staff" className="hidden">ASSIGNED</option>}
          <option value="in_transit" disabled={currentOrder > 3}>IN TRANSIT</option>
          <option value="delivered" disabled={currentOrder > 4}>DELIVERED</option>
          <option value="cancelled">CANCELLED</option>
        </select>
        <div className={`pointer-events-none absolute inset-y-0 right-0 flex items-center pr-2 ${getStyle(req.status).split(' ')[1]}`}>
          <svg className="h-3 w-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7"></path></svg>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-8 max-w-6xl mx-auto p-4 sm:p-6 lg:p-8 relative">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="p-3 bg-emerald-100/50 rounded-2xl ring-1 ring-emerald-200">
            <Briefcase className="w-8 h-8 text-emerald-600" />
          </div>
          <div>
            <h2 className="text-3xl font-extrabold text-gray-900 tracking-tight">Dispatch Control</h2>
            <p className="text-gray-500 font-medium mt-1">Manage network logistics and delivery assignments.</p>
          </div>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-6 rounded-3xl shadow-sm border border-gray-100 flex items-center gap-4">
          <div className="bg-blue-50 p-4 rounded-full"><Box className="w-6 h-6 text-blue-600" /></div>
          <div>
            <p className="text-sm font-bold text-gray-500 uppercase">Total Requests</p>
            <p className="text-2xl font-black text-gray-900">{loading ? <Skeleton width={40}/> : requests.length}</p>
          </div>
        </div>
        <div className="bg-white p-6 rounded-3xl shadow-sm border border-gray-100 flex items-center gap-4">
          <div className="bg-orange-50 p-4 rounded-full"><UserPlus className="w-6 h-6 text-[#e05c0b]" /></div>
          <div>
            <p className="text-sm font-bold text-gray-500 uppercase">Needs Assignment</p>
            <p className="text-2xl font-black text-gray-900">{loading ? <Skeleton width={40}/> : requests.filter(r => !r.assigned_staff && !r.third_party_delivery && r.status !== 'delivered' && r.status !== 'cancelled').length}</p>
          </div>
        </div>
        <div className="bg-white p-6 rounded-3xl shadow-sm border border-gray-100 flex items-center gap-4">
          <div className="bg-indigo-50 p-4 rounded-full"><Truck className="w-6 h-6 text-indigo-600" /></div>
          <div>
            <p className="text-sm font-bold text-gray-500 uppercase">Active Agents</p>
            <p className="text-2xl font-black text-gray-900">{loading ? <Skeleton width={40}/> : agents.length}</p>
          </div>
        </div>
        <div className="bg-white p-6 rounded-3xl shadow-sm border border-gray-100 flex items-center gap-4">
          <div className="bg-emerald-50 p-4 rounded-full"><CheckCircle2 className="w-6 h-6 text-emerald-600" /></div>
          <div>
            <p className="text-sm font-bold text-gray-500 uppercase">Completed</p>
            <p className="text-2xl font-black text-gray-900">{loading ? <Skeleton width={40}/> : requests.filter(r => r.status === 'delivered').length}</p>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="bg-white rounded-3xl shadow-[0_2px_10px_-4px_rgba(0,0,0,0.1)] border border-gray-100 overflow-hidden">
        <div className="p-6 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gray-50/50">
          <h3 className="text-lg font-bold text-gray-800 flex items-center gap-2">
            <Filter className="w-5 h-5 text-gray-400" />
            Filter Assignments
          </h3>
          <div className="flex gap-2 p-1 bg-gray-200/50 rounded-xl overflow-x-auto">
            {['all', 'unassigned', 'assigned', 'completed'].map(f => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`px-4 py-2 rounded-lg text-sm font-bold capitalize transition-colors whitespace-nowrap ${
                  filter === f ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50/30 text-gray-500 text-xs uppercase tracking-wider">
                <th className="p-4 font-bold">Request ID</th>
                <th className="p-4 font-bold">Part Details</th>
                <th className="p-4 font-bold">Service Center</th>
                <th className="p-4 font-bold">Status</th>
                <th className="p-4 font-bold w-64">Assigned Agent</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {loading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i}>
                    <td className="p-4"><Skeleton width={80} /></td>
                    <td className="p-4"><Skeleton width={120} /></td>
                    <td className="p-4"><Skeleton width={150} /></td>
                    <td className="p-4"><Skeleton width={100} /></td>
                    <td className="p-4"><Skeleton height={40} className="rounded-xl" /></td>
                  </tr>
                ))
              ) : filteredRequests.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-12 text-center text-gray-500">
                    <div className="flex flex-col items-center justify-center">
                      <div className="bg-gray-100 p-4 rounded-full mb-3">
                        <Box className="w-8 h-8 text-gray-400" />
                      </div>
                      <p className="font-bold text-gray-700">No requests found</p>
                      <p className="text-sm">Try changing your filter settings.</p>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredRequests.map(req => (
                  <tr key={req.id} className="hover:bg-gray-50/50 transition-colors group">
                    <td className="p-4 font-mono text-xs text-gray-500">
                      #{req.id.substring(0, 8).toUpperCase()}
                    </td>
                    <td className="p-4">
                      <p className="font-bold text-gray-900">{req.part_name}</p>
                      <p className="text-xs text-gray-500 flex items-center gap-1 mt-0.5">
                        <Box className="w-3 h-3" /> Qty: {req.quantity}
                      </p>
                    </td>
                    <td className="p-4">
                      <p className="font-medium text-gray-900">{req.service_center_name || 'N/A'}</p>
                    </td>
                    <td className="p-4">
                      {getStatusBadge(req)}
                    </td>
                    <td className="p-4">
                      {req.status === 'cancelled' ? (
                        <div className="text-sm bg-red-50 px-3 py-2 rounded-xl border border-red-100 shadow-sm">
                          <p className="font-bold text-[10px] uppercase text-red-800 tracking-wider mb-1">
                            Cancelled by {req.cancelled_by || 'Unknown'}
                          </p>
                          <p className="text-xs text-red-600 font-medium">
                            {req.cancellation_reason || 'No reason provided.'}
                          </p>
                        </div>
                      ) : req.status === 'delivered' ? (
                        <div className="text-sm font-bold text-emerald-700 bg-emerald-50 px-3 py-2 rounded-xl flex items-center justify-between border border-emerald-200 shadow-sm">
                          <span className="flex items-center gap-2">
                            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                            {req.third_party_delivery 
                              ? `${req.third_party_service_name}` 
                              : (req.assigned_staff?.full_name || 'None')}
                          </span>
                        </div>
                      ) : req.third_party_delivery ? (
                        <div className="flex items-center justify-between bg-purple-50 border border-purple-200 rounded-xl px-3 py-2 shadow-sm">
                          <div>
                            <p className="text-xs font-bold text-purple-900 flex items-center gap-1.5">
                              <Truck className="w-3.5 h-3.5" /> 
                              {req.third_party_service_name}
                            </p>
                            {req.third_party_tracking_id && (
                              <p className="text-[10px] font-mono text-purple-600 mt-1 bg-purple-100/50 inline-block px-1.5 py-0.5 rounded">
                                {req.third_party_tracking_id}
                              </p>
                            )}
                          </div>
                          <button 
                            onClick={() => handleAssign(req.id, 'unassign')} 
                            className="p-1.5 text-purple-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors focus:outline-none"
                            title="Unassign 3rd Party Agent"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2">
                          <div className="relative flex-1 min-w-[140px]">
                            <select
                              disabled={actionLoading === req.id}
                              value={req.assigned_staff?.id || 'unassign'}
                              onChange={(e) => handleAssign(req.id, e.target.value)}
                              className={`w-full appearance-none border text-xs font-bold rounded-xl px-3 py-2.5 pr-8 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 disabled:opacity-50 transition-shadow outline-none cursor-pointer ${
                                req.assigned_staff 
                                  ? 'bg-blue-50 border-blue-200 text-blue-900 shadow-sm'
                                  : 'bg-gray-50 border-gray-200 text-gray-700 hover:bg-gray-100'
                              }`}
                            >
                              <option value="unassign">Internal Staff...</option>
                              {agents.map(agent => (
                                <option key={agent.id} value={agent.id}>
                                  {agent.full_name}
                                </option>
                              ))}
                            </select>
                            <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-gray-400">
                              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7"></path></svg>
                            </div>
                          </div>
                          
                          <span className="text-gray-300 font-black text-[10px] uppercase tracking-widest">OR</span>
                          
                          <button 
                            onClick={() => {
                              setSelectedReqIdFor3rdParty(req.id);
                              setThirdPartyForm({ service_name: 'PickMe', custom_service: '', tracking_id: '' });
                              setIsThirdPartyModalOpen(true);
                            }}
                            className="px-3 py-2.5 bg-purple-50 text-purple-700 hover:bg-purple-100 hover:text-purple-800 rounded-xl font-bold text-xs border border-purple-200 transition-colors whitespace-nowrap shadow-sm focus:outline-none flex items-center gap-1.5"
                          >
                            <Truck className="w-3.5 h-3.5" />
                            3rd Party
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 3rd Party Agent Modal */}
      {isThirdPartyModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in duration-200">
            <div className="px-6 py-4 border-b border-gray-100 flex justify-between items-center bg-purple-50/50">
              <h2 className="text-xl font-bold text-purple-900 flex items-center gap-2">
                <Truck className="w-5 h-5 text-purple-600" />
                Assign 3rd Party Agent
              </h2>
              <button 
                onClick={() => setIsThirdPartyModalOpen(false)} 
                className="text-gray-400 hover:text-gray-600 p-1 rounded-full transition-colors focus:outline-none"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <form onSubmit={handleThirdPartySubmit}>
              <div className="p-6 space-y-4">
                <p className="text-sm text-gray-500 mb-4">
                  Dispatch this request using an external delivery service (like PickMe, Uber Connect, or Lalamove).
                </p>
                
                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
                    Service Name <span className="text-red-500">*</span>
                  </label>
                  <select
                    required
                    value={thirdPartyForm.service_name}
                    onChange={e => setThirdPartyForm({...thirdPartyForm, service_name: e.target.value})}
                    className="w-full px-4 py-2.5 rounded-xl border border-gray-200 focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20 outline-none transition-all font-medium text-gray-900 bg-white"
                  >
                    <option value="PickMe">PickMe</option>
                    <option value="Uber Connect">Uber Connect</option>
                    <option value="Lalamove">Lalamove</option>
                    <option value="Pronto">Pronto</option>
                    <option value="Certis">Certis</option>
                    <option value="Domex">Domex</option>
                    <option value="Koombiyo">Koombiyo Delivery</option>
                    <option value="Other">Other...</option>
                  </select>
                </div>

                {thirdPartyForm.service_name === 'Other' && (
                  <div>
                    <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
                      Custom Service Name <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={thirdPartyForm.custom_service}
                      onChange={e => setThirdPartyForm({...thirdPartyForm, custom_service: e.target.value})}
                      className="w-full px-4 py-2.5 rounded-xl border border-gray-200 focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20 outline-none transition-all font-medium text-gray-900"
                      placeholder="e.g. DHL Express"
                    />
                  </div>
                )}
                
                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
                    Tracking ID / Driver Ref (Optional)
                  </label>
                  <input
                    type="text"
                    value={thirdPartyForm.tracking_id}
                    onChange={e => setThirdPartyForm({...thirdPartyForm, tracking_id: e.target.value})}
                    className="w-full px-4 py-2.5 rounded-xl border border-gray-200 focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20 outline-none transition-all font-medium text-gray-900"
                    placeholder="e.g. PKM-12345678"
                  />
                </div>
              </div>
              
              <div className="px-6 py-4 border-t border-gray-100 bg-gray-50 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsThirdPartyModalOpen(false)}
                  className="px-6 py-2.5 bg-white border border-gray-200 hover:bg-gray-50 text-gray-700 rounded-xl font-bold transition-colors focus:outline-none"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={(thirdPartyForm.service_name === 'Other' && !thirdPartyForm.custom_service.trim()) || actionLoading === selectedReqIdFor3rdParty}
                  className="px-6 py-2.5 bg-purple-600 hover:bg-purple-700 disabled:bg-purple-300 text-white rounded-xl font-bold transition-all shadow-md shadow-purple-500/20 focus:outline-none flex items-center gap-2"
                >
                  {actionLoading === selectedReqIdFor3rdParty ? 'Assigning...' : 'Assign Service'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Cancellation Modal */}
      {isCancelModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in duration-200">
            <div className="px-6 py-4 border-b border-gray-100 flex justify-between items-center bg-red-50/50">
              <h2 className="text-xl font-bold text-red-900 flex items-center gap-2">
                <X className="w-5 h-5 text-red-600" />
                Cancel Request
              </h2>
              <button 
                onClick={() => setIsCancelModalOpen(false)} 
                className="text-gray-400 hover:text-gray-600 p-1 rounded-full transition-colors focus:outline-none"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <form onSubmit={handleCancelSubmit}>
              <div className="p-6 space-y-4">
                <p className="text-sm text-gray-500 mb-4">
                  Please provide a reason for cancelling this service request. This will be recorded for audit purposes.
                </p>
                
                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
                    Cancellation Reason <span className="text-red-500">*</span>
                  </label>
                  <textarea
                    required
                    rows={4}
                    value={cancelReason}
                    onChange={e => setCancelReason(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-gray-200 focus:border-red-500 focus:ring-2 focus:ring-red-500/20 outline-none transition-all font-medium text-gray-900 resize-none"
                    placeholder="e.g. Part no longer needed, customer cancelled, wrong part ordered..."
                  />
                </div>
              </div>
              
              <div className="px-6 py-4 border-t border-gray-100 bg-gray-50 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsCancelModalOpen(false)}
                  className="px-6 py-2.5 bg-white border border-gray-200 hover:bg-gray-50 text-gray-700 rounded-xl font-bold transition-colors focus:outline-none"
                >
                  Keep Request
                </button>
                <button
                  type="submit"
                  disabled={!cancelReason.trim() || actionLoading === selectedReqIdForCancel}
                  className="px-6 py-2.5 bg-red-600 hover:bg-red-700 disabled:bg-red-300 text-white rounded-xl font-bold transition-all shadow-md shadow-red-500/20 focus:outline-none flex items-center gap-2"
                >
                  {actionLoading === selectedReqIdForCancel ? 'Cancelling...' : 'Confirm Cancellation'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
