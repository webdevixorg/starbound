'use client';
import { useState, useEffect } from 'react';
import Link from 'next/link';

import SafeImage from '@/components/UI/SafeImage';
import { useSiteSettings } from '@/context/SiteSettingsContext';
import { useSelectedVehicle } from '@/context/VehicleContext';

const TopBar = () => {
  const [currencyOpen, setCurrencyOpen] = useState(false);
  const [languageOpen, setLanguageOpen] = useState(false);
  const [selectedCurrency, setSelectedCurrency] = useState('USD');
  const [selectedLanguage, setSelectedLanguage] = useState('EN');
  
  const { topBarAnnouncement } = useSiteSettings();
  const { selectedVehicle, clearSelectedVehicle } = useSelectedVehicle();

  // Load values from localStorage on client side
  useEffect(() => {
    if (typeof window !== 'undefined') {
      setSelectedCurrency(localStorage.getItem('currency') || 'USD');
      setSelectedLanguage(localStorage.getItem('language') || 'EN');
    }
  }, []);

  // Save to localStorage when values change
  useEffect(() => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('currency', selectedCurrency);
    }
  }, [selectedCurrency]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('language', selectedLanguage);
    }
  }, [selectedLanguage]);

  return (
    <nav className="relative bg-surface-muted text-gray-700 py-1.5 border-b border-gray-200 z-50 text-xs sm:text-sm">
      <div className="container mx-auto flex justify-between items-center px-4 sm:px-8 gap-4">
        {/* Left / Vehicle Status */}
        <div className="flex items-center space-x-3 min-w-0">
          {selectedVehicle ? (
            <div className="flex items-center gap-1.5 bg-orange-50/90 hover:bg-orange-100/90 border border-orange-200/90 text-gray-800 px-2.5 py-0.5 rounded-full text-xs font-semibold shadow-2xs transition-all">
              <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0 animate-pulse" />
              <span className="text-[#e05c0b] font-bold shrink-0">Vehicle:</span>
              <Link
                href={`/shop?brand=${encodeURIComponent(selectedVehicle.brand)}&model=${encodeURIComponent(selectedVehicle.model)}`}
                className="hover:text-[#e05c0b] hover:underline font-extrabold text-slate-900 truncate max-w-[180px] sm:max-w-xs"
                title={`${selectedVehicle.brand} ${selectedVehicle.model} ${selectedVehicle.engine ? `(${selectedVehicle.engine})` : ''}`}
              >
                {selectedVehicle.brand} {selectedVehicle.model.split('(')[0].trim()}
              </Link>
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  clearSelectedVehicle();
                }}
                className="text-gray-400 hover:text-red-600 hover:bg-white rounded-full p-0.5 transition-colors ml-0.5"
                title="Clear vehicle filter"
                aria-label="Clear vehicle"
              >
                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          ) : topBarAnnouncement ? (
            <span
              className="truncate text-xs text-gray-600"
              dangerouslySetInnerHTML={{ __html: topBarAnnouncement || '' }}
            />
          ) : (
            <Link
              href="/#vehicle-finder"
              className="inline-flex items-center gap-1.5 text-xs text-gray-500 hover:text-[#e05c0b] font-medium transition-colors"
            >
              <span className="text-[#e05c0b]">🚗</span>
              <span className="hidden sm:inline">Select your vehicle for guaranteed fitment</span>
              <span className="sm:hidden">Select vehicle</span>
            </Link>
          )}
        </div>

        <div className="flex items-center space-x-6">
          {/* Help & Order Tracking */}
          <div className="flex space-x-4">
            <Link href="/help-center" className="hover:underline">
              Help Center
            </Link>
            <a href="#" className="hover:underline">
              Order Tracking
            </a>
          </div>
          {/* Currency Selector */}
          <div className="relative">
            <button
              onClick={() => setCurrencyOpen(!currencyOpen)}
              className="flex items-center space-x-1"
            >
              {selectedCurrency} <span>&#9662;</span>
            </button>
            {currencyOpen && (
              <ul className="absolute bg-white text-gray-900 mt-2 shadow-md rounded-md py-2 w-28">
                <li>
                  <button
                    onClick={() => {
                      setSelectedCurrency('EUR');
                      setCurrencyOpen(false);
                    }}
                    className="block px-4 py-1 hover:bg-gray-200 w-full text-left"
                  >
                    EUR
                  </button>
                </li>
                <li>
                  <button
                    onClick={() => {
                      setSelectedCurrency('USD');
                      setCurrencyOpen(false);
                    }}
                    className="block px-4 py-1 hover:bg-gray-200 w-full text-left"
                  >
                    USD
                  </button>
                </li>
              </ul>
            )}
          </div>
          {/* Language Selector */}
          <div className="relative">
            <button
              onClick={() => setLanguageOpen(!languageOpen)}
              className="flex items-center space-x-1"
            >
              <SafeImage
                alt={selectedLanguage}
                className="w-5 h-5 rounded-full"
                images={[
                  {
                    image_path: `/images/flags/4x3/${
                      selectedLanguage === 'EN'
                        ? 'gb'
                        : selectedLanguage === 'FR'
                          ? 'fr'
                          : selectedLanguage === 'ES'
                            ? 'es'
                            : '1'
                    }.svg`,
                  },
                ]}
                width={300}
                height={300}
              />
              <span>{selectedLanguage}</span> <span>&#9662;</span>
            </button>
            {languageOpen && (
              <ul className="absolute bg-white text-gray-900 mt-2 shadow-md rounded-md py-2 w-36">
                <li>
                  <button
                    onClick={() => {
                      setSelectedLanguage('EN');
                      setLanguageOpen(false);
                    }}
                    className="block px-4 py-1 hover:bg-gray-200 w-full text-left"
                  >
                    English
                  </button>
                </li>
                <li>
                  <button
                    onClick={() => {
                      setSelectedLanguage('FR');
                      setLanguageOpen(false);
                    }}
                    className="block px-4 py-1 hover:bg-gray-200 w-full text-left"
                  >
                    Français
                  </button>
                </li>
                <li>
                  <button
                    onClick={() => {
                      setSelectedLanguage('ES');
                      setLanguageOpen(false);
                    }}
                    className="block px-4 py-1 hover:bg-gray-200 w-full text-left"
                  >
                    Español
                  </button>
                </li>
              </ul>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
};

export default TopBar;
