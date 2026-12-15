'use client';

import React, { useEffect } from 'react';
import VehiclePartsFinder from '@/components/PageComponents/VehiclePartsFinder';

interface PartFinderModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const PartFinderModal: React.FC<PartFinderModalProps> = ({ isOpen, onClose }) => {
  useEffect(() => {
    if (!isOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Part Finder"
      className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-[#0F172A]/45 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <VehiclePartsFinder isModal onClose={onClose} />
      </div>
    </div>
  );
};

export default PartFinderModal;
