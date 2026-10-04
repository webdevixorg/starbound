'use client';

import React from 'react';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import { BarChart, Truck, ChevronRight, Activity, MapPin, Users } from 'lucide-react';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';

export default function OpsDashboardPage() {
  const { user } = useAuth();

  const opsModules = [
    {
      title: 'Reporting & Analytics',
      description: 'View real-time metrics, live data, and 7-day performance overview.',
      icon: <BarChart className="w-8 h-8 text-white" />,
      href: '/portal/staff/ops/reporting',
      color: 'bg-gradient-to-br from-[#e05c0b] to-orange-500',
      shadow: 'shadow-orange-200',
      stats: [
        { label: 'Live Metrics', icon: <Activity className="w-4 h-4 text-emerald-500" /> },
        { label: 'Performance Trends', icon: <ChevronRight className="w-4 h-4 text-gray-400" /> }
      ]
    },
    {
      title: 'Dispatch Control',
      description: 'Assign delivery agents, manage third-party logistics, and update requests.',
      icon: <Truck className="w-8 h-8 text-white" />,
      href: '/portal/staff/ops/dispatch',
      color: 'bg-gradient-to-br from-indigo-500 to-indigo-600',
      shadow: 'shadow-indigo-200',
      stats: [
        { label: 'Agent Assignment', icon: <Users className="w-4 h-4 text-indigo-500" /> },
        { label: 'Tracking & Routing', icon: <MapPin className="w-4 h-4 text-indigo-500" /> }
      ]
    }
  ];

  return (
    <div className="space-y-8 max-w-7xl mx-auto pb-10 px-4 sm:px-6 lg:px-8">
      <ToastContainer position="top-right" autoClose={3000} hideProgressBar theme="colored" />
      
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 md:p-8 rounded-2xl shadow-sm border border-gray-100">
        <div>
          <h2 className="text-3xl font-extrabold text-gray-900 tracking-tight">Operations Hub</h2>
          <p className="text-gray-500 text-base mt-2 font-medium">Welcome back, {user?.first_name || 'Manager'}. Select a module to manage your network.</p>
        </div>
      </div>

      {/* Modules Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {opsModules.map((module, idx) => (
          <Link href={module.href} key={idx} className="block group">
            <div className="bg-white rounded-2xl p-6 md:p-8 shadow-sm border border-gray-100 hover:shadow-lg transition-all duration-300 hover:-translate-y-1 h-full flex flex-col justify-between">
              <div>
                <div className={`flex items-center justify-center w-16 h-16 rounded-2xl ${module.color} shadow-lg ${module.shadow} mb-6 transition-transform duration-300 group-hover:scale-110`}>
                  {module.icon}
                </div>
                <h3 className="text-2xl font-bold text-gray-900 mb-2 group-hover:text-[#e05c0b] transition-colors">{module.title}</h3>
                <p className="text-gray-500 font-medium leading-relaxed mb-6">{module.description}</p>
              </div>
              
              <div className="pt-6 border-t border-gray-100 mt-auto">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    {module.stats.map((stat, sIdx) => (
                      <div key={sIdx} className="flex items-center gap-1.5 text-sm font-semibold text-gray-600 bg-gray-50 px-3 py-1.5 rounded-lg">
                        {stat.icon}
                        {stat.label}
                      </div>
                    ))}
                  </div>
                  <div className="w-10 h-10 rounded-full bg-gray-50 flex items-center justify-center group-hover:bg-orange-50 transition-colors">
                    <ChevronRight className="w-5 h-5 text-gray-400 group-hover:text-[#e05c0b]" />
                  </div>
                </div>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
