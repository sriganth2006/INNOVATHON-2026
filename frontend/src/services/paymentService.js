/**
 * paymentService.js — Frontend API service for payments and round management.
 */

import api, { getApiUrl } from './api';

const paymentService = {
  // ── Student Payment Methods ───────────────────────────────────────────────
  getMyTeamPayment: async (round) => {
    const res = await api.get('/payments/my-team', {
      params: round ? { round } : {},
    });
    return res.data;
  },

  submitPaymentProof: async (formData) => {
    const res = await api.post('/payments/submit', formData);
    return res.data;
  },

  getPaymentScreenshotUrl: (paymentId) => {
    const token = localStorage.getItem('token');
    return getApiUrl(`/payments/${paymentId}/screenshot?token=${encodeURIComponent(token || '')}`);
  },

  downloadPaymentScreenshot: async (paymentId) => {
    const res = await api.get(`/payments/${paymentId}/screenshot`, {
      responseType: 'blob',
    });
    return res;
  },

  // ── Admin Payment Methods ─────────────────────────────────────────────────
  listPayments: async (params) => {
    const res = await api.get('/payments', { params });
    return res.data;
  },

  getTeamPaymentHistory: async (teamId) => {
    const res = await api.get(`/payments/history/${teamId}`);
    return res.data;
  },

  verifyPayment: async (paymentId) => {
    const res = await api.patch(`/payments/${paymentId}/verify`);
    return res.data;
  },

  rejectPayment: async (paymentId, rejectionReason) => {
    const res = await api.patch(`/payments/${paymentId}/reject`, { rejectionReason });
    return res.data;
  },

  // ── Admin Round Management Pipeline ───────────────────────────────────────
  shortlistRound1: async (teams) => {
    const res = await api.post('/admin/rounds/round1/shortlist', { teams });
    return res.data;
  },

  evaluateRound2: async (teams) => {
    const res = await api.post('/admin/rounds/round2/evaluate', { teams });
    return res.data;
  },

  evaluateRound3: async (teams) => {
    const formattedTeams = Array.isArray(teams) ? teams : (teams.teams || []);
    const res = await api.post('/admin/rounds/round3/evaluate', { teams: formattedTeams });
    return res.data;
  },

  manageRound3Finalists: async (data) => {
    const teams = Array.isArray(data)
      ? data
      : (data.teams || (data.results ? data.results.map((r) => ({
          teamId: r.teamId,
          action: r.award ? 'award' : (r.isFinalist ? 'finalist' : 'finalist'),
          award: r.award,
        })) : []));
    const res = await api.post('/admin/rounds/round3/evaluate', { teams });
    return res.data;
  },

  // ── Settings (QR & Venue) ─────────────────────────────────────────────────
  uploadPaymentQr: async (formData) => {
    const res = await api.post('/settings/payment-qr', formData);
    return res.data;
  },

  updatePaymentConfig: async (configData) => {
    const res = await api.put('/settings/payment-config', configData);
    return res.data;
  },

  getPaymentQrUrl: () => {
    const token = localStorage.getItem('token');
    return getApiUrl(`/settings/payment-qr?token=${encodeURIComponent(token || '')}`);
  },

  getPaymentQrBlob: async () => {
    const res = await api.get('/settings/payment-qr', { responseType: 'blob' });
    return res;
  },

  updateRound3Venue: async (venueData) => {
    const res = await api.put('/settings/round3-venue', venueData);
    return res.data;
  },

  getRound3Venue: async () => {
    const res = await api.get('/settings/round3-venue');
    return res.data;
  },

  // ── Round 2 Common Fee ────────────────────────────────────────────────────
  getRound2Fee: async () => {
    const res = await api.get('/settings/round2-fee');
    return res.data;
  },

  updateRound2Fee: async (round2Fee) => {
    const res = await api.put('/settings/round2-fee', { round2Fee });
    return res.data;
  },

  // ── Round 3 Common Fee ────────────────────────────────────────────────────
  getRound3Fee: async () => {
    const res = await api.get('/settings/round3-fee');
    return res.data;
  },

  updateRound3Fee: async (round3Fee) => {
    const res = await api.put('/settings/round3-fee', { round3Fee });
    return res.data;
  },
};

export default paymentService;
