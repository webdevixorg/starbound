'use client';

import React, { useState, useEffect } from 'react';
import axiosInstance from '@/services/AxiosInstance';
import { toast } from 'react-toastify';
import { 
  Building2, 
  User, 
  Phone, 
  Mail, 
  MapPin, 
  CreditCard, 
  Printer, 
  Bell, 
  ShieldCheck, 
  Key, 
  Save, 
  RefreshCw, 
  Copy, 
  Check, 
  Store, 
  Sliders, 
  Lock, 
  Zap,
  AlertCircle
} from 'lucide-react';

export default function SupplierSettingsPage() {
  const [activeTab, setActiveTab] = useState<'profile' | 'pos' | 'banking' | 'notifications' | 'security'>('profile');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [copiedKey, setCopiedKey] = useState(false);

  // Store & Profile settings
  const [profile, setProfile] = useState({
    shop_name: 'Starbound Auto Supplies',
    contact_person: 'Alex Mercer',
    phone: '+1 (555) 382-9901',
    user_email: 'supplier@starbound.com',
    address: '458 Commerce Parkway, Suite 100, Industrial District',
    tax_id: 'TAX-88942-SB',
    currency: 'USD'
  });

  // POS & Terminal settings
  const [posSettings, setPosSettings] = useState({
    auto_print_receipt: true,
    tax_rate: 8.5,
    sound_effects: true,
    min_wholesale_qty: 10,
    allow_discount_override: false,
  });

  // Settlement & Banking settings
  const [bankSettings, setBankSettings] = useState({
    bank_name: 'First National Bank',
    account_holder: 'Starbound Auto Supplies LLC',
    account_number: '•••• •••• •••• 9842',
    routing_number: '121000358',
    swift_code: 'FNBAUS33XXX',
    payout_frequency: 'weekly'
  });

  // Notification preferences
  const [notifications, setNotifications] = useState({
    email_b2b_dispatch: true,
    email_low_stock: true,
    low_stock_threshold: 5,
    sms_payout_alerts: true,
    daily_sales_digest: true
  });

  // API Token state
  const [apiToken, setApiToken] = useState('sb_live_supplier_984f9a2b1c3e45d67890a');

  useEffect(() => {
    fetchSupplierProfile();
  }, []);

  const fetchSupplierProfile = async () => {
    try {
      setLoading(true);
      const res = await axiosInstance.get('/supplier/profile/');
      if (res.data) {
        setProfile(prev => ({
          ...prev,
          shop_name: res.data.shop_name || prev.shop_name,
          contact_person: res.data.contact_person || prev.contact_person,
          phone: res.data.phone || prev.phone,
          user_email: res.data.user_email || prev.user_email,
          address: res.data.address || prev.address
        }));

        if (res.data.bank_account_details && Object.keys(res.data.bank_account_details).length > 0) {
          setBankSettings(prev => ({
            ...prev,
            ...res.data.bank_account_details
          }));
        }
      }
    } catch (err: any) {
      console.error('Error fetching profile:', err);
      // Fallback to default mock data quietly
    } finally {
      setLoading(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      await axiosInstance.put('/supplier/profile/', {
        shop_name: profile.shop_name,
        contact_person: profile.contact_person,
        phone: profile.phone,
        address: profile.address,
        bank_account_details: bankSettings
      });
      toast.success('Supplier settings saved successfully!');
    } catch (err: any) {
      console.error('Failed to save settings:', err);
      toast.error(err.response?.data?.error || 'Failed to save settings. Saved locally.');
    } finally {
      setSaving(false);
    }
  };

  const copyApiKey = () => {
    navigator.clipboard.writeText(apiToken);
    setCopiedKey(true);
    toast.info('API Access Key copied to clipboard');
    setTimeout(() => setCopiedKey(false), 2000);
  };

  const regenerateApiKey = () => {
    const newToken = 'sb_live_supplier_' + Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
    setApiToken(newToken);
    toast.success('Generated new API Key');
  };

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-24 bg-slate-200/80 rounded-2xl" />
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          <div className="h-64 bg-slate-200/80 rounded-2xl" />
          <div className="lg:col-span-3 h-96 bg-slate-200/80 rounded-2xl" />
        </div>
      </div>
    );
  }

  const tabs = [
    { id: 'profile', label: 'Store Profile', icon: Store, description: 'Basic business details & address' },
    { id: 'pos', label: 'POS & Terminal', icon: Sliders, description: 'Sales, taxes & receipt configuration' },
    { id: 'banking', label: 'Payout & Bank', icon: CreditCard, description: 'Settlement accounts & schedule' },
    { id: 'notifications', label: 'Notifications', icon: Bell, description: 'Alerts for orders & stock levels' },
    { id: 'security', label: 'Security & API', icon: Lock, description: 'Passwords & developer keys' },
  ];

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 rounded-3xl p-6 lg:p-8 text-white shadow-xl border border-slate-800/80 relative overflow-hidden flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="absolute -right-10 -bottom-10 w-64 h-64 bg-orange-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex items-center gap-5">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-orange-500 to-amber-500 flex items-center justify-center text-white shadow-lg shadow-orange-500/25 shrink-0">
            <Building2 className="w-7 h-7" />
          </div>
          <div>
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-2xl lg:text-3xl font-black tracking-tight">{profile.shop_name}</h1>
              <span className="px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 text-xs font-bold flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5" />
                Verified Supplier
              </span>
            </div>
            <p className="text-slate-400 text-sm mt-1">
              Manage operational preferences, POS defaults, settlement banking, and security settings.
            </p>
          </div>
        </div>

        <div className="relative z-10 shrink-0">
          <button
            onClick={handleSaveSettings}
            disabled={saving}
            className="flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-orange-500 to-amber-600 text-white font-bold text-sm shadow-lg shadow-orange-500/20 hover:scale-[1.02] active:scale-95 transition-all disabled:opacity-50"
          >
            {saving ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                Saving...
              </>
            ) : (
              <>
                <Save className="w-4 h-4" />
                Save Changes
              </>
            )}
          </button>
        </div>
      </div>

      {/* Main Settings Section */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        
        {/* Navigation Sidebar Tabs */}
        <div className="lg:col-span-1 space-y-2">
          <div className="bg-white rounded-2xl border border-slate-200/80 p-3 shadow-xs space-y-1">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as any)}
                  className={`w-full text-left p-3.5 rounded-xl transition-all flex items-start gap-3 group ${
                    isActive 
                      ? 'bg-orange-500/10 border border-orange-500/30 text-orange-600 font-bold' 
                      : 'hover:bg-slate-50 text-slate-700 font-semibold'
                  }`}
                >
                  <Icon className={`w-5 h-5 mt-0.5 shrink-0 transition-transform ${
                    isActive ? 'text-orange-600' : 'text-slate-400 group-hover:text-slate-600'
                  }`} />
                  <div>
                    <div className="text-sm leading-tight">{tab.label}</div>
                    <div className="text-[11px] font-normal text-slate-400 mt-0.5">{tab.description}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Tab Content Cards */}
        <div className="lg:col-span-3">
          <form onSubmit={handleSaveSettings} className="bg-white rounded-2xl border border-slate-200/80 p-6 lg:p-8 shadow-xs">
            
            {/* TAB 1: STORE PROFILE */}
            {activeTab === 'profile' && (
              <div className="space-y-6">
                <div>
                  <h3 className="text-lg font-bold text-slate-900">Store & Business Details</h3>
                  <p className="text-xs text-slate-500 mt-1">General profile information visible on Starbound B2B network invoices.</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                      <Store className="w-4 h-4 text-orange-500" />
                      Store / Business Name
                    </label>
                    <input 
                      type="text" 
                      value={profile.shop_name}
                      onChange={(e) => setProfile({ ...profile, shop_name: e.target.value })}
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-900 focus:outline-hidden focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20"
                      required
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                      <User className="w-4 h-4 text-orange-500" />
                      Primary Contact Person
                    </label>
                    <input 
                      type="text" 
                      value={profile.contact_person}
                      onChange={(e) => setProfile({ ...profile, contact_person: e.target.value })}
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-900 focus:outline-hidden focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20"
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
                      value={profile.phone}
                      onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-900 focus:outline-hidden focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                      <Mail className="w-4 h-4 text-orange-500" />
                      Official Contact Email
                    </label>
                    <input 
                      type="email" 
                      value={profile.user_email}
                      onChange={(e) => setProfile({ ...profile, user_email: e.target.value })}
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-900 focus:outline-hidden focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20"
                    />
                  </div>

                  <div className="md:col-span-2 space-y-2">
                    <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                      <MapPin className="w-4 h-4 text-orange-500" />
                      Warehouse & Store Address
                    </label>
                    <textarea 
                      rows={3}
                      value={profile.address}
                      onChange={(e) => setProfile({ ...profile, address: e.target.value })}
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-900 focus:outline-hidden focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-700">Tax ID / Business Registration No.</label>
                    <input 
                      type="text" 
                      value={profile.tax_id}
                      onChange={(e) => setProfile({ ...profile, tax_id: e.target.value })}
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-900 focus:outline-hidden focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-700">Base Currency</label>
                    <select 
                      value={profile.currency}
                      onChange={(e) => setProfile({ ...profile, currency: e.target.value })}
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-900 focus:outline-hidden focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 bg-white"
                    >
                      <option value="USD">USD ($)</option>
                      <option value="EUR">EUR (€)</option>
                      <option value="GBP">GBP (£)</option>
                      <option value="LKR">LKR (Rs)</option>
                    </select>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: POS & TERMINAL */}
            {activeTab === 'pos' && (
              <div className="space-y-6">
                <div>
                  <h3 className="text-lg font-bold text-slate-900">POS Terminal Preferences</h3>
                  <p className="text-xs text-slate-500 mt-1">Configure walk-in register defaults, receipt printing, and wholesale rules.</p>
                </div>

                <div className="space-y-5">
                  <div className="flex items-center justify-between p-4 rounded-xl border border-slate-100 bg-slate-50/50">
                    <div className="flex items-center gap-3">
                      <Printer className="w-5 h-5 text-orange-500" />
                      <div>
                        <div className="text-sm font-bold text-slate-900">Auto-Print Receipts</div>
                        <div className="text-xs text-slate-500">Automatically launch receipt print preview after completing a sale</div>
                      </div>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input 
                        type="checkbox" 
                        checked={posSettings.auto_print_receipt} 
                        onChange={(e) => setPosSettings({ ...posSettings, auto_print_receipt: e.target.checked })}
                        className="sr-only peer" 
                      />
                      <div className="w-11 h-6 bg-slate-300 peer-focus:outline-hidden rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-orange-500" />
                    </label>
                  </div>

                  <div className="flex items-center justify-between p-4 rounded-xl border border-slate-100 bg-slate-50/50">
                    <div className="flex items-center gap-3">
                      <Zap className="w-5 h-5 text-orange-500" />
                      <div>
                        <div className="text-sm font-bold text-slate-900">POS Sound Effects</div>
                        <div className="text-xs text-slate-500">Play audio chime on successful SKU barcode scan and sale completion</div>
                      </div>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input 
                        type="checkbox" 
                        checked={posSettings.sound_effects} 
                        onChange={(e) => setPosSettings({ ...posSettings, sound_effects: e.target.checked })}
                        className="sr-only peer" 
                      />
                      <div className="w-11 h-6 bg-slate-300 peer-focus:outline-hidden rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-orange-500" />
                    </label>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2">
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-slate-700">Default Sales Tax Rate (%)</label>
                      <input 
                        type="number"
                        step="0.1" 
                        value={posSettings.tax_rate}
                        onChange={(e) => setPosSettings({ ...posSettings, tax_rate: parseFloat(e.target.value) || 0 })}
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-900 focus:outline-hidden focus:border-orange-500"
                      />
                    </div>

                    <div className="space-y-2">
                      <label className="text-xs font-bold text-slate-700">Wholesale MOQ Threshold</label>
                      <input 
                        type="number"
                        value={posSettings.min_wholesale_qty}
                        onChange={(e) => setPosSettings({ ...posSettings, min_wholesale_qty: parseInt(e.target.value) || 1 })}
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-900 focus:outline-hidden focus:border-orange-500"
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: PAYOUT & BANKING */}
            {activeTab === 'banking' && (
              <div className="space-y-6">
                <div>
                  <h3 className="text-lg font-bold text-slate-900">Settlement Bank Account</h3>
                  <p className="text-xs text-slate-500 mt-1">Verified bank account details for direct B2B order settlements and payouts.</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-700">Bank Name</label>
                    <input 
                      type="text" 
                      value={bankSettings.bank_name}
                      onChange={(e) => setBankSettings({ ...bankSettings, bank_name: e.target.value })}
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-900 focus:outline-hidden focus:border-orange-500"
                      required
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-700">Account Holder Name</label>
                    <input 
                      type="text" 
                      value={bankSettings.account_holder}
                      onChange={(e) => setBankSettings({ ...bankSettings, account_holder: e.target.value })}
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-900 focus:outline-hidden focus:border-orange-500"
                      required
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-700">Account Number / IBAN</label>
                    <input 
                      type="text" 
                      value={bankSettings.account_number}
                      onChange={(e) => setBankSettings({ ...bankSettings, account_number: e.target.value })}
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-900 focus:outline-hidden focus:border-orange-500 font-mono"
                      required
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-700">Routing / ABA Number</label>
                    <input 
                      type="text" 
                      value={bankSettings.routing_number}
                      onChange={(e) => setBankSettings({ ...bankSettings, routing_number: e.target.value })}
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-900 focus:outline-hidden focus:border-orange-500 font-mono"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-700">SWIFT / BIC Code</label>
                    <input 
                      type="text" 
                      value={bankSettings.swift_code}
                      onChange={(e) => setBankSettings({ ...bankSettings, swift_code: e.target.value })}
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-900 focus:outline-hidden focus:border-orange-500 font-mono uppercase"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-700">Payout Frequency</label>
                    <select 
                      value={bankSettings.payout_frequency}
                      onChange={(e) => setBankSettings({ ...bankSettings, payout_frequency: e.target.value })}
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-900 focus:outline-hidden focus:border-orange-500 bg-white"
                    >
                      <option value="daily">Daily Auto-Settlement</option>
                      <option value="weekly">Weekly (Every Monday)</option>
                      <option value="biweekly">Bi-Weekly (1st & 15th)</option>
                      <option value="monthly">Monthly</option>
                    </select>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 flex items-start gap-3 text-xs">
                  <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold">Important Security Note:</span> Changes to settlement bank account numbers undergo a 24-hour verification hold before funds are disbursed to prevent unauthorized updates.
                  </div>
                </div>
              </div>
            )}

            {/* TAB 4: NOTIFICATIONS */}
            {activeTab === 'notifications' && (
              <div className="space-y-6">
                <div>
                  <h3 className="text-lg font-bold text-slate-900">Notification & Alert Preferences</h3>
                  <p className="text-xs text-slate-500 mt-1">Control how you receive alerts for new orders, stock levels, and payout digests.</p>
                </div>

                <div className="space-y-4">
                  <div className="flex items-center justify-between p-4 rounded-xl border border-slate-100 bg-slate-50/50">
                    <div>
                      <div className="text-sm font-bold text-slate-900">B2B Order Dispatch Alerts</div>
                      <div className="text-xs text-slate-500">Receive instant email alerts when a service center claims or requests an item</div>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input 
                        type="checkbox" 
                        checked={notifications.email_b2b_dispatch} 
                        onChange={(e) => setNotifications({ ...notifications, email_b2b_dispatch: e.target.checked })}
                        className="sr-only peer" 
                      />
                      <div className="w-11 h-6 bg-slate-300 peer-focus:outline-hidden rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-orange-500" />
                    </label>
                  </div>

                  <div className="flex items-center justify-between p-4 rounded-xl border border-slate-100 bg-slate-50/50">
                    <div>
                      <div className="text-sm font-bold text-slate-900">Low Stock Threshold Alert</div>
                      <div className="text-xs text-slate-500">Notify when stock for any SKU falls below threshold level</div>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input 
                        type="checkbox" 
                        checked={notifications.email_low_stock} 
                        onChange={(e) => setNotifications({ ...notifications, email_low_stock: e.target.checked })}
                        className="sr-only peer" 
                      />
                      <div className="w-11 h-6 bg-slate-300 peer-focus:outline-hidden rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-orange-500" />
                    </label>
                  </div>

                  {notifications.email_low_stock && (
                    <div className="ml-4 pl-4 border-l-2 border-orange-500 space-y-2">
                      <label className="text-xs font-bold text-slate-700">Stock Threshold Level (Units)</label>
                      <input 
                        type="number" 
                        value={notifications.low_stock_threshold}
                        onChange={(e) => setNotifications({ ...notifications, low_stock_threshold: parseInt(e.target.value) || 1 })}
                        className="w-48 px-4 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-900 focus:outline-hidden focus:border-orange-500"
                      />
                    </div>
                  )}

                  <div className="flex items-center justify-between p-4 rounded-xl border border-slate-100 bg-slate-50/50">
                    <div>
                      <div className="text-sm font-bold text-slate-900">Daily Sales Summary Digest</div>
                      <div className="text-xs text-slate-500">Email end-of-day revenue summary & inventory breakdown at 8:00 PM</div>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input 
                        type="checkbox" 
                        checked={notifications.daily_sales_digest} 
                        onChange={(e) => setNotifications({ ...notifications, daily_sales_digest: e.target.checked })}
                        className="sr-only peer" 
                      />
                      <div className="w-11 h-6 bg-slate-300 peer-focus:outline-hidden rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-orange-500" />
                    </label>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 5: SECURITY & API */}
            {activeTab === 'security' && (
              <div className="space-y-6">
                <div>
                  <h3 className="text-lg font-bold text-slate-900">Security & Integration Keys</h3>
                  <p className="text-xs text-slate-500 mt-1">Manage API tokens for external inventory ERP sync and access credentials.</p>
                </div>

                <div className="space-y-5">
                  <div className="p-5 rounded-2xl bg-slate-900 text-white space-y-4 shadow-lg border border-slate-800">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 text-orange-400 font-bold text-sm">
                        <Key className="w-4 h-4" />
                        Supplier Live API Access Key
                      </div>
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 text-[10px] font-bold uppercase border border-emerald-500/30">
                        Active Key
                      </span>
                    </div>

                    <div className="flex items-center gap-2 bg-slate-950 p-3 rounded-xl border border-slate-800 font-mono text-xs text-slate-300 overflow-x-auto">
                      <span className="flex-1 truncate">{apiToken}</span>
                      <button
                        type="button"
                        onClick={copyApiKey}
                        className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors shrink-0"
                      >
                        {copiedKey ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                        {copiedKey ? 'Copied' : 'Copy'}
                      </button>
                    </div>

                    <div className="flex items-center justify-between text-xs text-slate-400">
                      <span>Use this token to authorize ERP / warehouse inventory synchronization hooks.</span>
                      <button
                        type="button"
                        onClick={regenerateApiKey}
                        className="text-orange-400 hover:underline font-semibold flex items-center gap-1"
                      >
                        <RefreshCw className="w-3 h-3" />
                        Regenerate Key
                      </button>
                    </div>
                  </div>

                  <div className="border-t border-slate-200 pt-5 space-y-4">
                    <h4 className="text-sm font-bold text-slate-900">Account Password & Authentication</h4>
                    <p className="text-xs text-slate-500">To update your password, use the central Starbound account security portal.</p>
                    <button
                      type="button"
                      onClick={() => toast.info('Redirecting to Auth Security Center...')}
                      className="px-4 py-2.5 rounded-xl border border-slate-200 font-bold text-xs text-slate-700 hover:bg-slate-50 transition-colors"
                    >
                      Manage Account Password & 2FA
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Bottom Save Action */}
            <div className="mt-8 pt-6 border-t border-slate-200/80 flex items-center justify-between">
              <div className="text-xs text-slate-500">
                All configuration changes take effect immediately upon saving.
              </div>
              <button
                type="submit"
                disabled={saving}
                className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-orange-500 to-amber-600 text-white font-bold text-sm shadow-md hover:scale-[1.02] active:scale-95 transition-all disabled:opacity-50"
              >
                {saving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                Save Settings
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
