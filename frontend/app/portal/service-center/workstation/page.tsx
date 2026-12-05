'use client';

import React, { useState } from 'react';
import { 
  Wrench, 
  Car, 
  CheckCircle2, 
  ClipboardList, 
  AlertTriangle, 
  Clock, 
  MessageSquare,
  ChevronRight,
  ShieldAlert
} from 'lucide-react';
import { toast, ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';

export default function MechanicWorkstationPage() {
  const [activeJob, setActiveJob] = useState<any>(null);
  const [mechanicNotes, setMechanicNotes] = useState('');
  const [isCompleting, setIsCompleting] = useState(false);

  // Mocked assigned jobs for the logged-in technician
  const assignedJobs = [
    {
      id: 'JOB-2024-001',
      vehicle: 'Honda Civic',
      license_plate: 'CAS-9842',
      service_type: 'Full Service & Oil Change',
      status: 'In Progress',
      arrival_time: '08:30 AM',
      customer_concerns: 'Slight squeaking noise from front right wheel when braking.',
      required_parts: ['Oil Filter Cartridge', 'Synthetic Oil 5W-30 (4L)']
    },
    {
      id: 'JOB-2024-005',
      vehicle: 'Toyota Corolla',
      license_plate: 'WP-8234',
      service_type: 'Brake Pad Replacement',
      status: 'In Progress',
      arrival_time: '11:15 AM',
      customer_concerns: 'Brake pedal feels spongy.',
      required_parts: ['Front Brake Pads (OEM)', 'Brake Fluid DOT 4']
    }
  ];

  const handleCompleteJob = () => {
    setIsCompleting(true);
    setTimeout(() => {
      toast.success(`Job ${activeJob.id} marked as completed!`);
      setActiveJob(null);
      setMechanicNotes('');
      setIsCompleting(false);
    }, 800);
  };

  return (
    <div className="space-y-6 pb-20">
      <ToastContainer position="top-right" autoClose={3000} hideProgressBar theme="colored" />
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight flex items-center gap-3">
            <div className="bg-indigo-100 p-2 rounded-xl">
              <Wrench className="w-8 h-8 text-indigo-600" />
            </div>
            Mechanic Workstation
          </h1>
          <p className="text-slate-500 mt-2 font-medium">View your assigned jobs, add notes, and log completions.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Left Side: Job Queue */}
        <div className="lg:col-span-4 space-y-4">
          <h2 className="text-lg font-black text-slate-900 flex items-center gap-2 mb-2">
            <ClipboardList className="w-5 h-5 text-indigo-500" />
            Assigned Queue
          </h2>
          
          {assignedJobs.map(job => (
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
                  {job.id}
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
          ))}
          
          {assignedJobs.length === 0 && (
            <div className="p-8 text-center border-2 border-dashed border-slate-200 rounded-2xl">
              <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto mb-3" />
              <p className="font-bold text-slate-900">All caught up!</p>
              <p className="text-sm text-slate-500">No pending jobs assigned.</p>
            </div>
          )}
        </div>

        {/* Right Side: Active Job Workspace */}
        <div className="lg:col-span-8">
          {activeJob ? (
            <div className="bg-white rounded-3xl shadow-xl border border-slate-200/80 overflow-hidden flex flex-col h-full min-h-[600px]">
              
              {/* Workspace Header */}
              <div className="bg-slate-900 p-6 sm:p-8 text-white relative overflow-hidden shrink-0">
                <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-500 rounded-full blur-3xl opacity-20 -mr-20 -mt-20"></div>
                <div className="relative z-10 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                  <div>
                    <div className="flex items-center gap-3 mb-2">
                      <span className="bg-indigo-500/20 text-indigo-300 font-bold text-xs uppercase tracking-wider px-2 py-1 rounded border border-indigo-500/30">
                        Active Job
                      </span>
                      <span className="font-mono text-slate-300 text-sm">#{activeJob.id}</span>
                    </div>
                    <h2 className="text-3xl font-black">{activeJob.vehicle}</h2>
                    <p className="text-slate-400 font-medium mt-1 text-lg">{activeJob.service_type}</p>
                  </div>
                  <div className="text-left sm:text-right">
                    <p className="text-slate-400 text-xs font-bold uppercase tracking-wider mb-1">License Plate</p>
                    <p className="text-2xl font-mono font-bold bg-white/10 px-4 py-2 rounded-xl inline-block border border-white/20 shadow-inner">
                      {activeJob.license_plate}
                    </p>
                  </div>
                </div>
              </div>

              {/* Workspace Content */}
              <div className="p-6 sm:p-8 flex-1 bg-slate-50 overflow-y-auto space-y-6">
                
                {/* Customer Concerns */}
                <div className="bg-rose-50 border border-rose-100 rounded-2xl p-5 flex gap-4">
                  <div className="w-10 h-10 bg-white rounded-full flex items-center justify-center shrink-0 shadow-sm border border-rose-100">
                    <ShieldAlert className="w-5 h-5 text-rose-500" />
                  </div>
                  <div>
                    <h4 className="font-bold text-rose-900 mb-1">Customer Concern</h4>
                    <p className="text-sm font-medium text-rose-700 leading-relaxed">
                      "{activeJob.customer_concerns}"
                    </p>
                  </div>
                </div>

                {/* Required Parts List */}
                <div>
                  <h4 className="font-bold text-slate-900 mb-3 flex items-center gap-2">
                    <Wrench className="w-4 h-4 text-slate-400" />
                    Required Parts for Job
                  </h4>
                  <ul className="space-y-2">
                    {activeJob.required_parts.map((part: string, idx: number) => (
                      <li key={idx} className="flex items-center gap-3 bg-white p-3 rounded-xl border border-slate-200/80 shadow-xs">
                        <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                        <span className="text-sm font-bold text-slate-700">{part}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Mechanic Notes Input */}
                <div>
                  <h4 className="font-bold text-slate-900 mb-3 flex items-center gap-2">
                    <MessageSquare className="w-4 h-4 text-slate-400" />
                    Inspection & Repair Notes
                  </h4>
                  <textarea
                    rows={6}
                    value={mechanicNotes}
                    onChange={(e) => setMechanicNotes(e.target.value)}
                    placeholder="Document your findings, work performed, and any recommendations for the customer..."
                    className="w-full p-4 bg-white border border-slate-200 rounded-2xl text-sm font-medium focus:ring-2 focus:ring-indigo-500 focus:outline-none resize-none shadow-inner"
                  ></textarea>
                </div>
              </div>

              {/* Workspace Footer Action */}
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
