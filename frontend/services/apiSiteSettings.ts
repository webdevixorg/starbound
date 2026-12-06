import axiosInstance from './AxiosInstance';
import axiosInstanceNoAuth from './AxiosInstanceNoAuth';

// Adjust interface properties based on what your models define
export interface SiteConfiguration {
  id?: number;
  company_details?: Record<string, any>;
  social_links?: Record<string, any>;
  footer_links?: Record<string, any>;
  front_page_config?: Record<string, any>;
  main_menu?: any[];
  updated_at?: string;
}

const SITE_SETTINGS_TTL_MS = 5 * 60 * 1000; // 5 minutes
let cachedSiteSettings: SiteConfiguration | null = null;
let cachedAt = 0;
let inFlightRequest: Promise<SiteConfiguration> | null = null;

export const fetchSiteSettings = async (forceRefresh = false): Promise<SiteConfiguration> => {
  const now = Date.now();
  if (!forceRefresh && cachedSiteSettings && now - cachedAt < SITE_SETTINGS_TTL_MS) {
    return cachedSiteSettings;
  }

  if (!forceRefresh && inFlightRequest) {
    return inFlightRequest;
  }

  inFlightRequest = axiosInstanceNoAuth
    .get('site-settings/')
    .then((response) => {
      cachedSiteSettings = response.data;
      cachedAt = Date.now();
      return response.data;
    })
    .catch((error) => {
      console.error('Error fetching site settings:', error);
      throw error;
    })
    .finally(() => {
      inFlightRequest = null;
    });

  return inFlightRequest;
};

export const updateSiteSettings = async (
  data: Partial<SiteConfiguration>,
  token?: string
): Promise<SiteConfiguration> => {
  try {
    const config = token
      ? {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      : undefined;
    const response = await axiosInstance.put('site-settings/', data, config);
    cachedSiteSettings = response.data;
    cachedAt = Date.now();
    return response.data;
  } catch (error) {
    console.error('Error updating site settings:', error);
    throw error;
  }
};
