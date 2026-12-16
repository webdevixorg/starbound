'use client';

import React, { useEffect, useState } from 'react';
import axiosInstance from '@/services/AxiosInstance';
import { User, UserCog, Briefcase, Truck, Shield, X, Plus, Edit, Trash2 } from 'lucide-react';
import { toast, ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';

interface Staff {
  id: number;
  full_name: string;
  phone: string;
  vehicle_number: string;
  active_status: boolean;
  staff_type: string;
}

export default function StaffPage() {
  const [staffList, setStaffList] = useState<Staff[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchStaff = async () => {
    setLoading(true);
    try {
      const response = await axiosInstance.get('/admin-dashboard/agents/');
      setStaffList(response.data);
    } catch (err) {
      console.error('Failed to fetch staff:', err);
      setError('Failed to load platform staff.');
      toast.error('Failed to load platform staff');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStaff();
  }, []);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'view' | 'add' | 'edit'>('view');
  
  const [formData, setFormData] = useState<Partial<Staff>>({
    full_name: '',
    staff_type: 'delivery_agent',
    phone: '',
    vehicle_number: '',
    active_status: true,
  });
  const [isSaving, setIsSaving] = useState(false);
  const [selectedStaffId, setSelectedStaffId] = useState<number | null>(null);

  const handleOpenAddModal = () => {
    setFormData({
      full_name: '',
      staff_type: 'delivery_agent',
      phone: '',
      vehicle_number: '',
      active_status: true,
    });
    setModalMode('add');
    setSelectedStaffId(null);
    setIsModalOpen(true);
  };

  const handleOpenViewModal = (staff: Staff) => {
    setFormData(staff);
    setModalMode('view');
    setSelectedStaffId(staff.id);
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (staff: Staff) => {
    setFormData(staff);
    setModalMode('edit');
    setSelectedStaffId(staff.id);
    setIsModalOpen(true);
  };

  const handleCloseModal = () => setIsModalOpen(false);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target;
    if (type === 'checkbox') {
      setFormData({ ...formData, [name]: (e.target as HTMLInputElement).checked });
    } else {
      setFormData({ ...formData, [name]: value });
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      if (modalMode === 'add') {
        await axiosInstance.post('/admin-dashboard/agents/', formData);
        toast.success('Staff member added successfully');
      } else if (modalMode === 'edit' && selectedStaffId) {
        await axiosInstance.patch(`/admin-dashboard/agents/${selectedStaffId}/`, formData);
        toast.success('Staff member updated successfully');
      }
      setIsModalOpen(false);
      fetchStaff();
    } catch (err: any) {
      console.error('Failed to save staff:', err);
      toast.error(err.response?.data?.error || 'Failed to save staff member');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (confirm('Are you sure you want to delete this staff member? This will also remove their login access completely.')) {
      try {
        await axiosInstance.delete(`/admin-dashboard/agents/${id}/`);
        toast.success('Staff member deleted successfully');
        fetchStaff();
      } catch (err) {
        console.error('Failed to delete staff:', err);
        toast.error('Failed to delete staff member');
      }
    }
  };

  const getRoleDisplay = (roleType: string) => {
    switch(roleType) {
      case 'delivery_agent': return { label: 'Delivery Agent', icon: <Truck className="w-4 h-4" />, color: 'text-indigo-700 bg-indigo-50 border-indigo-200' };
      case 'operations_manager': return { label: 'Operations Mgr', icon: <Briefcase className="w-4 h-4" />, color: 'text-emerald-700 bg-emerald-50 border-emerald-200' };
      case 'customer_support': return { label: 'Customer Support', icon: <User className="w-4 h-4" />, color: 'text-blue-700 bg-blue-50 border-blue-200' };
      case 'warehouse_staff': return { label: 'Warehouse Staff', icon: <UserCog className="w-4 h-4" />, color: 'text-orange-700 bg-orange-50 border-orange-200' };
      case 'admin_staff': return { label: 'Admin Staff', icon: <Shield className="w-4 h-4" />, color: 'text-purple-700 bg-purple-50 border-purple-200' };
      default: return { label: roleType, icon: <User className="w-4 h-4" />, color: 'text-gray-700 bg-gray-50 border-gray-200' };
    }
  };

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 md:p-8 relative">
      <ToastContainer position="bottom-right" />
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-8 gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Platform Staff</h1>
          <p className="text-gray-500 text-sm mt-1">Manage all registered staff members across the network</p>
        </div>
        <button 
          onClick={handleOpenAddModal}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#ff003eeb] hover:bg-[#c94d07] text-white font-bold rounded-xl shadow-lg shadow-orange-500/30 transition-all duration-300 hover:-translate-y-0.5"
        >
          <Plus className="w-5 h-5" />
          Add Staff
        </button>
      </div>

      {loading && staffList.length === 0 ? (
        <div className="animate-pulse space-y-4">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="h-16 bg-gray-100 rounded-xl"></div>
          ))}
        </div>
      ) : error && staffList.length === 0 ? (
        <div className="p-4 bg-red-50 text-red-600 rounded-xl border border-red-100">{error}</div>
      ) : staffList.length === 0 ? (
        <div className="text-center py-12 border-2 border-dashed border-gray-200 rounded-2xl bg-gray-50/50">
          <Shield className="w-12 h-12 text-gray-300 mx-auto mb-3" />
          <p className="text-gray-500 font-medium">No staff members found.</p>
        </div>
      ) : (
        <div className="w-full overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[700px]">
            <thead>
              <tr className="border-b border-gray-100 text-sm font-semibold text-gray-500 bg-gray-50/50">
                <th className="py-4 px-4 rounded-tl-xl">Full Name</th>
                <th className="py-4 px-4">Role</th>
                <th className="py-4 px-4">Phone</th>
                <th className="py-4 px-4">Status</th>
                <th className="py-4 px-4 rounded-tr-xl text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-sm">
              {staffList.map((staff) => {
                const roleData = getRoleDisplay(staff.staff_type);
                return (
                  <tr key={staff.id} className="hover:bg-gray-50/50 transition-colors group">
                    <td className="py-4 px-4 font-medium text-gray-900">
                      <button 
                        onClick={() => handleOpenViewModal(staff)}
                        className="hover:text-[#C2002F] transition-colors focus:outline-none text-left font-semibold flex items-center gap-2"
                      >
                        <div className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center text-gray-500 font-bold text-xs uppercase group-hover:bg-[#FF003E]/10 group-hover:text-[#C2002F] transition-colors">
                          {staff.full_name.charAt(0)}
                        </div>
                        {staff.full_name}
                      </button>
                    </td>
                    <td className="py-4 px-4">
                      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md font-bold text-xs border ${roleData.color}`}>
                        {roleData.icon} {roleData.label}
                      </span>
                    </td>
                    <td className="py-4 px-4 text-gray-600 font-medium">{staff.phone || '—'}</td>
                    <td className="py-4 px-4">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-bold text-xs ${
                        staff.active_status 
                          ? 'bg-green-50 text-green-700 border border-green-200' 
                          : 'bg-red-50 text-red-700 border border-red-200'
                      }`}>
                        {staff.active_status ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="py-4 px-4 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button 
                          onClick={() => handleOpenEditModal(staff)}
                          className="p-2 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-all focus:outline-none"
                          title="Edit Staff"
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                        <button 
                          onClick={() => handleDelete(staff.id)}
                          className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all focus:outline-none"
                          title="Delete Staff"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Unified Add/Edit/View Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-lg overflow-hidden animate-in fade-in zoom-in duration-200">
            <div className="px-6 py-4 border-b border-gray-100 flex justify-between items-center bg-gray-50/80">
              <h2 className="text-xl font-bold text-gray-900">
                {modalMode === 'add' ? 'Add New Staff' : modalMode === 'edit' ? 'Edit Staff Member' : 'Staff Details'}
              </h2>
              <button onClick={handleCloseModal} className="text-gray-400 hover:text-gray-600 hover:bg-gray-200 p-1 rounded-full transition-colors focus:outline-none">
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <form onSubmit={handleSave}>
              <div className="p-6 space-y-5">
                {/* Full Name */}
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Full Name <span className="text-red-500">*</span></label>
                  {modalMode === 'view' ? (
                    <p className="text-gray-900 font-bold text-lg">{formData.full_name}</p>
                  ) : (
                    <input
                      type="text"
                      name="full_name"
                      required
                      value={formData.full_name}
                      onChange={handleInputChange}
                      className="w-full px-4 py-2.5 rounded-xl border border-gray-200 focus:border-[#ff003eeb] focus:ring-2 focus:ring-[#FF003E]/20 outline-none transition-all font-medium text-gray-900"
                      placeholder="e.g. John Doe"
                    />
                  )}
                </div>
                
                <div className="grid grid-cols-2 gap-5">
                  {/* Role */}
                  <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Role</label>
                    {modalMode === 'view' ? (
                      <div className="mt-1">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md font-bold text-xs border ${getRoleDisplay(formData.staff_type as string).color}`}>
                          {getRoleDisplay(formData.staff_type as string).icon} {getRoleDisplay(formData.staff_type as string).label}
                        </span>
                      </div>
                    ) : (
                      <select
                        name="staff_type"
                        value={formData.staff_type}
                        onChange={handleInputChange}
                        className="w-full px-4 py-2.5 rounded-xl border border-gray-200 focus:border-[#ff003eeb] focus:ring-2 focus:ring-[#FF003E]/20 outline-none transition-all font-medium text-gray-900 bg-white"
                      >
                        <option value="delivery_agent">Delivery Agent</option>
                        <option value="operations_manager">Operations Manager</option>
                        <option value="warehouse_staff">Warehouse Staff</option>
                        <option value="customer_support">Customer Support</option>
                        <option value="admin_staff">Admin Staff</option>
                      </select>
                    )}
                  </div>
                  
                  {/* Phone */}
                  <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Phone Number</label>
                    {modalMode === 'view' ? (
                      <p className="text-gray-900 font-medium text-base mt-1">{formData.phone || '—'}</p>
                    ) : (
                      <input
                        type="text"
                        name="phone"
                        value={formData.phone}
                        onChange={handleInputChange}
                        className="w-full px-4 py-2.5 rounded-xl border border-gray-200 focus:border-[#ff003eeb] focus:ring-2 focus:ring-[#FF003E]/20 outline-none transition-all font-medium text-gray-900"
                        placeholder="e.g. +1 234 567 8900"
                      />
                    )}
                  </div>
                </div>
                
                {/* Vehicle Number - only relevant for delivery agents, but show if it exists */}
                {(formData.staff_type === 'delivery_agent' || formData.vehicle_number) && (
                  <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Vehicle Number</label>
                    {modalMode === 'view' ? (
                      <p className="text-gray-900 font-medium text-base">{formData.vehicle_number || '—'}</p>
                    ) : (
                      <input
                        type="text"
                        name="vehicle_number"
                        value={formData.vehicle_number}
                        onChange={handleInputChange}
                        className="w-full px-4 py-2.5 rounded-xl border border-gray-200 focus:border-[#ff003eeb] focus:ring-2 focus:ring-[#FF003E]/20 outline-none transition-all font-medium text-gray-900"
                        placeholder="e.g. ABC-1234"
                      />
                    )}
                  </div>
                )}
                
                {/* Account Status */}
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Account Status</label>
                  {modalMode === 'view' ? (
                    <div className="mt-1">
                      <span className={`inline-flex items-center px-3 py-1 rounded-full font-bold text-sm ${
                        formData.active_status 
                          ? 'bg-green-50 text-green-700 border border-green-200' 
                          : 'bg-red-50 text-red-700 border border-red-200'
                      }`}>
                        {formData.active_status ? 'Active' : 'Inactive'}
                      </span>
                    </div>
                  ) : (
                    <label className="relative inline-flex items-center cursor-pointer mt-1">
                      <input 
                        type="checkbox" 
                        name="active_status"
                        checked={formData.active_status}
                        onChange={handleInputChange}
                        className="sr-only peer" 
                      />
                      <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-green-500"></div>
                      <span className="ms-3 text-sm font-bold text-gray-700">{formData.active_status ? 'Active (Can login)' : 'Inactive (Access revoked)'}</span>
                    </label>
                  )}
                </div>
              </div>
              
              <div className="px-6 py-4 border-t border-gray-100 bg-gray-50 flex justify-end gap-3 rounded-b-3xl">
                {modalMode === 'view' ? (
                  <>
                    <button
                      type="button"
                      onClick={() => handleOpenEditModal(formData as Staff)}
                      className="px-6 py-2.5 bg-[#ff003eeb] hover:bg-[#c94d07] text-white rounded-xl font-bold transition-colors focus:outline-none"
                    >
                      Edit Staff
                    </button>
                    <button
                      type="button"
                      onClick={handleCloseModal}
                      className="px-6 py-2.5 bg-gray-200 hover:bg-gray-300 text-gray-800 rounded-xl font-bold transition-colors focus:outline-none"
                    >
                      Close
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={handleCloseModal}
                      className="px-6 py-2.5 bg-white border border-gray-200 hover:bg-gray-50 text-gray-700 rounded-xl font-bold transition-colors focus:outline-none"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={isSaving}
                      className="px-6 py-2.5 bg-[#ff003eeb] hover:bg-[#c94d07] disabled:bg-orange-300 text-white rounded-xl font-bold transition-all shadow-md shadow-orange-500/20 focus:outline-none flex items-center gap-2"
                    >
                      {isSaving ? (
                        <>
                          <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                          Saving...
                        </>
                      ) : (
                        'Save Changes'
                      )}
                    </button>
                  </>
                )}
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
