import axios from 'axios';
import { NEXT_PUBLIC_API_URL } from '@/utils/env';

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

export const fetchSiteSettings = async (): Promise<SiteConfiguration> => {
  try {
    const response = await axios.get(`${NEXT_PUBLIC_API_URL}/site-settings/`);
    return response.data;
  } catch (error) {
    console.error('Error fetching site settings:', error);
    throw error;
  }
};

export const updateSiteSettings = async (data: Partial<SiteConfiguration>, token: string): Promise<SiteConfiguration> => {
  try {
    const response = await axios.put(`${NEXT_PUBLIC_API_URL}/site-settings/`, data, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
    return response.data;
  } catch (error) {
    console.error('Error updating site settings:', error);
    throw error;
  }
};
