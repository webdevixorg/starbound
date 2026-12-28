'use client';

import React, { useState } from 'react';
import RoleGuard from '@/components/RoleGuard';
import { 
  Menu, 
  X, 
  LogOut, 
  User, 
  ChevronRight,
  Sparkles,
  Truck,
  History,
  Briefcase,
  BarChart,
  Headset,
  Users,
  Package,
  Boxes,
  type LucideIcon
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';

type StaffNavItem = {
  id: string;
  label: string;
  icon: LucideIcon;
  href: string;
  exact?: boolean;
};

export default function StaffLayout({ children }: { children: React.ReactNode }) {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [staffFullName, setStaffFullName] = useState<string>('');
  const pathname = usePathname();
  const { user, signout, staffType, role } = useAuth();

  React.useEffect(() => {
    let active = true;
    import('@/services/AxiosInstance')
      .then(({ default: axiosInstance }) => axiosInstance.get('/staff/dispatch/profile/'))
      .then((res) => {
        if (!active) return;
        const name = (res.data?.full_name || '').trim();
        if (name) setStaffFullName(name);
      })
      .catch(() => {
        // Fallback cleanly to AuthContext user fields
      });
    return () => {
      active = false;
    };
  }, [user?.id]);

  const userWithFullName = user as (typeof user & { full_name?: string }) | null;
  const authFullName = [user?.first_name, user?.last_name]
    .map((part) => (part || '').trim())
    .filter(Boolean)
    .join(' ');
  const staffDisplayName =
    staffFullName ||
    (userWithFullName?.full_name || '').trim() ||
    authFullName ||
    (user?.username || '').trim() ||
    (user?.email ? user.email.split('@')[0] : '') ||
    'Staff Member';
  const staffInitials =
    staffDisplayName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() || '')
      .join('') || '';

  let navItems: StaffNavItem[] = [
    { id: 'profile', label: 'My Profile', icon: User, href: '/staff/profile', exact: true },
  ];

  if (staffType === 'delivery_agent' || !staffType) {
    navItems = [
      { id: 'deliveries', label: 'Deliveries', icon: Truck, href: '/portal/staff/agent', exact: true },
      { id: 'history', label: 'History', icon: History, href: '/portal/staff/history' },
      ...navItems
    ];
  } else if (staffType === 'operations_manager' || role === 'admin') {
    navItems = [
      { id: 'ops-hub', label: 'Operations Hub', icon: Boxes, href: '/portal/staff/ops', exact: true },
      { id: 'dispatch', label: 'Dispatch Control', icon: Briefcase, href: '/portal/staff/ops/dispatch' },
      { id: 'service-requests', label: 'Service Requests', icon: History, href: '/portal/staff/ops/service-requests' },
      { id: 'reporting', label: 'Reporting', icon: BarChart, href: '/portal/staff/ops/reporting' },
      ...navItems
    ];
  } else if (staffType === 'customer_support') {
    navItems = [
      { id: 'tickets', label: 'Support Tickets', icon: Headset, href: '/portal/staff/support', exact: true },
      { id: 'customers', label: 'Customers', icon: Users, href: '/portal/staff/support/customers' },
      ...navItems
    ];
  } else if (staffType === 'warehouse_staff') {
    navItems = [
      { id: 'inventory', label: 'Inventory', icon: Boxes, href: '/portal/staff/warehouse', exact: true },
      { id: 'shipments', label: 'Shipments', icon: Package, href: '/portal/staff/warehouse/shipments' },
      ...navItems
    ];
  } else if (staffType === 'admin_staff') {
    navItems = [
      { id: 'overview', label: 'Admin Overview', icon: Briefcase, href: '/portal/staff/admin', exact: true },
      ...navItems
    ];
  }

  const currentNav = navItems.find(i => i.exact ? pathname === i.href : pathname.startsWith(i.href));

  return (
    <RoleGuard allowedRoles={['staff']}>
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
            <div className="flex items-center gap-3 group">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-orange-600 via-orange-500 to-orange-400 flex items-center justify-center shadow-lg shadow-orange-500/25 group-hover:scale-105 transition-transform duration-300">
                <Sparkles className="w-5 h-5 text-white" />
              </div>
              <div>
                <span className="text-lg font-black tracking-wider text-white uppercase block leading-none">
                  LOGIVIS
                </span>
                <span className="text-[10px] font-bold tracking-widest text-orange-400 uppercase block mt-1">
                  STAFF PORTAL
                </span>
              </div>
            </div>
            <button 
              className="lg:hidden p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors"
              onClick={() => setIsSidebarOpen(false)}
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* User Profile Card in Sidebar */}
          <Link
            href="/staff/profile"
            onClick={() => setIsSidebarOpen(false)}
            className="p-4 mx-4 mt-4 rounded-xl bg-slate-900/90 border border-slate-800/90 hover:border-orange-500/40 flex items-center gap-3 transition-colors"
          >
            <div className="w-9 h-9 rounded-lg bg-orange-500/15 border border-orange-500/30 flex items-center justify-center text-orange-400 text-xs font-bold shrink-0">
              {staffInitials || <User className="w-4 h-4" />}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-slate-200 truncate">{staffDisplayName}</p>
              <span className="inline-block px-2 py-0.5 text-[10px] font-bold bg-orange-500/20 text-orange-400 rounded-full">
                {staffType ? staffType.replace(/_/g, ' ').replace(/\b\w/g, (l: string) => l.toUpperCase()) : 'Staff'}
              </span>
            </div>
          </Link>
          
          {/* Navigation Links */}
          <nav className="flex-1 px-4 py-6 space-y-1.5 overflow-y-auto">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = item.exact ? pathname === item.href : pathname.startsWith(item.href);
              return (
                <Link
                  href={item.href}
                  key={item.id}
                  onClick={() => setIsSidebarOpen(false)}
                  className={`w-full flex items-center justify-between px-4 py-3 rounded-xl transition-all duration-200 font-medium group text-sm ${
                    isActive 
                      ? 'bg-gradient-to-r from-orange-600 to-orange-500 text-white shadow-lg shadow-orange-500/20 font-semibold' 
                      : 'text-slate-400 hover:bg-slate-900 hover:text-slate-100'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Icon className={`w-5 h-5 transition-transform duration-200 ${isActive ? 'text-white' : 'text-slate-400 group-hover:text-orange-400 group-hover:scale-110'}`} />
                    <span>{item.label}</span>
                  </div>
                </Link>
              );
            })}
          </nav>

          {/* Sidebar Footer Actions */}
          <div className="p-4 border-t border-slate-800/80 space-y-2">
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
                  <span>Staff Portal</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                  <span className="text-[#C2002F] font-bold">{currentNav?.label || 'Dashboard'}</span>
                </div>
                <h1 className="text-xl lg:text-2xl font-black text-slate-900 tracking-tight mt-0.5">
                  {currentNav?.label || 'Staff Dashboard'}
                </h1>
              </div>
            </div>
            
            <div className="flex items-center gap-3">
              {staffType === 'delivery_agent' ? (
                <span className="hidden sm:inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-100 text-slate-700 text-xs font-bold border border-slate-200/80">
                  <Truck className="w-3.5 h-3.5 text-[#C2002F]" />
                  Delivery Portal
                </span>
              ) : (
                <span className="hidden sm:inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-orange-50 text-orange-700 text-xs font-bold border border-orange-200/60">
                  <span className="w-2 h-2 rounded-full bg-[#ff003eeb] animate-pulse" />
                  Staff Portal
                </span>
              )}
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
