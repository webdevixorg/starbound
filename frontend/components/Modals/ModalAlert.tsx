// src/components/Modals/ModalAlert.tsx
import React, { useEffect, useState } from 'react';
import ReactDOM from 'react-dom';
import { ModalProps } from '@/types/types';
import { CheckCircleIcon, ExclamationTriangleIcon, InformationCircleIcon, XMarkIcon } from '@heroicons/react/24/outline';

const ModalAlert: React.FC<ModalProps> = ({
  isOpen,
  title = 'Alert',
  message,
  onClose,
  onConfirm,
  onExtraAction,
  confirmText = 'I accept',
  cancelText = 'Decline',
  extraText = 'View Details',
}) => {
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      // Small delay to trigger animation
      requestAnimationFrame(() => {
        setShow(true);
      });
    } else {
      setShow(false);
      const timer = setTimeout(() => {
        document.body.style.overflow = 'unset';
      }, 300);
      return () => clearTimeout(timer);
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [isOpen]);

  if (!isOpen && !show) return null;

  const isSuccess = title.toLowerCase().includes('success');
  const isError = title.toLowerCase().includes('error') || title.toLowerCase().includes('fail');
  
  const Icon = isSuccess ? CheckCircleIcon : isError ? ExclamationTriangleIcon : InformationCircleIcon;
  const iconBgColor = isSuccess ? 'bg-green-100 dark:bg-green-900/30' : isError ? 'bg-red-100 dark:bg-red-900/30' : 'bg-blue-100 dark:bg-blue-900/30';
  const iconColor = isSuccess ? 'text-green-600 dark:text-green-400' : isError ? 'text-red-600 dark:text-red-400' : 'text-blue-600 dark:text-blue-400';
  const buttonBgColor = isSuccess ? 'bg-green-600 hover:bg-green-700 focus:ring-green-500' : isError ? 'bg-red-600 hover:bg-red-700 focus:ring-red-500' : 'bg-blue-600 hover:bg-blue-700 focus:ring-blue-500';

  return ReactDOM.createPortal(
    <div className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto overflow-x-hidden">
      {/* Backdrop */}
      <div 
        className={`fixed inset-0 bg-gray-900/60 backdrop-blur-sm transition-opacity duration-300 ${
          show ? 'opacity-100' : 'opacity-0'
        }`}
        onClick={onClose}
      />
      
      {/* Modal Panel */}
      <div 
        className={`relative w-full max-w-md p-6 mx-4 bg-white dark:bg-gray-800 rounded-2xl shadow-2xl transform transition-all duration-300 ${
          show ? 'scale-100 opacity-100 translate-y-0' : 'scale-95 opacity-0 translate-y-4'
        }`}
      >
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-100 dark:hover:bg-gray-700 dark:hover:text-gray-300 rounded-full transition-colors"
        >
          <XMarkIcon className="w-5 h-5" />
        </button>

        <div className="flex flex-col items-center text-center mt-2">
          <div className={`p-3 rounded-full ${iconBgColor} mb-4`}>
            <Icon className={`w-8 h-8 ${iconColor}`} />
          </div>
          
          <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2">
            {title}
          </h3>
          
          <p className="text-gray-500 dark:text-gray-400 mb-6">
            {message}
          </p>
          
          <div className="w-full flex flex-col sm:flex-row gap-3 items-center justify-center">
            {onExtraAction && (
              <button
                type="button"
                className={`w-full sm:flex-1 py-2.5 px-4 text-sm font-semibold rounded-xl transition-all shadow-sm flex items-center justify-center gap-2 text-center ${
                  extraText.toLowerCase().includes('view product')
                    ? 'bg-[#ff003eeb] hover:bg-orange-600 text-white shadow-sm hover:shadow-md focus:ring-2 focus:ring-blue-400 focus:outline-none'
                    : 'text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gray-200'
                }`}
                onClick={onExtraAction}
              >
                {extraText.toLowerCase().includes('view product') && (
                  <svg
                    className="w-4 h-4 shrink-0"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"
                    />
                  </svg>
                )}
                {extraText}
              </button>
            )}
            
            {cancelText && (
              <button
                type="button"
                className={`w-full ${onExtraAction ? 'sm:w-auto' : 'sm:flex-1'} py-2.5 px-4 text-sm font-semibold text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gray-200 transition-all shadow-sm flex items-center justify-center text-center`}
                onClick={onClose}
              >
                {cancelText}
              </button>
            )}

            {onConfirm && (
              <button
                type="button"
                className={`w-full ${onExtraAction || cancelText ? 'sm:flex-1' : ''} py-2.5 px-4 text-sm font-semibold text-white ${buttonBgColor} rounded-xl focus:outline-none focus:ring-2 focus:ring-offset-2 transition-all shadow-sm flex items-center justify-center text-center`}
                onClick={onConfirm}
              >
                {confirmText}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default ModalAlert;
