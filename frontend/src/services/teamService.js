/**
 * teamService.js — Axios service methods for Student, Admin, and Mentor team operations.
 */

import api from './api';

export const teamService = {
  // Student Team Management
  createTeam: async (teamData) => {
    const res = await api.post('/teams', teamData);
    return res.data;
  },

  getMyTeam: async () => {
    const res = await api.get('/teams/my-team');
    return res.data;
  },

  lookupTeam: async (code) => {
    const res = await api.get(`/teams/lookup/${code}`);
    return res.data;
  },

  sendJoinRequest: async (code) => {
    const res = await api.post('/teams/join', { code });
    return res.data;
  },

  cancelJoinRequest: async (requestId) => {
    const res = await api.delete(`/teams/requests/${requestId}`);
    return res.data;
  },

  respondToRequest: async (requestId, action) => {
    const res = await api.patch(`/teams/requests/${requestId}`, { action });
    return res.data;
  },

  removeMember: async (teamId, memberId) => {
    const res = await api.delete(`/teams/${teamId}/members/${memberId}`);
    return res.data;
  },

  addMember: async (memberData, teamId) => {
    const url = teamId ? `/teams/${teamId}/members` : '/teams/members';
    const res = await api.post(url, memberData);
    return res.data;
  },

  updateDomain: async (domain) => {
    const res = await api.put('/teams/domain', { domain });
    return res.data;
  },

  updateMentor: async (mentorData) => {
    const res = await api.put('/teams/mentor', mentorData);
    return res.data;
  },

  // Admin Teams Management
  getAdminTeams: async (params = {}) => {
    const res = await api.get('/admin/teams', { params });
    return res.data;
  },

  getAdminTeamDetails: async (teamId) => {
    const res = await api.get(`/admin/teams/${teamId}`);
    return res.data;
  },

  reassignTeamMentor: async (teamId, mentorData) => {
    const payload = typeof mentorData === 'string' ? { mentorId: mentorData } : mentorData;
    const res = await api.patch(`/admin/teams/${teamId}/mentor`, payload);
    return res.data;
  },
  updateAdminTeamMentor: async (teamId, mentorData) => {
    const res = await api.patch(`/admin/teams/${teamId}/mentor`, mentorData);
    return res.data;
  },
};

export default teamService;
