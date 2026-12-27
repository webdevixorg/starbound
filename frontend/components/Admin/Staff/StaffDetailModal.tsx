'use client';

import React, { useEffect, useState } from 'react';
import {
  X,
  Copy,
  Check,
  Edit3,
  KeyRound,
  Mail,
  Phone,
  Truck,
  Calendar,
  Clock,
  ShieldCheck,
  Ban,
  CheckCircle2,
  ClipboardList,
  AtSign,
} from 'lucide-react';
import { toast } from 'react-toastify';
import {
  StaffMember,
  getStaffRoleMeta,
  updateStaffUsername,
  extractStaffApiError,
} from '@/services/apiStaff';

interface StaffDetailModalProps {
  staff: StaffMember;
  onClose: () => void;
  onEdit: (staff: StaffMember) => void;
  onChangePassword: (staff: StaffMember) => void;
  onToggleStatus: (staff: StaffMember) => void;
  onStaffUpdated: (updated: StaffMember) => void;
}

function formatDateTime(iso?: string | null): string {
  if (!iso) return 'Never signed in';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function StaffDetailModal({
  staff,
  onClose,
  onEdit,
  onChangePassword,
  onToggleStatus,
  onStaffUpdated,
}: StaffDetailModalProps) {
  const [copiedUser, setCopiedUser] = useState(false);
  const [editingUsername, setEditingUsername] = useState(false);
  const [nextUsername, setNextUsername] = useState(staff.username);
  const [savingUsername, setSavingUsername] = useState(false);

  useEffect(() => {
    setNextUsername(staff.username);
  }, [staff.username]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const roleMeta = getStaffRoleMeta(staff.staff_type);
  const isActive = Boolean(staff.active_status && staff.is_active !== false);

  const handleCopyUsername = async () => {
    try {
      await navigator.clipboard.writeText(staff.username);
      setCopiedUser(true);
      toast.success(`Copied @${staff.username}`);
      setTimeout(() => setCopiedUser(false), 1800);
    } catch {
      toast.error('Failed to copy username');
    }
  };

  const handleQuickUsernameSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = nextUsername.trim();
    if (!cleaned || cleaned === staff.username) {
      setEditingUsername(false);
      return;
    }
    setSavingUsername(true);
    try {
      const res = await updateStaffUsername(staff.id, cleaned);
      toast.success(res.message || `Username updated to @${cleaned}`);
      onStaffUpdated(res.staff);
      setEditingUsername(false);
    } catch (err) {
      toast.error(extractStaffApiError(err, 'Failed to update username'));
    } finally {
      setSavingUsername(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B192C]/60 backdrop-blur-sm auth-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="staff-detail-modal-title"
    >
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-xl overflow-hidden auth-modal-in">
        {/* Header */}
        <div className="px-6 py-5 bg-[#0B192C] text-white flex items-start justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="h-12 w-12 rounded-2xl bg-white/10 border border-white/15 flex items-center justify-center text-lg font-extrabold font-heading flex-shrink-0">
              {staff.full_name.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <h2 id="staff-detail-modal-title" className="text-lg font-bold font-heading truncate">
                {staff.full_name}
              </h2>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-semibold border ${roleMeta.badgeClass}`}
                >
                  {roleMeta.label}
                </span>
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                    isActive
                      ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/30'
                      : 'bg-rose-500/20 text-rose-200 border border-rose-400/30'
                  }`}
                >
                  {isActive ? 'Active' : 'Suspended'}
                </span>
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close staff profile"
            className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Credentials Card with Quick Username Rename */}
          <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <AtSign className="w-3.5 h-3.5 text-[#C2002F]" />
                Login Credentials
              </span>
              {!editingUsername && (
                <button
                  type="button"
                  onClick={() => setEditingUsername(true)}
                  className="text-xs font-semibold text-[#C2002F] hover:text-[#990025] transition-colors"
                >
                  Change Username
                </button>
              )}
            </div>

            {editingUsername ? (
              <form onSubmit={handleQuickUsernameSave} className="flex items-center gap-2">
                <div className="relative flex-1">
                  <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-slate-400 font-mono text-sm">
                    @
                  </span>
                  <input
                    type="text"
                    value={nextUsername}
                    onChange={(e) => setNextUsername(e.target.value)}
                    aria-label="New username"
                    className="w-full pl-7 pr-3 py-2 rounded-lg border border-slate-300 bg-white text-sm font-mono text-[#0B1320] focus:border-[#ff003eeb] outline-none"
                    autoFocus
                  />
                </div>
                <button
                  type="submit"
                  disabled={savingUsername}
                  className="px-3.5 py-2 rounded-lg bg-[#0B192C] text-white text-xs font-semibold hover:bg-[#132945] disabled:opacity-50"
                >
                  {savingUsername ? 'Saving…' : 'Save'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setNextUsername(staff.username);
                    setEditingUsername(false);
                  }}
                  className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
              </form>
            ) : (
              <div className="flex items-center justify-between gap-2 bg-white px-3.5 py-2.5 rounded-lg border border-slate-200">
                <div>
                  <p className="text-[11px] text-slate-400 font-medium">Username</p>
                  <p className="text-sm font-mono font-bold text-[#0B192C]">@{staff.username}</p>
                </div>
                <button
                  type="button"
                  onClick={handleCopyUsername}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  {copiedUser ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Copy
                    </>
                  )}
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div className="flex items-center gap-2 text-slate-700">
                <Mail className="w-4 h-4 text-slate-400 flex-shrink-0" />
                <span className="truncate">{staff.email || 'No email set'}</span>
              </div>
              <div className="flex items-center gap-2 text-slate-700">
                <ShieldCheck className="w-4 h-4 text-slate-400 flex-shrink-0" />
                <span className="font-mono text-xs text-slate-600">{roleMeta.portalPath}</span>
              </div>
            </div>
          </div>

          {/* Contact & Operations Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-xl border border-slate-200 p-4 space-y-2.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Contact &amp; Fleet
              </p>
              <div className="flex items-center gap-2 text-sm text-slate-700">
                <Phone className="w-4 h-4 text-slate-400" />
                <span>{staff.phone || 'Not provided'}</span>
              </div>
              <div className="flex items-center gap-2 text-sm text-slate-700">
                <Truck className="w-4 h-4 text-slate-400" />
                <span className="font-mono">{staff.vehicle_number || 'No vehicle assigned'}</span>
              </div>
              <div className="flex items-center gap-2 text-sm text-slate-700">
                <ClipboardList className="w-4 h-4 text-slate-400" />
                <span>
                  <strong>{staff.assigned_requests_count ?? 0}</strong> assigned requests
                </span>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 p-4 space-y-2.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Account Activity
              </p>
              <div className="text-xs text-slate-600 space-y-2">
                <div className="flex items-start gap-2">
                  <Calendar className="w-4 h-4 text-slate-400 mt-0.5 flex-shrink-0" />
                  <div>
                    <p className="text-slate-400 font-medium">Joined</p>
                    <p className="font-semibold text-slate-800">
                      {formatDateTime(staff.date_joined)}
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  <Clock className="w-4 h-4 text-slate-400 mt-0.5 flex-shrink-0" />
                  <div>
                    <p className="text-slate-400 font-medium">Last Sign-In</p>
                    <p className="font-semibold text-slate-800">
                      {formatDateTime(staff.last_login)}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={() => onToggleStatus(staff)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors ${
              isActive
                ? 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
                : 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
            }`}
          >
            {isActive ? <Ban className="w-3.5 h-3.5" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
            {isActive ? 'Suspend Access' : 'Restore Access'}
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onChangePassword(staff)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-[#0B192C] hover:bg-slate-100 transition-colors"
            >
              <KeyRound className="w-3.5 h-3.5" />
              Reset Password
            </button>
            <button
              type="button"
              onClick={() => onEdit(staff)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#ff003eeb] hover:bg-[#C2002F] text-white text-xs font-semibold shadow-sm transition-colors"
            >
              <Edit3 className="w-3.5 h-3.5" />
              Edit Profile
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
