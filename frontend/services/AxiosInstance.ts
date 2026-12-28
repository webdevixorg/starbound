// AxiosInstance.ts – enhanced with safety checks
import axios from 'axios';
import { NEXT_PUBLIC_API_URL } from '@/utils/env';

// Ensure API URL is defined; fallback to empty string for safety.
const API_URL = NEXT_PUBLIC_API_URL ?? '';
if (!API_URL) {
  // In development this warning helps catch missing env var early.
  console.warn('[AxiosInstance] NEXT_PUBLIC_API_URL is missing – requests may fail.');
}

// Remove any trailing slash to avoid double‑slash URLs when concatenating paths.
const sanitizedBaseURL = API_URL.replace(/\/+$/, '');

const axiosInstance = axios.create({
  baseURL: sanitizedBaseURL,
});

axiosInstance.interceptors.request.use(
  (config) => {
    // Only access localStorage if in the browser
    if (typeof window !== 'undefined') {
      const token = localStorage.getItem('access_token');
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    }
    
    // Clean up double slashes in URL
    if (config.url) {
      config.url = config.url.replace(/([^:]\/)\/+/g, "$1");
    }
    
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

let isRefreshing = false;
let refreshSubscribers: ((token: string) => void)[] = [];

const subscribeTokenRefresh = (cb: (token: string) => void) => {
  refreshSubscribers.push(cb);
};

const onRefreshed = (token: string) => {
  refreshSubscribers.forEach((cb) => cb(token));
  refreshSubscribers = [];
};

axiosInstance.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    
    // If the error is 401 and we haven't already retried
    if (error.response?.status === 401 && !originalRequest._retry) {
      if (isRefreshing) {
        return new Promise((resolve) => {
          subscribeTokenRefresh((token: string) => {
            originalRequest.headers.Authorization = `Bearer ${token}`;
            resolve(axiosInstance(originalRequest));
          });
        });
      }
      
      originalRequest._retry = true;
      isRefreshing = true;
      
      if (typeof window !== 'undefined') {
        const refreshToken = localStorage.getItem('refresh_token');
        if (refreshToken) {
          try {
            const res = await axios.post(`${sanitizedBaseURL}/token/refresh/`, { refresh: refreshToken });
            const newAccessToken = res.data.access;
            localStorage.setItem('access_token', newAccessToken);
            if (res.data.refresh) {
              localStorage.setItem('refresh_token', res.data.refresh);
            }
            
            isRefreshing = false;
            onRefreshed(newAccessToken);
            
            originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
            return axiosInstance(originalRequest);
          } catch (refreshError) {
            console.error('Refresh token expired or invalid.', refreshError);
            localStorage.removeItem('access_token');
            localStorage.removeItem('refresh_token');
            isRefreshing = false;
            // Reject all queued requests
            refreshSubscribers.forEach((cb) => cb(''));
            refreshSubscribers = [];
            window.location.href = '/signin';
            return Promise.reject(refreshError);
          }
        } else {
           // No refresh token available, force logout
           localStorage.removeItem('access_token');
           isRefreshing = false;
           // Reject all queued requests
           refreshSubscribers.forEach((cb) => cb(''));
           refreshSubscribers = [];
           window.location.href = '/signin';
           return Promise.reject(new Error('No refresh token'));
        }
      }
    } 
    
    // Suppress global toast on 404 (Not Found) or when explicitly configured to skip
    const skipToast = (error?.config as any)?.skipGlobalToast || error?.response?.status === 404;

    // If it's a generic API error (500 or network error) and we're in the browser
    if (typeof window !== 'undefined' && error.response && error.response.status !== 401 && !skipToast) {
      import('react-toastify').then(({ toast }) => {
        const message = error.response?.data?.detail || error.response?.data?.message || 'An unexpected error occurred. Please try again.';
        toast.error(message);
      });
    }

    return Promise.reject(error);
  }
);

export default axiosInstance;
