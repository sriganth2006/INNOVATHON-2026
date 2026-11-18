/**
 * mentorService.js — Axios service methods for Mentor portal and public lookup.
 */

import api from './api';

export const mentorService = {
  // Public lookup
  lookupMentor: async (mentorId) => {
    const res = await api.get(`/mentor/lookup/${mentorId}`);
    return res.data;
  },

  // Mentor authentication
  loginMentor: async (mentorId, password) => {
    const res = await api.post('/auth/mentor/login', { mentorId, password });
    return res.data;
  },

  // Mentor profile
  getProfile: async () => {
    const res = await api.get('/mentor/profile');
    return res.data;
  },

  updateProfile: async (profileData) => {
    const res = await api.put('/mentor/profile', profileData);
    return res.data;
  },

  // Change password (reusing unified /auth/change-password)
  changePassword: async (currentPassword, newPassword) => {
    const res = await api.put('/auth/change-password', {
      currentPassword,
      newPassword,
    });
    return res.data;
  },
};

export default mentorService;
