/**
 * resultService.js — Frontend API service for Results Publication & Email Notifications.
 */

import api from './api';

const resultService = {
  // ── Public Results ──────────────────────────────────────────────────────────
  getPublicResults: async (round = 'Round 1') => {
    const res = await api.get('/results', {
      params: { round },
    });
    return res.data;
  },

  // ── Participant Results & Notifications ─────────────────────────────────────
  getMyTeamResults: async () => {
    const res = await api.get('/results/my-team');
    return res.data;
  },

  getMentorAssignedResults: async () => {
    const res = await api.get('/results/mentor-assigned');
    return res.data;
  },

  getNotifications: async () => {
    const res = await api.get('/results/notifications');
    return res.data;
  },

  markNotificationRead: async (id) => {
    const res = await api.patch(`/results/notifications/${id}/read`);
    return res.data;
  },

  markAllNotificationsRead: async () => {
    const res = await api.patch('/results/notifications/read-all');
    return res.data;
  },

  // ── Admin Results & Email Operations ────────────────────────────────────────
  getAdminResultsPreview: async (round) => {
    const res = await api.get(`/admin/rounds/${encodeURIComponent(round)}/results-preview`);
    return res.data;
  },

  publishRoundResults: async (round, sendEmails = true) => {
    const res = await api.post(`/admin/rounds/${encodeURIComponent(round)}/publish`, {
      sendEmails,
    });
    return res.data;
  },

  unpublishRoundResults: async (round) => {
    const res = await api.post(`/admin/rounds/${encodeURIComponent(round)}/unpublish`);
    return res.data;
  },

  getRoundEmailLogs: async (round, params = {}) => {
    const res = await api.get(`/admin/rounds/${encodeURIComponent(round)}/email-logs`, {
      params,
    });
    return res.data;
  },

  retryFailedEmails: async (round) => {
    const res = await api.post(`/admin/rounds/${encodeURIComponent(round)}/retry-failed-emails`);
    return res.data;
  },

  dispatchEmailsExplicit: async (round) => {
    const res = await api.post(`/admin/rounds/${encodeURIComponent(round)}/dispatch-emails`);
    return res.data;
  },
};

export default resultService;
