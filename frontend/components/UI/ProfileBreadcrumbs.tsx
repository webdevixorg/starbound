'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const ProfileBreadcrumbs = () => {
  const pathname = usePathname();
  
  if (!pathname) return null;

  // Split path and filter out empty strings
  const pathSegments = pathname.split('/').filter(Boolean);
  
  // If we're not inside a /profile route, don't show
  if (pathSegments[0] !== 'profile') return null;

  // If we are precisely at /profile (which redirects anyway) or /profile/dashboard
  // we might want to only show Home > Profile
  
  const segments = pathSegments.slice(1);

  return (
    <nav aria-label="Breadcrumb" className="mb-6 relative z-10">
      <ol className="flex items-center space-x-2 text-sm text-gray-500">
        <li>
          <Link href="/" className="hover:text-[#e05c0b] transition-colors">
            Home
          </Link>
        </li>
        <li className="flex items-center space-x-2">
          <svg className="w-4 h-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
          </svg>
          {segments.length === 0 || segments[0] === 'dashboard' ? (
             <span className="text-gray-900 font-medium">Profile</span>
          ) : (
             <Link href="/profile/dashboard" className="hover:text-[#e05c0b] transition-colors">
              Profile
            </Link>
          )}
        </li>
        
        {segments.map((segment, index) => {
          // Skip 'dashboard' since it is the root of the profile basically
          if (segment === 'dashboard') return null;
          
          // Format segment to be human-readable
          const formattedSegment = segment
            .split('-')
            .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
            .join(' ');

          const isLast = index === segments.length - 1;
          const href = `/profile/${segments.slice(0, index + 1).join('/')}`;

          return (
            <li key={segment} className="flex items-center space-x-2">
              <svg className="w-4 h-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
              {isLast ? (
                <span className="text-gray-900 font-medium">{formattedSegment}</span>
              ) : (
                <Link href={href} className="hover:text-[#e05c0b] transition-colors">
                  {formattedSegment}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
};

export default ProfileBreadcrumbs;
