'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { fetchDemoUsers, DemoUser } from '@/services/api';

interface DevQuickLoginProps {
  onSelect: (user: DemoUser) => void;
  disabled?: boolean;
}

const ROLE_STYLES: Record<string, { label: string; badge: string; dot: string }> = {
  admin: { label: 'Admin', badge: 'bg-gray-800 text-white', dot: 'bg-gray-800' },
  supplier: { label: 'Supplier', badge: 'bg-orange-100 text-orange-800', dot: 'bg-orange-500' },
  service_center: { label: 'Service Center', badge: 'bg-blue-100 text-blue-800', dot: 'bg-blue-500' },
  operations_manager: { label: 'Ops Manager', badge: 'bg-indigo-100 text-indigo-800', dot: 'bg-indigo-500' },
  delivery_agent: { label: 'Delivery Agent', badge: 'bg-green-100 text-green-800', dot: 'bg-green-500' },
  customer_support: { label: 'Support', badge: 'bg-purple-100 text-purple-800', dot: 'bg-purple-500' },
  warehouse_staff: { label: 'Warehouse', badge: 'bg-yellow-100 text-yellow-800', dot: 'bg-yellow-500' },
  admin_staff: { label: 'Admin Staff', badge: 'bg-slate-100 text-slate-800', dot: 'bg-slate-500' },
  staff: { label: 'Staff', badge: 'bg-teal-100 text-teal-800', dot: 'bg-teal-500' },
  customer: { label: 'Customer', badge: 'bg-pink-100 text-pink-800', dot: 'bg-pink-500' },
};

const ROLE_ORDER = Object.keys(ROLE_STYLES);

const roleKey = (u: DemoUser) =>
  (u.role === 'staff' ? u.staff_type || 'staff' : u.role).toLowerCase();

const styleFor = (key: string) =>
  ROLE_STYLES[key] ?? { label: key, badge: 'bg-gray-100 text-gray-700', dot: 'bg-gray-400' };

const DevQuickLogin: React.FC<DevQuickLoginProps> = ({ onSelect, disabled }) => {
  const [users, setUsers] = useState<DemoUser[] | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const [query, setQuery] = useState('');
  const [activeRole, setActiveRole] = useState<string>('all');

  useEffect(() => {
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

  // Endpoint is DEBUG-only; hide the panel entirely in production.
  if (unavailable) return null;

  return (
    <section
      aria-labelledby="dev-quick-login-title"
      className="mt-6 rounded-2xl border border-dashed border-orange-300 bg-gradient-to-br from-orange-50 to-white p-5 shadow-sm"
    >
      <div className="flex items-center justify-between gap-2 mb-3">
        <h4 id="dev-quick-login-title" className="text-sm font-bold text-gray-800 flex items-center gap-2">
          <span className="inline-block h-2 w-2 rounded-full bg-[#ff003eeb] animate-pulse" aria-hidden="true" />
          Quick Access · Dev Accounts
        </h4>
        {users && (
          <span className="text-[11px] font-medium text-gray-500">{users.length} users</span>
        )}
      </div>

      <input
        id="dev-quick-login-search"
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search username or name…"
        aria-label="Search dev accounts"
        className="w-full text-xs text-gray-800 border border-gray-200 bg-white px-3 py-2 rounded-lg mb-3 focus:outline-none focus:ring-2 focus:ring-[#FF003E]/40"
      />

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
              className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ff003eeb] ${
                active ? 'bg-[#ff003eeb] text-white shadow' : 'bg-white text-gray-600 border border-gray-200 hover:border-[#ff003eeb] hover:text-[#C2002F]'
              }`}
            >
              {r === 'all' ? 'All' : styleFor(r).label}
            </button>
          );
        })}
      </div>

      <ul className="max-h-64 overflow-y-auto space-y-1.5 pr-1">
        {!users &&
          Array.from({ length: 5 }).map((_, i) => (
            <li key={i} className="h-11 rounded-lg bg-gray-200/70 animate-pulse" aria-hidden="true" />
          ))}

        {users && filtered.length === 0 && (
          <li className="text-center text-xs text-gray-500 py-6">No accounts match your filter.</li>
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
                className="group w-full flex items-center gap-3 rounded-lg bg-white border border-gray-100 px-3 py-2 text-left transition-all hover:border-[#FF003E]/50 hover:shadow-md hover:-translate-y-px focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ff003eeb] disabled:opacity-50"
              >
                <span className={`h-2 w-2 shrink-0 rounded-full ${s.dot}`} aria-hidden="true" />
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-semibold text-gray-800 truncate">{u.username}</span>
                  <span className="block text-[11px] text-gray-500 truncate">{u.name || '—'}</span>
                </span>
                <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${s.badge}`}>{s.label}</span>
                <span className="shrink-0 text-[11px] font-semibold text-[#C2002F] opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity">
                  Login →
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
};

export default DevQuickLogin;
