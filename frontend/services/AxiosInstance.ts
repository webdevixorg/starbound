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

export default axiosInstance;
