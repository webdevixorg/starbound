import axios, { AxiosResponse } from 'axios';
import { Product, Visit } from '@/types/types'; // Adjust the import path as necessary
import axiosInstance from './AxiosInstance';
import axiosInstanceNoAuth from './AxiosInstanceNoAuth';
import {
  AuthResponse,
  SignUp,
  Profile,
  AccountSettings,
  FAQ,
  Conversation,
  Message,
  User,
  Post,
  Category,
  PostData,
} from '@/types/types'; // Adjust the import path as necessary

export const fetchData = async (url: string) => {
  try {
    const response: AxiosResponse = await axiosInstanceNoAuth.get(url);
    return response.data;
  } catch (error) {
    console.error(`Error fetching data from ${url}:`, error);
    throw error;
  }
};

export const signup = (userData: SignUp): Promise<AxiosResponse<void>> => {
  return axiosInstanceNoAuth.post<void>('/signup/', userData);
};

export const signin = (userData: {
  username: string;
  password: string;
}): Promise<AxiosResponse<AuthResponse>> => {
  return axiosInstanceNoAuth.post<AuthResponse>('/signin/', userData, {
    skipGlobalToast: true,
  } as Record<string, unknown>);
};

export interface DemoUser {
  username: string;
  name: string;
  role: string;
  staff_type: string | null;
}

// DEV ONLY: list seeded DB users for quick sign-in (backend returns 404 unless DEBUG)
export const fetchDemoUsers = async (): Promise<DemoUser[]> => {
  const response = await axiosInstanceNoAuth.get<DemoUser[]>('/auth/debug/users/');
  return response.data;
};

// DEV ONLY: obtain JWTs for a user by username (backend returns 404 unless DEBUG)
export const devQuickLogin = (username: string): Promise<AxiosResponse<AuthResponse>> => {
  return axiosInstanceNoAuth.post<AuthResponse>(
    '/auth/debug/login/',
    { username },
    { skipGlobalToast: true } as Record<string, unknown>,
  );
};

// Add these functions to your existing api.ts file

export const requestPasswordReset = async (email: string): Promise<any> => {
  try {
    const response = await axiosInstanceNoAuth.post(
      '/auth/password/reset/request/',
      {
        email: email,
      }
    );
    return response.data;
  } catch (error) {
    if (axios.isAxiosError(error) && error.response) {
      // Re-throw the actual error so the component can handle it properly
      throw error;
    }
    throw new Error('Failed to send reset email');
  }
};

export const resetPassword = async (data: {
  token: string;
  email: string;
  password: string;
  confirmPassword: string;
}): Promise<any> => {
  try {
    const response = await axiosInstanceNoAuth.post(
      '/auth/password/reset/confirm/',
      {
        token: data.token,
        email: data.email,
        password: data.password,
        confirm_password: data.confirmPassword, // Backend might expect confirm_password
      }
    );
    return response.data;
  } catch (error) {
    if (axios.isAxiosError(error) && error.response) {
      throw new Error(
        error.response.data.message || 'Failed to reset password'
      );
    }
    throw new Error('Failed to reset password');
  }
};

export const validatePasswordResetToken = async (
  token: string,
  email: string
): Promise<boolean> => {
  try {
    const response = await axiosInstanceNoAuth.post(
      '/password/reset/validate/',
      {
        token: token,
        email: email,
      }
    );
    return response.status === 200;
  } catch (error) {
    console.error('Error validating password reset token:', error);
    return false;
  }
};

export const fetchUser = async (): Promise<User> => {
  try {
    const response = await axiosInstance.get('/profile');
    return response.data.user; // Assuming backend responds with user data
  } catch (error) {
    throw new Error('Failed to fetch user data'); // Handle specific error cases if needed
  }
};

export const fetchProfile = async (): Promise<any> => {
  try {
    const response = await axiosInstance.get('/profile/');
    return response.data;
  } catch (error: any) {
    // Only log unexpected HTTP errors — not network errors or 401/403
    if (error?.response && error.response.status !== 401 && error.response.status !== 403) {
      console.error('Error fetching profile:', error);
    }
    throw error;
  }
};

export const updateProfile = async (profileData: Record<string, any>): Promise<void> => {
  try {
    await axiosInstance.patch('/profile/', profileData, {
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('Error updating profile:', error);
    throw error;
  }
};

export const fetchStaffProfile = async (): Promise<any> => {
  try {
    const response = await axiosInstance.get('/staff/dispatch/profile/');
    return response.data;
  } catch (error) {
    console.error('Error fetching staff profile:', error);
    throw error;
  }
};

export const updateStaffProfile = async (profileData: Record<string, any>): Promise<void> => {
  try {
    await axiosInstance.patch('/staff/dispatch/profile/', profileData, {
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('Error updating staff profile:', error);
    throw error;
  }
};

export const fetchAccountSettings = async (): Promise<AccountSettings> => {
  try {
    const response = await axiosInstance.get('/account');
    return response.data;
  } catch (error) {
    console.error('Error fetching account settings:', error);
    throw error;
  }
};

export const updateAccountSettings = async (
  settingsData: Partial<AccountSettings>
): Promise<void> => {
  try {
    const response = await axiosInstance.put('/account/update/', settingsData);
    return response.data;
  } catch (error) {
    console.error('Error updating account settings:', error);
    throw error;
  }
};

export const fetchPosts = async (
  page: number = 1,
  pageSize: number = 10,
  filter: string = '',
  modelName: string,
  contentTypeId?: number
): Promise<{
  page_size: number;
  results: Post[];
  count: number;
  next: string | null;
  previous: string | null;
}> => {
  try {
    const params: any = {
      page,
      pageSize,
    };
    // Pass content_type_id as a query param if provided (e.g. 17 = blog posts)
    if (contentTypeId) {
      params.content_type_id = contentTypeId;
    }

    // The filter was previously appended to the URL path (e.g. /posts/f/published)
    // which the backend treated as a slug lookup. The list endpoint is just /posts/f/
    // and the backend already returns only published posts by default.
    const response: AxiosResponse = await axiosInstanceNoAuth.get(
      `/${modelName}s/f/`,
      { params }
    );
    return response.data;
  } catch (error) {
    console.error('Error fetching posts:', error);
    throw error;
  }
};

export const fetchLatestPosts = async (
  page: number = 1,
  pageSize: number = 3,
  contentTypeId?: number
): Promise<{
  page_size: number;
  results: Post[];
  count: number;
  next: string | null;
  previous: string | null;
}> => {
  try {
    const params: any = { page, pageSize };
    if (contentTypeId) {
      params.content_type_id = contentTypeId;
    }

    const response: AxiosResponse = await axiosInstanceNoAuth.get(
      '/posts/f/latest/',
      { params }
    );

    return response.data;
  } catch (error) {
    console.error('Error fetching latest posts:', error);
    throw error;
  }
};

export const fetchPostsAuth = async <T = Post>(
  page: number = 1,
  pageSize: number = 10,
  status: string = '',
  modelName: string,
  search: string = ''
): Promise<{
  page_size: number;
  results: T[];
  count: number;
  next: string | null;
  previous: string | null;
}> => {
  try {
    const params: any = { page, pageSize };
    if (search) {
      params.query = search;
    }

    const response = await axiosInstance.get(
      `/${modelName}s/p/by_status/?status=${status}`,
      {
        params,
      }
    );

    return response.data;
  } catch (error) {
    console.error(`Error fetching ${modelName}:`, error);
    throw error;
  }
};

export const fetchPostsByCategory = async (
  categoryId: number,
  count?: number
) => {
  try {
    const params: any = { category_id: categoryId };
    if (count) params.count = count;

    const response = await axiosInstance.get('/posts/f/by_category/', {
      params,
    });
    return response.data;
  } catch (error) {
    console.error('Error fetching posts by category:', error);
    throw error;
  }
};

export const fetchPostBySlug = async (
  contentType: string,
  slug: string,
  isStaff: boolean = false
): Promise<Post> => {
  try {
    const axiosClient = isStaff ? axiosInstance : axiosInstanceNoAuth;
    const roleSegment = isStaff ? 'p' : 'f';

    const { data: postData }: AxiosResponse = await axiosClient.get(
      `/${contentType}s/${roleSegment}/${slug}`
    );

    // Categories are now returned as full objects from the backend
    // No need to fetch them separately
    return postData;
  } catch (error) {
    console.error('Error fetching post:', error);
    throw error;
  }
};

export interface PublicAuthor {
  id: number;
  slug: string;
  first_name: string;
  last_name: string;
  full_name: string;
  date_joined: string;
  profile: { image_path: string | null; bio: string | null; slug?: string } | null;
  post_count: number;
  categories: { id: number; name: string; slug: string }[];
}

export const fetchPublicAuthor = async (
  slug: string
): Promise<PublicAuthor> => {
  const { data } = await axiosInstanceNoAuth.get<PublicAuthor>(
    `/posts/authors/${slug}/`
  );
  return data;
};

export const fetchPostsByAuthor = async (
  authorIdentifier: number | string,
  page: number = 1,
  pageSize: number = 9
): Promise<{
  results: Post[];
  count: number;
  next: string | null;
  previous: string | null;
}> => {
  const { data } = await axiosInstanceNoAuth.get('/posts/f/', {
    params: { author: authorIdentifier, page, pageSize },
  });
  return data;
};

export const createPost = async (data: PostData): Promise<Post> => {
  try {
    // Convert PostData to FormData
    const formData = new FormData();
    const appendToFormData = (key: string, value: any) => {
      if (Array.isArray(value)) {
        value.forEach((item) => formData.append(key, item.toString()));
      } else {
        formData.append(key, value.toString());
      }
    };

    (Object.keys(data) as (keyof PostData)[]).forEach((key) => {
      appendToFormData(key, data[key]);
    });

    // Send the formData to the backend
    const response = await axiosInstance.post(
      `/${data.contentType}s/p/`,
      formData
    );
    return response.data;
  } catch (error) {
    console.error('Error creating post:', error);
    if (axios.isAxiosError(error) && error.response) {
      // Handle Axios error
      throw new Error(error.response.data.message || 'Failed to create post');
    }
    throw error;
  }
};

export const updatePost = async (
  slug: string,
  data: PostData
): Promise<Post> => {
  try {
    // Convert PostData to FormData
    const formData = new FormData();
    const appendToFormData = (key: string, value: any) => {
      if (Array.isArray(value)) {
        value.forEach((item) => formData.append(key, item.toString()));
      } else {
        formData.append(key, value.toString());
      }
    };

    (Object.keys(data) as (keyof PostData)[]).forEach((key) => {
      appendToFormData(key, data[key]);
    });

    // Send the formData to the backend
    const response = await axiosInstance.put(
      `/${data.contentType}s/p/${slug}/`,
      formData
    );
    return response.data;
  } catch (error) {
    console.error('Error updating post:', error);
    if (axios.isAxiosError(error) && error.response) {
      throw new Error(error.response.data.message || 'Failed to update post');
    }
    throw new Error('An unexpected error occurred while updating the post');
  }
};

const statusErrorMessages: { [key: string]: string } = {
  Deleted: 'Error deleting post:',
  Active: 'Error restoring post:',
  Published: 'Error publishing post:',
  Archived: 'Error archiving post:',
  Draft: 'Error drafting post:',
};

export const changePostStatus = async (
  slug: string,
  contentType: string,
  status: string
) => {
  try {
    const response: AxiosResponse = await axiosInstance.patch(
      `/${contentType}s/${slug}/change-status/`,
      {
        status: status,
      },
      {
        headers: {
          'Content-Type': 'application/json',
        },
      }
    );

    return response.data;
  } catch (error) {
    const errorMessage =
      statusErrorMessages[status] || 'Error processing post:';
    console.error(errorMessage, error);
    throw error;
  }
};

export const deletePost = async (
  slug: string,
  contentType: string,
  options?: { force?: boolean }
): Promise<void> => {
  const query = options?.force ? '?force=true' : '';
  try {
    const response = await axiosInstance.delete(
      `/${contentType}s/p/${slug}/permanent_delete/${query}`
    );

    if (response.status !== 204) {
      throw new Error(`Failed to permanently delete ${contentType}`);
    }
  } catch (error) {
    // Fallback for backends that require moving to trash before permanent_delete
    if (
      options?.force &&
      axios.isAxiosError(error) &&
      error.response?.status === 400
    ) {
      await changePostStatus(slug, contentType, 'deleted');
      const retryResponse = await axiosInstance.delete(
        `/${contentType}s/p/${slug}/permanent_delete/`
      );
      if (retryResponse.status !== 204) {
        throw new Error(`Failed to permanently delete ${contentType}`);
      }
      return;
    }
    console.error(`Error permanently deleting ${contentType}:`, error);
    throw error;
  }
};

export const fetchHistory = async (): Promise<any> => {
  try {
    const response = await axiosInstance.get('/history/');
    return response.data;
  } catch (error) {
    console.error('Error fetching history:', error);
    throw error;
  }
};

export const addToWishlist = async (productId: number): Promise<void> => {
  try {
    const response = await axiosInstance.post('/wishlist/', {
      product_id: productId,
    });

    if (response.status === 201) {
      return response.data;
    }
  } catch (error) {
    console.error('Error adding product to wishlist:', error);
  }
};

export const fetchWishlist = async (): Promise<any> => {
  try {
    const response = await axiosInstance.get('/wishlist/');
    return response.data;
  } catch (error) {
    console.error('Error fetching wishlist:', error);
    throw error;
  }
};

export const deleteFromWishlist = async (id: string): Promise<void> => {
  try {
    await axiosInstance.delete(`/wishlist/${id}/`);
  } catch (error) {
    console.error('Error deleting item from wishlist:', error);
    throw error;
  }
};

const currencyApiUrl = 'https://api.exchangerate-api.com/v4/latest/USD';
const countriesApiUrl = 'https://restcountries.com/v3.1/all';

export const fetchCurrencyData = async () => {
  try {
    const [currencyResponse, countriesResponse] = await Promise.all([
      axios.get(currencyApiUrl),
      axios.get(countriesApiUrl),
    ]);

    const currencyRates = currencyResponse.data.rates;
    const countries = countriesResponse.data;

    const currencyFlags: { [key: string]: string } = {};

    countries.forEach((country: any) => {
      if (country.currencies) {
        Object.keys(country.currencies).forEach((currency) => {
          currencyFlags[currency] = country.cca2.toLowerCase();
        });
      }
    });

    return { currencyRates, currencyFlags };
  } catch (error) {
    console.error('Error fetching currency data:', error);
    throw error;
  }
};

export const fetchFAQs = async (): Promise<FAQ[]> => {
  try {
    const response: AxiosResponse = await axiosInstanceNoAuth.get('/faqs/');
    return response.data.results;
  } catch (error) {
    console.error('Error fetching FAQs:', error);
    throw error;
  }
};

export const fetchFAQ = async (id: number): Promise<FAQ> => {
  try {
    const response: AxiosResponse = await axiosInstanceNoAuth.get(
      `/faqs/${id}/`
    );
    return response.data;
  } catch (error) {
    console.error(`Error fetching FAQ with id ${id}:`, error);
    throw error;
  }
};

export const fetchConversations = async (): Promise<Conversation[]> => {
  try {
    const response = await axiosInstance.get('/chat/');
    return response.data; // Assuming response.data is an array of conversations
  } catch (error) {
    console.error('Error fetching conversations:', error);
    throw error;
  }
};

export const fetchMessages = async (
  conversationId: number
): Promise<Message[]> => {
  try {
    const response = await axiosInstance.get(
      `/chat/${conversationId}/messages/`
    );
    return response.data; // Assuming response.data contains the messages array
  } catch (error) {
    console.error('Error fetching messages:', error);
    throw error;
  }
};

export const sendMessage = async (
  conversationId: number,
  messageData: Message
): Promise<Message> => {
  try {
    // Convert BigInt id to string if necessary
    const messageToSend = {
      ...messageData,
      id: messageData.id.toString(),
    };

    const response = await axiosInstance.put<Message>(
      `/chat/${conversationId}/`,
      messageToSend
    );
    return response.data;
  } catch (error) {
    console.error('Error sending message:', error);
    throw error;
  }
};

export const fetchNotifications = async (
  pageNumber: number,
  pageSize: number
): Promise<any> => {
  try {
    const response = await axiosInstance.get('/notifications/', {
      params: {
        page: pageNumber,
        page_size: pageSize,
      },
    });
    return response.data;
  } catch (error) {
    throw new Error('Error fetching notifications');
  }
};

export const markNotificationAsRead = async (
  notificationId: number
): Promise<void> => {
  try {
    await axiosInstance.put(`/notifications/${notificationId}/`, {
      is_read: true,
    });
  } catch (error) {
    throw new Error('Error marking notification as read');
  }
};

export const fetchUpdates = async (
  pageNumber: number,
  pageSize: number
): Promise<any> => {
  try {
    const response = await axiosInstance.get('/updates/', {
      params: {
        page: pageNumber,
        page_size: pageSize,
      },
    });
    return response.data;
  } catch (error) {
    throw new Error('Error fetching updates');
  }
};

export const markUpdateAsRead = async (Id: number): Promise<void> => {
  try {
    await axiosInstance.put(`/ updates/${Id}/`, {
      is_read: true,
    });
  } catch (error) {
    throw new Error('Error marking update as read');
  }
};

export const fetchContentTypes = async () => {
  try {
    const response = await axiosInstanceNoAuth.get('/content-type');
    return response.data;
  } catch (error: any) {
    // Only log unexpected HTTP errors — silently ignore network errors
    if (error?.response) {
      console.error('Error fetching content types:', error);
    }
    throw error;
  }
};

export const addCategory = async (category: any | FormData) => {
  try {
    const response = await axiosInstance.post('/categories/', category);
    return response.data;
  } catch (error) {
    console.error('Error adding category:', error);
    throw error;
  }
};

const apiCache = new Map<string, { data: any; timestamp: number }>();
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

export const fetchCategories = async (
  page: number,
  pageSize: number,
  contentTypeId?: number
) => {
  try {
    const cacheKey = `categories-${page}-${pageSize}-${contentTypeId || 'all'}`;
    const cached = apiCache.get(cacheKey);
    
    if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
      return cached.data;
    }

    const params: any = { page, page_size: pageSize };
    if (contentTypeId) {
      params.content_type_id = contentTypeId;
    }
    const response = await axiosInstanceNoAuth.get('/categories/', { params });
    
    apiCache.set(cacheKey, { data: response.data, timestamp: Date.now() });
    
    return response.data;
  } catch (error) {
    console.error('Error fetching categories:', error);
    throw error;
  }
};

export const getCategoryDetails = async (categoryId: number) => {
  try {
    const response = await axiosInstance.get(`/categories/${categoryId}/`);

    return response.data;
  } catch (error) {
    console.error('Error fetching category details:', error);
    return null;
  }
};

export const getCategoryNameById = async (id: string): Promise<string> => {
  try {
    const response = await axiosInstance.get(`/categories/${id}/`);
    return response.data.name;
  } catch (error) {
    console.error(`Error fetching category with ID ${id}:`, error);
    throw error;
  }
};

export const updateCategory = async (slug: string, category: any | FormData) => {
  try {
    const response = await axiosInstance.put(`/categories/${slug}/`, category);
    return response.data;
  } catch (error) {
    console.error('Error updating category:', error);
    throw error;
  }
};

// Delete category
export const deleteCategory = async (slug: string) => {
  try {
    const response = await axiosInstance.delete(`/categories/${slug}/`);
    if (response.status !== 200) {
      throw new Error('Category deletion failed');
    }
    return response.data;
  } catch (error) {
    console.error('Error deleting category:', error);
    throw error;
  }
};

export const fetchSubCategories = async (categoryId: number) => {
  const response = await axiosInstance.get(
    `/categories/${categoryId}/subcategories/`
  );
  return response.data;
};

// Define a function to check if the error is of type FetchError
export const isFetchError = (error: any): error is RTCError => {
  return typeof error.status === 'number' && typeof error.message === 'string';
};

export const createVisit = async (payload: Visit): Promise<any> => {
  try {
    const response = await axiosInstance.post('/visits/', payload);
    return response.data;
  } catch (error: any) {
    throw new Error(
      error.response?.data?.detail || 'Error creating visit record'
    );
  }
};

/**
 * Convert legacy visit format to new Visit interface format
 */
const convertLegacyVisit = (legacyVisit: any): Visit => {
  return {
    item_id: legacyVisit.id || legacyVisit.item_id,
    item_type: 'product', // Default to product for legacy visits
    timestamp:
      legacyVisit.visited_at ||
      legacyVisit.timestamp ||
      new Date().toISOString(),
  };
};

/**
 * Sync visits bi-directionally between frontend storage and backend.
 *
 * @param useSessionStorage - true to use sessionStorage, false for localStorage
 */
export const biDirectionalSyncVisits = async (useSessionStorage = true) => {
  try {
    // 1. Get visits from backend
    const backendResponse = await axiosInstance.get<Visit[]>('/visits/');
    if (backendResponse.status !== 200) {
      throw new Error('Failed to fetch visits from backend');
    }
    const backendVisits = backendResponse.data;

    // 2. Get visits from frontend storage
    const storage = useSessionStorage ? sessionStorage : localStorage;
    const storedRaw = storage.getItem('visited_products');
    let frontendVisits: Visit[] = [];

    if (storedRaw) {
      const rawVisits = JSON.parse(storedRaw);
      // Convert legacy format to new format if needed
      frontendVisits = rawVisits.map((visit: any) => {
        // Check if it's already in the correct format
        if (visit.item_id && visit.item_type && visit.timestamp) {
          return visit as Visit;
        } else {
          // Convert legacy format
          return convertLegacyVisit(visit);
        }
      });
    }

    // 3. Merge unique visits by a unique key (item_id + item_type + timestamp)
    // Create helper function to identify visit uniqueness
    const visitKey = (v: Visit) => `${v.item_id}-${v.item_type}-${v.timestamp}`;

    // Map keys of backend visits for quick lookup
    const backendKeys = new Set(backendVisits.map(visitKey));

    // Filter frontend visits that do NOT exist on backend
    const newFrontendVisits = frontendVisits.filter(
      (v) => !backendKeys.has(visitKey(v))
    );

    // 4. Save new frontend visits to backend (POST requests)
    // Use Promise.all to parallelize
    await Promise.all(
      newFrontendVisits.map((visit) =>
        axiosInstance.post('/visits/', {
          item_id: visit.item_id,
          item_type: visit.item_type,
          timestamp: visit.timestamp,
        })
      )
    );

    // 5. Merge all visits (backend + new frontend visits)
    const mergedVisits = [...backendVisits];
    newFrontendVisits.forEach((visit) => mergedVisits.push(visit));

    // 6. Update frontend storage with merged visits
    storage.setItem('visited_products', JSON.stringify(mergedVisits));
  } catch (error) {
    console.error('Error during bi-directional sync of visits:', error);
  }
};

export const fetchVisitHistory = async () => {
  const response = await axiosInstance.get('/visits/');
  return response.data; // expects VisitSerializer[] with embedded product info
};

/**
 * Record a visit when user views a product
 */
export const recordProductVisit = (
  productId: number,
  useSessionStorage = true
) => {
  const storage = useSessionStorage ? sessionStorage : localStorage;
  const visitKey = 'visited_products';
  const stored = storage.getItem(visitKey);

  let visits: Visit[] = [];
  if (stored) {
    const rawVisits = JSON.parse(stored);
    visits = rawVisits.map((visit: any) => {
      if (visit.item_id && visit.item_type && visit.timestamp) {
        return visit as Visit;
      } else {
        return convertLegacyVisit(visit);
      }
    });
  }

  // Check if this product was already visited
  const alreadyVisited = visits.some(
    (visit) => visit.item_id === productId && visit.item_type === 'product'
  );

  if (!alreadyVisited) {
    const newVisit: Visit = {
      item_id: productId,
      item_type: 'product',
      timestamp: new Date().toISOString(),
    };

    visits.push(newVisit);
    storage.setItem(visitKey, JSON.stringify(visits));
  }
};

/**
 * Test function to create a visit record - for debugging
 */
export const testCreateVisit = async (itemId = 1) => {
  try {
    const testVisit = {
      item_id: itemId,
      item_type: 'product',
      timestamp: new Date().toISOString(),
    };

    console.log('Sending test visit:', testVisit);
    const response = await axiosInstance.post('/visits/', testVisit);
    console.log('Test visit response:', response.data);
    console.log('Response status:', response.status);
    return response.data;
  } catch (error: any) {
    console.error('Test visit error:', error.response?.data || error.message);
    throw error;
  }
};

/**
 * Test duplicate visit handling
 */
export const testDuplicateVisit = async (itemId = 1) => {
  try {
    console.log('Testing duplicate visit handling...');

    // First visit
    const firstResponse = await testCreateVisit(itemId);
    console.log('First visit:', firstResponse);

    // Wait a moment, then try the same visit again
    await new Promise((resolve) => setTimeout(resolve, 1000));

    // Second visit (should update the first)
    const secondResponse = await testCreateVisit(itemId);
    console.log('Second visit (duplicate):', secondResponse);

    return { first: firstResponse, second: secondResponse };
  } catch (error: any) {
    console.error(
      'Duplicate visit test error:',
      error.response?.data || error.message
    );
    throw error;
  }
};

// ============================================================================
// USER SETTINGS API FUNCTIONS
// ============================================================================

/**
 * User Settings interfaces
 */
export interface SecuritySettings {
  twoFactorSMS: boolean;
  twoFactorTOTP: boolean;
  loginNotifications: boolean;
}

export interface PreferenceSettings {
  language: string;
  theme: 'light' | 'dark';
  timezone: string;
  dateFormat: string;
  currency: string;
}

export interface NotificationSettings {
  email: boolean;
  sms: boolean;
  push: boolean;
  marketing_emails: boolean;
  order_updates: boolean;
  forum_notifications: boolean;
}

export interface UserSettings {
  id: string;
  security: SecuritySettings;
  preferences: PreferenceSettings;
  notifications: NotificationSettings;
  created_at: string;
  updated_at: string;
}

/**
 * Fetch all user settings
 */
export const fetchUserSettings = async (): Promise<UserSettings> => {
  try {
    const response = await axiosInstance.get('/settings/');
    return response.data;
  } catch (error: any) {
    console.error(
      'Error fetching user settings:',
      error.response?.data || error.message
    );
    throw error;
  }
};

/**
 * Update all user settings
 */
export const updateUserSettings = async (
  settings: Partial<UserSettings>
): Promise<UserSettings> => {
  try {
    const response = await axiosInstance.put('/settings/', settings);
    return response.data;
  } catch (error: any) {
    console.error(
      'Error updating user settings:',
      error.response?.data || error.message
    );
    throw error;
  }
};

/**
 * Fetch security settings
 */
export const fetchSecuritySettings = async (): Promise<SecuritySettings> => {
  try {
    const response = await axiosInstance.get('/settings/security/');
    return response.data;
  } catch (error: any) {
    console.error(
      'Error fetching security settings:',
      error.response?.data || error.message
    );
    throw error;
  }
};

/**
 * Update security settings
 */
export const updateSecuritySettings = async (
  settings: Partial<SecuritySettings>
): Promise<SecuritySettings> => {
  try {
    const response = await axiosInstance.put('/settings/security/', settings);
    return response.data;
  } catch (error: any) {
    console.error(
      'Error updating security settings:',
      error.response?.data || error.message
    );
    throw error;
  }
};

/**
 * Fetch preference settings
 */
export const fetchPreferenceSettings =
  async (): Promise<PreferenceSettings> => {
    try {
      const response = await axiosInstance.get('/settings/preferences/');
      return response.data;
    } catch (error: any) {
      console.error(
        'Error fetching preference settings:',
        error.response?.data || error.message
      );
      throw error;
    }
  };

/**
 * Update preference settings
 */
export const updatePreferenceSettings = async (
  settings: Partial<PreferenceSettings>
): Promise<PreferenceSettings> => {
  try {
    const response = await axiosInstance.put(
      '/settings/preferences/',
      settings
    );
    return response.data;
  } catch (error: any) {
    console.error(
      'Error updating preference settings:',
      error.response?.data || error.message
    );
    throw error;
  }
};

/**
 * Fetch notification settings
 */
export const fetchNotificationSettings =
  async (): Promise<NotificationSettings> => {
    try {
      const response = await axiosInstance.get('/settings/notifications/');
      return response.data;
    } catch (error: any) {
      console.error(
        'Error fetching notification settings:',
        error.response?.data || error.message
      );
      throw error;
    }
  };

/**
 * Update notification settings
 */
export const updateNotificationSettings = async (
  settings: Partial<NotificationSettings>
): Promise<NotificationSettings> => {
  try {
    const response = await axiosInstance.put(
      '/settings/notifications/',
      settings
    );
    return response.data;
  } catch (error: any) {
    console.error(
      'Error updating notification settings:',
      error.response?.data || error.message
    );
    throw error;
  }
};

/**
 * Reset all settings to defaults
 */
export const resetUserSettings = async (): Promise<UserSettings> => {
  try {
    const response = await axiosInstance.post('/settings/reset/');
    return response.data;
  } catch (error: any) {
    console.error(
      'Error resetting user settings:',
      error.response?.data || error.message
    );
    throw error;
  }
};

/**
 * Export user settings
 */
export const exportUserSettings = async (): Promise<{
  user: string;
  exported_at: string;
  settings: {
    security: SecuritySettings;
    preferences: PreferenceSettings;
    notifications: NotificationSettings;
  };
}> => {
  try {
    const response = await axiosInstance.get('/settings/export/');
    return response.data;
  } catch (error: any) {
    console.error(
      'Error exporting user settings:',
      error.response?.data || error.message
    );
    throw error;
  }
};

/**
 * Import user settings
 */
export const importUserSettings = async (settingsData: {
  settings: {
    security: Partial<SecuritySettings>;
    preferences: Partial<PreferenceSettings>;
    notifications: Partial<NotificationSettings>;
  };
}): Promise<UserSettings> => {
  try {
    const response = await axiosInstance.post(
      '/settings/import/',
      settingsData
    );
    return response.data;
  } catch (error: any) {
    console.error(
      'Error importing user settings:',
      error.response?.data || error.message
    );
    throw error;
  }
};
