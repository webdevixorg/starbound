'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { fetchSiteSettings } from '@/services/apiSiteSettings';
import { LOGIVIS_BRAND } from '@/config/brand';

export const SUPPORTED_CURRENCIES = [
  { code: 'LKR', label: 'LKR (Rs.)', symbol: 'Rs.' },
  { code: 'USD', label: 'USD ($)', symbol: '$' },
  { code: 'EUR', label: 'EUR (€)', symbol: '€' },
  { code: 'GBP', label: 'GBP (£)', symbol: '£' },
  { code: 'AUD', label: 'AUD (A$)', symbol: 'A$' },
  { code: 'CAD', label: 'CAD (C$)', symbol: 'C$' },
  { code: 'INR', label: 'INR (₹)', symbol: '₹' },
] as const;

const CURRENCY_SYMBOLS: Record<string, string> = {
  LKR: 'Rs.',
  USD: '$',
  EUR: '€',
  GBP: '£',
  AUD: 'A$',
  CAD: 'C$',
  INR: '₹',
};

const VALID_CODES = new Set(SUPPORTED_CURRENCIES.map((c) => c.code));

function normalizeCurrencyCode(raw?: string | null): string {
  const match = (raw || '').toUpperCase().match(/[A-Z]{3}/);
  const code = match ? match[0] : 'LKR';
  return VALID_CODES.has(code as any) ? code : 'LKR';
}

export function formatCurrencyAmount(num: number, currencyCode: string): string {
  const safeNum = Number.isFinite(num) ? num : 0;
  const code = normalizeCurrencyCode(currencyCode);
  const symbol = CURRENCY_SYMBOLS[code] || `${code} `;
  const isLkr = code === 'LKR';
  const formattedNumber = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: isLkr ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(safeNum);
  return isLkr ? `${symbol} ${formattedNumber}` : `${symbol}${formattedNumber}`;
}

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
    return { amount: num, formatted: formatCurrencyAmount(num, DEFAULT_CURRENCY) };
  },
  loading: true,
});

export const SiteSettingsProvider = ({ children }: { children: React.ReactNode }) => {
  const [companyName, setCompanyName] = useState<string>(LOGIVIS_BRAND.name);
  const [logoUrl, setLogoUrl] = useState<string>('/logo.png');
  const [topBarAnnouncement, setTopBarAnnouncement] = useState<string>(DEFAULT_ANNOUNCEMENT);
  const [baseCurrency, setBaseCurrency] = useState<string>(DEFAULT_CURRENCY);
  const [selectedCurrency, setSelectedCurrency] = useState<string>(DEFAULT_CURRENCY);
  const [exchangeRates, setExchangeRates] = useState<Record<string, number>>({ LKR: 1 });
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    let isCancelled = false;

    let savedCurrency: string | null = null;
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('selectedCurrency');
        if (stored && VALID_CODES.has(stored.toUpperCase() as any)) {
          savedCurrency = stored.toUpperCase();
          setSelectedCurrency(savedCurrency);
        }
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

        const apiCurrencyRaw = (data.company_details as any)?.currency;
        if (apiCurrencyRaw) {
          const normalizedBase = normalizeCurrencyCode(apiCurrencyRaw);
          setBaseCurrency(normalizedBase);
          if (!savedCurrency) {
            setSelectedCurrency(normalizedBase);
          }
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

  // Fetch live exchange rates whenever the store's baseCurrency changes
  useEffect(() => {
    let isCancelled = false;
    fetch(`/api/exchange-rates?base=${encodeURIComponent(baseCurrency)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((payload) => {
        if (isCancelled || !payload?.rates) return;
        setExchangeRates({
          ...payload.rates,
          [baseCurrency]: 1,
        });
      })
      .catch((err) => {
        console.warn('Failed to fetch exchange rates', err);
      });

    return () => {
      isCancelled = true;
    };
  }, [baseCurrency]);

  const handleSetSelectedCurrency = useCallback((currency: string) => {
    const normalized = normalizeCurrencyCode(currency);
    setSelectedCurrency(normalized);
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('selectedCurrency', normalized);
      } catch {
        // Ignore storage errors
      }
    }
  }, []);

  const convertPrice = useCallback(
    (amount: number | string | null | undefined) => {
      const cleanAmount = typeof amount === 'string' ? amount.replace(/,/g, '') : amount;
      const baseAmount = Number(cleanAmount) || 0;

      if (selectedCurrency === baseCurrency) {
        return {
          amount: baseAmount,
          formatted: formatCurrencyAmount(baseAmount, baseCurrency),
        };
      }

      const rate = exchangeRates[selectedCurrency];
      if (typeof rate === 'number' && Number.isFinite(rate) && rate > 0) {
        const converted = baseAmount * rate;
        return {
          amount: converted,
          formatted: formatCurrencyAmount(converted, selectedCurrency),
        };
      }

      // Fallback to base currency if exchange rate has not loaded yet
      return {
        amount: baseAmount,
        formatted: formatCurrencyAmount(baseAmount, baseCurrency),
      };
    },
    [baseCurrency, selectedCurrency, exchangeRates]
  );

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
