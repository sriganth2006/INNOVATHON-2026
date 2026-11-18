/**
 * settingsService.js — Axios service methods for hackathon settings.
 */

import api from './api';

export const settingsService = {
  getPublicSettings: async () => {
    const res = await api.get('/settings/public');
    return res.data;
  },

  uploadGuidelinesPdf: async (formData) => {
    const res = await api.post('/settings/guidelines', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return res.data;
  },

  deleteCustomGuidelinesPdf: async () => {
    const res = await api.delete('/settings/guidelines');
    return res.data;
  },

  updateGuidelinesRules: async (rules) => {
    const res = await api.put('/settings/guidelines/rules', rules);
    return res.data;
  },

  getGuidelinesDownloadUrl: () => {
    const baseURL = api.defaults.baseURL || '/api';
    return `${baseURL}/settings/guidelines/download`;
  },
};

export default settingsService;
