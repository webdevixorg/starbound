'use client';

import React, { useEffect } from 'react';
import { CheckCircle2, X } from 'lucide-react';

interface AuthStatusNoticeProps {
  title: string;
  subtitle?: string;
  onDismiss: () => void;
}

const AuthStatusNotice: React.FC<AuthStatusNoticeProps> = ({
  title,
  subtitle,
  onDismiss,
}) => {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onDismiss();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onDismiss]);

  return (
    <div
      className="auth-modal-backdrop fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B192C]/35 backdrop-blur-[2px]"
      role="status"
      aria-live="polite"
      onClick={onDismiss}
    >
      <div
        className="auth-modal-in auth-card-surface relative w-full max-w-[360px] rounded-2xl bg-white px-7 py-6 text-center"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="absolute right-3.5 top-3.5 flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-[#0B1320] transition-colors"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>

        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-emerald-200/80 bg-emerald-50 text-[#5CAA2E]">
          <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
        </div>

        <h2 className="mt-4 font-heading text-lg font-bold tracking-[-0.02em] text-[#0B1320]">
          {title}
        </h2>

        {subtitle && (
          <p className="mt-1.5 text-sm leading-relaxed text-[#475569]">
            {subtitle}
          </p>
        )}
      </div>
    </div>
  );
};

export default AuthStatusNotice;
