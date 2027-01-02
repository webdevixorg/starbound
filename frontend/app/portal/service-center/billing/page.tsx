'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Receipt, Plus, Trash2, CheckCircle2, Clock, Send } from 'lucide-react';
import axiosInstance from '@/services/AxiosInstance';
import { formatCurrency } from '@/helpers/common';
import { toast } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';

interface InvoiceLineItem {
  type: 'labor' | 'part';
  description: string;
  qty: number;
  unit_price: number;
}

interface GarageInvoice {
  id: string;
  invoice_number: string;
  license_plate: string;
  vehicle_label: string;
  customer_name: string;
  customer_phone: string;
  labor_total: number;
  parts_total: number;
  discount_lkr: number;
  grand_total_lkr: number;
  payment_status: 'unpaid' | 'paid';
  payment_method: string;
  whatsapp_bill_url?: string;
  created_at: string | null;
}

export default function ServiceCenterBillingPage() {
  const [summary, setSummary] = useState({
    invoice_count: 0,
    total_billed_lkr: 0,
    total_collected_lkr: 0,
    total_unpaid_lkr: 0,
  });
  const [invoices, setInvoices] = useState<GarageInvoice[]>([]);
  const [intakes, setIntakes] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'unpaid' | 'paid'>('all');

  const [selectedIntakeId, setSelectedIntakeId] = useState('');
  const [plate, setPlate] = useState('');
  const [vehicleLabel, setVehicleLabel] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [discount, setDiscount] = useState('0');
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'card' | 'lankaqr' | 'bank_transfer'>('cash');
  const [items, setItems] = useState<InvoiceLineItem[]>([
    { type: 'labor', description: 'Full Service & Oil Change Labor', qty: 1, unit_price: 4500 },
  ]);
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const [invRes, intakeRes] = await Promise.all([
        axiosInstance.get('/service-center/request/invoices/', {
          params: filter !== 'all' ? { status: filter } : undefined,
        }),
        axiosInstance.get('/service-center/request/intakes/').catch(() => ({ data: [] })),
      ]);
      if (invRes.data?.summary) setSummary(invRes.data.summary);
      setInvoices(Array.isArray(invRes.data?.invoices) ? invRes.data.invoices : []);
      setIntakes(Array.isArray(intakeRes.data) ? intakeRes.data : []);
    } catch (err) {
      console.error(err);
      toast.error('Failed to load garage billing ledger.');
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSelectIntake = (id: string) => {
    setSelectedIntakeId(id);
    const found = intakes.find((i) => i.id === id);
    if (found) {
      setPlate(found.license_plate || '');
      setVehicleLabel([found.year, found.make, found.model].filter(Boolean).join(' '));
      setCustomerName(found.customer_name || '');
      setCustomerPhone(found.customer_phone || '');
    }
  };

  const grandTotal = Math.max(
    0,
    items.reduce((s, it) => s + (Number(it.qty) || 1) * (Number(it.unit_price) || 0), 0) -
      (Number(discount) || 0)
  );

  const handleCreate = async (paymentStatus: 'unpaid' | 'paid') => {
    if (!plate.trim()) {
      toast.error('Vehicle license plate is required.');
      return;
    }
    const validItems = items.filter((i) => i.description.trim());
    if (validItems.length === 0) {
      toast.error('Add at least one labor or part line item.');
      return;
    }

    try {
      setSaving(true);
      await axiosInstance.post('/service-center/request/invoices/', {
        intake_id: selectedIntakeId || null,
        license_plate: plate.trim().toUpperCase(),
        vehicle_label: vehicleLabel.trim(),
        customer_name: customerName.trim(),
        customer_phone: customerPhone.trim(),
        items: validItems,
        discount_lkr: Number(discount) || 0,
        payment_status: paymentStatus,
        payment_method: paymentMethod,
        notify_customer: true,
      });
      toast.success('Garage invoice saved to your isolated workshop ledger.');
      setSelectedIntakeId('');
      setPlate('');
      setVehicleLabel('');
      setCustomerName('');
      setCustomerPhone('');
      setDiscount('0');
      setItems([{ type: 'labor', description: 'Full Service & Oil Change Labor', qty: 1, unit_price: 4500 }]);
      await loadData();
    } catch (err: any) {
      toast.error(err.response?.data?.detail || 'Failed to create invoice.');
    } finally {
      setSaving(false);
    }
  };

  const handleMarkPaid = async (id: string) => {
    try {
      await axiosInstance.patch(`/service-center/request/invoices/${id}/`, { payment_status: 'paid' });
      toast.success('Invoice marked as paid.');
      await loadData();
    } catch {
      toast.error('Could not update payment status.');
    }
  };

  return (
    <div className="space-y-6 pb-16">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 flex items-center gap-2.5">
            <Receipt className="w-6 h-6 text-orange-600" />
            Garage Billing &amp; Customer Invoices
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Isolated partner workshop ledger — completely separate from Logivis platform accounting and synced with your mobile garage app.
          </p>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <span className="text-xs font-bold uppercase text-slate-400">Collected Revenue</span>
          <p className="text-2xl font-black text-emerald-600 mt-1">{formatCurrency(summary.total_collected_lkr)}</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <span className="text-xs font-bold uppercase text-slate-400">Unpaid Invoices</span>
          <p className="text-2xl font-black text-amber-600 mt-1">{formatCurrency(summary.total_unpaid_lkr)}</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <span className="text-xs font-bold uppercase text-slate-400">Total Billed ({summary.invoice_count})</span>
          <p className="text-2xl font-black text-slate-900 mt-1">{formatCurrency(summary.total_billed_lkr)}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Create Bill Form */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <h2 className="font-bold text-slate-900 text-sm uppercase tracking-wider">Create Customer Bill</h2>

          {intakes.length > 0 && (
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Link Checked-In Vehicle (Optional)</label>
              <select
                value={selectedIntakeId}
                onChange={(e) => handleSelectIntake(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl bg-slate-50"
              >
                <option value="">-- Select from Bay Queue --</option>
                {intakes.map((it) => (
                  <option key={it.id} value={it.id}>
                    {it.license_plate} — {it.make} {it.model} ({it.customer_name || 'Walk-in'})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <input
              value={plate}
              onChange={(e) => setPlate(e.target.value)}
              placeholder="Plate * (e.g. CAS-1234)"
              className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-slate-50 uppercase"
            />
            <input
              value={vehicleLabel}
              onChange={(e) => setVehicleLabel(e.target.value)}
              placeholder="Vehicle (e.g. Toyota Aqua)"
              className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-slate-50"
            />
            <input
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="Customer Name"
              className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-slate-50"
            />
            <input
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              placeholder="Phone (SMS/WhatsApp)"
              className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-slate-50"
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-700">Line Items</span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setItems((p) => [...p, { type: 'labor', description: '', qty: 1, unit_price: 0 }])}
                  className="text-xs font-semibold text-orange-600 hover:underline flex items-center gap-1"
                >
                  <Plus className="w-3 h-3" /> Labor
                </button>
                <button
                  type="button"
                  onClick={() => setItems((p) => [...p, { type: 'part', description: '', qty: 1, unit_price: 0 }])}
                  className="text-xs font-semibold text-indigo-600 hover:underline flex items-center gap-1"
                >
                  <Plus className="w-3 h-3" /> Part
                </button>
              </div>
            </div>

            {items.map((it, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                <input
                  value={it.description}
                  onChange={(e) =>
                    setItems((prev) => prev.map((r, i) => (i === idx ? { ...r, description: e.target.value } : r)))
                  }
                  placeholder={it.type === 'part' ? 'Part item' : 'Labor task'}
                  className="col-span-6 px-2.5 py-2 text-xs border border-slate-200 rounded-lg"
                />
                <input
                  type="number"
                  min={1}
                  value={it.qty}
                  onChange={(e) =>
                    setItems((prev) => prev.map((r, i) => (i === idx ? { ...r, qty: Number(e.target.value) || 1 } : r)))
                  }
                  className="col-span-2 px-2 py-2 text-xs border border-slate-200 rounded-lg"
                />
                <input
                  type="number"
                  min={0}
                  value={it.unit_price}
                  onChange={(e) =>
                    setItems((prev) =>
                      prev.map((r, i) => (i === idx ? { ...r, unit_price: Number(e.target.value) || 0 } : r))
                    )
                  }
                  className="col-span-3 px-2 py-2 text-xs border border-slate-200 rounded-lg"
                />
                <button
                  type="button"
                  onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                  className="col-span-1 text-slate-400 hover:text-red-600"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Discount (LKR)</label>
              <input
                type="number"
                min={0}
                value={discount}
                onChange={(e) => setDiscount(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Payment Method</label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as any)}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white"
              >
                <option value="cash">Cash</option>
                <option value="card">Card</option>
                <option value="lankaqr">LankaQR</option>
                <option value="bank_transfer">Bank Transfer</option>
              </select>
            </div>
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-slate-100">
            <span className="text-xs font-bold text-slate-500 uppercase">Grand Total</span>
            <span className="text-xl font-black text-slate-900">{formatCurrency(grandTotal)}</span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => handleCreate('unpaid')}
              className="py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              Save Unpaid
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => handleCreate('paid')}
              className="py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold"
            >
              {saving ? 'Saving...' : 'Save & Mark Paid'}
            </button>
          </div>
        </div>

        {/* Invoices Table */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-slate-900 text-sm uppercase tracking-wider">Workshop Invoices</h2>
            <div className="flex gap-1.5">
              {(['all', 'unpaid', 'paid'] as const).map((f) => (
                <button
                  key={f}
                  onClick={() => setFilter(f)}
                  className={`px-3 py-1 rounded-lg text-xs font-bold uppercase ${
                    filter === f ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <p className="text-sm text-slate-400 py-8 text-center">Loading invoices...</p>
          ) : invoices.length === 0 ? (
            <p className="text-sm text-slate-400 py-8 text-center">No invoices recorded yet.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {invoices.map((inv) => (
                <div key={inv.id} className="py-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-slate-500">{inv.invoice_number}</span>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          inv.payment_status === 'paid'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-amber-50 text-amber-700'
                        }`}
                      >
                        {inv.payment_status === 'paid' ? <CheckCircle2 className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                        {inv.payment_status}
                      </span>
                    </div>
                    <p className="font-bold text-slate-900 text-sm mt-0.5">
                      {inv.license_plate} {inv.vehicle_label ? `· ${inv.vehicle_label}` : ''}
                    </p>
                    <p className="text-xs text-slate-500">
                      {inv.customer_name || 'Walk-in'} {inv.customer_phone ? `· ${inv.customer_phone}` : ''}
                    </p>
                  </div>
                  <div className="text-right space-y-1.5">
                    <p className="font-black text-slate-900 text-sm">{formatCurrency(inv.grand_total_lkr)}</p>
                    <div className="flex items-center gap-2 justify-end">
                      {inv.payment_status !== 'paid' && (
                        <button
                          onClick={() => handleMarkPaid(inv.id)}
                          className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold hover:bg-emerald-700"
                        >
                          Mark Paid
                        </button>
                      )}
                      {inv.whatsapp_bill_url && (
                        <a
                          href={inv.whatsapp_bill_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          <Send className="w-3 h-3" /> WhatsApp
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
