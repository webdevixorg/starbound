'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import { fetchSiteSettings } from '@/services/apiSiteSettings';

interface SiteSettingsContextType {
  companyName: string;
  logoUrl: string;
  loading: boolean;
}

export const SiteSettingsContext = createContext<SiteSettingsContextType>({
  companyName: 'Company Name', // fallback
  logoUrl: '/logo.png', // fallback
  loading: true,
});

export const SiteSettingsProvider = ({ children }: { children: React.ReactNode }) => {
  const [companyName, setCompanyName] = useState('Company Name');
  const [logoUrl, setLogoUrl] = useState('/logo.png');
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
      })
      .catch((err) => {
        console.error('Failed to load site settings', err);
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  return (
    <SiteSettingsContext.Provider value={{ companyName, logoUrl, loading }}>
      {children}
    </SiteSettingsContext.Provider>
  );
};

export const useSiteSettings = () => useContext(SiteSettingsContext);
