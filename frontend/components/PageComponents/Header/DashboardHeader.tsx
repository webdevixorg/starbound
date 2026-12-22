'use client';

import React, { useState, useCallback } from 'react';
import Link from 'next/link';
import NextImage from 'next/image';

import MenuIcon from '@/components/UI/Icons/Menu';
import ExternalLinkIcon from '@/components/UI/Icons/ExternalLink';
import SignOutIcon from '@/components/UI/Icons/SignOut';
import SignInIcon from '@/components/UI/Icons/SignIn';
import CloseIcon from '@/components/UI/Icons/Close';
import SafeImage from '@/components/UI/SafeImage';
import { useAuth } from '@/context/AuthContext';
import SideBarMobile from '@/components/PageComponents/SideBarMobile';
import { useSiteSettings } from '@/context/SiteSettingsContext';
import { getPublicImageUrl } from '@/helpers/media';
import {
  getDashboardPathForRole,
  getNotificationsPathForRole,
  getProfilePathForRole,
} from '@/utils/roleRoutes';

const DashboardHeader: React.FC = () => {
  const { isAuthenticated, signout, role, staffType, user, profile } = useAuth();
  const { companyName, logoUrl } = useSiteSettings();
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  const toggleDrawer = useCallback(() => {
    setIsDrawerOpen((prev) => !prev);
  }, []);

  const userDisplayName = profile?.first_name || user?.first_name || user?.username || '';
  const userInitial = userDisplayName ? userDisplayName.charAt(0).toUpperCase() : 'U';
  const dashboardHref = getDashboardPathForRole(role, staffType);
  const profileHref = getProfilePathForRole(role);
  const notificationsHref = getNotificationsPathForRole(role, staffType);

  return (
    <header className="sticky top-0 z-50 w-full bg-white/70 backdrop-blur-2xl border-b border-white/50 shadow-[0_4px_25px_rgba(0,0,0,0.03)] transition-all duration-300">
      <div className="flex items-center justify-between px-4 py-3 md:px-8 w-full relative z-10">
        {/* Logo */}
        <Link
          href={dashboardHref}
          className="flex items-center gap-2.5 group"
        >
          <NextImage
            src={logoUrl}
            alt={companyName}
            width={220}
            height={145}
            priority
            key={logoUrl}
            className="h-12 sm:h-14 w-auto object-contain transition-transform duration-300 group-hover:scale-105"
          />
        </Link>

        {/* Right Side Controls */}
        <div className="flex items-center space-x-2 sm:space-x-4">
          {isAuthenticated ? (
            <>
              {/* Visit Main Site Link */}
              <Link
                href="/"
                className="hidden sm:inline-flex items-center justify-center px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold text-gray-700 hover:text-[#C2002F] hover:bg-white/80 backdrop-blur-md border border-gray-200/50 hover:border-orange-200/80 shadow-xs hover:shadow-sm transition-all duration-300 group"
              >
                <ExternalLinkIcon className="w-4 h-4 mr-2 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                Visit Store
              </Link>

              {/* Notification Button */}
              <Link
                href={notificationsHref}
                className="relative p-2.5 rounded-xl text-gray-600 hover:text-[#C2002F] hover:bg-white/80 border border-transparent hover:border-gray-200/60 transition-all duration-300"
                title={role === 'admin' ? 'Workflow Alerts' : 'Notifications'}
              >
                <svg
                  className="w-5 h-5"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
                  />
                </svg>
                <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-[#ff003eeb] ring-2 ring-white"></span>
              </Link>

              {/* User Profile Badge */}
              <Link
                href={profileHref}
                title={
                  role === 'admin'
                    ? 'Admin Profile'
                    : role === 'staff'
                    ? 'Staff Profile'
                    : 'My Profile'
                }
                className="flex items-center gap-2.5 p-1.5 pr-3.5 rounded-2xl hover:bg-white/80 border border-transparent hover:border-gray-200/60 transition-all duration-300"
              >
                <div className="w-8 h-8 rounded-xl overflow-hidden bg-gradient-to-tr from-[#FF003E] to-orange-400 flex items-center justify-center text-white font-bold text-xs shadow-sm shadow-orange-500/20 shrink-0">
                  {user && profile?.image_path ? (
                    <SafeImage
                      alt={userDisplayName}
                      className="w-full h-full object-cover"
                      images={[
                        {
                          image_path: getPublicImageUrl(
                            'profiles',
                            user.id,
                            profile.image_path
                          ),
                        },
                      ]}
                      fallback="/images/placeholder.jpg"
                      width={48}
                      height={48}
                    />
                  ) : (
                    <span>{userInitial}</span>
                  )}
                </div>
                {userDisplayName && (
                  <span className="hidden md:inline-block text-xs sm:text-sm font-semibold text-gray-800 max-w-[120px] truncate">
                    {userDisplayName}
                  </span>
                )}
              </Link>

              {/* Sign Out Button */}
              <button
                onClick={signout}
                className="hidden sm:inline-flex items-center justify-center px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold text-gray-700 hover:text-red-600 hover:bg-red-50/70 border border-transparent hover:border-red-200/60 transition-all duration-300 group"
                title="Sign Out"
              >
                <SignOutIcon className="w-4 h-4 mr-2 transition-transform duration-300 group-hover:translate-x-1" />
                Sign Out
              </button>
            </>
          ) : (
            <Link
              href="/signin"
              className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold text-white bg-gradient-to-r from-gray-900 to-gray-800 hover:from-[#FF003E] hover:to-orange-500 shadow-md hover:shadow-lg hover:shadow-orange-500/20 hover:-translate-y-0.5 transition-all duration-300 group"
            >
              <SignInIcon className="w-4 h-4 mr-2 transition-transform duration-300 group-hover:-translate-x-1" />
              Sign In
            </Link>
          )}

          {/* Mobile Menu Button */}
          <button
            onClick={toggleDrawer}
            className="md:hidden p-2.5 rounded-xl text-gray-700 hover:text-[#C2002F] hover:bg-[#FF003E]/10 border border-transparent hover:border-[#FF003E]/20 transition-all duration-300"
            aria-label="Open navigation menu"
          >
            <MenuIcon />
          </button>
        </div>
      </div>

      {/* Sidebar Overlay for Mobile */}
      {isDrawerOpen && (
        <div
          className="md:hidden fixed inset-0 z-40 bg-slate-900/30 backdrop-blur-xs transition-opacity"
          onClick={toggleDrawer}
        />
      )}

      {/* Mobile Drawer */}
      <div
        className="fixed top-0 right-0 z-50 w-72 h-full bg-white/90 backdrop-blur-3xl border-l border-white/50 shadow-[0_8px_30px_rgb(0,0,0,0.12)] transition-transform duration-500 ease-in-out"
        style={{
          transform: isDrawerOpen ? 'translateX(0)' : 'translateX(100%)',
        }}
      >
        <div className="flex items-center justify-between p-4 border-b border-gray-100/80">
          <span className="font-bold text-gray-900 text-sm tracking-wider">NAVIGATION</span>
          <button
            onClick={toggleDrawer}
            className="p-2 text-gray-400 hover:text-gray-900 hover:bg-gray-100 rounded-xl hover:rotate-90 transition-all duration-300"
            aria-label="Close menu"
          >
            <CloseIcon className="w-5 h-5" />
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
