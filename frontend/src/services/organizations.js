import { del, get, patch, post } from './client.js';

const url = (id) => `/organizations/${id}`;

export const listOrganizations = () => get('/organizations');
export const getOrganization = (id) => get(url(id));
export const createOrganization = (body) => post('/organizations', body);
export const updateOrganization = (id, body) => patch(url(id), body);
export const deleteOrganization = (id) => del(url(id));
export const inviteHead = (id, headEmail) =>
  post(`${url(id)}/head-invitation`, { headEmail });

export const listOrganizationMembers = (id) => get(`${url(id)}/members`);
export const removeOrganizationMember = (id, userId) =>
  del(`${url(id)}/members/${userId}`);
export const inviteMember = (id, email) =>
  post(`${url(id)}/invitations`, { email });

export const listOrganizationProjects = (id) => get(`${url(id)}/projects`);
export const createProject = (id, body) => post(`${url(id)}/projects`, body);
