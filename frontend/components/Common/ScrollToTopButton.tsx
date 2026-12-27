'use client';

import React, { useState, useEffect } from 'react';
import { usePathname } from 'next/navigation';

const ScrollToTopButton: React.FC = () => {
  const [isVisible, setIsVisible] = useState(false);
  const pathname = usePathname();
  const isProductPage = Boolean(
    pathname &&
      pathname.startsWith('/shop/') &&
      pathname !== '/shop/cart' &&
      pathname !== '/shop/checkout'
  );

  // Show button when page is scrolled down
  useEffect(() => {
    const toggleVisibility = () => {
      if (window.scrollY > 300) {
        setIsVisible(true);
      } else {
        setIsVisible(false);
      }
    };

    window.addEventListener('scroll', toggleVisibility);
    return () => window.removeEventListener('scroll', toggleVisibility);
  }, []);

  const scrollToTop = () => {
    window.scrollTo({
      top: 0,
      behavior: 'smooth',
    });
  };

  if (!isVisible) {
    return null;
  }

  return (
    <button
      onClick={scrollToTop}
      aria-label="Scroll to top"
      className={`fixed z-40 bg-[#ff003eeb] text-white rounded-full shadow-lg hover:bg-[#C2002F] hover:scale-110 transition-standard focus:outline-none focus:ring-2 focus:ring-[#ff003eeb] focus:ring-offset-2 print:hidden ${
        isProductPage
          ? 'bottom-[68px] right-3 sm:bottom-20 sm:right-5 p-2.5'
          : 'bottom-6 right-6 p-3'
      }`}
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        fill="none"
        viewBox="0 0 24 24"
        strokeWidth={2.5}
        stroke="currentColor"
        className={isProductPage ? 'w-5 h-5' : 'w-6 h-6'}
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M4.5 15.75l7.5-7.5 7.5 7.5"
        />
      </svg>
    </button>
  );
};

export default ScrollToTopButton;
