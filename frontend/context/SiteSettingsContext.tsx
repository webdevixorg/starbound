'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import { fetchSiteSettings } from '@/services/apiSiteSettings';
import { LOGIVIS_BRAND } from '@/config/brand';

interface SiteSettingsContextType {
  companyName: string;
  logoUrl: string;
  topBarAnnouncement: string;
  baseCurrency: string;
  selectedCurrency: string;
  setSelectedCurrency: (currency: string) => void;
  exchangeRates: Record<string, number>;
  convertPrice: (amount: number | string | null | undefined) => { amount: number; formatted: string };
  loading: boolean;
}

const DEFAULT_CURRENCY = 'LKR';
const DEFAULT_ANNOUNCEMENT =
  '100% Genuine OEM Parts & Tier-1 Car Care • 1–2 Day Island-Wide Courier Across Sri Lanka • <a href="/shop" class="underline font-semibold hover:text-[#0369A1]">Free Delivery Over Rs. 5,000</a>';

const formatLkr = (num: number): string => {
  const safeNum = Number.isFinite(num) ? num : 0;
  const formattedNumber = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(safeNum);
  return `Rs. ${formattedNumber}`;
};

export const SiteSettingsContext = createContext<SiteSettingsContextType>({
  companyName: LOGIVIS_BRAND.name,
  logoUrl: '/logo.png',
  topBarAnnouncement: DEFAULT_ANNOUNCEMENT,
  baseCurrency: DEFAULT_CURRENCY,
  selectedCurrency: DEFAULT_CURRENCY,
  setSelectedCurrency: () => {},
  exchangeRates: { LKR: 1 },
  convertPrice: (amount: number | string | null | undefined) => {
    const cleanAmount = typeof amount === 'string' ? amount.replace(/,/g, '') : amount;
    const num = Number(cleanAmount) || 0;
    return { amount: num, formatted: formatLkr(num) };
  },
  loading: true,
});

export const SiteSettingsProvider = ({ children }: { children: React.ReactNode }) => {
  const [companyName, setCompanyName] = useState<string>(LOGIVIS_BRAND.name);
  const [logoUrl, setLogoUrl] = useState<string>('/logo.png');
  const [topBarAnnouncement, setTopBarAnnouncement] = useState<string>(DEFAULT_ANNOUNCEMENT);
  const [baseCurrency] = useState<string>(DEFAULT_CURRENCY);
  const [selectedCurrency, setSelectedCurrency] = useState<string>(DEFAULT_CURRENCY);
  const [exchangeRates] = useState<Record<string, number>>({ LKR: 1 });
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    let isCancelled = false;

    // Enforce LKR across any previously cached USD currency state
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('selectedCurrency', DEFAULT_CURRENCY);
      } catch {
        // Ignore storage errors
      }
    }

    fetchSiteSettings()
      .then((data) => {
        if (isCancelled) return;

        const apiName = data.company_details?.name?.trim();
        if (
          apiName &&
          !apiName.toLowerCase().includes('starbound') &&
          apiName.toLowerCase() !== 'company name'
        ) {
          setCompanyName(apiName);
        }
        if (data.company_details?.logo_url) {
          setLogoUrl(data.company_details.logo_url);
        }
        const apiAnnouncement = data.company_details?.top_bar_announcement?.trim();
        if (
          apiAnnouncement &&
          !apiAnnouncement.toLowerCase().includes('starbound') &&
          !apiAnnouncement.includes('GET25OFF')
        ) {
          setTopBarAnnouncement(apiAnnouncement);
        }
      })
      .catch((err) => {
        console.error('Failed to load site settings', err);
      })
      .finally(() => {
        if (!isCancelled) {
          setLoading(false);
        }
      });

    return () => {
      isCancelled = true;
    };
  }, []);

  const handleSetSelectedCurrency = (_currency: string) => {
    setSelectedCurrency(DEFAULT_CURRENCY);
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('selectedCurrency', DEFAULT_CURRENCY);
      } catch {
        // Ignore storage errors
      }
    }
  };

  const convertPrice = (amount: number | string | null | undefined) => {
    const cleanAmount = typeof amount === 'string' ? amount.replace(/,/g, '') : amount;
    const numAmount = Number(cleanAmount) || 0;
    return { amount: numAmount, formatted: formatLkr(numAmount) };
  };

  return (
    <SiteSettingsContext.Provider
      value={{
        companyName,
        logoUrl,
        topBarAnnouncement,
        baseCurrency,
        selectedCurrency,
        setSelectedCurrency: handleSetSelectedCurrency,
        exchangeRates,
        convertPrice,
        loading,
      }}
    >
      {children}
    </SiteSettingsContext.Provider>
  );
};

export const useSiteSettings = () => useContext(SiteSettingsContext);
