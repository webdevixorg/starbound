'use client';

import React, { useState, useEffect } from 'react';
import { User, Shield, Save, Loader2 } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { fetchStaffProfile, updateStaffProfile } from '@/services/api';
import { toast, ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import ChangePasswordTab from '@/components/PageComponents/AccountTabs/ChangePassword';

export default function StaffSettingsPage() {
  const { user, staffType } = useAuth();
  
  const [activeTab, setActiveTab] = useState<'profile' | 'security'>('profile');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState({
    username: '',
    full_name: '',
    phone: '',
    vehicle_number: '',
  });

  // Password Modal State
  const [passwordForm, setPasswordForm] = useState({
    email: user?.email || '',
    username: user?.username || '',
    current_password: '',
    new_password: '',
    confirm_password: ''
  });
  const [changingPassword, setChangingPassword] = useState(false);

  useEffect(() => {
    const loadProfile = async () => {
      try {
        const data = await fetchStaffProfile();
        setFormData({
          username: data.username || '',
          full_name: data.full_name || '',
          phone: data.phone || '',
          vehicle_number: data.vehicle_number || '',
        });
      } catch (err) {
        console.error("Profile load error", err);
        toast.error('Failed to load profile details.');
      } finally {
        setLoading(false);
      }
    };
    loadProfile();
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData(prev => ({
      ...prev,
      [e.target.name]: e.target.value
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateStaffProfile(formData);
      toast.success('Profile updated successfully!');
    } catch (err) {
      console.error("Profile update error", err);
      toast.error('Failed to update profile.');
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordChangeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (passwordForm.new_password !== passwordForm.confirm_password) {
      toast.error("New passwords do not match.");
      return;
    }
    setChangingPassword(true);
    try {
      // Assuming a generic endpoint or mock for now
      // await axiosInstance.post('/auth/password/change/', { ...passwordForm });
      // Simulate API call delay
      await new Promise(resolve => setTimeout(resolve, 1000));
      toast.success('Password changed successfully!');
      setPasswordForm(prev => ({ ...prev, current_password: '', new_password: '', confirm_password: '' }));
    } catch (err) {
      console.error("Password change error", err);
      toast.error('Failed to change password. Please check your current password.');
    } finally {
      setChangingPassword(false);
    }
  };

  const handlePasswordChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setPasswordForm(prev => ({
      ...prev,
      [e.target.name]: e.target.value
    }));
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="w-8 h-8 animate-spin text-[#C2002F]" />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-10">
      <ToastContainer position="top-right" autoClose={3000} />
      
      <div className="flex items-center gap-3">
        <div className="p-3 bg-gray-100 rounded-xl">
          <User className="w-6 h-6 text-gray-700" />
        </div>
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Account Settings</h2>
          <p className="text-gray-500 text-sm">Manage your profile and preferences.</p>
        </div>
      </div>

      <div className="flex border-b border-gray-200 mb-6 space-x-8">
        <button
          onClick={() => setActiveTab('profile')}
          className={`pb-4 text-sm font-semibold transition-all relative ${
            activeTab === 'profile'
              ? 'text-[#C2002F]'
              : 'text-gray-500 hover:text-gray-700'
          }`}
        >
          <div className="flex items-center gap-2">
            <User className="w-4 h-4" />
            Profile Details
          </div>
          {activeTab === 'profile' && (
            <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#ff003eeb] rounded-t-full" />
          )}
        </button>
        <button
          onClick={() => setActiveTab('security')}
          className={`pb-4 text-sm font-semibold transition-all relative ${
            activeTab === 'security'
              ? 'text-[#C2002F]'
              : 'text-gray-500 hover:text-gray-700'
          }`}
        >
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4" />
            Security Options
          </div>
          {activeTab === 'security' && (
            <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#ff003eeb] rounded-t-full" />
          )}
        </button>
      </div>

      {activeTab === 'profile' && (
        <form onSubmit={handleSubmit} className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden animate-in fade-in slide-in-from-bottom-2 duration-500">
          <div className="p-6 border-b border-gray-100 flex items-center justify-between">
            <h3 className="text-lg font-bold text-gray-900 flex items-center gap-2">
              <User className="w-5 h-5 text-[#C2002F]" />
              Personal Information
            </h3>
            <button 
              type="submit"
              disabled={saving}
              className="flex items-center gap-2 px-6 py-2.5 bg-gradient-to-r from-[#FF003E] to-orange-500 hover:from-orange-600 hover:to-orange-600 text-white rounded-xl text-sm font-semibold shadow-md shadow-orange-200 transition-all disabled:opacity-50"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              Save Changes
            </button>
          </div>
          <div className="p-6 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Username</label>
              <input
                type="text"
                disabled
                value={formData.username || user?.username || ''}
                className="w-full px-4 py-2 bg-gray-50 border border-gray-200 rounded-xl text-gray-500 cursor-not-allowed"
              />
              <p className="text-xs text-gray-400 mt-1">Username cannot be changed.</p>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Role</label>
              <input
                type="text"
                disabled
                value={staffType?.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase()) || 'Staff Member'}
                className="w-full px-4 py-2 bg-orange-50 border border-orange-100 rounded-xl text-orange-700 font-bold cursor-not-allowed uppercase text-sm tracking-wider"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Full Name</label>
              <input
                type="text"
                name="full_name"
                value={formData.full_name}
                onChange={handleChange}
                placeholder="Enter your full name"
                className="w-full px-4 py-2 border border-gray-200 rounded-xl focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 outline-none transition-all"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Phone Number</label>
              <input
                type="text"
                name="phone"
                value={formData.phone}
                onChange={handleChange}
                placeholder="+1 234 567 8900"
                className="w-full px-4 py-2 border border-gray-200 rounded-xl focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 outline-none transition-all"
              />
            </div>
          </div>

          {staffType === 'delivery_agent' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Vehicle Registration Number</label>
                <input
                  type="text"
                  name="vehicle_number"
                  value={formData.vehicle_number}
                  onChange={handleChange}
                  placeholder="e.g. ABC-1234"
                  className="w-full px-4 py-2 border border-gray-200 rounded-xl focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 outline-none transition-all uppercase"
                />
              </div>
            </div>
          )}
        </div>
      </form>
      )}

      {activeTab === 'security' && (
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden animate-in fade-in slide-in-from-bottom-2 duration-500">
        <div className="p-6">
          <ChangePasswordTab
            formData={passwordForm}
            handleChange={handlePasswordChange}
            handleSubmit={handlePasswordChangeSubmit}
            isLoading={changingPassword}
          />
        </div>
      </div>
      )}
    </div>
  );
}
