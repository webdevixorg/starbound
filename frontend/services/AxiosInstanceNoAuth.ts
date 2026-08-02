// axiosInstanceNoAuth.ts
import axios from 'axios';
import { NEXT_PUBLIC_API_URL } from '@/utils/env';

const API_URL = NEXT_PUBLIC_API_URL;

const axiosInstanceNoAuth = axios.create({
  baseURL: API_URL,
});

export default axiosInstanceNoAuth;
