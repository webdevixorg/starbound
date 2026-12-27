'use client';

import React, { useEffect } from 'react';
import { AlertTriangle, Trash2, X } from 'lucide-react';
import { StaffMember } from '@/services/apiStaff';

interface StaffDeleteModalProps {
  staff: StaffMember;
  deleting: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export default function StaffDeleteModal({
  staff,
  deleting,
  onCancel,
  onConfirm,
}: StaffDeleteModalProps) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !deleting) onCancel();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onCancel, deleting]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B192C]/60 backdrop-blur-sm auth-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="staff-delete-title"
    >
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden auth-modal-in">
        <div className="p-6">
          <div className="flex items-start justify-between gap-3">
            <div className="h-11 w-11 rounded-2xl bg-[#FFF0F3] border border-rose-200 text-[#C2002F] flex items-center justify-center flex-shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <button
              type="button"
              onClick={onCancel}
              disabled={deleting}
              aria-label="Close confirmation"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <h2 id="staff-delete-title" className="mt-4 text-lg font-bold font-heading text-[#0B192C]">
            Delete Staff Account?
          </h2>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed">
            You are about to permanently remove <strong>{staff.full_name}</strong> (
            <span className="font-mono text-[#0B192C]">@{staff.username}</span>). Their login
            credentials and portal access will be revoked immediately.
          </p>
        </div>

        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            disabled={deleting}
            className="px-4 py-2 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={deleting}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#C2002F] hover:bg-[#990025] disabled:opacity-60 text-white text-sm font-semibold transition-colors"
          >
            {deleting ? (
              <>
                <span className="h-4 w-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                Deleting…
              </>
            ) : (
              <>
                <Trash2 className="w-4 h-4" />
                Delete Account
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
