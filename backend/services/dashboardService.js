import {
  Organization,
  OrganizationMembership,
  Project,
  ProjectMembership,
  Team,
  TeamMembership,
} from '../models/index.js';
import { getActiveMemberships } from './accessService.js';

// Read-only data for the dashboards. The project and team functions take the
// documents loaded by the access middleware rather than IDs, so they cannot be
// called for a resource that has not been authorized.

// Active memberships with their users. Deactivated accounts are left out.
async function findMemberships(Model, filter) {
  const memberships = await Model.find({ ...filter, status: 'active' })
    .sort({ createdAt: 1 })
    .populate({
      path: 'user',
      select: 'name email',
      match: { isActive: true },
    });
  return memberships.filter(({ user }) => user);
}

function toMember({ user, role }) {
  return { id: user.id, name: user.name, email: user.email, role };
}

function toProjectInfo(project) {
  return {
    id: project.id,
    name: project.name,
    description: project.description,
    organization: String(project.organization),
    status: project.status,
    createdAt: project.createdAt,
  };
}

function toTeam(team, memberships, userId) {
  const members = memberships.map(toMember);
  return {
    id: team.id,
    name: team.name,
    description: team.description,
    status: team.status,
    createdAt: team.createdAt,
    yourRole: members.find(({ id }) => id === String(userId))?.role ?? null,
    lead: members.find(({ role }) => role === 'team_lead') ?? null,
    totalMembers: members.length,
    members,
  };
}

// The number of queries does not grow with the number of projects.
async function describeProjects(projects, userId) {
  if (projects.length === 0) return [];

  const inProjects = { project: { $in: projects.map(({ _id }) => _id) } };
  const [projectMemberships, teams] = await Promise.all([
    findMemberships(ProjectMembership, inProjects),
    Team.find({ ...inProjects, status: 'active' }).sort({ name: 1 }),
  ]);
  const teamMemberships = await findMemberships(TeamMembership, {
    team: { $in: teams.map(({ _id }) => _id) },
  });

  return projects.map((project) => {
    const members = projectMemberships
      .filter((membership) => membership.project.equals(project._id))
      .map(toMember);
    const projectTeams = teams
      .filter((team) => team.project.equals(project._id))
      .map((team) =>
        toTeam(
          team,
          teamMemberships.filter(({ team: id }) => id.equals(team._id)),
          userId
        )
      );

    return {
      ...toProjectInfo(project),
      yourRole: members.find(({ id }) => id === String(userId))?.role ?? null,
      lead: members.find(({ role }) => role === 'project_lead') ?? null,
      statistics: {
        totalTeams: projectTeams.length,
        totalMembers: members.length,
      },
      members,
      teams: projectTeams,
    };
  });
}

// For Platform Admins: onboarding details only, nothing from inside.
async function getPlatformOverview() {
  const [organizations, headMemberships] = await Promise.all([
    Organization.find().sort({ createdAt: -1 }),
    findMemberships(OrganizationMembership, { role: 'organization_head' }),
  ]);

  return {
    totalOrganizations: organizations.length,
    organizations: organizations.map((organization) => {
      const head = headMemberships.find((membership) =>
        membership.organization.equals(organization._id)
      );
      return {
        id: organization.id,
        name: organization.name,
        description: organization.description,
        status: organization.status,
        headEmail: organization.headEmail,
        head: head
          ? { id: head.user.id, name: head.user.name, email: head.user.email }
          : null,
        createdAt: organization.createdAt,
      };
    }),
  };
}

// For Organization Heads: everything inside the organizations they head.
async function describeOrganizations(organizationIds, userId) {
  if (organizationIds.length === 0) return [];

  const inOrganizations = { organization: { $in: organizationIds } };
  const [organizations, memberships, projects] = await Promise.all([
    Organization.find({ _id: { $in: organizationIds } }).sort({ name: 1 }),
    findMemberships(OrganizationMembership, inOrganizations),
    Project.find({ ...inOrganizations, status: 'active' }).sort({ name: 1 }),
  ]);
  const describedProjects = await describeProjects(projects, userId);

  return organizations.map((organization) => {
    const members = memberships
      .filter((membership) => membership.organization.equals(organization._id))
      .map(toMember);
    const ownProjects = describedProjects.filter(
      (project) => project.organization === organization.id
    );

    return {
      id: organization.id,
      name: organization.name,
      description: organization.description,
      status: organization.status,
      createdAt: organization.createdAt,
      statistics: {
        totalProjects: ownProjects.length,
        totalTeams: ownProjects.reduce(
          (total, project) => total + project.statistics.totalTeams,
          0
        ),
        totalMembers: members.length,
      },
      members,
      projects: ownProjects,
    };
  });
}

// A user can hold several roles at once, so the response has one section per
// level instead of one layout per role. Sections that do not apply are empty.
export async function getOverview(user) {
  const memberships = await getActiveMemberships(user._id);
  const headedOrganizationIds = memberships.organizations
    .filter(({ role }) => role === 'organization_head')
    .map(({ id }) => id);
  const projects = await Project.find({
    _id: { $in: memberships.projects.map(({ id }) => id) },
  }).sort({ name: 1 });

  return {
    platform:
      user.platformRole === 'platform_admin'
        ? await getPlatformOverview()
        : null,
    organizations: await describeOrganizations(headedOrganizationIds, user._id),
    projects: await describeProjects(projects, user._id),
  };
}

export async function getProjectDashboard(project, userId) {
  const [description] = await describeProjects([project], userId);
  return description;
}

export async function getTeamDashboard(team, project, userId) {
  const memberships = await findMemberships(TeamMembership, { team: team._id });
  return {
    ...toTeam(team, memberships, userId),
    project: toProjectInfo(project),
  };
}
