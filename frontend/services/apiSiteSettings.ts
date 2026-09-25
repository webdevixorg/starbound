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

export const fetchSiteSettings = async (): Promise<SiteConfiguration> => {
  try {
    const response = await axiosInstanceNoAuth.get('site-settings/');
    return response.data;
  } catch (error) {
    console.error('Error fetching site settings:', error);
    throw error;
  }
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
    return response.data;
  } catch (error) {
    console.error('Error updating site settings:', error);
    throw error;
  }
};
