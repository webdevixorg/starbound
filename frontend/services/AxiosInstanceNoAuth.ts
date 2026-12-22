// axiosInstanceNoAuth.ts
import axios from 'axios';
import { NEXT_PUBLIC_API_URL } from '@/utils/env';

const API_URL = (NEXT_PUBLIC_API_URL || '').replace(/\/+$/, '');

const axiosInstanceNoAuth = axios.create({
  baseURL: API_URL,
});

axiosInstanceNoAuth.interceptors.response.use(
  (response) => response,
  (error) => {
    // Suppress global toast on 401 (handled inline on auth forms), 404, or explicit opt-out
    const skipToast =
      (error?.config as any)?.skipGlobalToast ||
      error?.response?.status === 401 ||
      error?.response?.status === 404;

    // If it's a generic API error (500 or network error) and we're in the browser
    if (typeof window !== 'undefined' && error.response && !skipToast) {
      import('react-toastify').then(({ toast }) => {
        const message = error.response?.data?.detail || error.response?.data?.message;
        if (message) {
          toast.error(message);
        }
      });
    }
    return Promise.reject(error);
  }
);

export default axiosInstanceNoAuth;
