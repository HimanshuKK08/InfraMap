const ROLES = {
  platform_admin: 'Platform Admin',
  organization_head: 'Organization Head',
  member: 'Member',
  project_lead: 'Project Lead',
  team_lead: 'Team Lead',
  developer: 'Developer',
};

export const formatRole = (role) => ROLES[role] ?? role;

export const invitationCreated = (email) =>
  `Invitation created for ${email}. They will see it on their dashboard after logging in with this email address.`;

export function formatDate(value) {
  if (!value) return '—';
  return new Date(value).toLocaleDateString(undefined, { dateStyle: 'medium' });
}

export function formatDateTime(value) {
  if (!value) return '—';
  return new Date(value).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

export function getInitials(name = '') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}
