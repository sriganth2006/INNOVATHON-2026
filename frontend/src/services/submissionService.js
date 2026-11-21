/**
 * submissionService.js — Axios service methods for hackathon submissions:
 * Student Round 1 submission and edit, mentor review and feedback, and admin directory.
 */

import api from './api';

export const submissionService = {
  // Student submission operations
  submitRound1: async (formData) => {
    const res = await api.post('/submissions/round1', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data;
  },

  editRound1: async (formData) => {
    const res = await api.put('/submissions/round1', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data;
  },

  getMyTeamSubmission: async () => {
    const res = await api.get('/submissions/my-team');
    return res.data;
  },

  // Student Round 2 operations
  submitRound2: async (formData) => {
    const res = await api.post('/submissions/round2', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data;
  },

  editRound2: async (formData) => {
    const res = await api.put('/submissions/round2', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data;
  },

  getMyTeamRound2Submission: async () => {
    const res = await api.get('/submissions/round2/my-team');
    return res.data;
  },

  downloadDocument: async (submissionId, fileIndex = 0) => {
    const res = await api.get(`/submissions/${submissionId}/document`, {
      params: { fileIndex },
      responseType: 'blob',
    });
    return res;
  },

  downloadAllSubmissionsArchive: async (round = 1) => {
    const res = await api.get('/admin/submissions/download-all', {
      params: { round },
      responseType: 'blob',
    });
    return res;
  },

  // Mentor review operations
  getMentorSubmissions: async (round) => {
    const res = await api.get('/mentor/submissions', {
      params: round ? { round } : {},
    });
    return res.data;
  },

  getMentorSubmissionDetails: async (submissionId) => {
    const res = await api.get(`/mentor/submissions/${submissionId}`);
    return res.data;
  },

  addMentorFeedback: async (submissionId, comment) => {
    const res = await api.post(`/mentor/submissions/${submissionId}/feedback`, { comment });
    return res.data;
  },

  // Admin submission operations
  getAdminSubmissions: async (params) => {
    const res = await api.get('/admin/submissions', { params });
    return res.data;
  },

  getAllSubmissions: async (params) => {
    const res = await api.get('/admin/submissions', { params });
    return res.data;
  },

  getAdminSubmissionDetails: async (submissionId) => {
    const res = await api.get(`/admin/submissions/${submissionId}`);
    return res.data;
  },
};

export default submissionService;
