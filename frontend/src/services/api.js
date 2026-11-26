/**
 * api.js — Central Axios instance with Authorization bearer injection.
 */

import axios from 'axios';

const api = axios.create({
  baseURL: (import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000') + '/api',
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 15000,
});

export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000') + '/api';

/**
 * Resolves an API path (relative or absolute) to the configured backend API endpoint.
 * Ensures image previews and file downloads work seamlessly in production (e.g. Render backend with Netlify frontend).
 */
export const getApiUrl = (endpoint = '') => {
  if (!endpoint) return api.defaults.baseURL || '/api';
  if (endpoint.startsWith('http://') || endpoint.startsWith('https://')) return endpoint;
  const base = api.defaults.baseURL || API_BASE_URL || '/api';
  const cleanEndpoint = endpoint.startsWith('/api') ? endpoint.slice(4) : endpoint;
  return `${base}${cleanEndpoint.startsWith('/') ? '' : '/'}${cleanEndpoint}`;
};

// Request interceptor to attach JWT token and handle multipart FormData
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    // For FormData payloads, remove hardcoded Content-Type so Axios & browser set multipart/form-data with the correct boundary
    if (typeof FormData !== 'undefined' && config.data instanceof FormData) {
      delete config.headers['Content-Type'];
      delete config.headers['content-type'];
    }

    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor to catch 401s (expired session)
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      // Clear token if unauthorized and not on login page
      const currentPath = window.location.pathname;
      if (currentPath !== '/login' && currentPath !== '/apply') {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        window.location.href = '/login?expired=1';
      }
    }
    return Promise.reject(error);
  }
);

export default api;
