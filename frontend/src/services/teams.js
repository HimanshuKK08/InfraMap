import { del, get, patch, post, put } from './client.js';

const url = (id) => `/teams/${id}`;

// Includes the lead, members and project.
export const getTeam = (id) => get(url(id));
export const updateTeam = (id, body) => patch(url(id), body);
export const deleteTeam = (id) => del(url(id));
export const assignTeamLead = (id, userId) =>
  put(`${url(id)}/lead`, { userId });
export const addTeamMember = (id, userId) =>
  post(`${url(id)}/members`, { userId });
export const removeTeamMember = (id, userId) =>
  del(`${url(id)}/members/${userId}`);

export const requestToJoin = (id) => post(`${url(id)}/join-requests`);
export const listTeamJoinRequests = (id) => get(`${url(id)}/join-requests`);
export const listOwnJoinRequests = () => get('/join-requests/me');
export const approveJoinRequest = (id) =>
  patch(`/join-requests/${id}/approve`);
export const rejectJoinRequest = (id) => patch(`/join-requests/${id}/reject`);
