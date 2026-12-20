import { del, get, patch, post, put } from './client.js';

const url = (id) => `/projects/${id}`;

// Includes the lead, members and teams.
export const getProjectDashboard = (id) => get(`/dashboard/projects/${id}`);
export const updateProject = (id, body) => patch(url(id), body);
export const deleteProject = (id) => del(url(id));
export const assignProjectLead = (id, userId) =>
  put(`${url(id)}/lead`, { userId });

export const listProjectMembers = (id) => get(`${url(id)}/members`);
export const addProjectMember = (id, userId) =>
  post(`${url(id)}/members`, { userId });
export const removeProjectMember = (id, userId) =>
  del(`${url(id)}/members/${userId}`);

export const createTeam = (id, body) => post(`${url(id)}/teams`, body);
