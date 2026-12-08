import axios from 'axios';

// Use relative /api which is proxied by Vite to http://127.0.0.1:8000
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 12000,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const errorMsg = error.response?.data?.detail || error.message || 'API request failed';
    console.warn('[ResQRoute API Error]:', errorMsg);
    return Promise.reject(error);
  }
);
