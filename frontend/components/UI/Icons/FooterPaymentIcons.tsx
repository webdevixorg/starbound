import React from 'react';

export const VisaIcon: React.FC<React.SVGProps<SVGSVGElement>> = (props) => (
  <svg viewBox="0 0 36 24" fill="none" xmlns="http://www.w3.org/2000/svg" {...props}>
    <rect width="36" height="24" rx="3" fill="#0F1B58"/>
    <path d="M12.5 15.5L13.8 8.5H16.2L14.9 15.5H12.5ZM21.3 8.6C20.6 8.5 19.6 8.5 18.9 8.5C16.9 8.5 15.5 9.5 15.5 10.9C15.5 12 16.5 12.6 17.3 13C18.1 13.4 18.4 13.6 18.4 14C18.4 14.6 17.7 14.8 17.1 14.8C16.1 14.8 15.6 14.5 15.1 14.3L14.6 16.2C15.2 16.5 16.2 16.7 17.2 16.7C19.3 16.7 20.7 15.7 20.7 14.2C20.7 12.9 19.9 12.2 18.7 11.6C17.9 11.2 17.5 11 17.5 10.6C17.5 10.2 18 9.8 19 9.8C19.8 9.8 20.4 10 20.8 10.2L21.3 8.6ZM28.5 8.5H26.6C26 8.5 25.5 8.8 25.3 9.3L21.7 15.5H24.2L24.7 14.1H27.7L28 15.5H30.2L28.5 8.5ZM25.4 12.2L26.6 9.8L27.3 12.2H25.4ZM11.1 8.5H8.7L6.4 13.9L5.8 10.7C5.6 9.7 4.9 8.8 3.9 8.5V8.3H7.7L8.5 12.1L10.5 8.5H11.1Z" fill="white"/>
  </svg>
);

export const MastercardIcon: React.FC<React.SVGProps<SVGSVGElement>> = (props) => (
  <svg viewBox="0 0 36 24" fill="none" xmlns="http://www.w3.org/2000/svg" {...props}>
    <rect width="36" height="24" rx="3" fill="#1F1F1F"/>
    <circle cx="15.5" cy="12" r="6" fill="#EB001B"/>
    <circle cx="20.5" cy="12" r="6" fill="#F79E1B" fillOpacity="0.8"/>
  </svg>
);

export const AmexIcon: React.FC<React.SVGProps<SVGSVGElement>> = (props) => (
  <svg viewBox="0 0 36 24" fill="none" xmlns="http://www.w3.org/2000/svg" {...props}>
    <rect width="36" height="24" rx="3" fill="#0170B2"/>
    <text x="18" y="15" fill="white" fontFamily="sans-serif" fontSize="7" fontWeight="900" textAnchor="middle" letterSpacing="0.5">AMEX</text>
  </svg>
);

export const PayPalIcon: React.FC<React.SVGProps<SVGSVGElement>> = (props) => (
  <svg viewBox="0 0 36 24" fill="none" xmlns="http://www.w3.org/2000/svg" {...props}>
    <rect width="36" height="24" rx="3" fill="#003087"/>
    <path d="M12.5 16.5H15.2C15.8 16.5 16.3 16.1 16.4 15.5L17.7 7.5C17.8 6.9 17.4 6.5 16.8 6.5H14.1C13.5 6.5 13 6.9 12.9 7.5L11.6 15.5C11.5 16.1 11.9 16.5 12.5 16.5Z" fill="#0079C1"/>
    <path d="M14.5 14.5H17.2C17.8 14.5 18.3 14.1 18.4 13.5L19.7 5.5C19.8 4.9 19.4 4.5 18.8 4.5H16.1C15.5 4.5 15 4.9 14.9 5.5L13.6 13.5C13.5 14.1 13.9 14.5 14.5 14.5Z" fill="#00457C" fillOpacity="0.6"/>
  </svg>
);

export const DiscoverIcon: React.FC<React.SVGProps<SVGSVGElement>> = (props) => (
  <svg viewBox="0 0 36 24" fill="none" xmlns="http://www.w3.org/2000/svg" {...props}>
    <rect width="36" height="24" rx="3" fill="#E8ECEF"/>
    <text x="18" y="14" fill="#111111" fontFamily="sans-serif" fontSize="5" fontWeight="900" textAnchor="middle" letterSpacing="0.2">DISCOVER</text>
    <circle cx="21" cy="11.5" r="2" fill="#FF6000"/>
  </svg>
);
