'use client';

import React, { useState, useCallback } from 'react';
import Link from 'next/link';
import NextImage from 'next/image'; // Add this import

import MenuIcon from '@/components/UI/Icons/Menu';
import { useAuth } from '@/context/AuthContext';
import SideBarMobile from '@/components/PageComponents/SideBarMobile';
import { useSiteSettings } from '@/context/SiteSettingsContext';

const DashboardHeader: React.FC = () => {
  const { isAuthenticated, signout } = useAuth();
  const { companyName } = useSiteSettings();
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  const toggleDrawer = useCallback(() => {
    setIsDrawerOpen((prev) => !prev);
  }, []);

  return (
    <header className="sticky top-0 z-50 w-full bg-white/80 backdrop-blur-xl border-b border-gray-100 shadow-[0_4px_30px_rgb(0,0,0,0.03)] transition-all duration-300">
      <div className="flex items-center justify-between px-4 py-3 md:px-8 w-full">
        {/* Logo */}
        <Link href="/profile/dashboard" className="flex items-center gap-2 group">
          <NextImage
            src="/logo.png"
            alt={companyName}
            width={120}
            height={80}
            priority
            className="h-14 w-auto transition-transform duration-500 group-hover:scale-105"
          />
        </Link>

        {/* Right Side */}
        <div className="flex items-center space-x-3 sm:space-x-4">
          {/* User profile / Sign out */}
          {isAuthenticated ? (
            <>
              <Link
                href="/"
                className="hidden sm:inline-flex items-center justify-center px-4 py-2 rounded-full text-sm font-medium text-gray-600 hover:text-[#e05c0b] hover:bg-[#e05c0b]/5 border border-transparent hover:border-[#e05c0b]/10 transition-all duration-300 group"
              >
                <svg className="w-4 h-4 mr-2 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                </svg>
                Visit {companyName}
              </Link>

              <button
                onClick={signout}
                className="hidden sm:inline-flex items-center justify-center px-4 py-2 rounded-full text-sm font-medium text-gray-600 hover:text-red-600 hover:bg-red-50 border border-transparent hover:border-red-100 transition-all duration-300 group"
              >
                <svg className="w-4 h-4 mr-2 transition-transform duration-300 group-hover:translate-x-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                </svg>
                Sign Out
              </button>
            </>
          ) : (
            <Link
              href="/signin"
              className="inline-flex items-center justify-center px-5 py-2 rounded-full text-sm font-semibold text-white bg-gray-900 hover:bg-[#e05c0b] shadow-md hover:shadow-lg hover:shadow-[#e05c0b]/20 hover:-translate-y-0.5 transition-all duration-300 group"
            >
              <svg className="w-4 h-4 mr-2 transition-transform duration-300 group-hover:-translate-x-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 16l-4-4m0 0l4-4m-4 4h14m-5 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h7a3 3 0 013 3v1" />
              </svg>
              Sign In
            </Link>
          )}

          {/* Mobile Menu */}
          <button
            onClick={toggleDrawer}
            className="md:hidden p-2.5 rounded-full text-gray-600 hover:text-[#e05c0b] hover:bg-[#e05c0b]/5 border border-transparent hover:border-[#e05c0b]/10 transition-all duration-300"
          >
            <MenuIcon />
          </button>
        </div>
      </div>

      {/* Sidebar for Mobile overlay */}
      {isDrawerOpen && (
        <div 
          className="md:hidden fixed inset-0 z-40 bg-slate-900/20 backdrop-blur-sm transition-opacity"
          onClick={toggleDrawer}
        />
      )}
      
      {/* Sidebar for Mobile */}
      <div
        className="fixed top-0 right-0 z-50 w-72 h-full bg-white/95 backdrop-blur-3xl border-l border-white shadow-2xl transition-transform duration-500 ease-in-out"
        style={{
          transform: isDrawerOpen ? 'translateX(0)' : 'translateX(100%)',
        }}
      >
        <div className="flex items-center justify-between p-4 border-b border-gray-100">
          <span className="font-bold text-gray-900 tracking-wide">MENU</span>
          <button
            onClick={toggleDrawer}
            className="p-2 text-gray-400 hover:text-gray-900 hover:bg-gray-100 rounded-full hover:rotate-90 transition-all duration-300"
            aria-label="Close menu"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
        <div className="overflow-y-auto h-[calc(100%-4rem)] pb-20">
          <SideBarMobile />
        </div>
      </div>
    </header>
  );
};

export default DashboardHeader;
