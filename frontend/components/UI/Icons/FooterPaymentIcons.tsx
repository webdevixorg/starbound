import React from 'react';

export const VisaIcon: React.FC<React.SVGProps<SVGSVGElement>> = (props) => (
  <svg viewBox="0 0 42 24" fill="none" xmlns="http://www.w3.org/2000/svg" {...props}>
    <rect width="42" height="24" rx="4" fill="#0F1B58" />
    <text x="21" y="15.5" fill="white" fontFamily="sans-serif" fontSize="8.5" fontWeight="900" fontStyle="italic" textAnchor="middle" letterSpacing="0.8">
      VISA
    </text>
  </svg>
);

export const MastercardIcon: React.FC<React.SVGProps<SVGSVGElement>> = (props) => (
  <svg viewBox="0 0 42 24" fill="none" xmlns="http://www.w3.org/2000/svg" {...props}>
    <rect width="42" height="24" rx="4" fill="#1E293B" />
    <circle cx="17.5" cy="12" r="6" fill="#EB001B" />
    <circle cx="24.5" cy="12" r="6" fill="#F79E1B" fillOpacity="0.85" />
  </svg>
);

export const LankaQrIcon: React.FC<React.SVGProps<SVGSVGElement>> = (props) => (
  <svg viewBox="0 0 64 24" fill="none" xmlns="http://www.w3.org/2000/svg" {...props}>
    <rect width="64" height="24" rx="4" fill="#1E293B" stroke="#334155" />
    <text x="32" y="15" fill="#F8FAFC" fontFamily="sans-serif" fontSize="7.5" fontWeight="800" textAnchor="middle" letterSpacing="0.4">
      LANKAQR
    </text>
  </svg>
);

export const BankTransferIcon: React.FC<React.SVGProps<SVGSVGElement>> = (props) => (
  <svg viewBox="0 0 78 24" fill="none" xmlns="http://www.w3.org/2000/svg" {...props}>
    <rect width="78" height="24" rx="4" fill="#1E293B" stroke="#334155" />
    <text x="39" y="15" fill="#E2E8F0" fontFamily="sans-serif" fontSize="7" fontWeight="700" textAnchor="middle" letterSpacing="0.3">
      BANK TRANSFER
    </text>
  </svg>
);

export const CashOnDeliveryIcon: React.FC<React.SVGProps<SVGSVGElement>> = (props) => (
  <svg viewBox="0 0 46 24" fill="none" xmlns="http://www.w3.org/2000/svg" {...props}>
    <rect width="46" height="24" rx="4" fill="#059669" />
    <text x="23" y="15" fill="white" fontFamily="sans-serif" fontSize="8" fontWeight="800" textAnchor="middle" letterSpacing="0.5">
      COD
    </text>
  </svg>
);

export const PayHereIcon: React.FC<React.SVGProps<SVGSVGElement>> = (props) => (
  <svg viewBox="0 0 62 24" fill="none" xmlns="http://www.w3.org/2000/svg" {...props}>
    <rect width="62" height="24" rx="4" fill="#1E293B" stroke="#334155" />
    <text x="31" y="15" fill="#F8FAFC" fontFamily="sans-serif" fontSize="7.5" fontWeight="800" textAnchor="middle" letterSpacing="0.3">
      PayHere
    </text>
  </svg>
);
