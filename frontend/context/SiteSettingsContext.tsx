'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import { fetchSiteSettings } from '@/services/apiSiteSettings';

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

const extractIsoCurrency = (currency: string | null | undefined, fallback = DEFAULT_CURRENCY): string => {
  const raw = (currency || fallback).trim().toUpperCase();
  const match = raw.match(/[A-Z]{3}/);
  return match ? match[0] : fallback;
};

export const SiteSettingsContext = createContext<SiteSettingsContextType>({
  companyName: 'Company Name', // fallback
  logoUrl: '/logo.png', // fallback
  topBarAnnouncement: 'Get Upto 25% Cashback On First Order: GET25OFF - <a href="/shop" class="underline hover:text-[#e05c0b]">SHOP NOW</a>',
  baseCurrency: DEFAULT_CURRENCY,
  selectedCurrency: DEFAULT_CURRENCY,
  setSelectedCurrency: () => {},
  exchangeRates: {},
  convertPrice: (amount: number | string | null | undefined) => {
    const num = Number(amount) || 0;
    const formatted = new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: DEFAULT_CURRENCY,
    })
      .format(num)
      .replace('LKR', 'රු');
    return { amount: num, formatted };
  },
  loading: true,
});

export const SiteSettingsProvider = ({ children }: { children: React.ReactNode }) => {
  const [companyName, setCompanyName] = useState('Company Name');
  const [logoUrl, setLogoUrl] = useState('/logo.png');
  const [topBarAnnouncement, setTopBarAnnouncement] = useState('Get Upto 25% Cashback On First Order: GET25OFF - <a href="/shop" class="underline hover:text-[#e05c0b]">SHOP NOW</a>');
  const [baseCurrency, setBaseCurrency] = useState(DEFAULT_CURRENCY);
  const [selectedCurrency, setSelectedCurrency] = useState(DEFAULT_CURRENCY);
  const [exchangeRates, setExchangeRates] = useState<Record<string, number>>({});
  const [ratesBaseCurrency, setRatesBaseCurrency] = useState<string>('');
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isCancelled = false;

    fetchSiteSettings()
      .then((data) => {
        if (isCancelled) return;

        if (data.company_details?.name) {
          setCompanyName(data.company_details.name);
        }
        if (data.company_details?.logo_url) {
          setLogoUrl(data.company_details.logo_url);
        }
        if (data.company_details?.top_bar_announcement) {
          setTopBarAnnouncement(data.company_details.top_bar_announcement);
        }

        const resolvedBase = extractIsoCurrency(data.company_details?.currency, DEFAULT_CURRENCY);
        setBaseCurrency(resolvedBase);

        // Only initialize selectedCurrency from localStorage if valid; otherwise match store base currency
        const savedCurrency = typeof window !== 'undefined' ? localStorage.getItem('selectedCurrency') : null;
        if (savedCurrency) {
          setSelectedCurrency(extractIsoCurrency(savedCurrency, resolvedBase));
        } else {
          setSelectedCurrency(resolvedBase);
        }
      })
      .catch((err) => {
        console.error('Failed to load site settings', err);
      })
      .finally(() => {
        if (!isCancelled) {
          setSettingsLoaded(true);
          setLoading(false);
        }
      });

    return () => {
      isCancelled = true;
    };
  }, []);

  // Fetch exchange rates only after site settings load, and abort stale requests if baseCurrency changes
  useEffect(() => {
    if (!settingsLoaded || !baseCurrency) return;

    const cleanBase = extractIsoCurrency(baseCurrency, DEFAULT_CURRENCY);
    const lowerBase = cleanBase.toLowerCase();
    const controller = new AbortController();

    // Clear rates from any previous base currency so we never apply mismatched rates
    setExchangeRates({});
    setRatesBaseCurrency('');

    // Call our internal Next.js API route to fetch rates server-side
    // This bypasses any client-side CORS or Ad-blocker network issues!
    fetch(`/api/exchange-rates?base=${encodeURIComponent(lowerBase)}`, {
      signal: controller.signal,
    })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data) => {
        if (!controller.signal.aborted && data && data.success && data.rates) {
          setExchangeRates(data.rates);
          setRatesBaseCurrency(cleanBase);
        }
      })
      .catch((err) => {
        if (err?.name === 'AbortError') return;
        console.warn(`Internal exchange rate proxy failed (fallback to 1:1). Details: ${err.message}`);
      });

    return () => {
      controller.abort();
    };
  }, [settingsLoaded, baseCurrency]);

  // Handle saving selectedCurrency
  const handleSetSelectedCurrency = (currency: string) => {
    const clean = extractIsoCurrency(currency, baseCurrency);
    setSelectedCurrency(clean);
    if (typeof window !== 'undefined') {
      localStorage.setItem('selectedCurrency', clean);
    }
  };

  const convertPrice = (amount: number | string | null | undefined) => {
    // Strip commas if the amount is a formatted string (e.g., "6,500.00" -> "6500.00")
    const cleanAmount = typeof amount === 'string' ? amount.replace(/,/g, '') : amount;
    const numAmount = Number(cleanAmount) || 0;

    const cleanBase = extractIsoCurrency(baseCurrency, DEFAULT_CURRENCY);
    const cleanCurrency = extractIsoCurrency(selectedCurrency, cleanBase);

    // Same currency as store base must NEVER be multiplied by an exchange rate
    const rate =
      cleanCurrency === cleanBase
        ? 1
        : ratesBaseCurrency === cleanBase
          ? exchangeRates[cleanCurrency] || 1
          : 1;

    const convertedAmount = numAmount * rate;
    let formatted = new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: cleanCurrency,
    }).format(convertedAmount);

    if (cleanCurrency === 'LKR') {
      formatted = formatted.replace('LKR', 'රු');
    }

    return { amount: convertedAmount, formatted };
  };

  return (
    <SiteSettingsContext.Provider value={{
      companyName,
      logoUrl,
      topBarAnnouncement,
      baseCurrency,
      selectedCurrency,
      setSelectedCurrency: handleSetSelectedCurrency,
      exchangeRates,
      convertPrice,
      loading
    }}>
      {children}
    </SiteSettingsContext.Provider>
  );
};

export const useSiteSettings = () => useContext(SiteSettingsContext);
