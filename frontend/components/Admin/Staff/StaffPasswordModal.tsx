'use client';

import React, { useEffect, useState } from 'react';
import {
  X,
  KeyRound,
  Eye,
  EyeOff,
  Sparkles,
  Copy,
  Check,
  AlertCircle,
  CheckCircle2,
  ShieldAlert,
} from 'lucide-react';
import { toast } from 'react-toastify';
import {
  StaffMember,
  changeStaffPassword,
  extractStaffApiError,
  generateStrongPassword,
  evaluatePasswordStrength,
  getStaffRoleMeta,
} from '@/services/apiStaff';

interface StaffPasswordModalProps {
  staff: StaffMember;
  onClose: () => void;
  onPasswordChanged: (updated: StaffMember) => void;
}

const STRENGTH_COLORS: Record<number, string> = {
  0: 'bg-slate-200',
  1: 'bg-rose-500',
  2: 'bg-amber-500',
  3: 'bg-emerald-500',
  4: 'bg-emerald-600',
};

export default function StaffPasswordModal({
  staff,
  onClose,
  onPasswordChanged,
}: StaffPasswordModalProps) {
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, saving]);

  const strength = evaluatePasswordStrength(newPassword);
  const roleMeta = getStaffRoleMeta(staff.staff_type);
  const passwordsMatch =
    confirmPassword.length > 0 && newPassword === confirmPassword;

  const handleGenerate = () => {
    const generated = generateStrongPassword(14);
    setNewPassword(generated);
    setConfirmPassword(generated);
    setShowNew(true);
    setShowConfirm(true);
    setError(null);
  };

  const handleCopy = async () => {
    if (!newPassword) return;
    try {
      await navigator.clipboard.writeText(newPassword);
      setCopied(true);
      toast.success('New password copied to clipboard');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Unable to copy password');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSaving(true);
    try {
      const res = await changeStaffPassword(staff.id, newPassword, confirmPassword);
      toast.success(res.message || `Password updated for @${staff.username}`);
      onPasswordChanged(res.staff || staff);
    } catch (err) {
      const msg = extractStaffApiError(err, 'Failed to change staff password.');
      setError(msg);
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B192C]/60 backdrop-blur-sm auth-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="staff-password-modal-title"
    >
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden auth-modal-in">
        {/* Header */}
        <div className="px-6 py-5 bg-[#0B192C] text-white flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#ff003eeb]/20 text-rose-300 border border-[#ff003eeb]/30">
              <KeyRound className="w-5 h-5" />
            </span>
            <div>
              <h2 id="staff-password-modal-title" className="text-lg font-bold font-heading">
                Change Staff Password
              </h2>
              <p className="text-xs text-slate-300">
                Set a new login password directly from the admin dashboard
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Close modal"
            className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="p-6 space-y-5">
            {/* Target staff identity card */}
            <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-[#F8FAFC] border border-slate-200">
              <div className="flex items-center gap-3 min-w-0">
                <div className="h-10 w-10 rounded-xl bg-[#0B192C] text-white font-bold text-sm flex items-center justify-center flex-shrink-0">
                  {staff.full_name.charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#0B192C] truncate">{staff.full_name}</p>
                  <p className="text-xs font-mono text-slate-500 truncate">@{staff.username}</p>
                </div>
              </div>
              <span
                className={`inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-semibold border flex-shrink-0 ${roleMeta.badgeClass}`}
              >
                {roleMeta.shortLabel}
              </span>
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2.5 p-3.5 rounded-xl bg-[#FFF0F3] border border-rose-200 text-sm text-[#991B1B]"
              >
                <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0 text-[#C2002F]" />
                <span>{error}</span>
              </div>
            )}

            {/* New Password */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="admin-new-password"
                  className="block text-xs font-semibold text-slate-700"
                >
                  New Password <span className="text-[#C2002F]">*</span>
                </label>
                <button
                  type="button"
                  onClick={handleGenerate}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#0B192C] hover:text-[#C2002F] transition-colors"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Generate Strong Password
                </button>
              </div>
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <input
                    id="admin-new-password"
                    type={showNew ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Enter new password (min 8 chars)"
                    autoComplete="new-password"
                    className="w-full px-3.5 pr-10 py-2.5 rounded-xl border border-slate-300 text-sm font-mono text-[#0B1320] focus:border-[#ff003eeb] focus:ring-2 focus:ring-[#ff003eeb]/15 outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNew((v) => !v)}
                    aria-label={showNew ? 'Hide new password' : 'Show new password'}
                    className="absolute inset-y-0 right-2.5 flex items-center text-slate-400 hover:text-slate-700"
                  >
                    {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {newPassword && (
                  <button
                    type="button"
                    onClick={handleCopy}
                    title="Copy new password"
                    className="px-3 py-2.5 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50 transition-colors"
                  >
                    {copied ? (
                      <Check className="w-4 h-4 text-emerald-600" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                  </button>
                )}
              </div>

              {/* Strength meter & checklist */}
              <div className="mt-2.5 space-y-2">
                <div className="grid grid-cols-4 gap-1.5">
                  {[1, 2, 3, 4].map((step) => (
                    <div
                      key={step}
                      className={`h-1.5 rounded-full transition-colors ${
                        strength.score >= step
                          ? STRENGTH_COLORS[strength.score]
                          : 'bg-slate-200'
                      }`}
                    />
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                  {[
                    { ok: strength.checks.minLength, label: 'At least 8 characters' },
                    { ok: strength.checks.hasMixedCase, label: 'Upper & lowercase' },
                    { ok: strength.checks.hasNumber, label: 'At least 1 number' },
                    { ok: strength.checks.hasSymbol, label: 'Special symbol' },
                  ].map((rule) => (
                    <span
                      key={rule.label}
                      className={`inline-flex items-center gap-1 ${
                        rule.ok ? 'text-emerald-700 font-medium' : 'text-slate-400'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {rule.label}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {/* Confirm Password */}
            <div>
              <label
                htmlFor="admin-confirm-password"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Confirm New Password <span className="text-[#C2002F]">*</span>
              </label>
              <div className="relative">
                <input
                  id="admin-confirm-password"
                  type={showConfirm ? 'text' : 'password'}
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter new password"
                  autoComplete="new-password"
                  className="w-full px-3.5 pr-10 py-2.5 rounded-xl border border-slate-300 text-sm font-mono text-[#0B1320] focus:border-[#ff003eeb] focus:ring-2 focus:ring-[#ff003eeb]/15 outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm((v) => !v)}
                  aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
                  className="absolute inset-y-0 right-2.5 flex items-center text-slate-400 hover:text-slate-700"
                >
                  {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {confirmPassword && (
                <p
                  className={`mt-1 text-[11px] font-medium ${
                    passwordsMatch ? 'text-emerald-700' : 'text-[#C2002F]'
                  }`}
                >
                  {passwordsMatch ? 'Passwords match' : 'Passwords do not match'}
                </p>
              )}
            </div>

            {/* Security notice */}
            <div className="flex items-start gap-2.5 p-3 rounded-xl bg-amber-50 border border-amber-200/80 text-xs text-amber-900">
              <ShieldAlert className="w-4 h-4 mt-0.5 flex-shrink-0 text-amber-700" />
              <span>
                The new password takes effect immediately. Make sure to copy and share it securely
                with <strong>{staff.full_name}</strong>.
              </span>
            </div>
          </div>

          <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || newPassword.length < 8 || newPassword !== confirmPassword}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0B192C] hover:bg-[#132945] disabled:opacity-50 text-white text-sm font-semibold shadow-sm transition-colors"
            >
              {saving ? (
                <>
                  <span className="h-4 w-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                  Updating…
                </>
              ) : (
                <>
                  <KeyRound className="w-4 h-4" />
                  Update Password
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
