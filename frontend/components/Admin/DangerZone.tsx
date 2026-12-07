'use client';

import React, { useEffect, useState } from 'react';
import ReactDOM from 'react-dom';
import {
  ExclamationTriangleIcon,
  TrashIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline';

interface DangerZoneProps {
  entityLabel: 'Product' | 'Post';
  itemTitle?: string;
  onDelete: () => Promise<void>;
  disabled?: boolean;
  className?: string;
}

const DangerZone: React.FC<DangerZoneProps> = ({
  entityLabel,
  itemTitle,
  onDelete,
  disabled = false,
  className = '',
}) => {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const lowerLabel = entityLabel.toLowerCase();

  useEffect(() => {
    if (!confirmOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !deleting) {
        setConfirmOpen(false);
      }
    };
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = 'unset';
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [confirmOpen, deleting]);

  const handleConfirmDelete = async () => {
    if (deleting) return;
    try {
      setDeleting(true);
      await onDelete();
      setConfirmOpen(false);
    } catch {
      // Error toast/modal handled by parent callback
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <section
        aria-label={`${entityLabel} Danger Zone`}
        className={`bg-white/90 backdrop-blur-xl border border-red-200 rounded-2xl shadow-sm overflow-hidden ${className}`.trim()}
      >
        <div className="px-6 py-4 bg-gradient-to-r from-red-50 to-rose-50/70 border-b border-red-200/80 flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-red-100 text-red-600 flex items-center justify-center shrink-0">
            <ExclamationTriangleIcon className="w-4 h-4" aria-hidden="true" />
          </div>
          <div>
            <h3 className="text-sm font-bold uppercase tracking-wider text-red-700">
              Danger Zone
            </h3>
            <p className="text-xs text-red-600/80">
              Irreversible &amp; destructive actions
            </p>
          </div>
        </div>

        <div className="p-6 space-y-4">
          <p className="text-sm text-slate-600 leading-relaxed">
            Permanently delete this {lowerLabel} and its associated media from
            the catalog. This action cannot be undone.
          </p>

          <button
            type="button"
            disabled={disabled || deleting}
            onClick={() => setConfirmOpen(true)}
            aria-label={`Delete ${entityLabel}`}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-red-700 bg-red-50 border border-red-300 rounded-xl hover:bg-red-600 hover:text-white hover:border-red-600 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200"
          >
            <TrashIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
            Delete {entityLabel}
          </button>
        </div>
      </section>

      {confirmOpen &&
        typeof document !== 'undefined' &&
        ReactDOM.createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="danger-zone-modal-title"
            className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto overflow-x-hidden p-4"
          >
            <div
              className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm transition-opacity"
              onClick={() => {
                if (!deleting) setConfirmOpen(false);
              }}
            />

            <div className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl border border-red-100 p-6 z-10">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setConfirmOpen(false)}
                aria-label="Close confirmation dialog"
                className="absolute top-4 right-4 p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-full transition-colors disabled:opacity-50"
              >
                <XMarkIcon className="w-5 h-5" aria-hidden="true" />
              </button>

              <div className="flex flex-col items-center text-center mt-1">
                <div className="w-12 h-12 rounded-full bg-red-100 text-red-600 flex items-center justify-center mb-4">
                  <ExclamationTriangleIcon
                    className="w-6 h-6"
                    aria-hidden="true"
                  />
                </div>

                <h4
                  id="danger-zone-modal-title"
                  className="text-lg font-bold text-slate-900 mb-2"
                >
                  Delete {entityLabel} Permanently?
                </h4>

                <p className="text-sm text-slate-600 mb-6 leading-relaxed">
                  Are you sure you want to permanently delete{' '}
                  {itemTitle ? (
                    <span className="font-semibold text-slate-900">
                      &ldquo;{itemTitle}&rdquo;
                    </span>
                  ) : (
                    `this ${lowerLabel}`
                  )}
                  ? This will remove the {lowerLabel} and its attached images
                  permanently and cannot be undone.
                </p>

                <div className="w-full flex flex-col-reverse sm:flex-row gap-3">
                  <button
                    type="button"
                    disabled={deleting}
                    onClick={() => setConfirmOpen(false)}
                    className="w-full sm:flex-1 py-2.5 px-4 text-sm font-semibold text-slate-700 bg-white border border-slate-300 rounded-xl hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-300 focus:ring-offset-2 transition-colors disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={deleting}
                    onClick={handleConfirmDelete}
                    className="w-full sm:flex-1 py-2.5 px-4 text-sm font-semibold text-white bg-red-600 hover:bg-red-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2 shadow-sm transition-all inline-flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    {deleting ? (
                      <>
                        <svg
                          className="w-4 h-4 animate-spin"
                          viewBox="0 0 24 24"
                          fill="none"
                          aria-hidden="true"
                        >
                          <circle
                            className="opacity-25"
                            cx="12"
                            cy="12"
                            r="10"
                            stroke="currentColor"
                            strokeWidth="4"
                          />
                          <path
                            className="opacity-75"
                            fill="currentColor"
                            d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"
                          />
                        </svg>
                        Deleting...
                      </>
                    ) : (
                      <>
                        <TrashIcon className="w-4 h-4" aria-hidden="true" />
                        Delete Permanently
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
};

export default DangerZone;
