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
  return new Date(value).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}
