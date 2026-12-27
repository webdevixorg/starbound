'use client';

import React, { useEffect, useRef } from 'react';
import { LogOut, X } from 'lucide-react';

interface SignOutModalProps {
  showModal: boolean;
  setShowModal: (show: boolean) => void;
  onConfirm: () => void;
  onCancel: () => void;
  userName?: string | null;
  userEmail?: string | null;
}

const SignOutModal: React.FC<SignOutModalProps> = ({
  showModal,
  setShowModal,
  onConfirm,
  onCancel,
  userName,
  userEmail,
}) => {
  const cancelBtnRef = useRef<HTMLButtonElement | null>(null);

  const handleClose = () => {
    onCancel();
    setShowModal(false);
  };

  const handleConfirm = () => {
    onConfirm();
    setShowModal(false);
  };

  useEffect(() => {
    if (!showModal) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    cancelBtnRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCancel();
        setShowModal(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [showModal, onCancel, setShowModal]);

  if (!showModal) return null;

  const displayLabel = userName?.trim() || userEmail?.trim() || '';
  const initials = displayLabel
    ? displayLabel
        .split(/\s+/)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase() || '')
        .join('')
    : '';

  return (
    <div
      className="auth-modal-backdrop fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B192C]/55 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="signout-modal-title"
      aria-describedby="signout-modal-description"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div className="auth-modal-in auth-card-surface relative w-full max-w-[400px] rounded-2xl bg-white p-6 sm:p-7">
        {/* Top Row: Icon Badge & Close Button */}
        <div className="flex items-start justify-between gap-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-rose-200/80 bg-[#FFF0F3] text-[#C2002F]">
            <LogOut className="h-5 w-5" aria-hidden="true" />
          </div>

          <button
            type="button"
            id="signout-close"
            onClick={handleClose}
            aria-label="Close sign out dialog"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-[#0B1320] transition-colors"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Heading & Copy */}
        <div className="mt-5">
          <h2
            id="signout-modal-title"
            className="font-heading text-xl font-bold tracking-[-0.02em] text-[#0B1320]"
          >
            Confirm Sign Out
          </h2>
          <p
            id="signout-modal-description"
            className="mt-1.5 text-sm leading-relaxed text-[#475569]"
          >
            Are you sure you want to log out? You&apos;ll need to sign in again
            to access your orders, saved vehicles, and account settings.
          </p>
        </div>

        {/* Active Account Context Pill */}
        {displayLabel && (
          <div className="mt-4 flex items-center gap-3 rounded-xl border border-slate-200/80 bg-slate-50/80 px-3.5 py-2.5">
            <span
              aria-hidden="true"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#0B192C] font-heading text-xs font-semibold text-white"
            >
              {initials || 'U'}
            </span>
            <div className="min-w-0 flex-1">
              {userName && (
                <p className="truncate text-xs font-semibold text-[#0B1320]">
                  {userName}
                </p>
              )}
              {userEmail && (
                <p className="truncate text-[11px] text-slate-500">
                  {userEmail}
                </p>
              )}
            </div>
            <span className="shrink-0 rounded-md bg-white px-2 py-0.5 text-[10px] font-medium text-slate-500 border border-slate-200/80">
              Active
            </span>
          </div>
        )}

        {/* Action Buttons */}
        <div className="mt-6 grid grid-cols-2 gap-3">
          <button
            ref={cancelBtnRef}
            type="button"
            id="signout-cancel"
            onClick={handleClose}
            className="h-11 rounded-xl border border-slate-200/90 bg-white px-4 text-sm font-semibold text-[#0B1320] shadow-[0_1px_2px_rgba(11,25,44,0.04)] hover:bg-slate-50 hover:border-slate-300 active:scale-[0.98] transition-all duration-150"
          >
            Cancel
          </button>

          <button
            type="button"
            id="signout-confirm"
            onClick={handleConfirm}
            className="h-11 rounded-xl bg-[#ff003eeb] hover:bg-[#C2002F] active:bg-[#990025] active:scale-[0.98] px-4 text-sm font-semibold text-white shadow-[0_10px_22px_-10px_rgba(255,0,62,0.55)] hover:shadow-[0_12px_26px_-10px_rgba(194,0,47,0.65)] flex items-center justify-center gap-2 transition-all duration-150"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>Sign out</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default SignOutModal;
