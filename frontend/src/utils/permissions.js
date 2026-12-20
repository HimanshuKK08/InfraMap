// Which controls to show. Roles belong to one organization, project or team,
// so every check needs the resource as well as the user's memberships from
// /users/me. The backend decides what is actually allowed.

function roleIn(memberships, id) {
  return memberships.find((membership) => membership.id === id)?.role ?? null;
}

export function isHeadOf(memberships, organizationId) {
  return (
    roleIn(memberships.organizations, organizationId) === 'organization_head'
  );
}

export function getProjectPermissions(memberships, project) {
  const isHead = isHeadOf(memberships, project.organization);
  const role = roleIn(memberships.projects, project.id);
  const isHeadOrLead = isHead || role === 'project_lead';
  return {
    isHead,
    isMember: role !== null,
    canEdit: isHeadOrLead,
    canManageTeams: isHeadOrLead,
    canDelete: isHead,
    canManageMembers: isHead,
  };
}

// Expects a team with its project, as returned by GET /teams/:teamId.
export function getTeamPermissions(memberships, team) {
  const project = getProjectPermissions(memberships, team.project);
  const role = roleIn(memberships.teams, team.id);
  return {
    canEdit: project.canManageTeams,
    canManageMembers: project.canManageTeams || role === 'team_lead',
    // Those who manage the team can add themselves directly.
    canRequestToJoin:
      project.isMember && !project.canManageTeams && role === null,
  };
}
