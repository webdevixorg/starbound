import axios, { AxiosResponse } from 'axios';
import axiosInstance from './AxiosInstance';
import axiosInstanceNoAuth from './AxiosInstanceNoAuth';
import { Product, ProductData, Category } from '@/types/types'; // Adjust the import path as necessary
import { fetchData } from './api';



export const fetchProducts = async (
  orderBy: string,
  page: number,
  limit: number,
  filters: {
    type: string;
    id?: number;
    min?: number;
    max?: number;
    name?: string;
  }[]
) => {
  // Validate parameters
  if (typeof orderBy !== 'string' || orderBy.trim() === '') {
    throw new Error('Invalid orderBy parameter');
  }
  if (!Number.isInteger(page) || page <= 0) {
    throw new Error('Invalid page parameter');
  }
  if (!Number.isInteger(limit) || limit <= 0) {
    throw new Error('Invalid limit parameter');
  }

  // Construct URL
  let url = `/products/f/?orderBy=${encodeURIComponent(
    orderBy
  )}&page=${page}&pageSize=${limit}&limit=${limit}`;

  // If a subcategory filter is selected, filter strictly by subcategory instead of unioning with parent category
  const hasSubCategoryFilter = filters.some(
    (f) => f.type === 'subcategories' || f.type === 'subcategory'
  );

  filters.forEach((filter: any) => {
    if (filter.type === 'price') {
      if (filter.min !== undefined) {
        url += `&minPrice=${encodeURIComponent(filter.min)}`;
      }
      if (filter.max !== undefined) {
        url += `&maxPrice=${encodeURIComponent(filter.max)}`;
      }
    } else if (filter.type === 'query' && filter.name) {
      url += `&query=${encodeURIComponent(filter.name)}`;
    } else if ((filter.type === 'brand' || filter.type === 'model') && filter.name) {
      url += `&${encodeURIComponent(filter.type)}=${encodeURIComponent(filter.name)}`;
    } else if (filter.type === 'subcategories' || filter.type === 'subcategory') {
      const subVal = filter.id || filter.slug || filter.name;
      if (subVal) {
        url += `&subcategory=${encodeURIComponent(subVal)}`;
      }
    } else if (filter.type === 'category' || filter.type === 'categories') {
      if (!hasSubCategoryFilter) {
        const catVal = filter.slug || filter.id || filter.name;
        if (catVal) {
          url += `&category=${encodeURIComponent(catVal)}`;
        }
      }
    } else if (filter.type === 'filter' && (filter.slug || filter.name)) {
      url += `&filter=${encodeURIComponent(filter.slug || filter.name)}`;
    } else {
      const val = filter.id || filter.slug || filter.name || '';
      if (val) {
        url += `&${encodeURIComponent(filter.type)}=${encodeURIComponent(val)}`;
      }
    }
  });

  try {
    const response = await fetchData(url);
    return response;
  } catch (error) {
    console.error('Error fetching products:', error);
    throw new Error('Error fetching products');
  }
};

export const fetchProductsForSections = async (
  filter: string,
  count: number,
  brandName?: string | null,
  modelName?: string | null
): Promise<{
  results: Product[];
}> => {
  try {
    const params: any = { count };
    if (brandName) params.brand = brandName;
    if (modelName) params.model = modelName;

    const response = await axiosInstanceNoAuth.get(`/products/f/${filter}/`, {
      params,
    });
    const data = response.data;
    // Handle both paginated {results: [...]} and plain array [...] responses
    if (Array.isArray(data)) {
      return { results: data };
    }
    return data;
  } catch (error) {
    console.error('Error fetching products for section:', error);
    return { results: [] };
  }
};

export const fetchProductBySlug = async (
  slug: string,
  isAuthenticated: boolean = false,
  config?: { skipGlobalToast?: boolean }
): Promise<Product> => {
  try {
    const axiosClient = isAuthenticated ? axiosInstance : axiosInstanceNoAuth;
    const endpoint = isAuthenticated ? `/products/p/${slug}/` : `/products/f/${slug}/`;

    const response = await axiosClient.get(endpoint, config as any);
    const productData = response.data;

    // Check if categories need to be fetched or are already detailed objects
    let categories: Category[] = [];

    if (productData.categories && Array.isArray(productData.categories)) {
      // Check if categories are already objects or just IDs
      const firstCategory = productData.categories[0];

      if (typeof firstCategory === 'number') {
        // Categories are IDs, need to fetch details
        const categoryPromises = productData.categories.map(
          async (categoryId: number) => {
            try {
              const categoryResponse: AxiosResponse =
                await axiosInstanceNoAuth.get(`/categories/${categoryId}/`);
              return categoryResponse.data;
            } catch (error) {
              console.error(`Error fetching category ${categoryId}:`, error);
              return null;
            }
          }
        );

        const fetchedCategories = await Promise.all(categoryPromises);
        categories = fetchedCategories.filter(Boolean) as Category[]; // Remove null values
      } else if (typeof firstCategory === 'object' && firstCategory !== null) {
        // Categories are already objects
        categories = productData.categories as Category[];
      }
    }

    // Replace response.data.categories with the fetched category details
    const result = {
      ...productData,
      categories: categories,
    };

    return result;
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 404) {
      console.warn(`Product not found for slug: ${slug}`);
    } else {
      console.error('Error fetching product:', error);
    }
    throw error;
  }
};

export const fetchProductById = async (productId: number) => {
  try {
    const response = await axiosInstanceNoAuth.get(
      `/products/id/${productId}/`
    );
    return response.data;
  } catch (error) {
    console.error('Error fetching product:', error);
    throw error;
  }
};

const formatApiError = (error: any, fallbackMessage: string): Error => {
  if (axios.isAxiosError(error) && error.response?.data) {
    const data = error.response.data;
    if (typeof data === 'string') {
      return new Error(data);
    }
    if (typeof data === 'object' && data !== null) {
      if (typeof data.message === 'string') return new Error(data.message);
      if (typeof data.detail === 'string') return new Error(data.detail);
      if (typeof data.error === 'string') return new Error(data.error);

      const errMsgs: string[] = [];
      for (const [key, value] of Object.entries(data)) {
        if (Array.isArray(value)) {
          errMsgs.push(`${key}: ${value.join(', ')}`);
        } else if (typeof value === 'string') {
          errMsgs.push(`${key}: ${value}`);
        }
      }
      if (errMsgs.length > 0) {
        return new Error(errMsgs.join(' | '));
      }
    }
  }
  return new Error(error?.message || fallbackMessage);
};

export const createProduct = async (data: ProductData): Promise<Product> => {
  try {
    const response = await axiosInstance.post(
      `/${data.contentType}s/p/`,
      data
    );
    return response.data;
  } catch (error) {
    console.error('Error creating product:', error);
    throw formatApiError(error, 'Failed to create product');
  }
};

export const updateProduct = async (
  slug: string,
  data: ProductData
): Promise<Product> => {
  try {
    const response = await axiosInstance.put(
      `/${data.contentType}s/p/${slug}/`,
      data
    );
    return response.data;
  } catch (error) {
    console.error('Error updating product:', error);
    throw formatApiError(error, 'Failed to update product');
  }
};

export const fetchLocations = async () => {
  return fetchData('/locations/');
};

export const fetchSubLocations = async (locationId: number | string) => {
  return fetchData(`/locations/${locationId}/sublocations/`);
};

// Helper function to handle data fetching and error handling

export const fetchFeaturedAds = async () => {
  return fetchData('/products/f/featured/');
};

export const fetchRelatedProducts = async (slug: string) => {
  return fetchData(`/products/related-products/${slug}/`);
};

export const createOrder = async (transactionData: any): Promise<any> => {
  try {
    const response = await axiosInstance.post(
      '/product-orders/',
      transactionData,
      {
        headers: {
          'Content-Type': 'application/json',
        },
      }
    );

    const result = response.data;
    if (response.status === 201) {
      return result;
    } else {
      throw new Error('Failed to place order.');
    }
  } catch (error) {
    console.error('Error:', error);
    throw formatApiError(error, 'An error occurred while placing the order.');
  }
};

export const fetchOrders = async (): Promise<any> => {
  try {
    const response = await axiosInstance.get('/product-orders/');
    return response.data;
  } catch (error) {
    console.error('Error fetching Orders:', error);
    throw error;
  }
};

export const fetchUserOrders = async (userId: number): Promise<any> => {
  try {
    const response = await axiosInstance.get('/product-orders/', {
      params: { user_id: userId },
    });
    return response.data;
  } catch (error) {
    console.error('Error fetching User Orders:', error);
    throw error;
  }
};

export const fetchOrder = async (orderId: number) => {
  try {
    const response = await axiosInstance.get(`/product-orders/${orderId}/`);
    return response.data;
  } catch (error) {
    console.error('Error fetching order:', error);
    throw error;
  }
};

export const updateOrderFulfillment = async (
  orderId: number,
  fulfillmentStatus: string
): Promise<any> => {
  try {
    const response = await axiosInstance.patch(`/product-orders/${orderId}/`, {
      fulfillment: fulfillmentStatus,
    });
    return response.data;
  } catch (error) {
    console.error('Error updating order fulfillment:', error);
    throw error;
  }
};

export const updateOrderTracking = async (
  orderId: number,
  trackingNumber: string
): Promise<any> => {
  try {
    const response = await axiosInstance.patch(`/product-orders/${orderId}/`, {
      tracking_number: trackingNumber,
    });
    return response.data;
  } catch (error) {
    console.error('Error updating order tracking:', error);
    throw error;
  }
};

export const addOrderNote = async (
  orderId: number,
  note: string
): Promise<any> => {
  try {
    const response = await axiosInstance.patch(`/product-orders/${orderId}/`, {
      notes: note,
    });
    return response.data;
  } catch (error) {
    console.error('Error adding order note:', error);
    throw error;
  }
};

export const bulkUpdateOrderStatus = async (
  orderIds: number[],
  fulfillmentStatus: string
): Promise<any> => {
  try {
    const response = await axiosInstance.post('/product-orders/bulk-update/', {
      order_ids: orderIds,
      fulfillment: fulfillmentStatus,
    });
    return response.data;
  } catch (error) {
    console.error('Error bulk updating orders:', error);
    throw error;
  }
};

export const createReview = async (reviewData: any): Promise<any> => {
  try {
    const response = await axiosInstance.post(
      '/reviews/', // Replace with your correct endpoint
      reviewData,
      {
        headers: {
          'Content-Type': 'application/json',
        },
      }
    );

    const result = response.data;
    if (response.status === 201) {
      return result;
    } else {
      throw new Error('Failed to create review.');
    }
  } catch (error) {
    console.error('Error:', error);
    throw new Error('An error occurred while submitting the review.');
  }
};

// Fetch reviews based on current user's permissions (admin or self)
export const fetchAllReviews = async (): Promise<any> => {
  try {
    const response = await axiosInstance.get('/reviews/manage');
    return response.data;
  } catch (error) {
    console.error('Error fetching reviews:', error);
    throw error;
  }
};

// Fetch reviews by product ID
export const fetchReviewsByProductID = async (productId: number) => {
  try {
    const response = await axiosInstance.get('/reviews/by-product', {
      params: { product_id: productId },
    });
    return response.data; // array of reviews
  } catch (error) {
    console.error('Error fetching reviews by product ID:', error);
    throw error;
  }
};

// Post-based request to fetch reviews by userId
export const fetchReviewsByUserId = async (userId: number): Promise<any> => {
  try {
    const response = await axiosInstance.post(`/reviews/by-user/`, {
      user_id: userId,
    });
    return response.data;
  } catch (error) {
    console.error('Error fetching reviews for user:', error);
    throw error;
  }
};

export const fetchReview = async (reviewId: number): Promise<any> => {
  try {
    const response = await axiosInstanceNoAuth.get(
      `/reviews/${reviewId}/` // Replace with your correct endpoint
    );
    return response.data;
  } catch (error) {
    console.error('Error fetching review:', error);
    throw error;
  }
};

export async function updateReviewApproval(
  id: number,
  data: { status: number }
): Promise<void> {
  try {
    await axiosInstance.patch(`/reviews/${id}/`, data);
  } catch (error) {
    throw new Error('Failed to update review status');
  }
}

export const deleteReview = async (reviewId: number): Promise<any> => {
  try {
    const response = await axiosInstance.delete(`/reviews/${reviewId}/`);
    return response.data;
  } catch (error) {
    console.error('Error deleting review:', error);
    throw new Error('Failed to delete review');
  }
};

export const addAdminResponse = async (
  reviewId: number,
  responseText: string
): Promise<any> => {
  try {
    const response = await axiosInstance.post(
      `/reviews/${reviewId}/response/`,
      {
        response: responseText,
      }
    );
    return response.data;
  } catch (error) {
    console.error('Error adding admin response:', error);
    throw new Error('Failed to add admin response');
  }
};

// Enhanced fetchAllReviews with pagination and filtering
export const fetchAllReviewsWithFilters = async (params?: {
  page?: number;
  page_size?: number;
  search?: string;
  status?: number | null;
  rating?: number | null;
  ordering?: string;
}): Promise<any> => {
  try {
    const searchParams = new URLSearchParams();

    if (params?.page) searchParams.append('page', params.page.toString());
    if (params?.page_size)
      searchParams.append('page_size', params.page_size.toString());
    if (params?.search) searchParams.append('search', params.search);
    if (params?.status !== undefined && params?.status !== null) {
      searchParams.append('status', params.status.toString());
    }
    if (params?.rating) searchParams.append('rating', params.rating.toString());
    if (params?.ordering) searchParams.append('ordering', params.ordering);

    const response = await axiosInstance.get(`/reviews/manage?${searchParams}`);
    return response.data;
  } catch (error) {
    console.error('Error fetching reviews with filters:', error);
    throw error;
  }
};

// Bulk operations for reviews
export const bulkUpdateReviews = async (
  reviewIds: number[],
  action: string
): Promise<any> => {
  try {
    const response = await axiosInstance.post('/reviews/bulk-action/', {
      review_ids: reviewIds,
      action: action,
    });
    return response.data;
  } catch (error) {
    console.error('Error performing bulk action:', error);
    throw new Error(`Failed to ${action} reviews`);
  }
};

// Update existing updateReviewApproval to return proper response
export async function updateReviewApprovalEnhanced(
  id: number,
  status: number
): Promise<any> {
  try {
    const response = await axiosInstance.patch(`/reviews/${id}/`, { status });
    return {
      id,
      status,
      message: `Review ${status === 1 ? 'approved' : status === 0 ? 'set to pending' : 'moved to trash'} successfully.`,
      data: response.data,
    };
  } catch (error) {
    console.error('Failed to update review status:', error);
    throw new Error('Failed to update review status');
  }
}
