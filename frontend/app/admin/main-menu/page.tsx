'use client';

import React, { useState, useEffect } from 'react';
import { fetchSiteSettings, updateSiteSettings } from '@/services/apiSiteSettings';
import { headerMenuItems } from '@/lists/headerMenuItems';
import MenuBuilder from '@/components/Admin/MenuBuilder/MenuBuilder';
import { HeaderMenuItem } from '@/components/Admin/MenuBuilder/MenuItemModal';

export default function MainMenuSettings() {
  const [initialMenu, setInitialMenu] = useState<HeaderMenuItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    const loadSettings = async () => {
      try {
        const data = await fetchSiteSettings();
        if (data.main_menu && Array.isArray(data.main_menu) && data.main_menu.length > 0) {
          setInitialMenu(data.main_menu as HeaderMenuItem[]);
        } else {
          // Fallback to static menu template if none in database
          const staticMenu = await headerMenuItems();
          setInitialMenu(staticMenu as HeaderMenuItem[]);
        }
      } catch (err) {
        console.error('Failed to load settings from API, using static defaults', err);
        const staticMenu = await headerMenuItems();
        setInitialMenu(staticMenu as HeaderMenuItem[]);
      } finally {
        setIsLoading(false);
      }
    };
    loadSettings();
  }, []);

  const handleSaveMenu = async (newMenu: HeaderMenuItem[]) => {
    setMessage(null);
    try {
      const token = localStorage.getItem('access_token') || '';
      await updateSiteSettings({
        main_menu: newMenu
      }, token);
      
      setMessage({ 
        type: 'success', 
        text: 'Main menu saved successfully!' 
      });
    } catch (err: any) {
      setMessage({ 
        type: 'error', 
        text: err.message || 'Failed to save menu. Please try again.'
      });
      throw err; // Re-throw to inform MenuBuilder of failure
    } finally {
      setTimeout(() => setMessage(null), 4000);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50/50 pb-20 font-sans">
      {/* Sticky Header */}
      <div className="sticky top-0 z-50 backdrop-blur-md bg-white/80 border-b border-gray-200/60 shadow-sm transition-all duration-300">
        <div className="mx-auto px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold bg-gradient-to-r from-gray-900 to-gray-700 bg-clip-text text-transparent flex items-center gap-2">
              <svg className="w-6 h-6 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16M4 18h7" />
              </svg>
              Main Menu Settings
            </h1>
            <p className="text-sm text-gray-500 mt-1">Configure the main site navigation using the Visual Builder.</p>
          </div>
        </div>
      </div>

      <div className="mx-auto px-6 mt-8 space-y-8">
        
        {/* Messages */}
        <div className={`transition-all duration-500 transform ${message ? 'translate-y-0 opacity-100 scale-100' : '-translate-y-4 opacity-0 scale-95 pointer-events-none h-0 overflow-hidden'}`}>
          {message && (
            <div className={`p-4 rounded-xl border flex items-center gap-3 shadow-sm ${
              message.type === 'success' ? 'bg-emerald-50/80 border-emerald-200 text-emerald-800' : 'bg-red-50/80 border-red-200 text-red-800'
            }`}>
              {message.type === 'success' ? (
                <svg className="w-5 h-5 text-emerald-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
              ) : (
                <svg className="w-5 h-5 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
              )}
              <p className="font-medium">{message.text}</p>
            </div>
          )}
        </div>

        {/* Builder */}
        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-20">
            <svg className="animate-spin h-8 w-8 text-indigo-500 mb-4" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
            <p className="text-gray-500 font-medium">Loading menu configuration...</p>
          </div>
        ) : (
          <MenuBuilder 
            initialMenu={initialMenu} 
            onSaveMenu={handleSaveMenu} 
          />
        )}

      </div>
    </div>
  );
}
