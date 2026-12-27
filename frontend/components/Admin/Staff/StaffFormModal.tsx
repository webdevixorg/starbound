'use client';

import React, { useEffect, useState } from 'react';
import {
  X,
  Eye,
  EyeOff,
  Sparkles,
  Copy,
  Check,
  KeyRound,
  AlertCircle,
  UserCheck,
  AtSign,
  Shield,
} from 'lucide-react';
import { toast } from 'react-toastify';
import {
  StaffMember,
  StaffRoleType,
  STAFF_ROLE_OPTIONS,
  getStaffRoleMeta,
  createAdminStaff,
  updateAdminStaff,
  extractStaffApiError,
  suggestUsernameFromName,
  generateStrongPassword,
  evaluatePasswordStrength,
} from '@/services/apiStaff';

interface StaffFormModalProps {
  mode: 'add' | 'edit';
  staff: StaffMember | null;
  onClose: () => void;
  onSaved: (saved: StaffMember, createdCredentials?: { username: string; password: string }) => void;
  onOpenPasswordModal?: (staff: StaffMember) => void;
}

const STRENGTH_COLORS: Record<number, string> = {
  0: 'bg-slate-200',
  1: 'bg-rose-500',
  2: 'bg-amber-500',
  3: 'bg-emerald-500',
  4: 'bg-emerald-600',
};

export default function StaffFormModal({
  mode,
  staff,
  onClose,
  onSaved,
  onOpenPasswordModal,
}: StaffFormModalProps) {
  const isEdit = mode === 'edit' && staff !== null;

  const [fullName, setFullName] = useState(isEdit ? staff.full_name : '');
  const [username, setUsername] = useState(isEdit ? staff.username : '');
  const [usernameTouched, setUsernameTouched] = useState(isEdit);
  const [email, setEmail] = useState(isEdit ? staff.email || '' : '');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [copiedPassword, setCopiedPassword] = useState(false);
  const [staffType, setStaffType] = useState<StaffRoleType>(
    (isEdit ? staff.staff_type : 'delivery_agent') as StaffRoleType
  );
  const [phone, setPhone] = useState(isEdit ? staff.phone || '' : '');
  const [vehicleNumber, setVehicleNumber] = useState(isEdit ? staff.vehicle_number || '' : '');
  const [activeStatus, setActiveStatus] = useState(
    isEdit ? Boolean(staff.active_status && staff.is_active !== false) : true
  );
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, saving]);

  const handleFullNameChange = (value: string) => {
    setFullName(value);
    if (!isEdit && !usernameTouched) {
      setUsername(suggestUsernameFromName(value));
    }
  };

  const handleGeneratePassword = () => {
    const generated = generateStrongPassword(14);
    setPassword(generated);
    setShowPassword(true);
    setFormError(null);
  };

  const handleCopyPassword = async () => {
    if (!password) return;
    try {
      await navigator.clipboard.writeText(password);
      setCopiedPassword(true);
      toast.success('Password copied to clipboard');
      setTimeout(() => setCopiedPassword(false), 2000);
    } catch {
      toast.error('Could not copy password');
    }
  };

  const strength = evaluatePasswordStrength(password);
  const selectedRoleMeta = getStaffRoleMeta(staffType);
  const usernameChanged = isEdit && username.trim() !== '' && username.trim() !== staff.username;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const trimmedName = fullName.trim();
    const trimmedUsername = username.trim();
    const trimmedEmail = email.trim();

    if (!trimmedName) {
      setFormError('Full name is required.');
      return;
    }

    if (trimmedUsername && !/^[A-Za-z0-9_.@+-]{3,150}$/.test(trimmedUsername)) {
      setFormError(
        'Username must be 3–150 characters using letters, numbers, or . _ @ + -'
      );
      return;
    }

    if (!isEdit && password.length < 8) {
      setFormError('Initial password must be at least 8 characters long.');
      return;
    }

    setSaving(true);
    try {
      if (isEdit && staff) {
        const updated = await updateAdminStaff(staff.id, {
          full_name: trimmedName,
          username: trimmedUsername || staff.username,
          email: trimmedEmail,
          staff_type: staffType,
          phone: phone.trim(),
          vehicle_number: vehicleNumber.trim(),
          active_status: activeStatus,
        });
        toast.success(
          usernameChanged
            ? `Updated ${updated.full_name} (username is now @${updated.username})`
            : `Updated ${updated.full_name}`
        );
        onSaved(updated);
      } else {
        const created = await createAdminStaff({
          full_name: trimmedName,
          username: trimmedUsername || undefined,
          email: trimmedEmail,
          password,
          staff_type: staffType,
          phone: phone.trim(),
          vehicle_number: vehicleNumber.trim(),
          active_status: activeStatus,
        });
        toast.success(`Created staff account @${created.username}`);
        onSaved(created, { username: created.username, password });
      }
    } catch (err) {
      const msg = extractStaffApiError(err, 'Failed to save staff member.');
      setFormError(msg);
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
      aria-labelledby="staff-form-modal-title"
    >
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl max-h-[92vh] flex flex-col overflow-hidden auth-modal-in">
        {/* Header */}
        <div className="px-6 py-5 bg-[#0B192C] text-white flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-white border border-white/15">
              <UserCheck className="w-5 h-5" />
            </span>
            <div>
              <h2 id="staff-form-modal-title" className="text-lg font-bold font-heading">
                {isEdit ? 'Edit Staff Member & Username' : 'Add New Staff Member'}
              </h2>
              <p className="text-xs text-slate-300">
                {isEdit
                  ? `Manage profile, role, access status, and login username for @${staff.username}`
                  : 'Create a staff account with custom login credentials and role access'}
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

        {/* Form body */}
        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          <div className="p-6 space-y-6 overflow-y-auto">
            {formError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 p-3.5 rounded-xl bg-[#FFF0F3] border border-rose-200 text-sm text-[#991B1B]"
              >
                <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0 text-[#C2002F]" />
                <span>{formError}</span>
              </div>
            )}

            {/* Section 1: Identity & Role */}
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                <Shield className="w-3.5 h-3.5 text-[#C2002F]" />
                Staff Profile &amp; Role
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="staff-full-name"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Full Name <span className="text-[#C2002F]">*</span>
                  </label>
                  <input
                    id="staff-full-name"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => handleFullNameChange(e.target.value)}
                    placeholder="e.g. Kasun Perera"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-[#0B1320] focus:border-[#ff003eeb] focus:ring-2 focus:ring-[#ff003eeb]/15 outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="staff-role"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Staff Role <span className="text-[#C2002F]">*</span>
                  </label>
                  <select
                    id="staff-role"
                    value={staffType}
                    onChange={(e) => setStaffType(e.target.value as StaffRoleType)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-[#0B1320] bg-white focus:border-[#ff003eeb] focus:ring-2 focus:ring-[#ff003eeb]/15 outline-none"
                  >
                    {STAFF_ROLE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="rounded-xl bg-[#F8FAFC] border border-slate-200/80 px-3.5 py-2.5 text-xs text-slate-600 flex flex-wrap items-center justify-between gap-2">
                <span>{selectedRoleMeta.description}</span>
                <span className="font-mono text-[11px] text-slate-500 bg-white px-2 py-0.5 rounded-md border border-slate-200">
                  Portal: {selectedRoleMeta.portalPath}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="staff-phone"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Phone Number
                  </label>
                  <input
                    id="staff-phone"
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="e.g. 077 123 4567"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-[#0B1320] focus:border-[#ff003eeb] focus:ring-2 focus:ring-[#ff003eeb]/15 outline-none"
                  />
                </div>

                {(staffType === 'delivery_agent' || vehicleNumber) && (
                  <div>
                    <label
                      htmlFor="staff-vehicle"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Assigned Vehicle Number
                    </label>
                    <input
                      id="staff-vehicle"
                      type="text"
                      value={vehicleNumber}
                      onChange={(e) => setVehicleNumber(e.target.value)}
                      placeholder="e.g. WP CAB-4821"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono text-[#0B1320] focus:border-[#ff003eeb] focus:ring-2 focus:ring-[#ff003eeb]/15 outline-none"
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Section 2: Login Credentials */}
            <div className="pt-5 border-t border-slate-200 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                  <AtSign className="w-3.5 h-3.5 text-[#C2002F]" />
                  Login Credentials
                </div>
                {isEdit && staff && onOpenPasswordModal && (
                  <button
                    type="button"
                    onClick={() => onOpenPasswordModal(staff)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C2002F] hover:text-[#990025] transition-colors"
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    Change Password
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="staff-username"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Username <span className="text-[#C2002F]">*</span>
                  </label>
                  <div className="relative">
                    <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-slate-400 font-mono text-sm">
                      @
                    </span>
                    <input
                      id="staff-username"
                      type="text"
                      required
                      value={username}
                      onChange={(e) => {
                        setUsernameTouched(true);
                        setUsername(e.target.value);
                      }}
                      placeholder="e.g. kasun.ops"
                      autoComplete="off"
                      className="w-full pl-8 pr-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono text-[#0B1320] focus:border-[#ff003eeb] focus:ring-2 focus:ring-[#ff003eeb]/15 outline-none"
                    />
                  </div>
                  {usernameChanged ? (
                    <p className="mt-1.5 text-[11px] font-medium text-amber-700">
                      Renaming login from <span className="font-mono">@{staff.username}</span> to{' '}
                      <span className="font-mono font-bold">@{username.trim()}</span>
                    </p>
                  ) : (
                    <p className="mt-1 text-[11px] text-slate-500">
                      Letters, numbers, and <span className="font-mono">. _ @ + -</span> (min 3 chars)
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="staff-email"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Work Email
                  </label>
                  <input
                    id="staff-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="e.g. kasun@logivis.com"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-[#0B1320] focus:border-[#ff003eeb] focus:ring-2 focus:ring-[#ff003eeb]/15 outline-none"
                  />
                </div>
              </div>

              {/* Initial password field when creating a new staff account */}
              {!isEdit && (
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label
                      htmlFor="staff-password"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Initial Password <span className="text-[#C2002F]">*</span>
                    </label>
                    <button
                      type="button"
                      onClick={handleGeneratePassword}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#0B192C] hover:text-[#C2002F] transition-colors"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      Generate Strong Password
                    </button>
                  </div>

                  <div className="relative flex items-center gap-2">
                    <div className="relative flex-1">
                      <input
                        id="staff-password"
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={8}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Minimum 8 characters"
                        autoComplete="new-password"
                        className="w-full px-3.5 pr-10 py-2.5 rounded-xl border border-slate-300 text-sm font-mono text-[#0B1320] focus:border-[#ff003eeb] focus:ring-2 focus:ring-[#ff003eeb]/15 outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute inset-y-0 right-2.5 flex items-center text-slate-400 hover:text-slate-700"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    {password && (
                      <button
                        type="button"
                        onClick={handleCopyPassword}
                        title="Copy password"
                        className="px-3 py-2.5 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50 transition-colors"
                      >
                        {copiedPassword ? (
                          <Check className="w-4 h-4 text-emerald-600" />
                        ) : (
                          <Copy className="w-4 h-4" />
                        )}
                      </button>
                    )}
                  </div>

                  {password && (
                    <div className="mt-2.5 space-y-1.5">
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
                      <div className="flex items-center justify-between text-[11px] text-slate-500">
                        <span>
                          Strength: <strong className="text-slate-700">{strength.label}</strong>
                        </span>
                        <span>Min 8 chars · mix letters, numbers &amp; symbols</span>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Section 3: Account Access Status */}
            <div className="pt-5 border-t border-slate-200 flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-[#0B192C]">Account Login Access</p>
                <p className="text-xs text-slate-500">
                  {activeStatus
                    ? 'Active — staff member can sign in and access their assigned portal.'
                    : 'Suspended — login is immediately blocked across web and API.'}
                </p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer flex-shrink-0">
                <input
                  type="checkbox"
                  aria-label="Account login access"
                  checked={activeStatus}
                  onChange={(e) => setActiveStatus(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-slate-200 rounded-full peer peer-checked:bg-emerald-500 after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border after:border-slate-300 after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:after:translate-x-full" />
              </label>
            </div>
          </div>

          {/* Footer */}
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
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#ff003eeb] hover:bg-[#C2002F] disabled:opacity-60 text-white text-sm font-semibold shadow-sm transition-colors"
            >
              {saving ? (
                <>
                  <span className="h-4 w-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                  Saving…
                </>
              ) : isEdit ? (
                'Save Changes'
              ) : (
                'Create Staff Account'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
