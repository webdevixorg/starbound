'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Users,
  UserCheck,
  UserX,
  Shield,
  Truck,
  Briefcase,
  Headphones,
  Warehouse,
  Plus,
  Search,
  RefreshCw,
  Download,
  Edit3,
  KeyRound,
  Trash2,
  Eye,
  Copy,
  Check,
  CheckCircle2,
  Ban,
  X,
  ArrowUpDown,
} from 'lucide-react';
import { toast } from 'react-toastify';
import {
  StaffMember,
  StaffRoleType,
  StaffSummary,
  STAFF_ROLE_OPTIONS,
  getStaffRoleMeta,
  fetchAdminStaff,
  deleteAdminStaff,
  toggleStaffStatus,
  bulkStaffAction,
  extractStaffApiError,
  buildStaffCsv,
} from '@/services/apiStaff';
import StaffFormModal from '@/components/Admin/Staff/StaffFormModal';
import StaffPasswordModal from '@/components/Admin/Staff/StaffPasswordModal';
import StaffDetailModal from '@/components/Admin/Staff/StaffDetailModal';
import StaffDeleteModal from '@/components/Admin/Staff/StaffDeleteModal';

type SortOption = 'full_name' | '-date_joined' | '-last_login' | 'username' | 'staff_type';

function getRoleIcon(role: string) {
  switch (role) {
    case 'delivery_agent':
      return <Truck className="w-3.5 h-3.5" />;
    case 'operations_manager':
      return <Briefcase className="w-3.5 h-3.5" />;
    case 'customer_support':
      return <Headphones className="w-3.5 h-3.5" />;
    case 'warehouse_staff':
      return <Warehouse className="w-3.5 h-3.5" />;
    case 'admin_staff':
      return <Shield className="w-3.5 h-3.5" />;
    default:
      return <Users className="w-3.5 h-3.5" />;
  }
}

function formatRelativeDate(iso?: string | null): string {
  if (!iso) return 'Never';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export default function AdminStaffManagementPage() {
  const [staffList, setStaffList] = useState<StaffMember[]>([]);
  const [summary, setSummary] = useState<StaffSummary>({
    total: 0,
    active: 0,
    inactive: 0,
    by_role: {},
  });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Filters & sorting
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [sortBy, setSortBy] = useState<SortOption>('full_name');

  // Selection & bulk actions
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [bulkRole, setBulkRole] = useState<StaffRoleType>('delivery_agent');
  const [bulkProcessing, setBulkProcessing] = useState(false);

  // Inline quick state
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [togglingId, setTogglingId] = useState<number | null>(null);

  // Modals
  const [formModal, setFormModal] = useState<{ mode: 'add' | 'edit'; staff: StaffMember | null } | null>(
    null
  );
  const [passwordModalStaff, setPasswordModalStaff] = useState<StaffMember | null>(null);
  const [detailModalStaff, setDetailModalStaff] = useState<StaffMember | null>(null);
  const [deleteModalStaff, setDeleteModalStaff] = useState<StaffMember | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Newly created credentials banner (shown once until dismissed)
  const [newCredentials, setNewCredentials] = useState<{
    fullName: string;
    username: string;
    password: string;
  } | null>(null);

  const loadStaff = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const data = await fetchAdminStaff();
      setStaffList(data.results);
      setSummary(data.summary);
    } catch (err) {
      const msg = extractStaffApiError(err, 'Failed to load staff directory.');
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadStaff();
  }, [loadStaff]);

  const filteredStaff = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = staffList.filter((member) => {
      const isActive = Boolean(member.active_status && member.is_active !== false);
      if (roleFilter !== 'all' && member.staff_type !== roleFilter) return false;
      if (statusFilter === 'active' && !isActive) return false;
      if (statusFilter === 'inactive' && isActive) return false;
      if (!q) return true;
      return (
        member.full_name.toLowerCase().includes(q) ||
        (member.username || '').toLowerCase().includes(q) ||
        (member.email || '').toLowerCase().includes(q) ||
        (member.phone || '').toLowerCase().includes(q) ||
        (member.vehicle_number || '').toLowerCase().includes(q)
      );
    });

    const sorted = [...list];
    sorted.sort((a, b) => {
      switch (sortBy) {
        case 'username':
          return (a.username || '').localeCompare(b.username || '');
        case 'staff_type':
          return (a.staff_type || '').localeCompare(b.staff_type || '');
        case '-date_joined': {
          const ta = a.date_joined ? new Date(a.date_joined).getTime() : 0;
          const tb = b.date_joined ? new Date(b.date_joined).getTime() : 0;
          return tb - ta;
        }
        case '-last_login': {
          const ta = a.last_login ? new Date(a.last_login).getTime() : 0;
          const tb = b.last_login ? new Date(b.last_login).getTime() : 0;
          return tb - ta;
        }
        case 'full_name':
        default:
          return a.full_name.localeCompare(b.full_name);
      }
    });
    return sorted;
  }, [staffList, searchQuery, roleFilter, statusFilter, sortBy]);

  const allVisibleSelected =
    filteredStaff.length > 0 && filteredStaff.every((s) => selectedIds.includes(s.id));

  const toggleSelectAll = () => {
    if (allVisibleSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredStaff.map((s) => s.id));
    }
  };

  const toggleSelectOne = (id: number) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleCopyUsername = async (staff: StaffMember) => {
    try {
      await navigator.clipboard.writeText(staff.username);
      setCopiedId(staff.id);
      toast.success(`Copied @${staff.username}`);
      setTimeout(() => setCopiedId((curr) => (curr === staff.id ? null : curr)), 1800);
    } catch {
      toast.error('Unable to copy username');
    }
  };

  const handleToggleStatus = async (staff: StaffMember) => {
    setTogglingId(staff.id);
    try {
      const res = await toggleStaffStatus(staff.id);
      const updated = res.staff;
      setStaffList((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
      if (detailModalStaff?.id === updated.id) {
        setDetailModalStaff(updated);
      }
      toast.success(
        res.status === 'activated'
          ? `Restored login access for @${updated.username}`
          : `Suspended login access for @${updated.username}`
      );
      loadStaff(true);
    } catch (err) {
      toast.error(extractStaffApiError(err, 'Failed to update staff status'));
    } finally {
      setTogglingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteModalStaff) return;
    setDeleting(true);
    try {
      await deleteAdminStaff(deleteModalStaff.id);
      toast.success(`Deleted staff account @${deleteModalStaff.username}`);
      setSelectedIds((prev) => prev.filter((id) => id !== deleteModalStaff.id));
      if (detailModalStaff?.id === deleteModalStaff.id) {
        setDetailModalStaff(null);
      }
      setDeleteModalStaff(null);
      loadStaff(true);
    } catch (err) {
      toast.error(extractStaffApiError(err, 'Failed to delete staff member'));
    } finally {
      setDeleting(false);
    }
  };

  const handleBulkAction = async (
    action: 'activate' | 'deactivate' | 'change_role',
    staffType?: StaffRoleType
  ) => {
    if (selectedIds.length === 0) return;
    setBulkProcessing(true);
    try {
      const res = await bulkStaffAction({
        action,
        ids: selectedIds,
        staff_type: staffType,
      });
      const verb =
        action === 'activate'
          ? 'activated'
          : action === 'deactivate'
            ? 'suspended'
            : `reassigned to ${getStaffRoleMeta(staffType || '').label}`;
      toast.success(
        `Updated ${res.updated_count} staff member${res.updated_count === 1 ? '' : 's'} (${verb}).` +
          (res.skipped_self ? ' Your own account was skipped.' : '')
      );
      setSelectedIds([]);
      loadStaff(true);
    } catch (err) {
      toast.error(extractStaffApiError(err, 'Bulk update failed'));
    } finally {
      setBulkProcessing(false);
    }
  };

  const handleExportCsv = () => {
    const csv = buildStaffCsv(filteredStaff);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `logivis-staff-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success(`Exported ${filteredStaff.length} staff records to CSV`);
  };

  const activeRate =
    summary.total > 0 ? Math.round((summary.active / summary.total) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Midnight Navy Header */}
      <div className="rounded-2xl bg-[#0B192C] text-white p-6 sm:p-8 shadow-sm border border-slate-800/60">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-rose-400">
              Admin Directory &amp; Access Control
            </p>
            <h1 className="mt-1.5 text-2xl sm:text-3xl font-extrabold font-heading tracking-tight">
              Platform Staff Management
            </h1>
            <p className="mt-1.5 text-sm text-slate-300 max-w-2xl">
              Provision staff accounts, update login usernames, reset passwords directly from the
              dashboard, assign portal roles, and control active access across Logivis Automotive.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => loadStaff(true)}
              disabled={refreshing}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-sm font-semibold text-white transition-colors"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={filteredStaff.length === 0}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 disabled:opacity-40 border border-white/15 text-sm font-semibold text-white transition-colors"
            >
              <Download className="w-4 h-4" />
              Export CSV
            </button>
            <button
              type="button"
              onClick={() => setFormModal({ mode: 'add', staff: null })}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#ff003eeb] hover:bg-[#C2002F] text-sm font-semibold text-white shadow-sm transition-colors"
            >
              <Plus className="w-4 h-4" />
              Add Staff Member
            </button>
          </div>
        </div>
      </div>

      {/* Newly Created Staff Credentials Banner */}
      {newCredentials && (
        <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="inline-flex h-10 w-10 rounded-xl bg-emerald-600 text-white items-center justify-center flex-shrink-0">
              <CheckCircle2 className="w-5 h-5" />
            </span>
            <div>
              <p className="text-sm font-bold text-emerald-950">
                Staff account created for {newCredentials.fullName}
              </p>
              <p className="text-xs text-emerald-800 mt-0.5">
                Share these credentials securely (this password is only displayed once):
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-3 text-xs">
                <span className="px-2.5 py-1 rounded-lg bg-white border border-emerald-200 font-mono text-emerald-950">
                  Username: <strong>@{newCredentials.username}</strong>
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-white border border-emerald-200 font-mono text-emerald-950">
                  Password: <strong>{newCredentials.password}</strong>
                </span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <button
              type="button"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(
                    `Logivis Staff Login\nUsername: ${newCredentials.username}\nPassword: ${newCredentials.password}`
                  );
                  toast.success('Login credentials copied');
                } catch {
                  toast.error('Could not copy credentials');
                }
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold transition-colors"
            >
              <Copy className="w-3.5 h-3.5" />
              Copy Credentials
            </button>
            <button
              type="button"
              onClick={() => setNewCredentials(null)}
              aria-label="Dismiss credentials banner"
              className="p-2 rounded-xl text-emerald-700 hover:bg-emerald-100 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* KPI Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Total Staff
            </span>
            <span className="h-9 w-9 rounded-xl bg-slate-100 text-[#0B192C] flex items-center justify-center">
              <Users className="w-4 h-4" />
            </span>
          </div>
          <p className="mt-3 text-3xl font-extrabold font-heading text-[#0B192C] tabular-nums">
            {summary.total}
          </p>
          <p className="mt-1 text-xs text-slate-500">Registered across 5 operational roles</p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Active Access
            </span>
            <span className="h-9 w-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
              <UserCheck className="w-4 h-4" />
            </span>
          </div>
          <p className="mt-3 text-3xl font-extrabold font-heading text-emerald-700 tabular-nums">
            {summary.active}
          </p>
          <p className="mt-1 text-xs text-slate-500">{activeRate}% of staff currently enabled</p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Suspended
            </span>
            <span className="h-9 w-9 rounded-xl bg-[#FFF0F3] text-[#C2002F] flex items-center justify-center">
              <UserX className="w-4 h-4" />
            </span>
          </div>
          <p className="mt-3 text-3xl font-extrabold font-heading text-[#C2002F] tabular-nums">
            {summary.inactive}
          </p>
          <p className="mt-1 text-xs text-slate-500">Login &amp; API access disabled</p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Delivery &amp; Warehouse
            </span>
            <span className="h-9 w-9 rounded-xl bg-sky-50 text-sky-700 flex items-center justify-center">
              <Truck className="w-4 h-4" />
            </span>
          </div>
          <p className="mt-3 text-3xl font-extrabold font-heading text-[#0B192C] tabular-nums">
            {(summary.by_role?.delivery_agent || 0) + (summary.by_role?.warehouse_staff || 0)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {summary.by_role?.delivery_agent || 0} agents · {summary.by_role?.warehouse_staff || 0}{' '}
            warehouse
          </p>
        </div>
      </div>

      {/* Main Directory Card */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
        {/* Filter & Search Toolbar */}
        <div className="p-5 border-b border-slate-200 space-y-4">
          <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
            {/* Search input */}
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by name, @username, email, phone, or vehicle…"
                aria-label="Search staff members"
                className="w-full pl-10 pr-9 py-2.5 rounded-xl border border-slate-300 text-sm text-[#0B1320] placeholder:text-slate-400 focus:border-[#ff003eeb] focus:ring-2 focus:ring-[#ff003eeb]/15 outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Status & Sort */}
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1 text-xs font-semibold">
                {(['all', 'active', 'inactive'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`px-3 py-1.5 rounded-lg transition-colors ${
                      statusFilter === st
                        ? 'bg-white text-[#0B192C] shadow-xs'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    {st === 'all' ? 'All Status' : st === 'active' ? 'Active' : 'Suspended'}
                  </button>
                ))}
              </div>

              <div className="relative inline-flex items-center">
                <ArrowUpDown className="w-3.5 h-3.5 text-slate-400 absolute left-3 pointer-events-none" />
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortOption)}
                  aria-label="Sort staff list"
                  className="pl-8 pr-8 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-700 focus:border-[#ff003eeb] outline-none"
                >
                  <option value="full_name">Sort: Name (A–Z)</option>
                  <option value="username">Sort: Username</option>
                  <option value="-date_joined">Sort: Newest Joined</option>
                  <option value="-last_login">Sort: Recent Sign-In</option>
                  <option value="staff_type">Sort: Role</option>
                </select>
              </div>
            </div>
          </div>

          {/* Role Filter Pills */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setRoleFilter('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                roleFilter === 'all'
                  ? 'bg-[#0B192C] text-white border-[#0B192C]'
                  : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
              }`}
            >
              All Roles ({summary.total})
            </button>
            {STAFF_ROLE_OPTIONS.map((role) => {
              const count = summary.by_role?.[role.value] ?? 0;
              const active = roleFilter === role.value;
              return (
                <button
                  key={role.value}
                  type="button"
                  onClick={() => setRoleFilter(role.value)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                    active
                      ? 'bg-[#0B192C] text-white border-[#0B192C]'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {getRoleIcon(role.value)}
                  {role.shortLabel} ({count})
                </button>
              );
            })}
          </div>
        </div>

        {/* Bulk Actions Bar */}
        {selectedIds.length > 0 && (
          <div className="px-5 py-3 bg-[#0B192C] text-white flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs font-semibold flex items-center gap-2">
              <span className="px-2 py-0.5 rounded-md bg-[#ff003eeb] text-white font-bold">
                {selectedIds.length}
              </span>
              staff member{selectedIds.length === 1 ? '' : 's'} selected
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={bulkProcessing}
                onClick={() => handleBulkAction('activate')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-xs font-semibold transition-colors disabled:opacity-50"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                Activate
              </button>
              <button
                type="button"
                disabled={bulkProcessing}
                onClick={() => handleBulkAction('deactivate')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-xs font-semibold transition-colors disabled:opacity-50"
              >
                <Ban className="w-3.5 h-3.5" />
                Suspend
              </button>

              <div className="flex items-center gap-1.5 pl-2 border-l border-white/20">
                <select
                  value={bulkRole}
                  onChange={(e) => setBulkRole(e.target.value as StaffRoleType)}
                  aria-label="Bulk role target"
                  className="px-2.5 py-1.5 rounded-lg bg-white/10 border border-white/20 text-xs text-white focus:outline-none"
                >
                  {STAFF_ROLE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value} className="text-slate-900">
                      {opt.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={bulkProcessing}
                  onClick={() => handleBulkAction('change_role', bulkRole)}
                  className="px-3 py-1.5 rounded-lg bg-white text-[#0B192C] hover:bg-slate-100 text-xs font-semibold transition-colors disabled:opacity-50"
                >
                  Apply Role
                </button>
              </div>

              <button
                type="button"
                onClick={() => setSelectedIds([])}
                className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10"
                aria-label="Clear selection"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Table Content */}
        {loading && staffList.length === 0 ? (
          <div className="p-6 space-y-3 animate-pulse">
            {[...Array(5)].map((_, idx) => (
              <div key={idx} className="h-16 bg-slate-100 rounded-xl" />
            ))}
          </div>
        ) : error && staffList.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-sm font-semibold text-[#C2002F]">{error}</p>
            <button
              type="button"
              onClick={() => loadStaff()}
              className="mt-4 px-4 py-2 rounded-xl bg-[#0B192C] text-white text-xs font-semibold hover:bg-[#132945]"
            >
              Retry
            </button>
          </div>
        ) : filteredStaff.length === 0 ? (
          <div className="py-14 px-6 text-center">
            <Shield className="w-11 h-11 text-slate-300 mx-auto mb-3" />
            <p className="text-sm font-bold text-[#0B192C]">No staff members match your filters</p>
            <p className="mt-1 text-xs text-slate-500">
              {staffList.length === 0
                ? 'Add your first staff account to grant portal access.'
                : 'Try adjusting your search query, role pill, or status filter.'}
            </p>
            {staffList.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setRoleFilter('all');
                  setStatusFilter('all');
                }}
                className="mt-4 px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Reset Filters
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[860px]">
              <thead>
                <tr className="bg-[#F8FAFC] border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-3.5 pl-5 pr-2 w-10">
                    <input
                      type="checkbox"
                      aria-label="Select all visible staff"
                      checked={allVisibleSelected}
                      onChange={toggleSelectAll}
                      className="rounded border-slate-300 text-[#ff003eeb] focus:ring-[#ff003eeb]"
                    />
                  </th>
                  <th className="py-3.5 px-3">Staff Member &amp; Username</th>
                  <th className="py-3.5 px-3">Role &amp; Portal</th>
                  <th className="py-3.5 px-3">Contact &amp; Vehicle</th>
                  <th className="py-3.5 px-3">Access &amp; Activity</th>
                  <th className="py-3.5 pl-3 pr-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredStaff.map((staff) => {
                  const roleMeta = getStaffRoleMeta(staff.staff_type);
                  const isActive = Boolean(staff.active_status && staff.is_active !== false);
                  const isSelected = selectedIds.includes(staff.id);

                  return (
                    <tr
                      key={staff.id}
                      className={`transition-colors ${
                        isSelected ? 'bg-rose-50/40' : 'hover:bg-slate-50/80'
                      }`}
                    >
                      <td className="py-4 pl-5 pr-2 align-middle">
                        <input
                          type="checkbox"
                          aria-label={`Select ${staff.full_name}`}
                          checked={isSelected}
                          onChange={() => toggleSelectOne(staff.id)}
                          className="rounded border-slate-300 text-[#ff003eeb] focus:ring-[#ff003eeb]"
                        />
                      </td>

                      {/* Identity & Username */}
                      <td className="py-4 px-3">
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => setDetailModalStaff(staff)}
                            className="h-10 w-10 rounded-xl bg-[#0B192C] text-white font-bold text-xs flex items-center justify-center flex-shrink-0 hover:bg-[#C2002F] transition-colors"
                          >
                            {staff.full_name.charAt(0).toUpperCase()}
                          </button>
                          <div className="min-w-0">
                            <button
                              type="button"
                              onClick={() => setDetailModalStaff(staff)}
                              className="font-bold text-[#0B192C] hover:text-[#C2002F] transition-colors text-left block truncate"
                            >
                              {staff.full_name}
                            </button>
                            <div className="mt-0.5 flex items-center gap-1.5">
                              <span className="font-mono text-xs text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded">
                                @{staff.username}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleCopyUsername(staff)}
                                title={`Copy @${staff.username}`}
                                aria-label={`Copy username ${staff.username}`}
                                className="p-0.5 text-slate-400 hover:text-[#0B192C] transition-colors"
                              >
                                {copiedId === staff.id ? (
                                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5" />
                                )}
                              </button>
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Role */}
                      <td className="py-4 px-3">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border ${roleMeta.badgeClass}`}
                        >
                          {getRoleIcon(staff.staff_type)}
                          {roleMeta.shortLabel}
                        </span>
                        <p className="mt-1 text-[11px] font-mono text-slate-400">
                          {roleMeta.portalPath}
                        </p>
                      </td>

                      {/* Contact & Fleet */}
                      <td className="py-4 px-3 text-xs text-slate-600 space-y-0.5">
                        <div className="font-medium text-slate-800">{staff.email || 'No email'}</div>
                        <div>{staff.phone || 'No phone'}</div>
                        {staff.vehicle_number && (
                          <div className="inline-flex items-center gap-1 font-mono text-[11px] text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded mt-0.5">
                            <Truck className="w-3 h-3 text-slate-500" />
                            {staff.vehicle_number}
                          </div>
                        )}
                      </td>

                      {/* Access Status & Last Login */}
                      <td className="py-4 px-3">
                        <button
                          type="button"
                          disabled={togglingId === staff.id}
                          onClick={() => handleToggleStatus(staff)}
                          title={isActive ? 'Click to suspend login access' : 'Click to activate login access'}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border transition-colors disabled:opacity-50 ${
                            isActive
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                              : 'bg-[#FFF0F3] text-[#991B1B] border-rose-200 hover:bg-rose-100'
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              isActive ? 'bg-emerald-500' : 'bg-[#C2002F]'
                            }`}
                          />
                          {togglingId === staff.id
                            ? 'Updating…'
                            : isActive
                              ? 'Active'
                              : 'Suspended'}
                        </button>
                        <p className="mt-1 text-[11px] text-slate-500">
                          Last login: {formatRelativeDate(staff.last_login)}
                        </p>
                      </td>

                      {/* Row Actions */}
                      <td className="py-4 pl-3 pr-5 text-right">
                        <div className="inline-flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => setDetailModalStaff(staff)}
                            title="View details & quick rename username"
                            aria-label={`View details for ${staff.full_name}`}
                            className="p-2 rounded-lg text-slate-500 hover:text-[#0B192C] hover:bg-slate-100 transition-colors"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setFormModal({ mode: 'edit', staff })}
                            title="Edit staff profile & username"
                            aria-label={`Edit ${staff.full_name}`}
                            className="p-2 rounded-lg text-slate-500 hover:text-blue-700 hover:bg-blue-50 transition-colors"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setPasswordModalStaff(staff)}
                            title="Change password"
                            aria-label={`Change password for ${staff.full_name}`}
                            className="p-2 rounded-lg text-slate-500 hover:text-amber-700 hover:bg-amber-50 transition-colors"
                          >
                            <KeyRound className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteModalStaff(staff)}
                            title="Delete staff account"
                            aria-label={`Delete ${staff.full_name}`}
                            className="p-2 rounded-lg text-slate-500 hover:text-[#C2002F] hover:bg-[#FFF0F3] transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Footer count */}
        {!loading && staffList.length > 0 && (
          <div className="px-5 py-3.5 bg-[#F8FAFC] border-t border-slate-200 flex items-center justify-between text-xs text-slate-500">
            <span>
              Showing <strong className="text-[#0B192C]">{filteredStaff.length}</strong> of{' '}
              <strong className="text-[#0B192C]">{staffList.length}</strong> staff members
            </span>
            <span>All username and password changes apply immediately</span>
          </div>
        )}
      </div>

      {/* Add / Edit Modal */}
      {formModal && (
        <StaffFormModal
          mode={formModal.mode}
          staff={formModal.staff}
          onClose={() => setFormModal(null)}
          onSaved={(saved, creds) => {
            setFormModal(null);
            if (creds) {
              setNewCredentials({
                fullName: saved.full_name,
                username: creds.username,
                password: creds.password,
              });
            }
            if (detailModalStaff?.id === saved.id) {
              setDetailModalStaff(saved);
            }
            loadStaff(true);
          }}
          onOpenPasswordModal={(target) => {
            setFormModal(null);
            setPasswordModalStaff(target);
          }}
        />
      )}

      {/* Change Password Modal */}
      {passwordModalStaff && (
        <StaffPasswordModal
          staff={passwordModalStaff}
          onClose={() => setPasswordModalStaff(null)}
          onPasswordChanged={(updated) => {
            setPasswordModalStaff(null);
            if (detailModalStaff?.id === updated.id) {
              setDetailModalStaff(updated);
            }
          }}
        />
      )}

      {/* Staff Detail & Quick Username Update Modal */}
      {detailModalStaff && (
        <StaffDetailModal
          staff={detailModalStaff}
          onClose={() => setDetailModalStaff(null)}
          onEdit={(target) => {
            setDetailModalStaff(null);
            setFormModal({ mode: 'edit', staff: target });
          }}
          onChangePassword={(target) => {
            setDetailModalStaff(null);
            setPasswordModalStaff(target);
          }}
          onToggleStatus={(target) => handleToggleStatus(target)}
          onStaffUpdated={(updated) => {
            setDetailModalStaff(updated);
            setStaffList((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
          }}
        />
      )}

      {/* Delete Confirmation Modal */}
      {deleteModalStaff && (
        <StaffDeleteModal
          staff={deleteModalStaff}
          deleting={deleting}
          onCancel={() => setDeleteModalStaff(null)}
          onConfirm={handleConfirmDelete}
        />
      )}
    </div>
  );
}
