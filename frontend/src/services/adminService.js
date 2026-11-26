/**
 * adminService.js — Axios service methods for Admin portal.
 */

import api from './api';

export const adminService = {
  // Overview stats & aggregations
  getOverviewStats: async () => {
    const res = await api.get('/admin/overview');
    return res.data;
  },

  // Student management
  getStudents: async (params = {}) => {
    const res = await api.get('/admin/students', { params });
    return res.data;
  },
};

export default adminService;
