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

  // Mentor management
  getMentors: async (params = {}) => {
    const res = await api.get('/admin/mentors', { params });
    return res.data;
  },

  createMentor: async (mentorData) => {
    const res = await api.post('/admin/mentors', mentorData);
    return res.data;
  },

  toggleMentorStatus: async (mentorId) => {
    const res = await api.patch(`/admin/mentors/${mentorId}/status`);
    return res.data;
  },

  resendMentorCredentials: async (mentorId) => {
    const res = await api.post(`/admin/mentors/${mentorId}/resend-credentials`);
    return res.data;
  },

  getMentorActivity: async (mentorId) => {
    const res = await api.get(`/admin/mentors/${mentorId}/activity`);
    return res.data;
  },
};

export default adminService;
