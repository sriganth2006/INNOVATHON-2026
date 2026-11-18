/**
 * settingsService.js — Axios service methods for hackathon settings.
 */

import api from './api';

export const settingsService = {
  getPublicSettings: async () => {
    const res = await api.get('/settings/public');
    return res.data;
  },
};

export default settingsService;
