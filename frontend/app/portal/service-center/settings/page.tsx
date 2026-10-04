'use client';

import React, { useState, useEffect } from 'react';
import axiosInstance from '@/services/AxiosInstance';
import { toast } from 'react-toastify';
import { 
  Wrench, 
  User, 
  Phone, 
  Mail, 
  MapPin, 
  Save, 
  RefreshCw, 
  Truck, 
  ShieldCheck, 
  Building
} from 'lucide-react';

export default function ServiceCenterSettingsPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [scProfile, setScProfile] = useState({
    center_name: 'Starbound Premier Auto Repair',
    contact_name: 'Marcus Vance',
    phone: '+1 (555) 902-1144',
    user_email: 'service@starbound.com',
    address: '102 Workshop Boulevard, Bay 4-A',
    city: 'Automotive Hub',
    default_delivery: 'courier',
    auto_urgency: false
  });

  useEffect(() => {
    fetchProfile();
  }, []);

  const fetchProfile = async () => {
    try {
      setLoading(true);
      const res = await axiosInstance.get('/service-center/request/profile/');
      if (res.data) {
        setScProfile(prev => ({
          ...prev,
          center_name: res.data.center_name || prev.center_name,
          contact_name: res.data.contact_name || prev.contact_name,
          phone: res.data.phone || prev.phone,
          address: res.data.address || prev.address,
          city: res.data.city || prev.city,
          user_email: res.data.user_email || prev.user_email
        }));
      }
    } catch (err) {
      console.error(err);
      // Fallback quietly to preset defaults
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      await axiosInstance.put('/service-center/request/profile/', {
        center_name: scProfile.center_name,
        contact_name: scProfile.contact_name,
        phone: scProfile.phone,
        address: scProfile.address,
        city: scProfile.city
      });
      toast.success('Service Center profile updated successfully!');
    } catch (err: any) {
      console.error(err);
      toast.error(err.response?.data?.error || 'Failed to update settings');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-24 bg-slate-200/80 rounded-3xl" />
        <div className="h-96 bg-slate-200/80 rounded-2xl" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 rounded-3xl p-6 lg:p-8 text-white shadow-xl border border-slate-800/80 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="flex items-center gap-5">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-orange-500 to-amber-500 flex items-center justify-center text-white shadow-lg shadow-orange-500/25 shrink-0">
            <Wrench className="w-7 h-7" />
          </div>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl lg:text-3xl font-black tracking-tight">{scProfile.center_name}</h1>
              <span className="px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-400 text-xs font-bold border border-emerald-500/30 flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5" />
                Verified Center
              </span>
            </div>
            <p className="text-slate-400 text-sm mt-1">
              Manage workshop location, primary contacts, and parts dispatch preferences.
            </p>
          </div>
        </div>

        <button
          onClick={handleSave}
          disabled={saving}
          className="flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-orange-500 to-amber-600 text-white font-bold text-sm shadow-lg shadow-orange-500/20 hover:scale-[1.02] active:scale-95 transition-all disabled:opacity-50 shrink-0"
        >
          {saving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          Save Changes
        </button>
      </div>

      {/* Main Settings Form Card */}
      <form onSubmit={handleSave} className="bg-white rounded-2xl border border-slate-200/80 p-6 lg:p-8 shadow-xs space-y-6">
        <div>
          <h3 className="text-lg font-bold text-slate-900">Workshop & Contact Details</h3>
          <p className="text-xs text-slate-500 mt-1">Information used by suppliers and delivery couriers when fulfilling part requisitions.</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="space-y-2">
            <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
              <Building className="w-4 h-4 text-orange-500" />
              Service Center Name
            </label>
            <input 
              type="text" 
              value={scProfile.center_name}
              onChange={(e) => setScProfile({ ...scProfile, center_name: e.target.value })}
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-900 focus:outline-hidden focus:border-orange-500"
              required
            />
          </div>

          <div className="space-y-2">
            <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
              <User className="w-4 h-4 text-orange-500" />
              Workshop Manager / Lead Contact
            </label>
            <input 
              type="text" 
              value={scProfile.contact_name}
              onChange={(e) => setScProfile({ ...scProfile, contact_name: e.target.value })}
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-900 focus:outline-hidden focus:border-orange-500"
              required
            />
          </div>

          <div className="space-y-2">
            <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
              <Phone className="w-4 h-4 text-orange-500" />
              Phone Number
            </label>
            <input 
              type="text" 
              value={scProfile.phone}
              onChange={(e) => setScProfile({ ...scProfile, phone: e.target.value })}
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-900 focus:outline-hidden focus:border-orange-500"
            />
          </div>

          <div className="space-y-2">
            <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
              <Mail className="w-4 h-4 text-orange-500" />
              Account Email
            </label>
            <input 
              type="email" 
              value={scProfile.user_email}
              onChange={(e) => setScProfile({ ...scProfile, user_email: e.target.value })}
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-900 focus:outline-hidden focus:border-orange-500"
            />
          </div>

          <div className="space-y-2">
            <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-orange-500" />
              Workshop Address
            </label>
            <input 
              type="text" 
              value={scProfile.address}
              onChange={(e) => setScProfile({ ...scProfile, address: e.target.value })}
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-900 focus:outline-hidden focus:border-orange-500"
            />
          </div>

          <div className="space-y-2">
            <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
              <Building className="w-4 h-4 text-orange-500" />
              City / District
            </label>
            <input 
              type="text" 
              value={scProfile.city}
              onChange={(e) => setScProfile({ ...scProfile, city: e.target.value })}
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-900 focus:outline-hidden focus:border-orange-500"
            />
          </div>
        </div>

        <div className="pt-6 border-t border-slate-200/80 space-y-4">
          <h4 className="text-sm font-bold text-slate-900">Dispatch & Delivery Rules</h4>
          
          <div className="flex items-center justify-between p-4 rounded-xl border border-slate-100 bg-slate-50/50">
            <div className="flex items-center gap-3">
              <Truck className="w-5 h-5 text-orange-500" />
              <div>
                <div className="text-sm font-bold text-slate-900">Default Courier Dispatch Mode</div>
                <div className="text-xs text-slate-500">Automatically select express courier for urgent requisitions</div>
              </div>
            </div>
            <select 
              value={scProfile.default_delivery}
              onChange={(e) => setScProfile({ ...scProfile, default_delivery: e.target.value })}
              className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-800 bg-white"
            >
              <option value="courier">Express Courier</option>
              <option value="supplier_pickup">Supplier Self-Pickup</option>
            </select>
          </div>
        </div>

        <div className="pt-4 flex items-center justify-end">
          <button
            type="submit"
            disabled={saving}
            className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-orange-500 to-amber-600 text-white font-bold text-sm shadow-md hover:scale-[1.02] active:scale-95 transition-all disabled:opacity-50"
          >
            {saving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            Save Center Profile
          </button>
        </div>
      </form>
    </div>
  );
}
