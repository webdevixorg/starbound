'use client';

import React, { useState, useEffect, useMemo } from 'react';
import axiosInstance from '@/services/AxiosInstance';
import { toast } from 'react-toastify';
import { 
  Wrench, 
  Plus, 
  Clock, 
  CheckCircle2, 
  Truck, 
  Package, 
  Search, 
  AlertCircle, 
  Car, 
  X,
  Edit2,
  Trash2
} from 'lucide-react';

export default function ServiceCenterDashboard() {
  const [requests, setRequests] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [centerName, setCenterName] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const [productSearch, setProductSearch] = useState('');
  const [productResults, setProductResults] = useState<any[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);

  const [formData, setFormData] = useState({
    part_name: '',
    oem_or_sku: '',
    quantity: 1,
    urgency: 'standard',
    vehicle_ref: ''
  });

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const res = await axiosInstance.get('/service-center/request/profile/');
        setCenterName(res.data.center_name);
      } catch (err) {
        console.error(err);
      }
    };
    fetchProfile();
    fetchRequests();
  }, []);

  useEffect(() => {
    const delayDebounceFn = setTimeout(() => {
      if (productSearch.length > 2) {
        searchProducts(productSearch);
      } else {
        setProductResults([]);
        setShowDropdown(false);
      }
    }, 500);

    return () => clearTimeout(delayDebounceFn);
  }, [productSearch]);

  const searchProducts = async (q: string) => {
    setIsSearching(true);
    try {
      const res = await axiosInstance.get(`/products/f/?query=${encodeURIComponent(q)}&limit=5&page=1`);
      const data = res.data.products || res.data.results || res.data || [];
      setProductResults(Array.isArray(data) ? data : []);
      setShowDropdown(true);
    } catch (err) {
      console.error(err);
    } finally {
      setIsSearching(false);
    }
  };

  const fetchRequests = async () => {
    try {
      setLoading(true);
      const res = await axiosInstance.get('/service-center/request/');
      setRequests(res.data.results ? res.data.results : res.data);
    } catch (err) {
      console.error(err);
      toast.error('Failed to load parts requisitions');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingId) {
        await axiosInstance.put(`/service-center/request/${editingId}/`, formData);
        toast.success('Part requisition updated successfully.');
      } else {
        await axiosInstance.post('/service-center/request/', formData);
        toast.success('Part requisition submitted! Broadcasted to supplier network.');
      }
      setIsModalOpen(false);
      setEditingId(null);
      fetchRequests();
      setFormData({ part_name: '', oem_or_sku: '', quantity: 1, urgency: 'standard', vehicle_ref: '' });
    } catch (err: any) {
      console.error(err);
      toast.error(err.response?.data?.error || 'Failed to submit part requisition');
    }
  };

  const handleEdit = (req: any) => {
    setFormData({
      part_name: req.part_name,
      oem_or_sku: req.oem_or_sku || '',
      quantity: req.quantity,
      urgency: req.urgency,
      vehicle_ref: req.vehicle_ref || ''
    });
    setEditingId(req.id);
    setIsModalOpen(true);
  };

  const handleCancel = async (id: number) => {
    if (!window.confirm('Are you sure you want to cancel this requisition?')) return;
    try {
      await axiosInstance.post(`/service-center/request/${id}/cancel/`);
      toast.success('Requisition cancelled successfully.');
      fetchRequests();
    } catch (err: any) {
      console.error(err);
      toast.error('Failed to cancel requisition');
    }
  };

  const filteredRequests = useMemo(() => {
    return requests.filter(req => {
      const matchesSearch = 
        req.part_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        req.oem_or_sku?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        req.vehicle_ref?.toLowerCase().includes(searchQuery.toLowerCase());
      
      const matchesStatus = statusFilter === 'all' || req.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [requests, searchQuery, statusFilter]);

  const metrics = useMemo(() => {
    const total = requests.length;
    const pending = requests.filter(r => r.status === 'pending').length;
    const sourced = requests.filter(r => r.status === 'sourced' || r.status === 'assigned_to_staff').length;
    const delivered = requests.filter(r => r.status === 'delivered').length;
    const urgent = requests.filter(r => r.urgency === 'urgent').length;
    return { total, pending, sourced, delivered, urgent };
  }, [requests]);

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending':
        return (
          <span className="px-3 py-1 rounded-full text-xs font-extrabold bg-amber-50 text-amber-700 border border-amber-200/60 inline-flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
            Pending Source
          </span>
        );
      case 'assigned_to_staff':
        return (
          <span className="px-3 py-1 rounded-full text-xs font-extrabold bg-blue-50 text-blue-700 border border-blue-200/60 inline-flex items-center gap-1.5">
            <Truck className="w-3.5 h-3.5" />
            Courier Dispatched
          </span>
        );
      case 'sourced':
        return (
          <span className="px-3 py-1 rounded-full text-xs font-extrabold bg-indigo-50 text-indigo-700 border border-indigo-200/60 inline-flex items-center gap-1.5">
            <Package className="w-3.5 h-3.5" />
            Sourced by Supplier
          </span>
        );
      case 'delivered':
        return (
          <span className="px-3 py-1 rounded-full text-xs font-extrabold bg-emerald-50 text-emerald-700 border border-emerald-200/60 inline-flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Fulfilled & Delivered
          </span>
        );
      default:
        return (
          <span className="px-3 py-1 rounded-full text-xs font-extrabold bg-slate-100 text-slate-700 border border-slate-200">
            {status}
          </span>
        );
    }
  };

  return (
    <div className="space-y-6">
      <div className="mb-2">
        <h1 className="text-2xl font-black text-slate-900">{centerName ? `${centerName} Dashboard` : 'Service Center Dashboard'}</h1>
        <p className="text-slate-500 text-sm">Manage parts requisitions and track local supplier fulfillments.</p>
      </div>
      {/* Metric Cards Banner */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-orange-50 text-orange-600 flex items-center justify-center font-bold">
            <Wrench className="w-6 h-6" />
          </div>
          <div>
            <div className="text-2xl font-black text-slate-900">{metrics.total}</div>
            <div className="text-xs font-semibold text-slate-500">Total Requisitions</div>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center font-bold">
            <Clock className="w-6 h-6" />
          </div>
          <div>
            <div className="text-2xl font-black text-slate-900">{metrics.pending}</div>
            <div className="text-xs font-semibold text-slate-500">Pending Supplier Claim</div>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold">
            <Package className="w-6 h-6" />
          </div>
          <div>
            <div className="text-2xl font-black text-slate-900">{metrics.sourced}</div>
            <div className="text-xs font-semibold text-slate-500">Reserved & In-Transit</div>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-red-50 text-red-600 flex items-center justify-center font-bold">
            <AlertCircle className="w-6 h-6" />
          </div>
          <div>
            <div className="text-2xl font-black text-slate-900">{metrics.urgent}</div>
            <div className="text-xs font-semibold text-slate-500">Urgent Priority Jobs</div>
          </div>
        </div>
      </div>

      {/* Action Header & Search Controls */}
      <div className="bg-white rounded-2xl p-4 lg:p-6 border border-slate-200/80 shadow-xs flex flex-col lg:flex-row items-center justify-between gap-4">
        {/* Search & Filter Pills */}
        <div className="flex flex-col sm:flex-row items-center gap-3 w-full lg:w-auto">
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 absolute left-3.5 top-3 text-slate-400" />
            <input 
              type="text" 
              placeholder="Search part name, OEM SKU, vehicle..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-900 focus:outline-hidden focus:border-orange-500"
            />
          </div>

          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl w-full sm:w-auto overflow-x-auto">
            {['all', 'pending', 'sourced', 'delivered'].map((st) => (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold capitalize transition-all whitespace-nowrap ${
                  statusFilter === st 
                    ? 'bg-white text-slate-900 shadow-xs' 
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        {/* Primary Action Button */}
        <button
          onClick={() => {
            setEditingId(null);
            setFormData({ part_name: '', oem_or_sku: '', quantity: 1, urgency: 'standard', vehicle_ref: '' });
            setIsModalOpen(true);
          }}
          className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-gradient-to-r from-orange-500 to-amber-600 text-white font-bold text-xs shadow-lg shadow-orange-500/20 hover:scale-[1.02] active:scale-95 transition-all flex items-center justify-center gap-2 shrink-0"
        >
          <Plus className="w-4 h-4" />
          New Part Requisition
        </button>
      </div>

      {/* Main Requisitions Data Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="p-4 lg:p-6 border-b border-slate-200/80 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">Live Workshop Requisitions</h2>
            <p className="text-xs text-slate-500">Track sourcing and delivery status across Logivis Automotive supplier network.</p>
          </div>
          <span className="text-xs font-bold text-slate-400">
            Showing {filteredRequests.length} of {requests.length}
          </span>
        </div>

        {loading ? (
          <div className="p-12 text-center text-slate-400 animate-pulse">
            Loading requisitions data...
          </div>
        ) : filteredRequests.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <Package className="w-10 h-10 text-slate-300 mx-auto" />
            <p className="text-sm font-semibold text-slate-600">No matching part requisitions found</p>
            <p className="text-xs text-slate-400 max-w-sm mx-auto">
              Submit a new part requisition to broadcast requirement to authorized suppliers.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/70 border-b border-slate-200/80 text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                  <th className="p-4">Part Details & SKU</th>
                  <th className="p-4">Vehicle Plate / Reference</th>
                  <th className="p-4">Urgency</th>
                  <th className="p-4">Status</th>
                  <th className="p-4">Requested On</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredRequests.map((req) => (
                  <tr key={req.id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="p-4">
                      <div className="font-bold text-slate-900 text-sm">{req.part_name}</div>
                      <div className="flex items-center gap-2 mt-0.5 text-slate-500">
                        {req.oem_or_sku && (
                          <span className="font-mono px-1.5 py-0.5 rounded bg-slate-100 text-[10px] font-semibold">
                            SKU: {req.oem_or_sku}
                          </span>
                        )}
                        <span>Qty: <strong className="text-slate-800">{req.quantity}</strong></span>
                      </div>
                    </td>
                    <td className="p-4">
                      {req.vehicle_ref ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800 font-bold text-xs">
                          <Car className="w-3.5 h-3.5 text-orange-500" />
                          {req.vehicle_ref}
                        </span>
                      ) : (
                        <span className="text-slate-400 italic">General Stock</span>
                      )}
                    </td>
                    <td className="p-4">
                      {req.urgency === 'urgent' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-red-50 text-red-600 font-extrabold text-[11px] border border-red-200/60">
                          <Clock className="w-3 h-3 animate-pulse" /> Urgent
                        </span>
                      ) : (
                        <span className="text-slate-500 font-medium">Standard</span>
                      )}
                    </td>
                    <td className="p-4">
                      {getStatusBadge(req.status)}
                    </td>
                    <td className="p-4 text-slate-500 font-medium">
                      {new Date(req.created_at).toLocaleDateString(undefined, {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric'
                      })}
                    </td>
                    <td className="p-4 text-right">
                      {(req.status === 'pending' || req.status === 'sourced') && (
                        <div className="flex items-center justify-end gap-1">
                          {req.status === 'pending' && (
                            <button 
                              onClick={() => handleEdit(req)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-orange-500 hover:bg-orange-50 transition-colors"
                              title="Edit Requisition"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                          )}
                          <button 
                            onClick={() => handleCancel(req.id)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50 transition-colors"
                            title="Cancel Requisition"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* New Part Requisition Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-lg overflow-hidden border border-slate-200">
            <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-900 text-white">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-orange-500/20 border border-orange-500/30 flex items-center justify-center text-orange-400 font-bold">
                  <Wrench className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-extrabold">{editingId ? 'Edit Part Requisition' : 'New Part Requisition'}</h3>
                  <p className="text-slate-400 text-xs">{editingId ? 'Update requirement details' : 'Broadcast requirement to local stock suppliers'}</p>
                </div>
              </div>
              <button 
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div className="space-y-1 relative">
                <label className="text-xs font-bold text-slate-700">Part Description / Title *</label>
                <input 
                  required 
                  type="text" 
                  placeholder="Search and select a product..."
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-900 focus:outline-hidden focus:border-orange-500"
                  value={formData.part_name} 
                  onChange={e => {
                    setFormData({...formData, part_name: e.target.value});
                    setProductSearch(e.target.value);
                  }}
                  onFocus={() => {
                    if (productResults.length > 0) setShowDropdown(true);
                  }}
                  onBlur={() => setTimeout(() => setShowDropdown(false), 200)}
                />
                
                {isSearching && (
                  <div className="absolute z-10 w-full mt-1 bg-white border border-slate-200 rounded-xl shadow-lg p-3 text-center text-xs text-slate-400">
                    Searching catalog...
                  </div>
                )}

                {showDropdown && productResults.length > 0 && !isSearching && (
                  <div className="absolute z-10 w-full mt-1 bg-white border border-slate-200 rounded-xl shadow-lg max-h-60 overflow-auto">
                    {productResults.map((prod: any) => (
                      <div 
                        key={prod.id}
                        className="px-4 py-2.5 hover:bg-slate-50 cursor-pointer border-b border-slate-100 last:border-0"
                        onClick={() => {
                          setFormData({...formData, part_name: prod.title, oem_or_sku: prod.sku || ''});
                          setProductSearch('');
                          setShowDropdown(false);
                        }}
                      >
                        <div className="font-bold text-sm text-slate-900">{prod.title}</div>
                        {prod.sku && <div className="text-xs text-slate-500 font-mono">SKU: {prod.sku}</div>}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700">OEM Code or Part SKU (Optional)</label>
                <input 
                  type="text" 
                  placeholder="e.g. SPK-NGK-SILZKR7B11"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-900 focus:outline-hidden focus:border-orange-500 font-mono"
                  value={formData.oem_or_sku} 
                  onChange={e => setFormData({...formData, oem_or_sku: e.target.value})}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700">Required Quantity</label>
                  <input 
                    type="number" 
                    min="1" 
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-900 focus:outline-hidden focus:border-orange-500"
                    value={formData.quantity} 
                    onChange={e => setFormData({...formData, quantity: parseInt(e.target.value) || 1})}
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700">Fulfillment Urgency</label>
                  <select 
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-900 focus:outline-hidden focus:border-orange-500 bg-white"
                    value={formData.urgency} 
                    onChange={e => setFormData({...formData, urgency: e.target.value})}
                  >
                    <option value="standard">Standard Dispatch</option>
                    <option value="urgent">Urgent Priority</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700">Vehicle Reference / License Plate</label>
                <input 
                  type="text" 
                  placeholder="e.g. CAS-9842 (Honda Civic 2018)"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-900 focus:outline-hidden focus:border-orange-500"
                  value={formData.vehicle_ref} 
                  onChange={e => setFormData({...formData, vehicle_ref: e.target.value})}
                />
              </div>

              <div className="mt-6 flex gap-3 justify-end pt-4 border-t border-slate-100">
                <button 
                  type="button" 
                  onClick={() => setIsModalOpen(false)} 
                  className="px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors"
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  className="px-5 py-2.5 bg-gradient-to-r from-orange-500 to-amber-600 text-white font-bold text-xs rounded-xl hover:scale-[1.02] active:scale-95 transition-all shadow-md shadow-orange-500/20"
                >
                  {editingId ? 'Save Changes' : 'Submit Requisition'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
