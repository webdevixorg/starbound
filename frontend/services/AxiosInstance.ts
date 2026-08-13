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
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

axiosInstance.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    // If the error is 401 and we haven't already retried
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;
      if (typeof window !== 'undefined') {
        const refreshToken = localStorage.getItem('refresh_token');
        if (refreshToken) {
          try {
            const res = await axios.post(`${sanitizedBaseURL}/auth/token/refresh/`, { refresh: refreshToken });
            const newAccessToken = res.data.access;
            localStorage.setItem('access_token', newAccessToken);
            originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
            return axiosInstance(originalRequest);
          } catch (refreshError) {
            console.error('Refresh token expired or invalid.', refreshError);
            localStorage.removeItem('access_token');
            localStorage.removeItem('refresh_token');
            window.location.href = '/signin';
          }
        } else {
           // No refresh token available, force logout
           localStorage.removeItem('access_token');
           window.location.href = '/signin';
        }
      }
    }
    return Promise.reject(error);
  }
);

export default axiosInstance;
