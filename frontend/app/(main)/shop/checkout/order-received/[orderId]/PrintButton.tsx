'use client';

import React from 'react';
import { Printer } from 'lucide-react';

const PrintButton: React.FC = () => {
  const handlePrint = () => {
    if (typeof window !== 'undefined') {
      window.print();
    }
  };

  return (
    <button
      type="button"
      onClick={handlePrint}
      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0B192C] text-white hover:bg-[#132945] text-sm font-semibold shadow-sm transition-colors print:hidden"
    >
      <Printer className="w-4 h-4" />
      Print / Save PDF
    </button>
  );
};

export default PrintButton;
