/**
 * api.js — Central Axios instance with Authorization bearer injection.
 */

import axios from 'axios';

// Normalize the API URL to prevent duplicate /api prefixes.
const configuredBaseURL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000';

const normalizedBaseURL = configuredBaseURL
  .replace(/\/+$/, '')
  .replace(/\/api$/i, '');

export const API_BASE_URL = `${normalizedBaseURL}/api`;

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 15000,
});

/**
 * Resolves an API path to the configured backend endpoint.
 */
export const getApiUrl = (endpoint = '') => {
  if (!endpoint) return API_BASE_URL;

  if (endpoint.startsWith('http://') || endpoint.startsWith('https://')) {
    return endpoint;
  }

  const cleanEndpoint = endpoint.startsWith('/api')
    ? endpoint.slice(4)
    : endpoint;

  return `${API_BASE_URL}${cleanEndpoint.startsWith('/') ? '' : '/'}${cleanEndpoint}`;
};

// Request interceptor
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    if (typeof FormData !== 'undefined' && config.data instanceof FormData) {
      delete config.headers['Content-Type'];
      delete config.headers['content-type'];
    }

    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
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