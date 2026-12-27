'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { ChevronDown, KeyRound, Search } from 'lucide-react';
import { fetchDemoUsers, DemoUser } from '@/services/api';

interface DevQuickLoginProps {
  onSelect: (user: DemoUser) => void;
  disabled?: boolean;
}

const ROLE_STYLES: Record<string, { label: string; badge: string; dot: string }> = {
  admin: { label: 'Admin', badge: 'bg-[#0B192C] text-white', dot: 'bg-[#0B192C]' },
  supplier: { label: 'Supplier', badge: 'bg-orange-50 text-orange-700 border border-orange-200/70', dot: 'bg-orange-500' },
  service_center: { label: 'Service Center', badge: 'bg-sky-50 text-sky-700 border border-sky-200/70', dot: 'bg-sky-500' },
  operations_manager: { label: 'Ops Manager', badge: 'bg-indigo-50 text-indigo-700 border border-indigo-200/70', dot: 'bg-indigo-500' },
  delivery_agent: { label: 'Delivery Agent', badge: 'bg-emerald-50 text-emerald-700 border border-emerald-200/70', dot: 'bg-emerald-500' },
  customer_support: { label: 'Support', badge: 'bg-slate-100 text-slate-700 border border-slate-200', dot: 'bg-slate-500' },
  warehouse_staff: { label: 'Warehouse', badge: 'bg-amber-50 text-amber-800 border border-amber-200/70', dot: 'bg-amber-500' },
  admin_staff: { label: 'Admin Staff', badge: 'bg-slate-100 text-slate-800 border border-slate-200', dot: 'bg-slate-600' },
  staff: { label: 'Staff', badge: 'bg-teal-50 text-teal-700 border border-teal-200/70', dot: 'bg-teal-500' },
  customer: { label: 'Customer', badge: 'bg-rose-50 text-[#C2002F] border border-rose-200/70', dot: 'bg-[#ff003eeb]' },
};

const ROLE_ORDER = Object.keys(ROLE_STYLES);

const roleKey = (u: DemoUser) =>
  (u.role === 'staff' ? u.staff_type || 'staff' : u.role).toLowerCase();

const styleFor = (key: string) =>
  ROLE_STYLES[key] ?? { label: key, badge: 'bg-slate-100 text-slate-700', dot: 'bg-slate-400' };

const IS_DEV_LOGIN_ENABLED =
  process.env.NODE_ENV !== 'production' ||
  process.env.NEXT_PUBLIC_ENABLE_DEV_LOGIN === 'true';

const DevQuickLogin: React.FC<DevQuickLoginProps> = ({ onSelect, disabled }) => {
  const [users, setUsers] = useState<DemoUser[] | null>(null);
  const [unavailable, setUnavailable] = useState(!IS_DEV_LOGIN_ENABLED);
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeRole, setActiveRole] = useState<string>('all');

  useEffect(() => {
    if (!IS_DEV_LOGIN_ENABLED) return;
    let cancelled = false;
    fetchDemoUsers()
      .then((data) => !cancelled && setUsers(data))
      .catch(() => !cancelled && setUnavailable(true));
    return () => {
      cancelled = true;
    };
  }, []);

  const roles = useMemo(() => {
    if (!users) return [];
    const present = new Set(users.map(roleKey));
    return [...ROLE_ORDER.filter((r) => present.has(r)), ...[...present].filter((r) => !ROLE_ORDER.includes(r))];
  }, [users]);

  const filtered = useMemo(() => {
    if (!users) return [];
    const q = query.trim().toLowerCase();
    return users
      .filter((u) => activeRole === 'all' || roleKey(u) === activeRole)
      .filter((u) => !q || u.username.toLowerCase().includes(q) || u.name.toLowerCase().includes(q))
      .sort((a, b) => ROLE_ORDER.indexOf(roleKey(a)) - ROLE_ORDER.indexOf(roleKey(b)) || a.username.localeCompare(b.username));
  }, [users, query, activeRole]);

  // Endpoint is DEBUG-only; keep hidden until demo users actually load to prevent layout shift in production.
  if (unavailable || !users || users.length === 0) return null;

  return (
    <section
      aria-labelledby="dev-quick-login-title"
      className="mt-5 rounded-2xl border border-slate-200/90 bg-white/85 backdrop-blur-sm shadow-[0_1px_2px_rgba(11,25,44,0.04)] overflow-hidden"
    >
      <button
        type="button"
        id="dev-quick-login-toggle"
        aria-expanded={isOpen}
        aria-controls="dev-quick-login-panel"
        onClick={() => setIsOpen((prev) => !prev)}
        className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left hover:bg-slate-50/80 transition-colors"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#0B192C]/5 text-[#0B192C]">
            <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h4 id="dev-quick-login-title" className="text-xs font-semibold text-[#0B1320] truncate">
              Developer Quick Access
            </h4>
            <p className="text-[11px] text-slate-500 truncate">
              One-click role login for local testing
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {users && (
            <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-medium text-slate-600">
              {users.length}
            </span>
          )}
          <ChevronDown
            className={`h-4 w-4 text-slate-400 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
            aria-hidden="true"
          />
        </div>
      </button>

      {isOpen && (
        <div id="dev-quick-login-panel" className="border-t border-slate-100 p-4 bg-slate-50/50">
          <div className="relative mb-3">
            <Search
              className="pointer-events-none h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              id="dev-quick-login-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search username or name…"
              aria-label="Search dev accounts"
              className="w-full text-xs text-[#0B1320] border border-slate-200 bg-white pl-8 pr-3 py-2 rounded-lg focus:outline-none focus:border-[#0B192C] focus:ring-2 focus:ring-[#0B192C]/10"
            />
          </div>

          <div className="flex flex-wrap gap-1.5 mb-3" role="tablist" aria-label="Filter by role">
            {['all', ...roles].map((r) => {
              const active = activeRole === r;
              return (
                <button
                  key={r}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveRole(r)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-all ${
                    active
                      ? 'bg-[#0B192C] text-white shadow-sm'
                      : 'bg-white text-slate-600 border border-slate-200 hover:border-slate-300 hover:text-[#0B1320]'
                  }`}
                >
                  {r === 'all' ? 'All' : styleFor(r).label}
                </button>
              );
            })}
          </div>

          <ul className="max-h-56 overflow-y-auto space-y-1.5 pr-0.5 scrollbar-thin">
            {!users &&
              Array.from({ length: 4 }).map((_, i) => (
                <li key={i} className="h-11 rounded-xl bg-slate-200/70 animate-pulse" aria-hidden="true" />
              ))}

            {users && filtered.length === 0 && (
              <li className="text-center text-xs text-slate-500 py-5">No accounts match your filter.</li>
            )}

            {filtered.map((u) => {
              const key = roleKey(u);
              const s = styleFor(key);
              return (
                <li key={u.username}>
                  <button
                    type="button"
                    id={`quick-login-${u.username}`}
                    disabled={disabled}
                    onClick={() => onSelect(u)}
                    aria-label={`Sign in as ${u.username} (${s.label})`}
                    className="group w-full flex items-center gap-3 rounded-xl bg-white border border-slate-200/80 px-3 py-2 text-left transition-all hover:border-slate-300 hover:shadow-sm disabled:opacity-50"
                  >
                    <span className={`h-2 w-2 shrink-0 rounded-full ${s.dot}`} aria-hidden="true" />
                    <span className="min-w-0 flex-1">
                      <span className="block text-xs font-semibold text-[#0B1320] truncate">{u.username}</span>
                      <span className="block text-[11px] text-slate-500 truncate">{u.name || '—'}</span>
                    </span>
                    <span className={`shrink-0 rounded-md px-2 py-0.5 text-[10px] font-semibold ${s.badge}`}>
                      {s.label}
                    </span>
                    <span className="shrink-0 text-[11px] font-semibold text-[#C2002F] opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity">
                      Enter →
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
};

export default DevQuickLogin;
