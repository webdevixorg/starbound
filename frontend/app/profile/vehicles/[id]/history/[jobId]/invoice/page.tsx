'use client';

import React, { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { Printer, ArrowLeft, Hexagon } from 'lucide-react';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import { useSiteSettings } from '@/context/SiteSettingsContext';
import api from '@/services/AxiosInstance';
import LoadingScreen from '@/components/UI/LoadingScreen';

export default function CustomerInvoicePage() {
  const params = useParams();
  const vehicleId = params.id as string;
  const jobId = params.jobId as string;
  
  const { user } = useAuth();
  const { convertPrice } = useSiteSettings();
  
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
  const date = new Date(job.completed_at || job.created_at).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
  const subtotal = parseFloat(job.total_labor_cost) + parseFloat(job.total_parts_cost);

  return (
    <div className="min-h-screen bg-slate-50 py-8 px-4 sm:px-6 print:bg-white print:p-0 print:py-0">
      
      {/* Top action bar (hidden during print) */}
      <div className="max-w-4xl mx-auto mb-6 flex justify-between items-center print:hidden">
        <Link 
          href={`/profile/vehicles/${vehicleId}/history`}
          className="inline-flex items-center gap-2 text-slate-500 hover:text-slate-900 font-bold transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Back to History
        </Link>
        
        <button 
          onClick={handlePrint}
          className="bg-slate-900 hover:bg-slate-800 text-white px-5 py-2.5 rounded-xl text-sm font-bold flex items-center gap-2 transition-colors shadow-sm"
        >
          <Printer className="w-4 h-4" /> Print / Save PDF
        </button>
      </div>

      {/* Printable Invoice Page */}
      <div className="max-w-4xl mx-auto bg-white p-10 sm:p-16 rounded-3xl shadow-xl border border-slate-200/60 print:shadow-none print:border-none print:rounded-none">
        
        {/* Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start gap-8 mb-16">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-slate-900 text-white rounded-xl flex items-center justify-center">
              <Hexagon className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-2xl font-black text-slate-900 tracking-tight">LOGIVIS</h1>
              <p className="text-xs font-bold text-slate-400 tracking-widest uppercase">Automotive Services</p>
            </div>
          </div>
          <div className="text-left sm:text-right">
            <h2 className="text-4xl font-black text-slate-200 uppercase tracking-widest mb-2">Invoice</h2>
            <p className="text-slate-900 font-bold font-mono">{invoiceNo}</p>
            <p className="text-slate-500 text-sm mt-1">Date: {date}</p>
          </div>
        </div>

        {/* Addresses */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-12 mb-12">
          <div>
            <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Service Center</p>
            <h3 className="font-bold text-slate-900">{job.service_center_name}</h3>
            {/* Real address details would go here if provided by the backend */}
          </div>
          <div>
            <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Billed To</p>
            <h3 className="font-bold text-slate-900">{user?.first_name ? `${user.first_name} ${user.last_name}` : user?.username || 'Customer'}</h3>
            <p className="text-sm text-slate-600 mt-1">{job.vehicle_details.year} {job.vehicle_details.make} {job.vehicle_details.model} ({job.vehicle_details.license_plate})</p>
            {job.vehicle_details.vin_number && (
              <p className="text-sm text-slate-600 font-mono">VIN: {job.vehicle_details.vin_number}</p>
            )}
          </div>
        </div>

        {/* Items Table */}
        <div className="mb-12">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b-2 border-slate-900 text-slate-900">
                <th className="py-3 font-bold text-sm">Description</th>
                <th className="py-3 font-bold text-sm text-right w-32">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {job.services && job.services.length > 0 ? (
                job.services.map((item: any) => (
                  <tr key={item.id}>
                    <td className="py-4 text-sm font-medium text-slate-800">{item.service_name}</td>
                    <td className="py-4 text-sm font-bold text-slate-900 text-right">{convertPrice(parseFloat(item.price_charged)).formatted}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td className="py-4 text-sm font-medium text-slate-500">Service Charges</td>
                  <td className="py-4 text-sm font-bold text-slate-900 text-right">{convertPrice(subtotal).formatted}</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Totals & Status */}
        <div className="flex flex-col sm:flex-row justify-between items-end gap-8">
          <div className="w-full sm:w-auto">
            <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Payment Status</p>
            <div className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg border ${job.status === 'cancelled' ? 'bg-red-50 text-red-700 border-red-200' : 'bg-emerald-50 text-emerald-700 border-emerald-200'}`}>
              <span className="font-black uppercase tracking-wider text-sm">{job.status === 'cancelled' ? 'Cancelled' : 'Paid at Premises'}</span>
            </div>
            {job.status !== 'cancelled' && (
              <p className="text-xs text-slate-500 mt-3 max-w-xs leading-relaxed">
                * Payment for this service was collected directly at the service center premises.
              </p>
            )}
          </div>
          
          <div className="w-full sm:w-72 space-y-3">
            <div className="flex justify-between items-center text-sm text-slate-600">
              <span>Subtotal</span>
              <span>{convertPrice(subtotal).formatted}</span>
            </div>
            <div className="flex justify-between items-center text-sm text-slate-600">
              <span>Tax (0%)</span>
              <span>{convertPrice(0).formatted}</span>
            </div>
            <div className="flex justify-between items-center pt-3 border-t-2 border-slate-900">
              <span className="font-bold text-slate-900 uppercase">Total</span>
              <span className="text-2xl font-black text-slate-900">{convertPrice(subtotal).formatted}</span>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="mt-20 pt-8 border-t border-slate-200 text-center text-slate-500 text-xs">
          <p>Thank you for choosing Logivis Automotive Services. Drive safely!</p>
          <p className="mt-1">For any inquiries regarding this invoice, please contact the service center directly.</p>
        </div>

      </div>
    </div>
  );
}
