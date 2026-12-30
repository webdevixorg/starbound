import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Cpu,
  MessageCircle,
  ShieldAlert,
  ShoppingBag,
  Wrench,
} from 'lucide-react';
import { LOGIVIS_BRAND } from '@/config/brand';
import type { ObdDtcRecord } from '@/services/vehicleMaintenance';

interface DtcLookupResponse {
  code: string;
  resolved: ObdDtcRecord;
  all_definitions: ObdDtcRecord[];
}

function getApiBase(): string {
  return (process.env.NEXT_PUBLIC_API_URL || 'https://api.logivis.com/api').replace(/\/+$/, '');
}

async function fetchDtcDetail(code: string, make?: string): Promise<DtcLookupResponse | null> {
  const cleanCode = decodeURIComponent(code).trim().toUpperCase();
  const qs = make ? `?make=${encodeURIComponent(make)}` : '';
  try {
    const res = await fetch(`${getApiBase()}/obd-dtcs/${encodeURIComponent(cleanCode)}/${qs}`, {
      next: { revalidate: 3600 },
    });
    if (!res.ok) return null;
    return (await res.json()) as DtcLookupResponse;
  } catch {
    return null;
  }
}

async function fetchOptionalMatchingProducts(queries: string[]): Promise<
  Array<{ id: number; slug: string; title: string; sku: string; regular_price?: string | number; sale_price?: string | number }>
> {
  if (!queries || queries.length === 0) return [];
  try {
    const res = await fetch(
      `${getApiBase()}/products/f/?search=${encodeURIComponent(queries[0])}&page_size=4`,
      { next: { revalidate: 1800 } }
    );
    if (!res.ok) return [];
    const data = await res.json();
    const list = Array.isArray(data?.results) ? data.results : Array.isArray(data) ? data : [];
    return list.slice(0, 4);
  } catch {
    return [];
  }
}

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ make?: string }>;
}): Promise<Metadata> {
  const { code } = await params;
  const { make } = await searchParams;
  const cleanCode = decodeURIComponent(code).trim().toUpperCase();
  const data = await fetchDtcDetail(cleanCode, make);
  const titleText = data?.resolved?.title || `OBD-II Fault Code ${cleanCode}`;
  const desc =
    data?.resolved?.description ||
    `Meaning, causes, severity, and Sri Lankan diagnostic advice for OBD-II trouble code ${cleanCode}.`;

  return {
    title: `${cleanCode} — ${titleText} | OBD-II Code Lookup | Logivis`,
    description: desc.slice(0, 160),
    alternates: {
      canonical: `https://www.logivis.com/obd-codes/${encodeURIComponent(cleanCode)}`,
    },
  };
}

export default async function ObdCodeDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ make?: string }>;
}) {
  const { code } = await params;
  const { make } = await searchParams;
  const cleanCode = decodeURIComponent(code).trim().toUpperCase();
  const data = await fetchDtcDetail(cleanCode, make);

  const resolved: ObdDtcRecord = data?.resolved || {
    id: null,
    code: cleanCode,
    manufacturer: 'GENERIC',
    category: (['P', 'C', 'B', 'U'].includes(cleanCode[0]) ? cleanCode[0] : 'P') as 'P' | 'C' | 'B' | 'U',
    is_generic: true,
    title: `OBD-II Diagnostic Trouble Code ${cleanCode}`,
    system: 'Diagnostics',
    severity: 'warning',
    description: 'Standard SAE J2012 diagnostic trouble code reported by the vehicle ECU.',
    driver_advice:
      'If the Check Engine Light is flashing or the vehicle feels rough, have a qualified technician inspect it promptly.',
    part_search_queries: [],
    category_slug: '',
  };

  const allDefs = data?.all_definitions || [];
  const matchingProducts = await fetchOptionalMatchingProducts(resolved.part_search_queries || []);

  const whatsappUrl = `https://wa.me/${LOGIVIS_BRAND.whatsappNumber.replace(/\D/g, '')}?text=${encodeURIComponent(
    `Hi Logivis Technical Team! My vehicle showed OBD-II fault code ${cleanCode} (${resolved.title}). Can you advise on diagnosis or genuine replacement parts?`
  )}`;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'TechArticle',
    headline: `${cleanCode}: ${resolved.title}`,
    description: resolved.description || resolved.title,
    about: {
      '@type': 'Thing',
      name: `OBD-II Diagnostic Trouble Code ${cleanCode}`,
    },
    publisher: {
      '@type': 'Organization',
      name: 'Logivis Automotive',
      url: 'https://www.logivis.com',
    },
  };

  return (
    <div className="bg-slate-50 min-h-screen py-8 sm:py-12">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <div className="max-w-4xl mx-auto px-4 sm:px-6 space-y-6">
        <Link
          href="/obd-codes"
          className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-600 hover:text-[#C2002F] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to All 18,600+ OBD-II Codes
        </Link>

        {/* Main Code Hero Card */}
        <article className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="bg-slate-900 text-white p-6 sm:p-8">
            <div className="flex flex-wrap items-center gap-2.5 mb-3">
              <span className="font-mono text-xl sm:text-2xl font-black px-3.5 py-1 rounded-xl bg-[#C2002F] text-white">
                {cleanCode}
              </span>
              <span className="text-xs font-bold px-3 py-1 rounded-lg bg-white/10 border border-white/15">
                {resolved.manufacturer}
              </span>
              <span className="text-xs font-bold px-3 py-1 rounded-lg bg-white/10 border border-white/15">
                {resolved.system || 'OBD-II Diagnostics'}
              </span>
              <span
                className={`text-xs font-extrabold uppercase px-3 py-1 rounded-full ${
                  resolved.severity === 'critical'
                    ? 'bg-rose-500/20 text-rose-200 border border-rose-400/40'
                    : resolved.severity === 'info'
                      ? 'bg-sky-500/20 text-sky-200 border border-sky-400/40'
                      : 'bg-amber-500/20 text-amber-200 border border-amber-400/40'
                }`}
              >
                {resolved.severity} severity
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
              {resolved.title}
            </h1>
          </div>

          <div className="p-6 sm:p-8 space-y-6">
            <div>
              <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-500 mb-2 flex items-center gap-1.5">
                <Cpu className="w-4 h-4 text-[#C2002F]" />
                Technical Explanation
              </h2>
              <p className="text-slate-700 text-sm sm:text-base leading-relaxed">
                {resolved.description || resolved.title}
              </p>
            </div>

            {resolved.driver_advice && (
              <div className="rounded-xl bg-amber-50 border border-amber-200/80 p-4 flex items-start gap-3">
                <ShieldAlert className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-sm font-extrabold text-amber-900">
                    Recommended Next Steps
                  </h3>
                  <p className="text-sm text-amber-900/90 mt-1 leading-relaxed">
                    {resolved.driver_advice}
                  </p>
                </div>
              </div>
            )}

            {/* Brand-specific variations (if multiple manufacturers define this code) */}
            {allDefs.length > 1 && (
              <div>
                <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-500 mb-3">
                  Manufacturer-Specific Definitions for {cleanCode} ({allDefs.length})
                </h2>
                <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 overflow-hidden">
                  {allDefs.map((def) => (
                    <div
                      key={`${def.code}-${def.manufacturer}`}
                      className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-slate-50/50"
                    >
                      <div className="space-y-0.5">
                        <span className="text-xs font-extrabold text-slate-900">
                          {def.manufacturer}
                        </span>
                        <p className="text-sm text-slate-700">{def.title}</p>
                      </div>
                      <span className="text-[11px] font-semibold text-slate-500 shrink-0">
                        {def.system}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Optional Matching Genuine Parts (ONLY displayed when relevant to this DTC) */}
            {matchingProducts.length > 0 && (
              <div className="pt-2 border-t border-slate-100">
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                    <ShoppingBag className="w-4 h-4 text-[#C2002F]" />
                    Related Genuine Maintenance Parts
                  </h2>
                  <Link
                    href={`/shop?query=${encodeURIComponent(resolved.part_search_queries[0])}`}
                    className="text-xs font-bold text-[#C2002F] hover:underline"
                  >
                    Browse All →
                  </Link>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {matchingProducts.map((prod) => {
                    const price = Number(prod.sale_price || prod.regular_price || 0);
                    return (
                      <Link
                        key={prod.id}
                        href={`/shop/${prod.slug}`}
                        className="rounded-xl border border-slate-200 hover:border-[#C2002F] p-3.5 flex items-center justify-between gap-3 transition-colors"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-900 line-clamp-2">
                            {prod.title}
                          </p>
                          <p className="text-[11px] font-mono text-slate-400 mt-0.5">{prod.sku}</p>
                        </div>
                        <span className="text-sm font-black text-[#C2002F] whitespace-nowrap">
                          Rs. {Math.round(price).toLocaleString('en-US')}
                        </span>
                      </Link>
                    );
                  })}
                </div>
              </div>
            )}

            {/* CTAs */}
            <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row gap-3">
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                Ask Logivis Specialist on WhatsApp
              </a>
              <Link
                href="/profile/vehicles"
                className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold transition-colors"
              >
                <Wrench className="w-4 h-4" />
                Log Scan in My Smart Garage
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </article>

        {/* Disclaimer */}
        <div className="flex items-start gap-2 text-xs text-slate-500 px-1">
          <AlertTriangle className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
          <p>
            OBD-II trouble codes indicate the circuit or subsystem where an abnormality was detected — not necessarily a single failed component. Always confirm root cause with live sensor data or a qualified technician before replacing parts.
          </p>
        </div>
      </div>
    </div>
  );
}
