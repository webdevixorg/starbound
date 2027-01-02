'use client';

import React, { useState, useEffect } from 'react';
import {
  Wrench,
  Car,
  CheckCircle2,
  ClipboardList,
  Clock,
  MessageSquare,
  ChevronRight,
  ShieldAlert,
} from 'lucide-react';
import axiosInstance from '@/services/AxiosInstance';
import { toast } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';

interface WorkstationJob {
  id: string;
  vehicle: string;
  license_plate: string;
  service_type: string;
  status: string;
  arrival_time: string;
  customer_concerns: string;
  required_parts: string[];
}

export default function MechanicWorkstationPage() {
  const [assignedJobs, setAssignedJobs] = useState<WorkstationJob[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeJob, setActiveJob] = useState<WorkstationJob | null>(null);
  const [mechanicNotes, setMechanicNotes] = useState('');
  const [isCompleting, setIsCompleting] = useState(false);

  const fetchJobs = async () => {
    try {
      setLoading(true);
      const res = await axiosInstance.get('/service-center/request/job-cards/');
      const raw = Array.isArray(res.data) ? res.data : res.data?.results || [];
      const active = raw
        .filter((j: any) => j.status !== 'completed' && j.status !== 'cancelled')
        .map((j: any): WorkstationJob => {
          const vehicleObj = j.vehicle_details || j.vehicle || {};
          const vehicleLabel =
            [vehicleObj.year, vehicleObj.make, vehicleObj.model].filter(Boolean).join(' ') ||
            j.vehicle_name ||
            'Assigned Vehicle';
          const plate = vehicleObj.license_plate || j.license_plate || 'N/A';
          const serviceNames = Array.isArray(j.services)
            ? j.services.map((s: any) => s.service_name || s.service?.service_type?.name).filter(Boolean)
            : [];
          const parts = Array.isArray(j.part_requests)
            ? j.part_requests.map((p: any) => `${p.part_name} (x${p.quantity || 1})`)
            : [];
          return {
            id: String(j.id),
            vehicle: vehicleLabel,
            license_plate: plate,
            service_type: serviceNames.join(', ') || `Status: ${j.status}`,
            status: j.status || 'in_progress',
            arrival_time: j.scheduled_for
              ? new Date(j.scheduled_for).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
              : j.created_at
                ? new Date(j.created_at).toLocaleDateString()
                : 'Active',
            customer_concerns:
              (Array.isArray(j.services) && j.services[0]?.mechanic_notes) ||
              'Inspect vehicle thoroughly and verify all requested service items.',
            required_parts: parts,
          };
        });
      setAssignedJobs(active);
    } catch (err) {
      console.error('Failed to load workstation jobs:', err);
      toast.error('Failed to load assigned workstation jobs.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchJobs();
  }, []);

  const handleCompleteJob = async () => {
    if (!activeJob) return;
    try {
      setIsCompleting(true);
      await axiosInstance.patch(`/service-center/request/job-cards/${activeJob.id}/`, {
        status: 'completed',
        mechanic_notes: mechanicNotes.trim(),
      });
      toast.success(`Job ${activeJob.id.slice(0, 8).toUpperCase()} marked as completed!`);
      setActiveJob(null);
      setMechanicNotes('');
      await fetchJobs();
    } catch (err: any) {
      console.error(err);
      toast.error(err.response?.data?.detail || 'Failed to mark job as completed.');
    } finally {
      setIsCompleting(false);
    }
  };

  return (
    <div className="space-y-6 pb-20">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight flex items-center gap-3">
            <div className="bg-indigo-100 p-2 rounded-xl">
              <Wrench className="w-8 h-8 text-indigo-600" />
            </div>
            Mechanic Workstation
          </h1>
          <p className="text-slate-500 mt-2 font-medium">
            View your assigned jobs, add notes, and log completions.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-4 space-y-4">
          <h2 className="text-lg font-black text-slate-900 flex items-center gap-2 mb-2">
            <ClipboardList className="w-5 h-5 text-indigo-500" />
            Assigned Queue
          </h2>

          {loading ? (
            <div className="p-8 text-center text-slate-400 animate-pulse border border-slate-200 rounded-2xl bg-white">
              Loading assigned jobs...
            </div>
          ) : (
            assignedJobs.map((job) => (
              <button
                key={job.id}
                onClick={() => setActiveJob(job)}
                className={`w-full text-left p-5 rounded-2xl border transition-all ${
                  activeJob?.id === job.id
                    ? 'border-indigo-500 bg-indigo-50 shadow-md ring-1 ring-indigo-500'
                    : 'border-slate-200/80 bg-white hover:border-indigo-300 hover:shadow-sm'
                }`}
              >
                <div className="flex justify-between items-start mb-3">
                  <span className="font-mono text-xs font-bold text-slate-500 bg-white border border-slate-200 px-2 py-0.5 rounded">
                    #{job.id.slice(0, 8).toUpperCase()}
                  </span>
                  <span className="flex items-center gap-1 text-[10px] font-black uppercase text-amber-600 bg-amber-100 px-2 py-0.5 rounded-full">
                    <Clock className="w-3 h-3" />
                    {job.arrival_time}
                  </span>
                </div>
                <h3 className="font-bold text-slate-900 text-lg flex items-center gap-2">
                  <Car className="w-4 h-4 text-slate-400" />
                  {job.vehicle}
                </h3>
                <p className="text-sm font-medium text-slate-500 mt-1">{job.service_type}</p>
              </button>
            ))
          )}

          {!loading && assignedJobs.length === 0 && (
            <div className="p-8 text-center border-2 border-dashed border-slate-200 rounded-2xl">
              <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto mb-3" />
              <p className="font-bold text-slate-900">All caught up!</p>
              <p className="text-sm text-slate-500">No pending jobs assigned.</p>
            </div>
          )}
        </div>

        <div className="lg:col-span-8">
          {activeJob ? (
            <div className="bg-white rounded-3xl shadow-xl border border-slate-200/80 overflow-hidden flex flex-col h-full min-h-[600px]">
              <div className="bg-slate-900 p-6 sm:p-8 text-white relative overflow-hidden shrink-0">
                <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-500 rounded-full blur-3xl opacity-20 -mr-20 -mt-20" />
                <div className="relative z-10 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                  <div>
                    <div className="flex items-center gap-3 mb-2">
                      <span className="bg-indigo-500/20 text-indigo-300 font-bold text-xs uppercase tracking-wider px-2 py-1 rounded border border-indigo-500/30">
                        {activeJob.status.replace('_', ' ')}
                      </span>
                      <span className="font-mono text-slate-300 text-sm">
                        #{activeJob.id.slice(0, 8).toUpperCase()}
                      </span>
                    </div>
                    <h2 className="text-3xl font-black">{activeJob.vehicle}</h2>
                    <p className="text-slate-400 font-medium mt-1 text-lg">{activeJob.service_type}</p>
                  </div>
                  <div className="text-left sm:text-right">
                    <p className="text-slate-400 text-xs font-bold uppercase tracking-wider mb-1">
                      License Plate
                    </p>
                    <p className="text-2xl font-mono font-bold bg-white/10 px-4 py-2 rounded-xl inline-block border border-white/20 shadow-inner">
                      {activeJob.license_plate}
                    </p>
                  </div>
                </div>
              </div>

              <div className="p-6 sm:p-8 flex-1 bg-slate-50 overflow-y-auto space-y-6">
                <div className="bg-rose-50 border border-rose-100 rounded-2xl p-5 flex gap-4">
                  <div className="w-10 h-10 bg-white rounded-full flex items-center justify-center shrink-0 shadow-sm border border-rose-100">
                    <ShieldAlert className="w-5 h-5 text-rose-500" />
                  </div>
                  <div>
                    <h4 className="font-bold text-rose-900 mb-1">Job Notes / Customer Concern</h4>
                    <p className="text-sm font-medium text-rose-700 leading-relaxed">
                      &ldquo;{activeJob.customer_concerns}&rdquo;
                    </p>
                  </div>
                </div>

                <div>
                  <h4 className="font-bold text-slate-900 mb-3 flex items-center gap-2">
                    <Wrench className="w-4 h-4 text-slate-400" />
                    Required Parts for Job
                  </h4>
                  {activeJob.required_parts.length > 0 ? (
                    <ul className="space-y-2">
                      {activeJob.required_parts.map((part, idx) => (
                        <li
                          key={idx}
                          className="flex items-center gap-3 bg-white p-3 rounded-xl border border-slate-200/80 shadow-xs"
                        >
                          <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                          <span className="text-sm font-bold text-slate-700">{part}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-slate-500 bg-white p-4 rounded-xl border border-slate-200/80">
                      No part requests linked to this job card yet.
                    </p>
                  )}
                </div>

                <div>
                  <h4 className="font-bold text-slate-900 mb-3 flex items-center gap-2">
                    <MessageSquare className="w-4 h-4 text-slate-400" />
                    Inspection &amp; Repair Notes
                  </h4>
                  <textarea
                    rows={6}
                    value={mechanicNotes}
                    onChange={(e) => setMechanicNotes(e.target.value)}
                    placeholder="Document your findings, work performed, and any recommendations for the customer..."
                    className="w-full p-4 bg-white border border-slate-200 rounded-2xl text-sm font-medium focus:ring-2 focus:ring-indigo-500 focus:outline-none resize-none shadow-inner"
                  />
                </div>
              </div>

              <div className="p-6 bg-white border-t border-slate-100 flex justify-end shrink-0">
                <button
                  onClick={handleCompleteJob}
                  disabled={isCompleting || !mechanicNotes.trim()}
                  className="w-full sm:w-auto px-8 py-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold text-sm transition-all flex items-center justify-center gap-2 shadow-lg shadow-indigo-500/25"
                >
                  {isCompleting ? 'Finalizing...' : 'Mark Job Completed'}
                  <ChevronRight className="w-5 h-5" />
                </button>
              </div>
            </div>
          ) : (
            <div className="bg-slate-50 rounded-3xl border-2 border-dashed border-slate-200 h-full min-h-[600px] flex flex-col items-center justify-center text-center p-8">
              <div className="w-20 h-20 bg-white rounded-full shadow-sm border border-slate-200 flex items-center justify-center mb-6">
                <Wrench className="w-10 h-10 text-slate-300" />
              </div>
              <h3 className="text-2xl font-black text-slate-800 mb-2">No Job Selected</h3>
              <p className="text-slate-500 font-medium max-w-sm">
                Select a vehicle from your assigned queue on the left to view details and begin work.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
