'use client';

import React, { useState, useEffect } from 'react';
import { Truck, MapPin, PackageCheck, Box, Clock, ChevronRight, CheckCircle2 } from 'lucide-react';
import axiosInstance from '@/services/AxiosInstance';
import { toast, ToastContainer } from 'react-toastify';
import Skeleton from 'react-loading-skeleton';
import 'react-toastify/dist/ReactToastify.css';
import 'react-loading-skeleton/dist/skeleton.css';

export default function StaffDashboard() {
  return (
    <>
      <StaffDashboardContent />
      <ToastContainer position="top-right" autoClose={3000} hideProgressBar theme="colored" />
    </>
  );
}

function StaffDashboardContent() {
  const [runs, setRuns] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'available' | 'assigned'>('assigned');
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  useEffect(() => {
    fetchRuns();
  }, []);

  const fetchRuns = async () => {
    setLoading(true);
    try {
      const res = await axiosInstance.get('/staff/dispatch/queue/');
      setRuns(res.data);
    } catch (err) {
      console.error(err);
      toast.error("Failed to load delivery runs. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleAction = async (id: string, action: string) => {
    setActionLoading(id);
    try {
      await axiosInstance.patch(`/staff/dispatch/${id}/${action}/`);
      
      if (action === 'assign') {
        toast.success("Assignment taken successfully!");
        setActiveTab('assigned');
      } else if (action === 'pickup') {
        toast.info("Package picked up. Please proceed to dropoff.");
      } else if (action === 'deliver') {
        toast.success("Package delivered successfully!");
      }
      
      await fetchRuns();
    } catch (err: any) {
      console.error(err);
      toast.error(err.response?.data?.error || `Failed to perform ${action} action.`);
    } finally {
      setActionLoading(null);
    }
  };

  const availableRuns = runs.filter((run) => !run.assigned_staff);
  const assignedRuns = runs.filter((run) => run.assigned_staff);

  const displayedRuns = activeTab === 'available' ? availableRuns : assignedRuns;

  return (
    <div className="space-y-8 pb-10">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-gray-900 tracking-tight flex items-center gap-3">
            <div className="bg-orange-100 p-2 rounded-xl">
              <Truck className="w-8 h-8 text-[#e05c0b]" />
            </div>
            Delivery Agent Runs
          </h1>
          <p className="text-gray-500 mt-2 font-medium">Manage your pickups and deliveries in real-time.</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 p-1 bg-gray-100/80 rounded-2xl w-fit">
        <button
          onClick={() => setActiveTab('assigned')}
          className={`px-6 py-2.5 rounded-xl font-bold text-sm transition-all duration-200 ${
            activeTab === 'assigned'
              ? 'bg-white text-gray-900 shadow-sm ring-1 ring-gray-900/5'
              : 'text-gray-500 hover:text-gray-700 hover:bg-gray-200/50'
          }`}
        >
          My Runs
          {assignedRuns.length > 0 && (
            <span className={`ml-2 inline-flex items-center justify-center px-2 py-0.5 rounded-full text-xs ${activeTab === 'assigned' ? 'bg-orange-100 text-orange-700' : 'bg-gray-200 text-gray-600'}`}>
              {assignedRuns.length}
            </span>
          )}
        </button>
        <button
          onClick={() => setActiveTab('available')}
          className={`px-6 py-2.5 rounded-xl font-bold text-sm transition-all duration-200 ${
            activeTab === 'available'
              ? 'bg-white text-gray-900 shadow-sm ring-1 ring-gray-900/5'
              : 'text-gray-500 hover:text-gray-700 hover:bg-gray-200/50'
          }`}
        >
          Available to Claim
          {availableRuns.length > 0 && (
            <span className={`ml-2 inline-flex items-center justify-center px-2 py-0.5 rounded-full text-xs ${activeTab === 'available' ? 'bg-orange-100 text-orange-700' : 'bg-gray-200 text-gray-600'}`}>
              {availableRuns.length}
            </span>
          )}
        </button>
      </div>

      {/* List */}
      <div className="space-y-4">
        {loading ? (
          Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="bg-white rounded-3xl shadow-sm border border-gray-100 p-5 space-y-4">
              <Skeleton height={24} width="60%" className="rounded-lg mb-2" />
              <Skeleton height={20} width="40%" className="rounded-lg" />
              <Skeleton height={60} className="rounded-xl mt-4" />
              <Skeleton height={44} className="rounded-xl mt-4" />
            </div>
          ))
        ) : displayedRuns.length === 0 ? (
          <div className="bg-white border border-gray-100 rounded-3xl py-16 px-6 text-center shadow-sm flex flex-col items-center justify-center">
            <div className="bg-gray-50 p-4 rounded-full mb-4">
              <Box className="w-12 h-12 text-gray-400" />
            </div>
            <h3 className="text-xl font-bold text-gray-800 mb-2">No runs found</h3>
            <p className="text-gray-500 max-w-md mx-auto">
              {activeTab === 'available' 
                ? "There are currently no available runs in the queue. Check back later." 
                : "You don't have any assigned runs right now. Check the Available tab to claim one."}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 lg:gap-6">
            {displayedRuns.map((run: any) => (
              <div 
                key={run.id} 
                className="bg-white rounded-3xl shadow-[0_2px_10px_-4px_rgba(0,0,0,0.1)] border border-gray-100/50 p-6 flex flex-col hover:shadow-[0_8px_30px_-4px_rgba(0,0,0,0.1)] transition-all duration-300 relative overflow-hidden group"
              >
                {/* Status Indicator Bar */}
                <div className={`absolute top-0 left-0 w-1.5 h-full ${run.assigned_staff ? 'bg-[#e05c0b]' : 'bg-emerald-500'}`} />

                <div className="flex justify-between items-start mb-6">
                  <div>
                    <h3 className="font-bold text-gray-900 text-lg sm:text-xl line-clamp-1">{run.part_name}</h3>
                    <div className="flex items-center gap-2 mt-1 text-sm text-gray-500">
                      <span className="font-mono bg-gray-100 px-2 py-0.5 rounded-md">#{run.id.substring(0, 8).toUpperCase()}</span>
                      <span>•</span>
                      <span className="flex items-center gap-1 font-medium"><Box className="w-4 h-4"/> Qty: {run.quantity}</span>
                    </div>
                  </div>
                  {run.assigned_staff ? (
                    <span className="bg-orange-50 text-[#e05c0b] text-xs font-bold px-3 py-1.5 rounded-full border border-orange-100 whitespace-nowrap">
                      ASSIGNED
                    </span>
                  ) : (
                    <span className="bg-emerald-50 text-emerald-700 text-xs font-bold px-3 py-1.5 rounded-full border border-emerald-100 whitespace-nowrap">
                      AVAILABLE
                    </span>
                  )}
                </div>
                
                <div className="flex-1 flex flex-col gap-3 relative">
                  {/* Connect Line */}
                  <div className="absolute left-4 top-5 bottom-5 w-0.5 bg-gray-200 z-0"></div>

                  <div className="flex items-start gap-4 z-10">
                    <div className="bg-gray-900 rounded-full p-2 ring-4 ring-white">
                      <MapPin className="w-4 h-4 text-white" />
                    </div>
                    <div className="pt-1.5">
                      <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-0.5">Pickup From</p>
                      <p className="text-sm font-medium text-gray-900">Supplier Location</p>
                    </div>
                  </div>
                  
                  <div className="flex items-start gap-4 z-10 pt-2">
                    <div className="bg-[#e05c0b] rounded-full p-2 ring-4 ring-white">
                      <CheckCircle2 className="w-4 h-4 text-white" />
                    </div>
                    <div className="pt-1.5">
                      <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-0.5">Deliver To</p>
                      <p className="text-sm font-medium text-gray-900">{run.service_center?.center_name || 'Service Center'}</p>
                      {run.service_center?.address && (
                        <p className="text-xs text-gray-500 mt-0.5 line-clamp-1">{run.service_center.address}</p>
                      )}
                    </div>
                  </div>
                </div>

                <div className="mt-8 pt-4 border-t border-gray-100">
                  {!run.assigned_staff ? (
                    <button 
                      onClick={() => handleAction(run.id, 'assign')}
                      disabled={actionLoading === run.id}
                      className="w-full bg-[#e05c0b] hover:bg-[#c24e09] text-white py-3 rounded-2xl font-bold flex items-center justify-center gap-2 transition-colors disabled:opacity-70 disabled:cursor-not-allowed group/btn"
                    >
                      {actionLoading === run.id ? (
                        <Clock className="w-5 h-5 animate-spin" />
                      ) : (
                        <>Take Assignment <ChevronRight className="w-5 h-5 group-hover/btn:translate-x-1 transition-transform" /></>
                      )}
                    </button>
                  ) : run.status === 'assigned_to_staff' ? (
                    <button 
                      onClick={() => handleAction(run.id, 'pickup')}
                      disabled={actionLoading === run.id}
                      className="w-full bg-gray-900 hover:bg-black text-white py-3 rounded-2xl font-bold flex items-center justify-center gap-2 transition-colors disabled:opacity-70 disabled:cursor-not-allowed"
                    >
                      {actionLoading === run.id ? (
                        <Clock className="w-5 h-5 animate-spin" />
                      ) : (
                        <><PackageCheck className="w-5 h-5" /> Mark Picked Up</>
                      )}
                    </button>
                  ) : run.status === 'sourced' ? (
                    <button 
                      onClick={() => handleAction(run.id, 'deliver')}
                      disabled={actionLoading === run.id}
                      className="w-full bg-emerald-600 hover:bg-emerald-700 text-white py-3 rounded-2xl font-bold flex items-center justify-center gap-2 transition-colors disabled:opacity-70 disabled:cursor-not-allowed"
                    >
                      {actionLoading === run.id ? (
                        <Clock className="w-5 h-5 animate-spin" />
                      ) : (
                        <><CheckCircle2 className="w-5 h-5" /> Mark Delivered</>
                      )}
                    </button>
                  ) : run.status === 'delivered' ? (
                    <div className="w-full bg-gray-50 text-emerald-600 py-3 rounded-2xl font-bold flex items-center justify-center gap-2 border border-emerald-100">
                      <CheckCircle2 className="w-5 h-5" /> Completed
                    </div>
                  ) : (
                    <div className="w-full text-center text-sm font-bold text-gray-500 py-3 bg-gray-50 rounded-2xl border border-gray-100">
                      Processing...
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

