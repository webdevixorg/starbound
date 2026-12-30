'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Search,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import api from '@/services/AxiosInstance';
import type { ObdDtcRecord } from '@/services/vehicleMaintenance';

const POPULAR_SL_CODES = [
  { code: 'P0A93', label: 'Toyota Hybrid Inverter Cooling' },
  { code: 'P0A80', label: 'Hybrid / EV Battery Pack' },
  { code: 'P3000', label: 'Toyota HV Battery ECU' },
  { code: 'P2711', label: 'Honda Vezel / Fit i-DCD' },
  { code: 'P3102', label: 'Nissan Leaf VCM / Inverter' },
  { code: 'P0A1F', label: 'Suzuki Hybrid SHVS' },
  { code: 'P0300', label: 'Multiple Cylinder Misfire' },
  { code: 'P0420', label: 'Catalyst Efficiency' },
  { code: 'P0171', label: 'System Too Lean' },
  { code: 'C1201', label: 'ABS / Skid Control' },
  { code: 'U0100', label: 'Lost ECM Communication' },
  { code: 'B0001', label: 'SRS Airbag Circuit' },
];

const POPULAR_MAKES = [
  '',
  'GENERIC',
  'TOYOTA',
  'HONDA',
  'NISSAN',
  'SUZUKI',
  'MITSUBISHI',
  'MAZDA',
  'KIA',
  'LEXUS',
  'BMW',
  'MERCEDES',
  'SUBARU',
  'VOLKSWAGEN',
  'FORD',
];

function severityBadge(sev: string): string {
  if (sev === 'critical') return 'bg-rose-50 text-rose-700 border-rose-200';
  if (sev === 'info') return 'bg-sky-50 text-sky-700 border-sky-200';
  return 'bg-amber-50 text-amber-800 border-amber-200';
}

export default function ObdCodesDirectoryClient() {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [make, setMake] = useState('');
  const [page, setPage] = useState(1);
  const [results, setResults] = useState<ObdDtcRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<{ total: number; unique_codes: number } | null>(null);

  const loadCodes = useCallback(
    async (q: string, cat: string, mfr: string, pageNum: number) => {
      setLoading(true);
      try {
        const res = await api.get<{
          count: number;
          total_pages: number;
          results: ObdDtcRecord[];
        }>('/obd-dtcs/', {
          params: {
            search: q.trim() || undefined,
            category: cat || undefined,
            make: mfr || undefined,
            page: pageNum,
            page_size: 24,
          },
        });
        setResults(Array.isArray(res.data?.results) ? res.data.results : []);
        setTotal(res.data?.count || 0);
        setTotalPages(res.data?.total_pages || 1);
      } catch {
        setResults([]);
        setTotal(0);
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    api
      .get<{ total: number; unique_codes: number }>('/obd-dtcs/stats/')
      .then((res) => setStats(res.data))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      loadCodes(search, category, make, page);
    }, 250);
    return () => clearTimeout(t);
  }, [search, category, make, page, loadCodes]);

  return (
    <div className="bg-slate-50 min-h-screen pb-16">
      {/* Hero Banner */}
      <section className="bg-slate-900 text-white py-12 sm:py-16">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#C2002F]/20 border border-[#C2002F]/40 text-rose-200 text-xs font-bold uppercase tracking-wider mb-3">
                <Cpu className="w-3.5 h-3.5" />
                Free Sri Lanka OBD-II Diagnostic Reference
              </div>
              <h1 className="text-3xl sm:text-4xl font-black tracking-tight">
                OBD-II Fault Code (DTC) Database
              </h1>
              <p className="text-slate-300 text-sm sm:text-base mt-3 leading-relaxed">
                Search{' '}
                <strong className="text-white">
                  {stats ? stats.total.toLocaleString('en-US') : '18,600+'}
                </strong>{' '}
                generic SAE J2012 &amp; manufacturer-specific diagnostic trouble codes across{' '}
                <strong className="text-white">Powertrain (P), Chassis (C), Body (B), and Network (U)</strong>{' '}
                — including Toyota Aqua/Prius Hybrid, Honda Vezel/Fit i-DCD, Nissan Leaf EV, and Suzuki SHVS codes.
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <Link
                href="/profile/vehicles"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#C2002F] hover:bg-[#A00027] text-white text-sm font-bold transition-colors"
              >
                <Smartphone className="w-4 h-4" />
                Open My Smart Garage
              </Link>
            </div>
          </div>

          {/* Search & Filters */}
          <div className="bg-white rounded-2xl p-4 sm:p-5 text-slate-900 shadow-xl space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
              <div className="md:col-span-6 relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => {
                    setPage(1);
                    setSearch(e.target.value);
                  }}
                  placeholder="Search DTC code (e.g. P0A93, P2711, P0300, C1201) or symptom..."
                  className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#C2002F]/25 focus:border-[#C2002F]"
                />
              </div>

              <div className="md:col-span-3">
                <select
                  aria-label="Filter by manufacturer"
                  value={make}
                  onChange={(e) => {
                    setPage(1);
                    setMake(e.target.value);
                  }}
                  className="w-full py-3 px-3.5 rounded-xl border border-slate-200 text-sm font-semibold bg-white focus:outline-none focus:ring-2 focus:ring-[#C2002F]/25 focus:border-[#C2002F]"
                >
                  {POPULAR_MAKES.map((m) => (
                    <option key={m || 'all'} value={m}>
                      {m === '' ? 'All Manufacturers' : m === 'GENERIC' ? 'Generic (SAE J2012)' : m}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-3 grid grid-cols-5 gap-1">
                {[
                  { id: '', label: 'All' },
                  { id: 'P', label: 'P' },
                  { id: 'C', label: 'C' },
                  { id: 'B', label: 'B' },
                  { id: 'U', label: 'U' },
                ].map((c) => (
                  <button
                    key={c.id || 'all'}
                    type="button"
                    onClick={() => {
                      setPage(1);
                      setCategory(c.id);
                    }}
                    className={`rounded-xl text-xs font-extrabold border transition-colors ${
                      category === c.id
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-slate-400'
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Popular Sri Lankan Hybrid & Passenger Car Codes */}
            <div className="pt-2 border-t border-slate-100">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                Popular Sri Lankan Vehicle Fault Codes
              </p>
              <div className="flex flex-wrap gap-2">
                {POPULAR_SL_CODES.map((item) => (
                  <Link
                    key={item.code}
                    href={`/obd-codes/${item.code}`}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-50 hover:bg-rose-50 border border-slate-200 hover:border-[#C2002F]/40 text-xs font-semibold text-slate-700 hover:text-[#C2002F] transition-colors"
                  >
                    <span className="font-mono font-extrabold text-slate-900">{item.code}</span>
                    <span className="text-slate-500 hidden sm:inline">{item.label}</span>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Results List */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 mt-8 space-y-5">
        <div className="flex items-center justify-between text-sm text-slate-600">
          <p>
            Showing <strong className="text-slate-900">{results.length}</strong> of{' '}
            <strong className="text-slate-900">{total.toLocaleString('en-US')}</strong> DTC definitions
          </p>
          <span className="text-xs font-semibold text-slate-400">
            Page {page} of {totalPages.toLocaleString('en-US')}
          </span>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {Array.from({ length: 9 }).map((_, idx) => (
              <div
                key={idx}
                className="h-32 rounded-2xl bg-white border border-slate-200 animate-pulse p-5"
              />
            ))}
          </div>
        ) : results.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
            <AlertTriangle className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <h2 className="text-lg font-extrabold text-slate-900">No Matching Fault Codes</h2>
            <p className="text-sm text-slate-500 mt-1">
              Try a shorter code prefix (like <code className="font-mono">P03</code> or{' '}
              <code className="font-mono">C12</code>) or clear the manufacturer filter.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {results.map((dtc) => (
              <Link
                key={`${dtc.code}-${dtc.manufacturer}`}
                href={`/obd-codes/${encodeURIComponent(dtc.code)}${
                  dtc.manufacturer !== 'GENERIC' ? `?make=${encodeURIComponent(dtc.manufacturer)}` : ''
                }`}
                className="group bg-white rounded-2xl border border-slate-200 hover:border-[#C2002F] hover:shadow-md transition-all p-5 flex flex-col justify-between gap-3"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm font-black px-2.5 py-0.5 rounded-lg bg-slate-900 text-white group-hover:bg-[#C2002F] transition-colors">
                        {dtc.code}
                      </span>
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-slate-100 text-slate-600">
                        {dtc.manufacturer}
                      </span>
                    </div>
                    <span
                      className={`text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full border ${severityBadge(
                        dtc.severity
                      )}`}
                    >
                      {dtc.severity}
                    </span>
                  </div>

                  <h2 className="text-sm font-extrabold text-slate-900 group-hover:text-[#C2002F] transition-colors line-clamp-2">
                    {dtc.title}
                  </h2>
                </div>

                <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                  <span className="truncate">{dtc.system || 'OBD-II Diagnostics'}</span>
                  <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-[#C2002F] shrink-0" />
                </div>
              </Link>
            ))}
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-center gap-3 pt-4">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-sm font-bold text-slate-700 disabled:opacity-40 hover:border-slate-400"
            >
              <ChevronLeft className="w-4 h-4" />
              Previous
            </button>
            <span className="text-xs font-bold text-slate-600">
              {page} / {totalPages.toLocaleString('en-US')}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1 px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-sm font-bold text-slate-700 disabled:opacity-40 hover:border-slate-400"
            >
              Next
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Trust strip */}
        <div className="mt-8 rounded-2xl bg-slate-900 text-white p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <ShieldCheck className="w-6 h-6 text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <h3 className="font-extrabold text-base">
                Scan Your Car Directly with a Konnwei / ELM327 BT 5.0 Tool
              </h3>
              <p className="text-xs text-slate-300 mt-1">
                Use the Logivis Android App to read live ECU trouble codes, track oil &amp; filter replacement intervals, and sync reports directly to your Logivis Smart Garage.
              </p>
            </div>
          </div>
          <Link
            href="/profile/vehicles"
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-white text-slate-900 hover:bg-slate-100 text-xs font-extrabold whitespace-nowrap"
          >
            Manage My Vehicles
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </section>
    </div>
  );
}
