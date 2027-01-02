'use client';

import Link from 'next/link';
import { SUPPORTED_CURRENCIES, useSiteSettings } from '@/context/SiteSettingsContext';
import { useSelectedVehicle } from '@/context/VehicleContext';
import { LOGIVIS_BRAND, buildWhatsAppFitmentUrl } from '@/config/brand';
import { sanitizeInlineHtml } from '@/utils/sanitizeHtml';

const TopBar = () => {
  const { topBarAnnouncement, selectedCurrency, setSelectedCurrency } = useSiteSettings();
  const { selectedVehicle, clearSelectedVehicle } = useSelectedVehicle();

  return (
    <nav className="relative bg-[#E8EEF5]/90 backdrop-blur-md text-[#334155] py-1.5 border-b border-slate-200/80 z-50 text-xs">
      <div className="container mx-auto flex justify-between items-center px-4 sm:px-8 gap-4">
        {/* Left / Vehicle Status or Dispatch Announcement */}
        <div className="flex items-center space-x-3 min-w-0">
          {selectedVehicle ? (
            <div className="flex items-center gap-1.5 bg-emerald-50/90 hover:bg-emerald-100/80 border border-emerald-200 text-[#0F172A] px-2.5 py-0.5 rounded-full text-xs font-semibold transition-all shadow-2xs">
              <span className="w-2 h-2 rounded-full bg-[#059669] shrink-0" />
              <span className="text-[#047857] font-bold shrink-0">Active Vehicle:</span>
              <Link
                href={`/shop?brand=${encodeURIComponent(selectedVehicle.brand)}&model=${encodeURIComponent(selectedVehicle.model)}`}
                className="hover:underline font-bold text-[#0F172A] truncate max-w-[180px] sm:max-w-xs"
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
                className="text-slate-500 hover:text-[#0F172A] rounded-full p-0.5 transition-colors ml-0.5"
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
              className="truncate text-xs text-[#334155] [&_a]:text-[#C2002F] [&_a]:hover:text-[#0B1320]"
              dangerouslySetInnerHTML={{ __html: sanitizeInlineHtml(topBarAnnouncement) }}
            />
          )}
        </div>

        {/* Right / Verified Contact, Help & Currency Switcher */}
        <div className="flex items-center space-x-5 shrink-0">
          <div className="flex items-center space-x-4">
            <Link href="/help-center" className="text-[#334155] hover:text-[#C2002F] font-medium transition-colors">
              Help Center
            </Link>
            <a
              href={buildWhatsAppFitmentUrl(null, selectedVehicle)}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#047857] hover:text-[#065F46] font-semibold transition-colors"
            >
              WhatsApp Fitment
            </a>
            <a
              href={`mailto:${LOGIVIS_BRAND.email}`}
              className="hidden lg:inline text-[#334155] hover:text-[#C2002F] transition-colors"
            >
              {LOGIVIS_BRAND.email}
            </a>
          </div>
          <span className="h-3.5 w-px bg-slate-300" aria-hidden="true" />
          <label className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-[#0B1320] bg-white/85 border border-[#DCE3EC] px-2 py-0.5 rounded-md shadow-2xs">
            <span className="sr-only">Display Currency</span>
            <select
              aria-label="Select display currency"
              value={selectedCurrency}
              onChange={(e) => setSelectedCurrency(e.target.value)}
              className="bg-transparent text-[#0B1320] font-mono text-[11px] font-semibold outline-none cursor-pointer pr-1"
            >
              {SUPPORTED_CURRENCIES.map((cur) => (
                <option key={cur.code} value={cur.code}>
                  {cur.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>
    </nav>
  );
};

export default TopBar;
