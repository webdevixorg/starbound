'use client';

import React, { useState, useEffect } from 'react';
import { 
  BarChart, 
  TrendingUp, 
  Package, 
  Truck, 
  CheckCircle, 
  Clock, 
  XCircle,
  Users,
  Activity,
  Calendar
} from 'lucide-react';
import axiosInstance from '@/services/AxiosInstance';
import { toast, ToastContainer } from 'react-toastify';
import Skeleton from 'react-loading-skeleton';
import 'react-toastify/dist/ReactToastify.css';
import 'react-loading-skeleton/dist/skeleton.css';

export default function ReportingPage() {
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchStats();
  }, []);

  const fetchStats = async () => {
    try {
      const response = await axiosInstance.get('/staff/dispatch/ops-reporting/');
      setStats(response.data.stats);
    } catch (error) {
      console.error("Error fetching stats:", error);
      toast.error("Failed to load reporting data.");
    } finally {
      setLoading(false);
    }
  };

  const StatCard = ({ title, value, icon: Icon, colorClass, gradientClass, loading }: any) => (
    <div className={`relative overflow-hidden rounded-2xl border border-gray-100 bg-white p-6 shadow-sm transition-all hover:shadow-md ${gradientClass}`}>
      <div className="absolute -right-6 -top-6 h-24 w-24 rounded-full opacity-10 bg-current text-white" />
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-gray-500">{title}</p>
          {loading ? (
            <div className="mt-2"><Skeleton width={80} height={32} /></div>
          ) : (
            <h3 className="mt-1 text-3xl font-bold text-gray-900">{value}</h3>
          )}
        </div>
        <div className={`flex h-12 w-12 items-center justify-center rounded-xl ${colorClass}`}>
          <Icon className="h-6 w-6" />
        </div>
      </div>
    </div>
  );

  const calculatePercentage = (part: number, total: number) => {
    if (!total) return 0;
    return Math.round((part / total) * 100);
  };

  return (
    <div className="space-y-8 max-w-7xl mx-auto pb-10">
      <ToastContainer position="top-right" autoClose={3000} hideProgressBar theme="colored" />
      
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#e05c0b] to-orange-500 text-white shadow-lg shadow-orange-200">
            <BarChart className="h-7 w-7" />
          </div>
          <div>
            <h2 className="text-2xl font-bold text-gray-900">Operations Reporting</h2>
            <p className="text-gray-500 text-sm mt-1">Real-time metrics and performance overview</p>
          </div>
        </div>
        
        <div className="flex items-center gap-2 text-sm font-medium text-gray-600 bg-gray-50 px-4 py-2 rounded-lg border border-gray-100">
          <Activity className="w-4 h-4 text-emerald-500" />
          <span>Live Data</span>
        </div>
      </div>

      {/* Main Stats Grid */}
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard 
          title="Total Requests" 
          value={stats?.total_requests || 0} 
          icon={Package} 
          colorClass="bg-blue-50 text-blue-600"
          gradientClass="hover:border-blue-200"
          loading={loading}
        />
        <StatCard 
          title="In Transit" 
          value={stats?.in_transit_requests || 0} 
          icon={Truck} 
          colorClass="bg-purple-50 text-purple-600"
          gradientClass="hover:border-purple-200"
          loading={loading}
        />
        <StatCard 
          title="Delivered" 
          value={stats?.delivered_requests || 0} 
          icon={CheckCircle} 
          colorClass="bg-emerald-50 text-emerald-600"
          gradientClass="hover:border-emerald-200"
          loading={loading}
        />
        <StatCard 
          title="Pending / Unassigned" 
          value={stats?.pending_requests || 0} 
          icon={Clock} 
          colorClass="bg-orange-50 text-orange-600"
          gradientClass="hover:border-orange-200"
          loading={loading}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Weekly Performance */}
        <div className="lg:col-span-2 rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h3 className="text-lg font-bold text-gray-900">7-Day Performance</h3>
              <p className="text-sm text-gray-500">Activity over the last 7 days</p>
            </div>
            <div className="p-2 bg-gray-50 rounded-lg">
              <Calendar className="w-5 h-5 text-gray-500" />
            </div>
          </div>
          
          <div className="grid grid-cols-2 gap-4">
            <div className="rounded-xl bg-gray-50 p-5 border border-gray-100 flex flex-col justify-center items-center text-center">
              <div className="text-gray-500 text-sm font-medium mb-2">Requests Created</div>
              {loading ? (
                <Skeleton width={60} height={40} />
              ) : (
                <div className="text-4xl font-black text-gray-800">{stats?.recent_requests || 0}</div>
              )}
              <div className="mt-2 text-xs font-semibold text-emerald-600 bg-emerald-50 px-2 py-1 rounded-md flex items-center gap-1">
                <TrendingUp className="w-3 h-3" /> Past 7 days
              </div>
            </div>
            
            <div className="rounded-xl bg-gray-50 p-5 border border-gray-100 flex flex-col justify-center items-center text-center">
              <div className="text-gray-500 text-sm font-medium mb-2">Deliveries Completed</div>
              {loading ? (
                <Skeleton width={60} height={40} />
              ) : (
                <div className="text-4xl font-black text-[#e05c0b]">{stats?.recent_delivered || 0}</div>
              )}
              <div className="mt-2 text-xs font-semibold text-emerald-600 bg-emerald-50 px-2 py-1 rounded-md flex items-center gap-1">
                <TrendingUp className="w-3 h-3" /> Past 7 days
              </div>
            </div>
          </div>
        </div>

        {/* Breakdown & Other Stats */}
        <div className="flex flex-col gap-6">
          <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm flex-1">
            <h3 className="text-lg font-bold text-gray-900 mb-4">Delivery Status</h3>
            
            <div className="space-y-4">
              <div>
                <div className="flex justify-between text-sm mb-1">
                  <span className="font-medium text-gray-700">Delivered</span>
                  <span className="text-emerald-600 font-bold">{calculatePercentage(stats?.delivered_requests || 0, stats?.total_requests || 0)}%</span>
                </div>
                <div className="w-full bg-gray-100 rounded-full h-2.5">
                  <div className="bg-emerald-500 h-2.5 rounded-full" style={{ width: `${calculatePercentage(stats?.delivered_requests || 0, stats?.total_requests || 0)}%` }}></div>
                </div>
              </div>

              <div>
                <div className="flex justify-between text-sm mb-1">
                  <span className="font-medium text-gray-700">In Transit</span>
                  <span className="text-purple-600 font-bold">{calculatePercentage(stats?.in_transit_requests || 0, stats?.total_requests || 0)}%</span>
                </div>
                <div className="w-full bg-gray-100 rounded-full h-2.5">
                  <div className="bg-purple-500 h-2.5 rounded-full" style={{ width: `${calculatePercentage(stats?.in_transit_requests || 0, stats?.total_requests || 0)}%` }}></div>
                </div>
              </div>

              <div>
                <div className="flex justify-between text-sm mb-1">
                  <span className="font-medium text-gray-700">Pending</span>
                  <span className="text-orange-600 font-bold">{calculatePercentage(stats?.pending_requests || 0, stats?.total_requests || 0)}%</span>
                </div>
                <div className="w-full bg-gray-100 rounded-full h-2.5">
                  <div className="bg-orange-400 h-2.5 rounded-full" style={{ width: `${calculatePercentage(stats?.pending_requests || 0, stats?.total_requests || 0)}%` }}></div>
                </div>
              </div>
            </div>
          </div>
          
          <div className="grid grid-cols-2 gap-4">
            <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-gray-500 uppercase tracking-wider">Agents</p>
                {loading ? (
                  <Skeleton width={40} height={24} className="mt-1" />
                ) : (
                  <p className="text-2xl font-black text-gray-900 mt-1">{stats?.active_agents_count || 0}</p>
                )}
              </div>
              <div className="p-3 bg-blue-50 text-blue-600 rounded-xl">
                <Users className="w-5 h-5" />
              </div>
            </div>

            <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-gray-500 uppercase tracking-wider">Cancelled</p>
                {loading ? (
                  <Skeleton width={40} height={24} className="mt-1" />
                ) : (
                  <p className="text-2xl font-black text-gray-900 mt-1">{stats?.cancelled_requests || 0}</p>
                )}
              </div>
              <div className="p-3 bg-red-50 text-red-600 rounded-xl">
                <XCircle className="w-5 h-5" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
