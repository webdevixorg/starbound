import axiosInstanceNoAuth from './AxiosInstanceNoAuth';

export interface Banner {
  id: number;
  title: string;
  subtitle: string;
  link: string;
  position: string;
  active: boolean;
  images: {
    id: number;
    image_path: string;
    alt: string;
    order: number;
  }[];
}

export const fetchBanners = async (position?: string): Promise<Banner[]> => {
  try {
    const params = position ? { position } : {};
    const response = await axiosInstanceNoAuth.get('/banners/', { params });
    const data = response.data;
    
    // Handle both paginated {results: [...]} and plain array [...] responses
    if (data && Array.isArray(data.results)) {
      return data.results;
    }
    if (Array.isArray(data)) {
      return data;
    }
    return [];
  } catch (error) {
    console.error('Error fetching banners:', error);
    return [];
  }
};
