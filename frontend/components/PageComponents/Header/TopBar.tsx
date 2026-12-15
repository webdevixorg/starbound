'use client';

import Link from 'next/link';
import { useSiteSettings } from '@/context/SiteSettingsContext';
import { useSelectedVehicle } from '@/context/VehicleContext';
import { LOGIVIS_BRAND, buildWhatsAppFitmentUrl } from '@/config/brand';

const TopBar = () => {
  const { topBarAnnouncement } = useSiteSettings();
  const { selectedVehicle, clearSelectedVehicle } = useSelectedVehicle();

  return (
    <nav className="relative bg-[#0F172A] text-slate-200 py-1.5 border-b border-slate-800 z-50 text-xs">
      <div className="container mx-auto flex justify-between items-center px-4 sm:px-8 gap-4">
        {/* Left / Vehicle Status or Dispatch Announcement */}
        <div className="flex items-center space-x-3 min-w-0">
          {selectedVehicle ? (
            <div className="flex items-center gap-1.5 bg-[#059669]/20 hover:bg-[#059669]/30 border border-[#059669]/50 text-white px-2.5 py-0.5 rounded-full text-xs font-semibold transition-all">
              <span className="w-2 h-2 rounded-full bg-[#10B981] shrink-0 animate-pulse" />
              <span className="text-emerald-300 font-bold shrink-0">Active Vehicle:</span>
              <Link
                href={`/shop?brand=${encodeURIComponent(selectedVehicle.brand)}&model=${encodeURIComponent(selectedVehicle.model)}`}
                className="hover:underline font-bold text-white truncate max-w-[180px] sm:max-w-xs"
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
                className="text-slate-300 hover:text-white rounded-full p-0.5 transition-colors ml-0.5"
                title="Clear vehicle filter"
                aria-label="Clear vehicle"
              >
                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          ) : (
            <span
              className="truncate text-xs text-slate-300 [&_a]:text-white [&_a]:hover:text-red-400"
              dangerouslySetInnerHTML={{ __html: topBarAnnouncement || '' }}
            />
          )}
        </div>

        {/* Right / Verified Contact, Help & Unified LKR Locale */}
        <div className="flex items-center space-x-5 shrink-0">
          <div className="flex items-center space-x-4">
            <Link href="/help-center" className="text-slate-300 hover:text-white transition-colors">
              Help Center
            </Link>
            <a
              href={buildWhatsAppFitmentUrl(null, selectedVehicle)}
              target="_blank"
              rel="noopener noreferrer"
              className="text-emerald-400 hover:text-emerald-300 font-semibold transition-colors"
            >
              WhatsApp Fitment
            </a>
            <a
              href={`mailto:${LOGIVIS_BRAND.email}`}
              className="hidden lg:inline text-slate-300 hover:text-white transition-colors"
            >
              {LOGIVIS_BRAND.email}
            </a>
          </div>
          <span className="h-3.5 w-px bg-slate-700" aria-hidden="true" />
          <span
            className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold text-white bg-slate-800 border border-slate-700 px-2 py-0.5 rounded"
            title="All prices in Sri Lankan Rupees (LKR)"
          >
            <span>LK</span>
            <span className="text-slate-400">•</span>
            <span>LKR (Rs.)</span>
          </span>
        </div>
      </div>
    </nav>
  );
};

export default TopBar;
