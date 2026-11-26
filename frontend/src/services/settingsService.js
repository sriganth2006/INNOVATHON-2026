/**
 * settingsService.js — Axios service methods for hackathon settings and contact inquiries.
 */

import api from './api';

export const settingsService = {
  // ── Public Settings ─────────────────────────────────────────────────────────
  getPublicSettings: async () => {
    const res = await api.get('/settings/public');
    return res.data;
  },

  // ── Admin Settings Management ───────────────────────────────────────────────
  getAdminSettings: async () => {
    const res = await api.get('/settings/admin');
    return res.data;
  },

  updateSettingsContent: async (content) => {
    const res = await api.put('/settings/content', content);
    return res.data;
  },

  updateCountdownTarget: async (countdown) => {
    const res = await api.put('/settings/countdown', countdown);
    return res.data;
  },

  updateGuidelinesItems: async (items) => {
    const res = await api.put('/settings/guidelines-items', { guidelines: items });
    return res.data;
  },

  updateFaqs: async (faqs) => {
    const res = await api.put('/settings/faqs', { faqs });
    return res.data;
  },

  // ── Event Schedule (Admin Controlled) ──────────────────────────────────────
  getEventSchedule: async () => {
    const res = await api.get('/settings/schedule');
    return res.data;
  },

  updateEventSchedule: async (scheduleData) => {
    const res = await api.put('/settings/schedule', scheduleData);
    return res.data;
  },

  // ── Payment Configuration ──────────────────────────────────────────────────
  updatePaymentConfig: async (configData) => {
    const res = await api.put('/settings/payment-config', configData);
    return res.data;
  },

  // ── Guidelines PDF (Preserved Phase 8) ──────────────────────────────────────
  uploadGuidelinesPdf: async (formData) => {
    const res = await api.post('/settings/guidelines', formData);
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

  // ── Public Contact Submissions ──────────────────────────────────────────────
  submitContact: async (payload) => {
    const res = await api.post('/contact', payload);
    return res.data;
  },

  // ── Admin Contact Inbox ─────────────────────────────────────────────────────
  listContactMessages: async (params = {}) => {
    const res = await api.get('/contact', { params });
    return res.data;
  },

  updateContactMessage: async (id, data) => {
    const res = await api.patch(`/contact/${id}`, data);
    return res.data;
  },
};

export default settingsService;
