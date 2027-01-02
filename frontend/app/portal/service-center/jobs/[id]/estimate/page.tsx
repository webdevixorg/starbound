'use client';

import React, { useState, useEffect } from 'react';
import { 
  Car, 
  Wrench,
  Calculator,
  CheckCircle,
  FileText,
  DollarSign,
  Plus,
  Trash2,
  AlertTriangle
} from 'lucide-react';
import { useParams, useRouter } from 'next/navigation';
import axiosInstance from '@/services/AxiosInstance';
import { toast } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import { formatCurrency } from '@/helpers/common';

export default function JobEstimationPage() {
  const params = useParams();
  const router = useRouter();
  const jobId = params.id as string;
  
  const [job, setJob] = useState<any>(null);
  const [loadingJob, setLoadingJob] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [mechanicNotes, setMechanicNotes] = useState('');
  
  const [laborItems, setLaborItems] = useState([
    { id: 1, description: 'Diagnostic & Inspection', hours: 1, rate: 2500 }
  ]);
  
  const [partItems, setPartItems] = useState<Array<{ id: number; description: string; quantity: number; price: number }>>([]);

  useEffect(() => {
    if (!jobId) return;
    let active = true;
    const loadJob = async () => {
      try {
        setLoadingJob(true);
        const res = await axiosInstance.get(`/service-center/request/job-cards/${jobId}/`);
        if (!active) return;
        const data = res.data;
        setJob(data);
        if (Array.isArray(data?.part_requests) && data.part_requests.length > 0) {
          setPartItems(
            data.part_requests.map((pr: any, idx: number) => ({
              id: idx + 1,
              description: pr.part_name || pr.oem_or_sku || 'Part',
              quantity: Number(pr.quantity) || 1,
              price: 0,
            }))
          );
        }
        if (Array.isArray(data?.services) && data.services[0]?.mechanic_notes) {
          setMechanicNotes(data.services[0].mechanic_notes);
        }
      } catch (err) {
        console.error('Failed to load job card:', err);
        toast.error('Failed to load job card details.');
      } finally {
        if (active) setLoadingJob(false);
      }
    };
    loadJob();
    return () => {
      active = false;
    };
  }, [jobId]);

  const addLaborItem = () => {
    setLaborItems([...laborItems, { id: Date.now(), description: '', hours: 0, rate: 2500 }]);
  };

  const addPartItem = () => {
    setPartItems([...partItems, { id: Date.now(), description: '', quantity: 1, price: 0 }]);
  };

  const removeLaborItem = (id: number) => {
    setLaborItems(laborItems.filter(item => item.id !== id));
  };

  const removePartItem = (id: number) => {
    setPartItems(partItems.filter(item => item.id !== id));
  };

  const totalLabor = laborItems.reduce((acc, item) => acc + (item.hours * item.rate), 0);
  const totalParts = partItems.reduce((acc, item) => acc + (item.quantity * item.price), 0);
  const totalEstimate = totalLabor + totalParts;

  const submitEstimate = async () => {
    try {
      setIsSubmitting(true);
      await axiosInstance.patch(`/service-center/request/job-cards/${jobId}/`, {
        status: 'in_progress',
        total_labor_cost: totalLabor.toFixed(2),
        total_parts_cost: totalParts.toFixed(2),
        mechanic_notes: mechanicNotes.trim(),
      });
      toast.success('Estimate saved and job status updated to In Progress!');
      router.push('/portal/service-center/jobs');
    } catch (err: any) {
      console.error(err);
      toast.error(err.response?.data?.detail || 'Failed to save job estimate.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const vehicleInfo = job?.vehicle_details || job?.vehicle || {};
  const vehicleTitle =
    [vehicleInfo.year, vehicleInfo.make, vehicleInfo.model].filter(Boolean).join(' ') ||
    (loadingJob ? 'Loading vehicle...' : 'Vehicle');
  const licensePlate = vehicleInfo.license_plate || 'N/A';

  return (
    <div className="space-y-6 pb-20">
      
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 rounded-3xl p-6 lg:p-8 text-white shadow-xl border border-slate-800/80 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="flex items-center gap-5">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-sky-500 to-indigo-500 flex items-center justify-center text-white shadow-lg shadow-sky-500/25 shrink-0">
            <Calculator className="w-7 h-7" />
          </div>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl lg:text-3xl font-black tracking-tight">Job Estimation</h1>
              <span className="bg-amber-500/20 text-amber-400 font-bold text-[10px] uppercase tracking-wider px-2 py-1 rounded-md border border-amber-500/30">
                {(job?.status || 'estimating').replace('_', ' ')}
              </span>
            </div>
            <p className="text-slate-400 text-sm mt-1 flex items-center gap-2">
              <span className="font-mono bg-slate-800 px-2 py-0.5 rounded">#{jobId?.slice(0, 8).toUpperCase()}</span>
              <span>•</span>
              {vehicleTitle} ({licensePlate})
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 w-full md:w-auto">
          <button 
            onClick={() => router.back()}
            className="px-5 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs transition-colors flex items-center gap-2 flex-1 md:flex-none justify-center"
          >
            Cancel
          </button>
          <button 
            onClick={submitEstimate}
            disabled={isSubmitting || loadingJob}
            className="px-6 py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white font-bold text-xs shadow-lg shadow-emerald-500/25 active:scale-95 transition-all flex items-center gap-2 flex-1 md:flex-none justify-center disabled:opacity-70"
          >
            {isSubmitting ? 'Saving...' : 'Approve & Start Work'}
            <CheckCircle className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left Column: Mechanic Notes & Details */}
        <div className="lg:col-span-1 space-y-6">
          <div className="bg-white rounded-3xl p-6 shadow-xs border border-slate-200/80">
            <h2 className="text-lg font-black text-slate-900 mb-4 flex items-center gap-2">
              <Car className="w-5 h-5 text-slate-400" />
              Vehicle Details
            </h2>
            <div className="space-y-3">
              <div className="flex justify-between items-center py-2 border-b border-slate-100">
                <span className="text-sm font-bold text-slate-500">Vehicle</span>
                <span className="text-sm font-black text-slate-900">{vehicleTitle}</span>
              </div>
              <div className="flex justify-between items-center py-2 border-b border-slate-100">
                <span className="text-sm font-bold text-slate-500">License Plate</span>
                <span className="text-sm font-black text-slate-900">{licensePlate}</span>
              </div>
              <div className="flex justify-between items-center py-2 border-b border-slate-100">
                <span className="text-sm font-bold text-slate-500">Current Mileage</span>
                <span className="text-sm font-black text-slate-900">
                  {vehicleInfo.current_mileage ? `${Number(vehicleInfo.current_mileage).toLocaleString()} km` : 'N/A'}
                </span>
              </div>
              <div className="flex justify-between items-center py-2">
                <span className="text-sm font-bold text-slate-500">Status</span>
                <span className="text-sm font-black text-indigo-600 uppercase">
                  {(job?.status || 'estimating').replace('_', ' ')}
                </span>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-3xl p-6 shadow-xs border border-slate-200/80">
            <h2 className="text-lg font-black text-slate-900 mb-4 flex items-center gap-2">
              <FileText className="w-5 h-5 text-slate-400" />
              Mechanic Notes
            </h2>
            <div className="bg-amber-50 border border-amber-200/60 rounded-xl p-3 mb-4 flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
              <p className="text-xs text-amber-800 font-medium leading-relaxed">
                Provide detailed notes regarding the inspection. These notes will be visible to the service advisor and the customer.
              </p>
            </div>
            <textarea
              rows={6}
              value={mechanicNotes}
              onChange={(e) => setMechanicNotes(e.target.value)}
              placeholder="e.g. Front brake pads are completely worn out. Rotors need machining..."
              className="w-full p-4 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium focus:ring-2 focus:ring-sky-500 focus:outline-none resize-none"
            ></textarea>
          </div>
        </div>

        {/* Right Column: Estimate Builder */}
        <div className="lg:col-span-2 space-y-6">
          
          {/* Labor Estimate */}
          <div className="bg-white rounded-3xl shadow-xs border border-slate-200/80 overflow-hidden">
            <div className="p-6 border-b border-slate-100 bg-slate-50/50 flex justify-between items-center">
              <h2 className="text-lg font-black text-slate-900 flex items-center gap-2">
                <Wrench className="w-5 h-5 text-sky-500" />
                Labor Charges
              </h2>
              <button onClick={addLaborItem} className="text-xs font-bold text-sky-600 hover:text-sky-700 bg-sky-50 px-3 py-1.5 rounded-lg flex items-center gap-1">
                <Plus className="w-3.5 h-3.5" /> Add Labor
              </button>
            </div>
            <div className="p-6 space-y-4">
              {laborItems.map((item, index) => (
                <div key={item.id} className="flex flex-col sm:flex-row gap-4 items-end">
                  <div className="flex-1 w-full">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1 block">Description</label>
                    <input 
                      type="text" 
                      value={item.description}
                      onChange={(e) => {
                        const newItems = [...laborItems];
                        newItems[index].description = e.target.value;
                        setLaborItems(newItems);
                      }}
                      className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-medium focus:ring-2 focus:ring-sky-500 focus:outline-none"
                      placeholder="Task description"
                    />
                  </div>
                  <div className="w-full sm:w-24">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1 block">Hours</label>
                    <input 
                      type="number" 
                      min="0" step="0.5"
                      value={item.hours}
                      onChange={(e) => {
                        const newItems = [...laborItems];
                        newItems[index].hours = parseFloat(e.target.value) || 0;
                        setLaborItems(newItems);
                      }}
                      className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-medium focus:ring-2 focus:ring-sky-500 focus:outline-none"
                    />
                  </div>
                  <div className="w-full sm:w-32">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1 block">Rate ($/hr)</label>
                    <input 
                      type="number" 
                      min="0"
                      value={item.rate}
                      onChange={(e) => {
                        const newItems = [...laborItems];
                        newItems[index].rate = parseFloat(e.target.value) || 0;
                        setLaborItems(newItems);
                      }}
                      className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-medium focus:ring-2 focus:ring-sky-500 focus:outline-none"
                    />
                  </div>
                  <button onClick={() => removeLaborItem(item.id)} className="p-3 text-slate-400 hover:text-rose-500 hover:bg-rose-50 rounded-xl transition-colors shrink-0">
                    <Trash2 className="w-5 h-5" />
                  </button>
                </div>
              ))}
              {laborItems.length === 0 && (
                <div className="text-center py-6 text-slate-400 text-sm font-medium">No labor items added yet.</div>
              )}
            </div>
            <div className="bg-slate-50 p-4 border-t border-slate-100 flex justify-end">
              <div className="text-right">
                <span className="text-xs font-bold text-slate-500 uppercase mr-4">Labor Subtotal</span>
                <span className="text-lg font-black text-slate-900">{formatCurrency(totalLabor)}</span>
              </div>
            </div>
          </div>

          {/* Parts Estimate */}
          <div className="bg-white rounded-3xl shadow-xs border border-slate-200/80 overflow-hidden">
            <div className="p-6 border-b border-slate-100 bg-slate-50/50 flex justify-between items-center">
              <h2 className="text-lg font-black text-slate-900 flex items-center gap-2">
                <DollarSign className="w-5 h-5 text-orange-500" />
                Parts Required
              </h2>
              <button onClick={addPartItem} className="text-xs font-bold text-orange-600 hover:text-orange-700 bg-orange-50 px-3 py-1.5 rounded-lg flex items-center gap-1">
                <Plus className="w-3.5 h-3.5" /> Add Part
              </button>
            </div>
            <div className="p-6 space-y-4">
              {partItems.map((item, index) => (
                <div key={item.id} className="flex flex-col sm:flex-row gap-4 items-end">
                  <div className="flex-1 w-full">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1 block">Part Name / SKU</label>
                    <input 
                      type="text" 
                      value={item.description}
                      onChange={(e) => {
                        const newItems = [...partItems];
                        newItems[index].description = e.target.value;
                        setPartItems(newItems);
                      }}
                      className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-medium focus:ring-2 focus:ring-orange-500 focus:outline-none"
                      placeholder="e.g. SPK-NGK-SILZKR7B11"
                    />
                  </div>
                  <div className="w-full sm:w-24">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1 block">Qty</label>
                    <input 
                      type="number" 
                      min="1"
                      value={item.quantity}
                      onChange={(e) => {
                        const newItems = [...partItems];
                        newItems[index].quantity = parseInt(e.target.value) || 1;
                        setPartItems(newItems);
                      }}
                      className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-medium focus:ring-2 focus:ring-orange-500 focus:outline-none"
                    />
                  </div>
                  <div className="w-full sm:w-32">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1 block">Unit Price</label>
                    <input 
                      type="number" 
                      min="0"
                      value={item.price}
                      onChange={(e) => {
                        const newItems = [...partItems];
                        newItems[index].price = parseFloat(e.target.value) || 0;
                        setPartItems(newItems);
                      }}
                      className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-medium focus:ring-2 focus:ring-orange-500 focus:outline-none"
                    />
                  </div>
                  <button onClick={() => removePartItem(item.id)} className="p-3 text-slate-400 hover:text-rose-500 hover:bg-rose-50 rounded-xl transition-colors shrink-0">
                    <Trash2 className="w-5 h-5" />
                  </button>
                </div>
              ))}
              {partItems.length === 0 && (
                <div className="text-center py-6 text-slate-400 text-sm font-medium">No parts added yet.</div>
              )}
            </div>
            <div className="bg-slate-50 p-4 border-t border-slate-100 flex justify-end">
              <div className="text-right">
                <span className="text-xs font-bold text-slate-500 uppercase mr-4">Parts Subtotal</span>
                <span className="text-lg font-black text-slate-900">{formatCurrency(totalParts)}</span>
              </div>
            </div>
          </div>

          {/* Grand Total */}
          <div className="bg-gradient-to-br from-slate-900 to-slate-950 rounded-3xl p-6 text-white shadow-xl flex items-center justify-between border border-slate-800">
            <div>
              <p className="text-slate-400 font-bold uppercase tracking-wider text-xs mb-1">Estimated Grand Total</p>
              <p className="text-slate-500 text-xs">Excludes applicable taxes</p>
            </div>
            <div className="text-4xl font-black text-transparent bg-clip-text bg-gradient-to-r from-orange-400 to-amber-500">
              {formatCurrency(totalEstimate)}
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}
