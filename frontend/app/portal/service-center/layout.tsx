'use client';

import React, { useState } from 'react';
import RoleGuard from '@/components/RoleGuard';
import { 
  Wrench, 
  ClipboardList, 
  PackageSearch, 
  Settings, 
  Menu, 
  X, 
  LogOut, 
  Store, 
  User, 
  ChevronRight,
  Receipt
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';

export default function ServiceCenterLayout({ children }: { children: React.ReactNode }) {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const pathname = usePathname();
  const { user, signout } = useAuth();

  const navItems = [
    { id: 'requisitions', label: 'Requisitions', icon: ClipboardList, href: '/portal/service-center', badge: 'Live' },
    { id: 'jobs', label: 'Workshop Jobs', icon: Wrench, href: '/portal/service-center/jobs' },
    { id: 'billing', label: 'Garage Billing', icon: Receipt, href: '/portal/service-center/billing' },
    { id: 'catalog', label: 'Parts Catalog', icon: PackageSearch, href: '/portal/service-center/catalog' },
    { id: 'settings', label: 'Center Settings', icon: Settings, href: '/portal/service-center/settings' },
  ];

  const currentNav = navItems.find(i => pathname === i.href || (i.href !== '/portal/service-center' && pathname.startsWith(i.href)));

  return (
    <RoleGuard allowedRoles={['service_center']}>
      <div className="flex h-screen bg-slate-50/70 overflow-hidden font-sans">
        
        {/* Mobile sidebar overlay */}
        {isSidebarOpen && (
          <div 
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm z-40 lg:hidden transition-opacity"
            onClick={() => setIsSidebarOpen(false)}
          />
        )}

        {/* Sidebar */}
        <aside className={`
          fixed lg:static inset-y-0 left-0 z-50 w-72 bg-slate-950 text-white transform transition-transform duration-300 ease-in-out
          ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
          flex flex-col border-r border-slate-800/80 shadow-2xl
        `}>
          {/* Logo & Brand Header */}
          <div className="p-6 border-b border-slate-800/80 flex items-center justify-between">
            <Link href="/portal/service-center" className="flex items-center gap-3 group">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-orange-600 via-amber-500 to-orange-400 flex items-center justify-center shadow-lg shadow-orange-500/25 group-hover:scale-105 transition-transform duration-300">
                <Wrench className="w-5 h-5 text-white" />
              </div>
              <div>
                <span className="text-lg font-black tracking-wider text-white uppercase block leading-none">
                  LOGIVIS
                </span>
                <span className="text-[10px] font-bold tracking-widest text-orange-400 uppercase block mt-1">
                  SERVICE CENTER PORTAL
                </span>
              </div>
            </Link>
            <button 
              className="lg:hidden p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors"
              onClick={() => setIsSidebarOpen(false)}
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* User Profile Card */}
          <div className="p-4 mx-4 mt-4 rounded-xl bg-slate-900/90 border border-slate-800/90 flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-orange-500/15 border border-orange-500/30 flex items-center justify-center text-orange-400 font-bold shrink-0">
              {user?.username?.[0]?.toUpperCase() || <User className="w-4 h-4" />}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-slate-200 truncate">{user?.username || 'Service Center'}</p>
              <span className="inline-block px-2 py-0.5 text-[10px] font-bold bg-orange-500/20 text-orange-400 rounded-full">
                Authorized Workshop
              </span>
            </div>
          </div>
          
          {/* Navigation Links */}
          <nav className="flex-1 px-4 py-6 space-y-1.5 overflow-y-auto">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href || (item.href !== '/portal/service-center' && pathname.startsWith(item.href));
              return (
                <Link
                  href={item.href}
                  key={item.id}
                  onClick={() => setIsSidebarOpen(false)}
                  className={`w-full flex items-center justify-between px-4 py-3 rounded-xl transition-all duration-200 font-medium group text-sm ${
                    isActive 
                      ? 'bg-gradient-to-r from-orange-500 to-amber-600 text-white shadow-lg shadow-orange-500/20 font-semibold' 
                      : 'text-slate-400 hover:bg-slate-900 hover:text-slate-100'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Icon className={`w-5 h-5 transition-transform duration-200 ${isActive ? 'text-white' : 'text-slate-400 group-hover:text-orange-400 group-hover:scale-110'}`} />
                    <span>{item.label}</span>
                  </div>
                  {item.badge && (
                    <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                      isActive ? 'bg-white/20 text-white' : 'bg-orange-500/20 text-orange-400'
                    }`}>
                      {item.badge}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>

          {/* Sidebar Footer Actions */}
          <div className="p-4 border-t border-slate-800/80 space-y-2">
            <Link
              href="/shop"
              className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-slate-400 hover:bg-slate-900 hover:text-slate-200 text-xs font-semibold transition-colors"
            >
              <Store className="w-4 h-4 text-slate-500" />
              <span>Back to Store Front</span>
            </Link>
            <button
              onClick={signout}
              className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-red-400 hover:bg-red-500/10 text-xs font-semibold transition-colors"
            >
              <LogOut className="w-4 h-4 text-red-400" />
              <span>Sign Out</span>
            </button>
          </div>
        </aside>

        {/* Main Content Area */}
        <div className="flex-1 flex flex-col h-screen overflow-hidden">
          {/* Header */}
          <header className="bg-white/80 backdrop-blur-md border-b border-slate-200/80 px-4 lg:px-8 py-4 flex items-center justify-between gap-4 sticky top-0 z-30 shadow-xs">
            <div className="flex items-center gap-3">
              <button 
                className="lg:hidden p-2 text-slate-600 hover:bg-slate-100 rounded-xl transition-colors"
                onClick={() => setIsSidebarOpen(true)}
                aria-label="Open Sidebar"
              >
                <Menu className="w-6 h-6" />
              </button>
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-400">
                  <span>Service Center Portal</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                  <span className="text-orange-600 font-bold">{currentNav?.label || 'Requisitions'}</span>
                </div>
                <h1 className="text-xl lg:text-2xl font-black text-slate-900 tracking-tight mt-0.5">
                  {currentNav?.label || 'Workshop Requisitions'}
                </h1>
              </div>
            </div>

            {/* Quick Status */}
            <div className="flex items-center gap-3">
              <span className="hidden sm:inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold border border-emerald-200/60">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                Workshop Online & Sourcing Active
              </span>
            </div>
          </header>

          {/* Page Body */}
          <main className="flex-1 overflow-y-auto p-4 lg:p-8">
            <div className="max-w-7xl mx-auto space-y-6">
              {children}
            </div>
          </main>
        </div>
      </div>
    </RoleGuard>
  );
}
