'use client';

import React from 'react';
import { Slide, ToastContainer, type CloseButtonProps, type IconProps } from 'react-toastify';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';

function ToastStatusIcon({ type }: IconProps) {
  switch (type) {
    case 'success':
      return (
        <span className="logivis-toast-icon logivis-toast-icon--success" aria-hidden="true">
          <CheckCircle2 className="h-4 w-4" strokeWidth={2.2} />
        </span>
      );
    case 'error':
      return (
        <span className="logivis-toast-icon logivis-toast-icon--error" aria-hidden="true">
          <AlertCircle className="h-4 w-4" strokeWidth={2.2} />
        </span>
      );
    case 'warning':
      return (
        <span className="logivis-toast-icon logivis-toast-icon--warning" aria-hidden="true">
          <AlertTriangle className="h-4 w-4" strokeWidth={2.2} />
        </span>
      );
    default:
      return (
        <span className="logivis-toast-icon logivis-toast-icon--info" aria-hidden="true">
          <Info className="h-4 w-4" strokeWidth={2.2} />
        </span>
      );
  }
}

function ToastCloseButton({ closeToast }: CloseButtonProps) {
  return (
    <button
      type="button"
      onClick={closeToast}
      aria-label="Dismiss notification"
      className="logivis-toast-close"
    >
      <X className="h-3.5 w-3.5" aria-hidden="true" />
    </button>
  );
}

export default function AppToastContainer() {
  return (
    <ToastContainer
      position="top-center"
      autoClose={3500}
      limit={3}
      newestOnTop
      closeOnClick
      pauseOnFocusLoss
      pauseOnHover
      draggable
      draggablePercent={40}
      transition={Slide}
      theme="light"
      icon={ToastStatusIcon}
      closeButton={ToastCloseButton}
      toastClassName="logivis-toast"
      className="logivis-toast-container"
    />
  );
}
