'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import { fetchSiteSettings } from '@/services/apiSiteSettings';

interface SiteSettingsContextType {
  companyName: string;
  logoUrl: string;
  topBarAnnouncement: string;
  loading: boolean;
}

export const SiteSettingsContext = createContext<SiteSettingsContextType>({
  companyName: 'Company Name', // fallback
  logoUrl: '/logo.png', // fallback
  topBarAnnouncement: 'Get Upto 25% Cashback On First Order: GET25OFF - <a href="/shop" class="underline hover:text-[#e05c0b]">SHOP NOW</a>',
  loading: true,
});

export const SiteSettingsProvider = ({ children }: { children: React.ReactNode }) => {
  const [companyName, setCompanyName] = useState('Company Name');
  const [logoUrl, setLogoUrl] = useState('/logo.png');
  const [topBarAnnouncement, setTopBarAnnouncement] = useState('Get Upto 25% Cashback On First Order: GET25OFF - <a href="/shop" class="underline hover:text-[#e05c0b]">SHOP NOW</a>');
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
      })
      .catch((err) => {
        console.error('Failed to load site settings', err);
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  return (
    <SiteSettingsContext.Provider value={{ companyName, logoUrl, topBarAnnouncement, loading }}>
      {children}
    </SiteSettingsContext.Provider>
  );
};

export const useSiteSettings = () => useContext(SiteSettingsContext);
