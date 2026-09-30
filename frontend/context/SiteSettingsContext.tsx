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

export const SiteSettingsContext = createContext<SiteSettingsContextType>({
  companyName: 'Company Name', // fallback
  logoUrl: '/logo.png', // fallback
  topBarAnnouncement: 'Get Upto 25% Cashback On First Order: GET25OFF - <a href="/shop" class="underline hover:text-[#e05c0b]">SHOP NOW</a>',
  baseCurrency: 'USD',
  selectedCurrency: 'USD',
  setSelectedCurrency: () => {},
  exchangeRates: {},
  convertPrice: (amount: number | string | null | undefined) => {
    const num = Number(amount) || 0;
    return { amount: num, formatted: `$${num}` };
  },
  loading: true,
});

export const SiteSettingsProvider = ({ children }: { children: React.ReactNode }) => {
  const [companyName, setCompanyName] = useState('Company Name');
  const [logoUrl, setLogoUrl] = useState('/logo.png');
  const [topBarAnnouncement, setTopBarAnnouncement] = useState('Get Upto 25% Cashback On First Order: GET25OFF - <a href="/shop" class="underline hover:text-[#e05c0b]">SHOP NOW</a>');
  const [baseCurrency, setBaseCurrency] = useState('USD');
  const [selectedCurrency, setSelectedCurrency] = useState('USD');
  const [exchangeRates, setExchangeRates] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchSiteSettings()
      .then((data) => {
        if (data.company_details?.name) {
          setCompanyName(data.company_details.name);
        }
        if (data.company_details?.logo_url) {
          setLogoUrl(data.company_details.logo_url);
        }
        if (data.company_details?.top_bar_announcement) {
          setTopBarAnnouncement(data.company_details.top_bar_announcement);
        }
        if (data.company_details?.currency) {
          setBaseCurrency(data.company_details.currency);
          
          // Only initialize selectedCurrency if it's not already in localStorage
          const savedCurrency = typeof window !== 'undefined' ? localStorage.getItem('selectedCurrency') : null;
          if (savedCurrency) {
            setSelectedCurrency(savedCurrency);
          } else {
            setSelectedCurrency(data.company_details.currency);
          }
        }
      })
      .catch((err) => {
        console.error('Failed to load site settings', err);
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  // Fetch exchange rates whenever baseCurrency changes
  useEffect(() => {
    if (baseCurrency) {
      const lowerBase = baseCurrency.trim().toLowerCase();
      
      // Call our internal Next.js API route to fetch rates server-side
      // This bypasses any client-side CORS or Ad-blocker network issues!
      fetch(`/api/exchange-rates?base=${encodeURIComponent(lowerBase)}`)
        .then((res) => {
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          return res.json();
        })
        .then((data) => {
          if (data && data.success && data.rates) {
            setExchangeRates(data.rates);
          }
        })
        .catch((err) => {
          console.warn(`Internal exchange rate proxy failed (fallback to 1:1). Details: ${err.message}`);
        });
    }
  }, [baseCurrency]);

  // Handle saving selectedCurrency
  const handleSetSelectedCurrency = (currency: string) => {
    setSelectedCurrency(currency);
    if (typeof window !== 'undefined') {
      localStorage.setItem('selectedCurrency', currency);
    }
  };

  const convertPrice = (amount: number | string | null | undefined) => {
    // Strip commas if the amount is a formatted string (e.g., "6,500.00" -> "6500.00")
    const cleanAmount = typeof amount === 'string' ? amount.replace(/,/g, '') : amount;
    const numAmount = Number(cleanAmount) || 0;
    
    // Extract the 3-letter ISO code using Regex to support any formatting (e.g., "$ USD", "LKR - රු")
    const rawCurrency = (selectedCurrency || 'USD').trim().toUpperCase();
    const match = rawCurrency.match(/[A-Z]{3}/);
    const cleanCurrency = match ? match[0] : 'USD';
    
    const rate = exchangeRates[cleanCurrency] || 1;
    
    // Debug output for server logs
    console.log(`[DEBUG] convertPrice -> amount: ${amount}, cleanCurrency: ${cleanCurrency}, rate: ${rate}`);
    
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
