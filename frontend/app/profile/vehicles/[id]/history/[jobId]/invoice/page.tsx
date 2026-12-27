'use client';

import React, { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { Printer, ArrowLeft, ShieldCheck, CheckCircle2, XCircle } from 'lucide-react';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import { useSiteSettings } from '@/context/SiteSettingsContext';
import { LOGIVIS_BRAND } from '@/config/brand';
import api from '@/services/AxiosInstance';
import LoadingScreen from '@/components/UI/LoadingScreen';

export default function CustomerInvoicePage() {
  const params = useParams();
  const vehicleId = params.id as string;
  const jobId = params.jobId as string;

  const { user } = useAuth();
  const { companyName, logoUrl, convertPrice } = useSiteSettings();

  const [job, setJob] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchJobCard = async () => {
      try {
        const response = await api.get(`/customer-dashboard/${jobId}/job-card/`);
        setJob(response.data);
      } catch (err) {
        console.error('Error fetching job card details', err);
      } finally {
        setLoading(false);
      }
    };
    if (jobId) {
      fetchJobCard();
    }
  }, [jobId]);

  const handlePrint = () => {
    window.print();
  };

  if (loading) return <LoadingScreen />;
  if (!job) return <div className="p-8 text-center text-slate-500">Invoice not found</div>;

  const invoiceNo = `INV-${job.id.split('-').pop()?.padStart(6, '0')}`;
  const date = new Date(job.completed_at || job.created_at).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
  const laborCost = parseFloat(job.total_labor_cost || '0') || 0;
  const partsCost = parseFloat(job.total_parts_cost || '0') || 0;
  const subtotal = laborCost + partsCost;
  const isCancelled = job.status === 'cancelled';

  return (
    <div className="min-h-screen bg-[#F4F7FB] py-6 sm:py-8 px-2 sm:px-4 print:bg-white print:p-0">
      {/* Top action bar (hidden during print) */}
      <div className="max-w-4xl mx-auto mb-5 flex flex-wrap justify-between items-center gap-3 print:hidden">
        <Link
          href={`/profile/vehicles/${vehicleId}/history`}
          className="inline-flex items-center gap-2 text-sm text-slate-600 hover:text-[#0B192C] font-semibold transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Vehicle History
        </Link>

        <button
          type="button"
          onClick={handlePrint}
          className="bg-[#0B192C] hover:bg-[#132945] text-white px-5 py-2.5 rounded-xl text-sm font-semibold inline-flex items-center gap-2 transition-colors shadow-sm"
        >
          <Printer className="w-4 h-4" /> Print / Save PDF
        </button>
      </div>

      {/* Printable Service Invoice Sheet */}
      <div className="max-w-4xl mx-auto bg-white rounded-2xl shadow-sm border border-slate-200/90 overflow-hidden print:shadow-none print:border-none print:rounded-none print:max-w-none">
        {/* Midnight Navy + Crimson Brand Bar */}
        <div className="h-1.5 w-full bg-gradient-to-r from-[#0B192C] via-[#0B192C] to-[#C2002F]" />

        <div className="p-6 sm:p-12 print:p-4">
          {/* Header Letterhead */}
          <div className="flex flex-col sm:flex-row justify-between items-start gap-6 pb-8 border-b border-slate-200">
            <div>
              <div className="flex items-center gap-3.5">
                <img
                  src={logoUrl || '/logo.png'}
                  alt={`${companyName} Logo`}
                  className="h-12 w-auto max-w-[130px] object-contain"
                />
                <div>
                  <h1 className="text-xl font-extrabold font-heading text-[#0B192C] tracking-tight">
                    {companyName}
                  </h1>
                  <p className="text-xs font-semibold text-slate-500 tracking-wide">
                    Automotive Services &amp; Genuine Parts Network
                  </p>
                </div>
              </div>
              <p className="mt-3 text-xs text-slate-500">
                {LOGIVIS_BRAND.serviceArea} · Tel: {LOGIVIS_BRAND.phoneDisplay} ·{' '}
                {LOGIVIS_BRAND.email}
              </p>
            </div>

            <div className="text-left sm:text-right">
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#C2002F]">
                Service Job Invoice
              </p>
              <h2 className="mt-1 text-2xl font-extrabold font-heading text-[#0B192C] font-mono">
                {invoiceNo}
              </h2>
              <p className="text-slate-500 text-xs mt-1">Issued {date}</p>
              <div className="mt-2.5">
                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wide border ${
                    isCancelled
                      ? 'bg-[#FFF0F3] text-[#991B1B] border-rose-200'
                      : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  }`}
                >
                  {isCancelled ? (
                    <XCircle className="w-3.5 h-3.5" />
                  ) : (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  )}
                  {isCancelled ? 'Cancelled' : 'Paid at Premises'}
                </span>
              </div>
            </div>
          </div>

          {/* Service Center & Customer/Vehicle Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 my-7">
            <div className="rounded-xl bg-[#F8FAFC] border border-slate-200/80 p-5">
              <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-2">
                Authorized Service Center
              </p>
              <h3 className="font-bold text-[#0B192C] text-base">
                {job.service_center_name || `${companyName} Partner Workshop`}
              </h3>
              {job.service_center_address && (
                <p className="text-sm text-slate-600 mt-1">{job.service_center_address}</p>
              )}
              {job.service_center_phone && (
                <p className="text-xs text-slate-500 mt-1.5">Tel: {job.service_center_phone}</p>
              )}
            </div>

            <div className="rounded-xl bg-[#F8FAFC] border border-slate-200/80 p-5">
              <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-2">
                Billed To &amp; Vehicle
              </p>
              <h3 className="font-bold text-[#0B192C] text-base">
                {user?.first_name
                  ? `${user.first_name} ${user.last_name || ''}`.trim()
                  : user?.username || 'Customer'}
              </h3>
              {job.vehicle_details && (
                <>
                  <p className="text-sm font-medium text-slate-700 mt-1">
                    {job.vehicle_details.year} {job.vehicle_details.make}{' '}
                    {job.vehicle_details.model}
                    {job.vehicle_details.license_plate
                      ? ` (${job.vehicle_details.license_plate})`
                      : ''}
                  </p>
                  {job.vehicle_details.vin_number && (
                    <p className="text-xs text-slate-500 font-mono mt-1">
                      VIN / Chassis: {job.vehicle_details.vin_number}
                    </p>
                  )}
                </>
              )}
            </div>
          </div>

          {/* Items Table */}
          <div className="mb-8 overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#0B192C] text-white text-[11px] font-bold uppercase tracking-wider">
                  <th className="py-3 px-4 w-10 text-center">#</th>
                  <th className="py-3 px-4">Service / Work Performed</th>
                  <th className="py-3 px-4 text-right w-40">Amount ({LOGIVIS_BRAND.currencyCode})</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {job.services && job.services.length > 0 ? (
                  job.services.map((item: any, idx: number) => (
                    <tr key={item.id || idx} className={idx % 2 === 1 ? 'bg-slate-50/70' : 'bg-white'}>
                      <td className="py-3.5 px-4 text-center text-xs font-semibold text-slate-500 tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-[#0B1320]">
                        {item.service_name}
                      </td>
                      <td className="py-3.5 px-4 font-bold text-[#0B192C] text-right tabular-nums whitespace-nowrap">
                        {convertPrice(parseFloat(item.price_charged || '0')).formatted}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td className="py-3.5 px-4 text-center text-xs font-semibold text-slate-500">1</td>
                    <td className="py-3.5 px-4 font-medium text-slate-700">Service Charges</td>
                    <td className="py-3.5 px-4 font-bold text-[#0B192C] text-right tabular-nums">
                      {convertPrice(subtotal).formatted}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Totals & Notes */}
          <div className="flex flex-col sm:flex-row justify-between items-start gap-6">
            <div className="flex-1 rounded-xl bg-[#F8FAFC] border border-slate-200/80 p-4 text-xs text-slate-600 leading-relaxed">
              <div className="flex items-center gap-2 font-bold text-[#0B192C] uppercase tracking-wider text-[11px] mb-1.5">
                <ShieldCheck className="w-4 h-4 text-[#5CAA2E]" />
                Service Record &amp; Payment Note
              </div>
              <p>
                {isCancelled
                  ? 'This service job was cancelled. No payment is due.'
                  : 'Payment for this service was settled directly at the service center premises. Keep this invoice for your digital vehicle service log.'}
              </p>
            </div>

            <div className="w-full sm:w-72 space-y-2 text-sm tabular-nums">
              {laborCost > 0 && (
                <div className="flex justify-between text-slate-600">
                  <span>Labor Charges</span>
                  <span>{convertPrice(laborCost).formatted}</span>
                </div>
              )}
              {partsCost > 0 && (
                <div className="flex justify-between text-slate-600">
                  <span>Parts &amp; Consumables</span>
                  <span>{convertPrice(partsCost).formatted}</span>
                </div>
              )}
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span>{convertPrice(subtotal).formatted}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Tax (0%)</span>
                <span>{convertPrice(0).formatted}</span>
              </div>
              <div className="flex justify-between items-center mt-3 px-4 py-3 rounded-xl bg-[#0B192C] text-white">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                  Total ({LOGIVIS_BRAND.currencyCode})
                </span>
                <span className="text-lg font-extrabold">
                  {convertPrice(subtotal).formatted}
                </span>
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="mt-10 pt-5 border-t border-slate-200 flex flex-col sm:flex-row justify-between items-center gap-2 text-xs text-slate-500">
            <span>Thank you for choosing {companyName}. Drive safely!</span>
            <span className="font-semibold text-slate-700">
              {LOGIVIS_BRAND.phoneDisplay} · logivis.com
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
