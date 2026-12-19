import {
  Organization,
  OrganizationMembership,
  Project,
  ProjectMembership,
  Team,
  TeamJoinRequest,
  TeamMembership,
} from '../models/index.js';

// These functions answer one question: what may this user reach right now?
// Each returns null when access is denied. Every parent level is checked, so
// an inactive organization, project or membership closes everything below it.

export async function getOrganizationAccess(userId, organizationId) {
  const [organization, membership] = await Promise.all([
    Organization.findOne({ _id: organizationId, status: 'active' }),
    OrganizationMembership.findOne({
      user: userId,
      organization: organizationId,
      status: 'active',
    }),
  ]);

  if (!organization || !membership) return null;
  return { organization, organizationRole: membership.role };
}

// Open to project members and to the Organization Head, who oversees every
// project. For a Head without a project membership, projectRole is null.
export async function getProjectAccess(
  userId,
  projectId,
  { organizationId } = {}
) {
  const project = await Project.findOne({ _id: projectId, status: 'active' });
  if (!project) return null;
  if (organizationId && !project.organization.equals(organizationId)) {
    return null;
  }

  const organizationAccess = await getOrganizationAccess(
    userId,
    project.organization
  );
  if (!organizationAccess) return null;

  const membership = await ProjectMembership.findOne({
    user: userId,
    project: project._id,
    status: 'active',
  });
  const isHead = organizationAccess.organizationRole === 'organization_head';
  if (!membership && !isHead) return null;

  return {
    ...organizationAccess,
    project,
    projectRole: membership?.role ?? null,
  };
}

// Open to everyone with project access, because developers browse teams before
// asking to join. teamRole is null for anyone who is not in the team.
export async function getTeamAccess(
  userId,
  teamId,
  { organizationId, projectId } = {}
) {
  const team = await Team.findOne({ _id: teamId, status: 'active' });
  if (!team) return null;
  if (projectId && !team.project.equals(projectId)) return null;

  const projectAccess = await getProjectAccess(userId, team.project, {
    organizationId,
  });
  if (!projectAccess) return null;

  // Team roles only count for current project members.
  const membership = projectAccess.projectRole
    ? await TeamMembership.findOne({
        user: userId,
        team: team._id,
        status: 'active',
      })
    : null;

  return { ...projectAccess, team, teamRole: membership?.role ?? null };
}

// Access to a join request is access to the team it belongs to.
export async function getJoinRequestAccess(userId, requestId) {
  const request = await TeamJoinRequest.findById(requestId);
  return request && getTeamAccess(userId, request.team);
}

// Memberships that currently grant access, for the current-user endpoint.
export async function getActiveMemberships(userId) {
  const active = { user: userId, status: 'active' };

  const [organizationRows, projectRows, teamRows] = await Promise.all([
    OrganizationMembership.find(active).populate('organization'),
    ProjectMembership.find(active).populate('project'),
    TeamMembership.find(active).populate('team'),
  ]);

  const organizations = organizationRows.filter(
    ({ organization }) => organization?.status === 'active'
  );
  const organizationIds = new Set(
    organizations.map(({ organization }) => organization.id)
  );

  const projects = projectRows.filter(
    ({ project }) =>
      project?.status === 'active' &&
      organizationIds.has(String(project.organization))
  );
  const projectIds = new Set(projects.map(({ project }) => project.id));

  const teams = teamRows.filter(
    ({ team }) =>
      team?.status === 'active' && projectIds.has(String(team.project))
  );

  return {
    organizations: organizations.map(({ organization, role }) => ({
      id: organization.id,
      name: organization.name,
      role,
    })),
    projects: projects.map(({ project, role }) => ({
      id: project.id,
      name: project.name,
      organization: String(project.organization),
      role,
    })),
    teams: teams.map(({ team, role }) => ({
      id: team.id,
      name: team.name,
      project: String(team.project),
      role,
    })),
  };
}
