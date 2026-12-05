'use client';

import React, { useState } from 'react';
import { 
  TrendingUp, 
  Users, 
  DollarSign, 
  Package, 
  Wrench, 
  Truck,
  ArrowUpRight,
  ArrowDownRight,
  CalendarDays,
  Activity
} from 'lucide-react';

export default function ManagerAnalyticsDashboard() {
  const [timeRange, setTimeRange] = useState('7d');

  // Mock Data
  const metrics = {
    revenue: '$124,500',
    revenueGrowth: '+12.5%',
    jobsCompleted: 342,
    jobsGrowth: '+5.2%',
    activeUsers: 1250,
    userGrowth: '+18.1%',
    inventoryValue: '$45,200',
    inventoryChange: '-2.4%'
  };

  const recentActivity = [
    { id: 1, type: 'job', title: 'Major Service Completed', entity: 'Downtown Center', time: '10 mins ago', amount: '+$450' },
    { id: 2, type: 'inventory', title: 'Bulk Order Received', entity: 'AutoParts Wholesale', time: '1 hour ago', amount: '-$2,100' },
    { id: 3, type: 'delivery', title: 'Agent Delivery Fulfilled', entity: 'Route A', time: '2 hours ago', amount: null },
    { id: 4, type: 'job', title: 'Diagnostic Job Completed', entity: 'Northside Clinic', time: '3 hours ago', amount: '+$85' },
  ];

  return (
    <div className="space-y-8 pb-12">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight flex items-center gap-3">
            <div className="bg-indigo-100 p-2 rounded-xl">
              <Activity className="w-8 h-8 text-indigo-600" />
            </div>
            Operations Overview
          </h1>
          <p className="text-slate-500 mt-2 font-medium">High-level analytics across all service centers, suppliers, and logistics.</p>
        </div>

        <div className="flex bg-slate-100/80 p-1 rounded-xl">
          {['24h', '7d', '30d', '1y'].map(range => (
            <button
              key={range}
              onClick={() => setTimeRange(range)}
              className={`px-4 py-1.5 rounded-lg text-sm font-bold transition-all ${
                timeRange === range 
                  ? 'bg-white text-indigo-600 shadow-sm' 
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              {range}
            </button>
          ))}
        </div>
      </div>

      {/* KPI Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        
        {/* Revenue */}
        <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-200/80 hover:shadow-md transition-shadow relative overflow-hidden group">
          <div className="absolute top-0 right-0 p-6 opacity-10 group-hover:opacity-20 transition-opacity">
            <DollarSign className="w-16 h-16 text-emerald-500" />
          </div>
          <div className="flex items-center gap-3 mb-4 relative z-10">
            <div className="w-10 h-10 rounded-full bg-emerald-50 flex items-center justify-center">
              <DollarSign className="w-5 h-5 text-emerald-500" />
            </div>
            <h3 className="font-bold text-slate-500 text-sm">Total Revenue</h3>
          </div>
          <div className="relative z-10">
            <p className="text-3xl font-black text-slate-900 mb-2">{metrics.revenue}</p>
            <div className="flex items-center gap-1 text-emerald-600 text-sm font-bold bg-emerald-50 w-fit px-2 py-1 rounded-lg">
              <ArrowUpRight className="w-4 h-4" />
              <span>{metrics.revenueGrowth}</span>
              <span className="text-slate-400 font-medium ml-1">vs last period</span>
            </div>
          </div>
        </div>

        {/* Jobs Completed */}
        <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-200/80 hover:shadow-md transition-shadow relative overflow-hidden group">
          <div className="absolute top-0 right-0 p-6 opacity-10 group-hover:opacity-20 transition-opacity">
            <Wrench className="w-16 h-16 text-sky-500" />
          </div>
          <div className="flex items-center gap-3 mb-4 relative z-10">
            <div className="w-10 h-10 rounded-full bg-sky-50 flex items-center justify-center">
              <Wrench className="w-5 h-5 text-sky-500" />
            </div>
            <h3 className="font-bold text-slate-500 text-sm">Jobs Completed</h3>
          </div>
          <div className="relative z-10">
            <p className="text-3xl font-black text-slate-900 mb-2">{metrics.jobsCompleted}</p>
            <div className="flex items-center gap-1 text-sky-600 text-sm font-bold bg-sky-50 w-fit px-2 py-1 rounded-lg">
              <ArrowUpRight className="w-4 h-4" />
              <span>{metrics.jobsGrowth}</span>
              <span className="text-slate-400 font-medium ml-1">vs last period</span>
            </div>
          </div>
        </div>

        {/* Active Customers */}
        <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-200/80 hover:shadow-md transition-shadow relative overflow-hidden group">
          <div className="absolute top-0 right-0 p-6 opacity-10 group-hover:opacity-20 transition-opacity">
            <Users className="w-16 h-16 text-indigo-500" />
          </div>
          <div className="flex items-center gap-3 mb-4 relative z-10">
            <div className="w-10 h-10 rounded-full bg-indigo-50 flex items-center justify-center">
              <Users className="w-5 h-5 text-indigo-500" />
            </div>
            <h3 className="font-bold text-slate-500 text-sm">Active Customers</h3>
          </div>
          <div className="relative z-10">
            <p className="text-3xl font-black text-slate-900 mb-2">{metrics.activeUsers}</p>
            <div className="flex items-center gap-1 text-indigo-600 text-sm font-bold bg-indigo-50 w-fit px-2 py-1 rounded-lg">
              <ArrowUpRight className="w-4 h-4" />
              <span>{metrics.userGrowth}</span>
              <span className="text-slate-400 font-medium ml-1">vs last period</span>
            </div>
          </div>
        </div>

        {/* Inventory Value */}
        <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-200/80 hover:shadow-md transition-shadow relative overflow-hidden group">
          <div className="absolute top-0 right-0 p-6 opacity-10 group-hover:opacity-20 transition-opacity">
            <Package className="w-16 h-16 text-rose-500" />
          </div>
          <div className="flex items-center gap-3 mb-4 relative z-10">
            <div className="w-10 h-10 rounded-full bg-rose-50 flex items-center justify-center">
              <Package className="w-5 h-5 text-rose-500" />
            </div>
            <h3 className="font-bold text-slate-500 text-sm">Inventory Value</h3>
          </div>
          <div className="relative z-10">
            <p className="text-3xl font-black text-slate-900 mb-2">{metrics.inventoryValue}</p>
            <div className="flex items-center gap-1 text-rose-600 text-sm font-bold bg-rose-50 w-fit px-2 py-1 rounded-lg">
              <ArrowDownRight className="w-4 h-4" />
              <span>{metrics.inventoryChange}</span>
              <span className="text-slate-400 font-medium ml-1">vs last period</span>
            </div>
          </div>
        </div>
      </div>

      {/* Charts & Activity Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Performance Chart (CSS Mocked) */}
        <div className="lg:col-span-2 bg-white rounded-3xl shadow-sm border border-slate-200/80 p-6 sm:p-8 flex flex-col">
          <div className="flex justify-between items-center mb-8">
            <div>
              <h2 className="text-xl font-black text-slate-900">Revenue vs Fulfillment Cost</h2>
              <p className="text-slate-500 text-sm font-medium mt-1">Comparison over the selected period</p>
            </div>
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full bg-indigo-500"></div>
                <span className="text-xs font-bold text-slate-600">Revenue</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full bg-rose-400"></div>
                <span className="text-xs font-bold text-slate-600">Costs</span>
              </div>
            </div>
          </div>
          
          <div className="flex-1 flex items-end gap-2 sm:gap-6 min-h-[250px] relative">
            {/* Grid lines */}
            <div className="absolute inset-0 flex flex-col justify-between pointer-events-none pb-8">
              {[100, 75, 50, 25, 0].map(val => (
                <div key={val} className="w-full border-b border-slate-100/80 flex items-end justify-start">
                  <span className="text-[10px] text-slate-400 font-medium -translate-y-2">{val}k</span>
                </div>
              ))}
            </div>
            
            {/* Bars */}
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day, i) => {
              const revHeight = 40 + Math.random() * 50;
              const costHeight = 20 + Math.random() * 30;
              return (
                <div key={day} className="flex-1 flex flex-col justify-end items-center gap-2 relative z-10 h-full pb-8 group">
                  <div className="w-full flex justify-center gap-1 sm:gap-2 items-end h-[85%]">
                    <div className="w-1/2 max-w-[20px] bg-indigo-500 rounded-t-md transition-all duration-500 group-hover:opacity-80" style={{ height: `${revHeight}%` }}></div>
                    <div className="w-1/2 max-w-[20px] bg-rose-400 rounded-t-md transition-all duration-500 group-hover:opacity-80" style={{ height: `${costHeight}%` }}></div>
                  </div>
                  <span className="absolute bottom-0 text-[10px] sm:text-xs font-bold text-slate-500 uppercase">{day}</span>
                </div>
              )
            })}
          </div>
        </div>

        {/* Recent Activity */}
        <div className="bg-white rounded-3xl shadow-sm border border-slate-200/80 p-6 flex flex-col">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-lg font-black text-slate-900">Recent Activity</h2>
            <button className="text-indigo-600 text-xs font-bold hover:underline">View All</button>
          </div>
          
          <div className="flex-1 flex flex-col gap-4">
            {recentActivity.map(activity => (
              <div key={activity.id} className="flex gap-4 items-start group cursor-pointer p-2 -mx-2 rounded-xl hover:bg-slate-50 transition-colors">
                <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                  activity.type === 'job' ? 'bg-sky-100 text-sky-600' :
                  activity.type === 'inventory' ? 'bg-rose-100 text-rose-600' : 'bg-emerald-100 text-emerald-600'
                }`}>
                  {activity.type === 'job' ? <Wrench className="w-4 h-4" /> :
                   activity.type === 'inventory' ? <Package className="w-4 h-4" /> : <Truck className="w-4 h-4" />}
                </div>
                <div className="flex-1">
                  <div className="flex justify-between items-start">
                    <h4 className="font-bold text-slate-900 text-sm group-hover:text-indigo-600 transition-colors line-clamp-1">{activity.title}</h4>
                    {activity.amount && (
                      <span className={`text-xs font-black whitespace-nowrap ${activity.amount.startsWith('+') ? 'text-emerald-600' : 'text-rose-600'}`}>
                        {activity.amount}
                      </span>
                    )}
                  </div>
                  <p className="text-xs font-medium text-slate-500 mt-0.5">{activity.entity}</p>
                  <p className="text-[10px] font-bold text-slate-400 mt-1 uppercase tracking-wider flex items-center gap-1">
                    <CalendarDays className="w-3 h-3" /> {activity.time}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

      </div>

    </div>
  );
}
