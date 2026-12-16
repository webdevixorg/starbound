'use client';

import React, { useState, useContext } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { SidebarContext } from './ProfileSidebar';

interface SidebarItemProps {
  icon: React.ReactNode;
  text: string;
  href: string;
  alert?: boolean;
  subLinks?: { href: string; label: string }[];
}

export function SidebarItem({
  icon,
  text,
  href,
  alert,
  subLinks,
}: SidebarItemProps) {
  const { expanded, setExpanded } = useContext(SidebarContext);
  const [isSubmenuOpen, setIsSubmenuOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  
  // Also consider submenu items when determining if active
  const isActive = pathname === href || subLinks?.some(link => pathname === link.href);

  const handleSubmenuToggle = () => {
    setIsSubmenuOpen((prev) => !prev);
  };

  const handleMainItemClick = () => {
    if (subLinks) {
      if (!expanded) setExpanded(true);
      handleSubmenuToggle();
    } else {
      router.push(href);
    }
  };

  return (
    <li className="relative group/item">
      <div
        className={`relative flex items-center justify-between py-2.5 px-3 font-semibold rounded-xl cursor-pointer transition-all duration-300 overflow-hidden ${
          isActive
            ? 'bg-gradient-to-r from-gray-900 to-gray-800 text-white shadow-lg shadow-gray-900/20 ring-1 ring-gray-900/10'
            : 'text-gray-600 hover:bg-white hover:text-gray-900 hover:shadow-sm ring-1 ring-transparent hover:ring-gray-900/5'
        }`}
        onClick={handleMainItemClick}
      >
        {/* Subtle inner gradient glow for active state */}
        {isActive && (
          <div className="absolute inset-0 bg-gradient-to-r from-white/10 to-transparent opacity-50" />
        )}
        
        <div className="flex items-center gap-3 overflow-hidden whitespace-nowrap w-full relative z-10">
          {/* Notification Dot */}
          {alert && (
            <div
              className={`absolute w-2 h-2 rounded-full bg-[#ff003eeb] border-2 border-white top-2 ${
                expanded ? 'left-2.5' : 'left-5'
              } z-10 animate-pulse`}
            />
          )}

          {/* Icon */}
          <div className={`flex items-center justify-center min-w-[24px] transition-transform duration-300 ${!expanded && isActive ? 'scale-110' : ''} ${!expanded && 'mx-auto'}`}>
             <span className={`${isActive ? 'text-white' : 'text-gray-400 group-hover/item:text-[#C2002F]'} transition-colors duration-300`}>
               {icon}
             </span>
          </div>

          {/* Text */}
          <span
            className={`text-sm transition-all duration-300 ${
              expanded ? 'opacity-100 w-full' : 'opacity-0 w-0 hidden'
            }`}
          >
            {text}
          </span>
        </div>

        {/* Submenu Caret */}
        {subLinks && expanded && (
          <button 
            className={`shrink-0 ml-2 p-1 rounded-md transition-transform duration-300 ${isSubmenuOpen ? 'rotate-180' : ''} ${isActive ? 'text-white/70 hover:text-white' : 'text-gray-400 hover:text-gray-900'}`} 
            onClick={(e) => {
               e.stopPropagation();
               handleSubmenuToggle();
            }}
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M19.5 9L12 16.5L4.5 9" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </button>
        )}
      </div>

      {/* Tooltip for collapsed state */}
      {!expanded && (
        <div
          className={`absolute left-full top-1/2 -translate-y-1/2 ml-4 px-3 py-2 bg-gray-900 text-white text-xs font-semibold rounded-lg shadow-xl shadow-black/10 whitespace-nowrap opacity-0 -translate-x-2 invisible group-hover/item:opacity-100 group-hover/item:translate-x-0 group-hover/item:visible transition-all duration-300 z-50`}
        >
          {/* Tooltip Arrow */}
          <div className="absolute top-1/2 -left-1 -translate-y-1/2 w-2 h-2 bg-gray-900 rotate-45" />
          {text}
        </div>
      )}

      {/* Submenu */}
      {subLinks && expanded && (
        <div 
          className={`overflow-hidden transition-all duration-500 ease-in-out ${isSubmenuOpen ? 'max-h-96 opacity-100 mt-1 mb-1' : 'max-h-0 opacity-0'}`}
        >
          <ul className="relative space-y-1 py-1 pl-11 before:absolute before:left-[23px] before:top-1 before:bottom-2 before:w-[2px] before:bg-gray-200/80 before:rounded-full">
            {subLinks.map((subLink) => {
              const isSubActive = pathname === subLink.href;
              return (
                <li key={subLink.href} className="relative z-10">
                  <Link
                    href={subLink.href}
                    className={`flex items-center text-[13px] py-1.5 px-3 transition-colors duration-150 ${
                      isSubActive
                        ? 'text-gray-900 font-bold'
                        : 'text-gray-600 font-normal hover:text-gray-900'
                    }`}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <span className="truncate">{subLink.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </li>
  );
}
