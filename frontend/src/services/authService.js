/**
 * authService.js — Frontend service interacting with /api/auth routes.
 */

import api from './api';

export const authService = {
  async register(formData) {
    const res = await api.post('/auth/register', formData);
    return res.data;
  },

  async verifyOtp(payload) {
    const res = await api.post('/auth/verify-otp', payload);
    return res.data;
  },

  async resendOtp(payload) {
    const res = await api.post('/auth/resend-otp', payload);
    return res.data;
  },

  async login(credentials) {
    const res = await api.post('/auth/login', credentials);
    return res.data;
  },

  async forgotPassword(email) {
    const res = await api.post('/auth/forgot-password', { email });
    return res.data;
  },

  async resetPassword(payload) {
    const res = await api.post('/auth/reset-password', payload);
    return res.data;
  },

  async getMe() {
    const res = await api.get('/auth/me');
    return res.data;
  },

  async updateProfile(profileData) {
    const res = await api.put('/auth/profile', profileData);
    return res.data;
  },

  async changePassword(passwords) {
    const res = await api.put('/auth/change-password', passwords);
    return res.data;
  },
};
