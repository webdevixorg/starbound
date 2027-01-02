'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Activity, CheckCircle2, Clock, Send, ShieldCheck, Wrench } from 'lucide-react';
import axiosInstance from '@/services/AxiosInstance';
import { toast } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';

interface DiagnosticEscalation {
  id: string;
  reference_code: string;
  source_type: 'customer' | 'partner_garage';
  submitted_by_name: string;
  submitted_by_email: string;
  service_center_name: string;
  license_plate: string;
  vehicle_label: string;
  odometer_km: number | null;
  contact_phone: string;
  dtc_codes: string[];
  telemetry: Record<string, any>;
  symptoms_note: string;
  status: 'open' | 'advised' | 'resolved';
  advisor_response: string;
  recommended_parts: string[];
  advised_by_name: string;
  advised_at: string | null;
  created_at: string | null;
}

export default function AdminDiagnosticsAdvisoryPage() {
  const [escalations, setEscalations] = useState<DiagnosticEscalation[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'open' | 'advised' | 'resolved'>('all');
  const [selected, setSelected] = useState<DiagnosticEscalation | null>(null);
  const [advice, setAdvice] = useState('');
  const [partsText, setPartsText] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadEscalations = useCallback(async () => {
    try {
      setLoading(true);
      const res = await axiosInstance.get('/diagnostic-escalations/', {
        params: filter !== 'all' ? { status: filter } : undefined,
      });
      setEscalations(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error(err);
      toast.error('Failed to load diagnostic escalations.');
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    loadEscalations();
  }, [loadEscalations]);

  const openItem = (item: DiagnosticEscalation) => {
    setSelected(item);
    setAdvice(item.advisor_response || '');
    setPartsText((item.recommended_parts || []).join(', '));
  };

  const handleSendAdvice = async (statusOverride?: 'advised' | 'resolved') => {
    if (!selected) return;
    if (!advice.trim()) {
      toast.error('Enter technical resolution advice before sending.');
      return;
    }
    try {
      setSubmitting(true);
      const parts = partsText
        .split(',')
        .map((p) => p.trim())
        .filter(Boolean);
      const res = await axiosInstance.patch(`/diagnostic-escalations/${selected.id}/`, {
        advisor_response: advice.trim(),
        recommended_parts: parts,
        status: statusOverride || 'advised',
      });
      toast.success(`Advisory sent for ${selected.reference_code} via Email & SMS.`);
      setSelected(res.data);
      await loadEscalations();
    } catch (err: any) {
      toast.error(err.response?.data?.detail || 'Failed to send advisory.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 pb-16">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 flex items-center gap-2.5">
            <Activity className="w-6 h-6 text-[#C2002F]" />
            Central DTC Diagnostic Advisory
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Tenant-isolated DTC escalations from customers and partner garages — accessible only to authorized Logivis staff and admins.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-full">
          <ShieldCheck className="w-4 h-4" /> Tenant-Isolated Access
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2">
        {(['all', 'open', 'advised', 'resolved'] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold uppercase ${
              filter === f ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-600'
            }`}
          >
            {f}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Queue */}
        <div className="lg:col-span-5 space-y-3">
          {loading ? (
            <p className="text-sm text-slate-400 p-6 bg-white rounded-2xl border border-slate-200 text-center">
              Loading escalations...
            </p>
          ) : escalations.length === 0 ? (
            <p className="text-sm text-slate-400 p-6 bg-white rounded-2xl border border-slate-200 text-center">
              No diagnostic escalations in this queue.
            </p>
          ) : (
            escalations.map((item) => (
              <button
                key={item.id}
                onClick={() => openItem(item)}
                className={`w-full text-left p-4 rounded-2xl border transition-all ${
                  selected?.id === item.id
                    ? 'bg-[#FFF0F3] border-[#FF003E] shadow-sm'
                    : 'bg-white border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span className="font-mono text-xs font-bold text-slate-500">{item.reference_code}</span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                      item.status === 'resolved'
                        ? 'bg-emerald-100 text-emerald-700'
                        : item.status === 'advised'
                          ? 'bg-sky-100 text-sky-700'
                          : 'bg-amber-100 text-amber-700'
                    }`}
                  >
                    {item.status}
                  </span>
                </div>
                <p className="font-bold text-slate-900 text-sm">
                  {item.license_plate || 'Vehicle'} {item.vehicle_label ? `· ${item.vehicle_label}` : ''}
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  {item.source_type === 'partner_garage'
                    ? `Partner Garage: ${item.service_center_name || item.submitted_by_name}`
                    : `Customer: ${item.submitted_by_name}`}
                </p>
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {(item.dtc_codes || []).map((c) => (
                    <span
                      key={c}
                      className="px-2 py-0.5 rounded bg-red-50 border border-red-200 text-red-700 font-mono text-[11px] font-bold"
                    >
                      {c}
                    </span>
                  ))}
                </div>
              </button>
            ))
          )}
        </div>

        {/* Advisory Composer */}
        <div className="lg:col-span-7">
          {selected ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <span className="font-mono text-xs font-bold text-[#C2002F]">{selected.reference_code}</span>
                  <h2 className="text-xl font-black text-slate-900 mt-0.5">
                    {selected.license_plate || 'Vehicle'} {selected.vehicle_label ? `— ${selected.vehicle_label}` : ''}
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Submitted by <strong>{selected.service_center_name || selected.submitted_by_name}</strong>
                    {selected.contact_phone ? ` · ${selected.contact_phone}` : ''}
                    {selected.odometer_km ? ` · ${selected.odometer_km.toLocaleString()} km` : ''}
                  </p>
                </div>
                <span className="text-xs text-slate-400 flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" />
                  {selected.created_at ? new Date(selected.created_at).toLocaleString() : ''}
                </span>
              </div>

              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                  Detected DTC Fault Codes
                </h3>
                <div className="flex flex-wrap gap-2">
                  {(selected.dtc_codes || []).map((code) => (
                    <span
                      key={code}
                      className="px-3 py-1 rounded-lg bg-red-50 border border-red-200 text-red-700 font-mono text-xs font-extrabold"
                    >
                      {code}
                    </span>
                  ))}
                </div>
              </div>

              {selected.symptoms_note && (
                <div className="bg-slate-50 rounded-xl border border-slate-200 p-4">
                  <h4 className="text-xs font-bold uppercase text-slate-500 mb-1">Reported Symptoms</h4>
                  <p className="text-sm text-slate-700">{selected.symptoms_note}</p>
                </div>
              )}

              {selected.telemetry && Object.keys(selected.telemetry).length > 0 && (
                <div className="grid grid-cols-3 gap-3">
                  {Object.entries(selected.telemetry).map(([k, v]) => (
                    <div key={k} className="bg-slate-50 rounded-xl border border-slate-200 p-3">
                      <span className="text-[10px] font-bold uppercase text-slate-400 block">{k}</span>
                      <span className="text-sm font-black text-slate-900">{String(v ?? '—')}</span>
                    </div>
                  ))}
                </div>
              )}

              <div className="space-y-3 pt-2">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Technical Resolution Advice (Sent via Email &amp; SMS)
                  </label>
                  <textarea
                    rows={5}
                    value={advice}
                    onChange={(e) => setAdvice(e.target.value)}
                    placeholder="Provide step-by-step diagnostic guidance, probable root cause, and repair steps..."
                    className="w-full p-3 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#ff003eeb]/20 focus:border-[#ff003eeb]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Recommended Genuine Parts (comma-separated, optional)
                  </label>
                  <input
                    type="text"
                    value={partsText}
                    onChange={(e) => setPartsText(e.target.value)}
                    placeholder="e.g. NGK Iridium Spark Plugs, Toyota OEM Ignition Coil"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
                  />
                </div>

                <div className="flex flex-wrap gap-2 pt-2">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => handleSendAdvice('advised')}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#ff003eeb] hover:bg-[#C2002F] text-white text-xs font-bold disabled:opacity-50"
                  >
                    <Send className="w-4 h-4" />
                    {submitting ? 'Sending...' : 'Send Advisory'}
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => handleSendAdvice('resolved')}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    Send &amp; Mark Resolved
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-white rounded-2xl border-2 border-dashed border-slate-200 p-12 text-center space-y-2">
              <Wrench className="w-10 h-10 text-slate-300 mx-auto" />
              <p className="font-bold text-slate-700">Select an escalation from the queue</p>
              <p className="text-xs text-slate-500">
                Inspect detected DTCs and telemetry, then send resolution advice back to the customer or partner garage.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
