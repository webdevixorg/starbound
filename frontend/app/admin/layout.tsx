'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import { useRouter, usePathname } from 'next/navigation';
import AdminBreadcrumbs from '@/components/UI/AdminBreadcrumbs';

// Import MenuItem type
import type { MenuItem } from '@/lists/sidebarMenuItems';

interface AdminLayoutProps {
  children: React.ReactNode;
}

export default function AdminLayout({ children }: AdminLayoutProps) {
  const [hasMounted, setHasMounted] = useState(false);

  useEffect(() => {
    setHasMounted(true);
  }, []);

  // Don't render anything until mounted
  if (!hasMounted) {
    return null;
  }

  return <AdminLayoutClient>{children}</AdminLayoutClient>;
}

// Separate client component
const AdminLayoutClient: React.FC<AdminLayoutProps> = ({ children }) => {
  const { role, loading, isAuthenticated } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [error, setError] = useState<string | null>(null);
  const [sidebarMenuItems, setSidebarMenuItems] = useState<MenuItem[]>([]);

  // Import sidebar menu items dynamically with error handling
  useEffect(() => {
    import('@/lists/adminMenuItems')
      .then((module) => {
        setSidebarMenuItems(module.default || []);
        setError(null); // Clear any previous errors
      })
      .catch((err) => {
        console.error('Failed to load admin menu items:', err);
        setError('Failed to load navigation menu. Please refresh the page.');
      });
  }, []);

  // Check authentication status with error handling
  useEffect(() => {
    if (pathname === '/admin/signin') return;

    try {
      if (!loading) {
        if (!isAuthenticated) {
          router.push('/admin/signin');
        } else if (role !== 'admin' && role !== 'staff') {
          router.push('/profile/dashboard');
        }
      }
    } catch (err) {
      console.error('Navigation error:', err);
      setError('Navigation error occurred. Please try again.');
    }
  }, [loading, isAuthenticated, role, router, pathname]);

  // Filter sidebar items based on user role and ensure valid hrefs
  const filteredMenuItems = React.useMemo(() => {
    try {
      return sidebarMenuItems
        .filter((item) => {
          if (
            (Array.isArray(item.type) && item.type.includes('all')) ||
            (!Array.isArray(item.type) && item.type === 'all')
          ) {
            return true;
          }
          return Array.isArray(item.type)
            ? role !== null && item.type.includes(role)
            : item.type === role;
        })
        .filter((item) => {
          // Filter out items with invalid hrefs
          const href = item.href || item.href;
          return href && typeof href === 'string' && href.length > 0;
        })
        .map((item) => ({
          ...item,
          // Normalize href property
          href: item.href || item.href || '#',
        }));
    } catch (err) {
      console.error('Error filtering menu items:', err);
      setError('Error loading menu items. Some features may not be available.');
      return [];
    }
  }, [role, sidebarMenuItems]);

  // Bypass layout for the signin page
  if (pathname === '/admin/signin') {
    return children;
  }

  // Show loading while authentication is being checked
  if (loading || sidebarMenuItems.length === 0) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center relative overflow-hidden">
        {/* Elegant glowing background elements */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-[#e05c0b]/5 blur-[100px] rounded-full opacity-60 animate-pulse"></div>
        <div className="text-center relative z-10 p-8 rounded-3xl bg-white/60 backdrop-blur-2xl border border-white shadow-[0_8px_30px_rgb(0,0,0,0.04)]">
          <div className="relative w-16 h-16 mx-auto mb-6">
            <div className="absolute inset-0 rounded-full border-2 border-slate-200/80"></div>
            <div className="absolute inset-0 rounded-full border-t-2 border-r-2 border-[#e05c0b] animate-spin shadow-[0_0_10px_rgba(224,92,11,0.2)]"></div>
            <div className="absolute inset-2 rounded-full border-b-2 border-l-2 border-[#e05c0b]/40 animate-spin animate-reverse" style={{ animationDirection: 'reverse' }}></div>
          </div>
          <p className="text-gray-800 font-semibold tracking-widest uppercase text-sm">Initializing System...</p>
        </div>
      </div>
    );
  }

  // Redirect if not authenticated or not admin
  if (!isAuthenticated || (role !== 'admin' && role !== 'staff')) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center relative overflow-hidden">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-red-500/5 blur-[100px] rounded-full opacity-70"></div>
        <div className="text-center relative z-10 max-w-md w-full mx-4 p-8 sm:p-12 rounded-[2rem] bg-white/70 backdrop-blur-2xl border border-white shadow-[0_8px_40px_rgb(0,0,0,0.06)]">
          <div className="w-20 h-20 rounded-2xl bg-red-50 flex items-center justify-center mx-auto mb-6 border border-red-100 shadow-[0_4px_15px_rgba(239,68,68,0.1)]">
            <svg className="w-10 h-10 text-red-500 drop-shadow-[0_2px_4px_rgba(239,68,68,0.3)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
            </svg>
          </div>
          <h2 className="text-2xl font-bold text-gray-900 mb-3 tracking-wide">Access Restricted</h2>
          <p className="text-gray-500 mb-8 leading-relaxed">
            You do not have the required permissions to access the secure administrative dashboard.
          </p>
          <Link
            href={!isAuthenticated ? "/admin/signin" : "/profile/dashboard"}
            className="block w-full px-6 py-3.5 bg-gray-900 hover:bg-[#e05c0b] text-white font-semibold rounded-xl border border-transparent transition-all duration-300 shadow-[0_4px_15px_rgba(0,0,0,0.1)] hover:shadow-[0_8px_20px_rgba(224,92,11,0.2)] hover:-translate-y-0.5"
          >
            {!isAuthenticated ? "Authenticate Sequence" : "Return to Profile"}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 selection:bg-[#e05c0b]/20 selection:text-[#e05c0b] font-sans text-gray-900 relative overflow-hidden">
      {/* Elegant Background Elements */}
      <div className="fixed top-[-20%] right-[-10%] w-[800px] h-[800px] bg-[#e05c0b]/5 blur-[150px] rounded-full pointer-events-none"></div>
      <div className="fixed bottom-[-20%] left-[-10%] w-[600px] h-[600px] bg-blue-500/5 blur-[150px] rounded-full pointer-events-none"></div>
      
      {/* Error Banner */}
      {error && (
        <div className="fixed top-6 left-1/2 -translate-x-1/2 z-[100] w-full max-w-2xl px-4 transition-all duration-500 translate-y-0 opacity-100">
          <div className="bg-white/90 backdrop-blur-xl border border-red-100 rounded-2xl p-4 shadow-[0_10px_40px_-10px_rgba(239,68,68,0.15)]">
            <div className="flex items-center">
              <div className="flex-shrink-0 bg-red-50 p-2 rounded-full border border-red-100">
                <svg className="h-5 w-5 text-red-500" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                </svg>
              </div>
              <div className="ml-4 flex-1">
                <p className="text-sm font-medium text-gray-800">{error}</p>
              </div>
              <div className="ml-auto pl-3">
                <button onClick={() => { setError(null); window.location.reload(); }} className="px-3 py-1.5 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 rounded-lg border border-red-200 transition-all duration-300">
                  SYSTEM REFRESH
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Lazy load components */}
      <LazyDashboardHeader onError={setError} />
      <div className="profile-content relative">
        <div className="flex min-h-[calc(100vh-64px)]">
          {/* Sidebar */}
          <div className="hidden lg:block w-64 bg-transparent shrink-0">
            <LazySidebar
              filteredMenuItems={filteredMenuItems}
              onError={setError}
            />
          </div>

          {/* Main content */}
          <div className="flex-1 flex flex-col min-w-0">
            <main className="flex-1 p-4 sm:p-6 lg:p-8 overflow-x-hidden">
              <div className="max-w-7xl mx-auto">
                <AdminBreadcrumbs />
                <div className="w-full">
                  {children}
                </div>
              </div>
            </main>
          </div>
        </div>
      </div>
      <LazyFooter onError={setError} />
      <MobileMenu filteredMenuItems={filteredMenuItems} />
    </div>
  );
};

// Lazy load header with error handling
const LazyDashboardHeader = ({
  onError,
}: {
  onError: (error: string) => void;
}) => {
  const [Component, setComponent] = useState<React.ComponentType | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    import('@/components/PageComponents/Header/DashboardHeader')
      .then((mod) => {
        setComponent(() => mod.default);
        setLoading(false);
      })
      .catch((err) => {
        console.error('Failed to load dashboard header:', err);
        onError('Failed to load header component.');
        setLoading(false);
      });
  }, [onError]);

  if (loading) {
    return (
      <div className="h-16 bg-white border-b border-gray-200 animate-pulse"></div>
    );
  }

  if (!Component) {
    return (
      <div className="h-16 bg-red-50 border-b border-red-200 flex items-center px-4">
        <p className="text-red-600 text-sm">Failed to load header</p>
      </div>
    );
  }

  return <Component />;
};

// Lazy load sidebar with error handling
const LazySidebar = ({
  filteredMenuItems,
  onError,
}: {
  filteredMenuItems: MenuItem[];
  onError: (error: string) => void;
}) => {
  const [Sidebar, setSidebar] = useState<React.ComponentType<{
    children: React.ReactNode;
  }> | null>(null);
  const [SidebarItem, setSidebarItem] = useState<React.ComponentType<{
    icon: React.ReactNode;
    text: string;
    href: string;
    alert?: boolean;
    subLinks?: { href: string; label: string }[];
  }> | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      import(
        '@/components/PageComponents/Sidebar/ProfileSidebar/ProfileSidebar'
      ),
      import('@/components/PageComponents/Sidebar/ProfileSidebar/SidebarItem'),
    ])
      .then(([sidebarMod, itemMod]) => {
        setSidebar(() => sidebarMod.default);
        setSidebarItem(() => itemMod.SidebarItem);
        setLoading(false);
      })
      .catch((err) => {
        console.error('Failed to load sidebar components:', err);
        onError('Failed to load navigation sidebar.');
        setLoading(false);
      });
  }, [onError]);

  if (loading) {
    return (
      <div className="p-4 space-y-4">
        {[...Array(6)].map((_, i) => (
          <div key={i} className="h-10 bg-gray-200 rounded animate-pulse"></div>
        ))}
      </div>
    );
  }

  if (!Sidebar || !SidebarItem) {
    return (
      <div className="p-4 text-center">
        <p className="text-red-600 text-sm">Failed to load sidebar</p>
      </div>
    );
  }

  return (
    <Sidebar>
      {filteredMenuItems.map((item, index) => (
        <SidebarItem
          key={`${item.href}-${index}`}
          icon={item.icon}
          text={item.text}
          href={item.href}
          alert={item.alert}
          subLinks={item.subLinks}
        />
      ))}
    </Sidebar>
  );
};

// Lazy load footer with error handling
const LazyFooter = ({ onError }: { onError: (error: string) => void }) => {
  const [Component, setComponent] = useState<React.ComponentType | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    import('@/components/PageComponents/Footer')
      .then((mod) => {
        setComponent(() => mod.default);
        setLoading(false);
      })
      .catch((err) => {
        console.error('Failed to load footer:', err);
        onError('Failed to load footer component.');
        setLoading(false);
      });
  }, [onError]);

  if (loading) {
    return <div className="h-20 bg-gray-800 animate-pulse"></div>;
  }

  if (!Component) {
    return (
      <div className="h-20 bg-red-50 flex items-center justify-center">
        <p className="text-red-600 text-sm">Failed to load footer</p>
      </div>
    );
  }

  return <Component />;
};

// Mobile menu component (unchanged)
const MobileMenu: React.FC<{ filteredMenuItems: MenuItem[] }> = ({
  filteredMenuItems,
}) => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      {/* Mobile toggle button */}
      <div className="lg:hidden fixed bottom-6 right-6 z-50">
        <button
          className="bg-[#e05c0b] text-white p-4 rounded-full shadow-[0_8px_20px_rgba(224,92,11,0.3)] hover:shadow-[0_12px_25px_rgba(224,92,11,0.4)] hover:bg-[#f26a19] hover:-translate-y-1 transition-all duration-300"
          onClick={() => setIsOpen(!isOpen)}
          aria-label="Toggle mobile menu"
        >
          <svg
            className="w-6 h-6"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d={isOpen ? 'M6 18L18 6M6 6l12 12' : 'M4 6h16M4 12h16M4 18h16'}
            />
          </svg>
        </button>
      </div>

      {/* Mobile overlay */}
      {isOpen && (
        <div className="lg:hidden fixed inset-0 z-40">
          <div
            className="fixed inset-0 bg-slate-900/20 backdrop-blur-sm transition-opacity"
            onClick={() => setIsOpen(false)}
          />
          <div className="fixed left-0 top-0 h-full w-72 bg-white/90 backdrop-blur-2xl border-r border-white shadow-[10px_0_40px_rgba(0,0,0,0.05)]">
            <div className="p-6">
              <div className="flex items-center justify-between mb-8">
                <h2 className="text-xl font-bold tracking-widest text-gray-900">SYSTEM MENU</h2>
                <button
                  onClick={() => setIsOpen(false)}
                  className="text-gray-400 hover:text-gray-900 hover:rotate-90 transition-all duration-300 bg-gray-50 p-2 rounded-full hover:bg-gray-100 border border-gray-100"
                >
                  <svg
                    className="w-5 h-5"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M6 18L18 6M6 6l12 12"
                    />
                  </svg>
                </button>
              </div>
              <div className="space-y-2">
                {filteredMenuItems.map((item, index) => (
                  <Link
                    key={`mobile-${item.href}-${index}`}
                    href={item.href}
                    className="block px-4 py-3 text-gray-600 hover:text-gray-900 hover:bg-gray-50/80 rounded-xl border border-transparent hover:border-gray-100 transition-all duration-300 group"
                    onClick={() => setIsOpen(false)}
                  >
                    <div className="flex items-center space-x-3">
                      {item.icon && (
                        <span className="text-lg opacity-70 group-hover:opacity-100 group-hover:text-[#e05c0b] transition-colors">{item.icon}</span>
                      )}
                      <span className="font-medium">{item.text}</span>
                      {item.alert && (
                        <span className="bg-[#e05c0b]/10 text-[#e05c0b] border border-[#e05c0b]/20 text-xs px-2.5 py-0.5 rounded-full ml-auto font-semibold">
                          {item.alert}
                        </span>
                      )}
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
