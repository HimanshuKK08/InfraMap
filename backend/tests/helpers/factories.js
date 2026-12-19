import request from 'supertest';
import app from '../../app.js';
import {
  Organization,
  OrganizationMembership,
  User,
} from '../../models/index.js';
import {
  addProjectMember,
  addTeamMember,
  assignProjectLead,
  assignTeamLead,
} from '../../services/membershipService.js';
import { createProject } from '../../services/projectService.js';
import { createTeam } from '../../services/teamService.js';
import { signToken } from '../../utils/jwt.js';
import './email.js';

export const PASSWORD = 'correct-horse-battery';

let counter = 0;

export function createUser(overrides = {}) {
  counter += 1;
  return User.create({
    name: 'Test User',
    email: `user${counter}@example.com`,
    password: PASSWORD,
    ...overrides,
  });
}

export async function createMember(organization, role = 'member') {
  const user = await createUser();
  await OrganizationMembership.create({ user, organization, role });
  return user;
}

export async function createActiveOrganization(name = 'Acme') {
  const organization = await Organization.create({
    name,
    headEmail: 'contact@example.com',
    status: 'active',
  });
  const head = await createMember(organization, 'organization_head');
  return { organization, head };
}

// An organization with one project and one team. `lead` leads the project,
// `teamLead` the team, `developer` is in both and `projectDeveloper` is only
// in the project.
export async function createWorkspace(name) {
  const { organization, head } = await createActiveOrganization(name);
  const project = await createProject({
    organizationId: organization._id,
    name: 'Platform',
  });
  const team = await createTeam({ projectId: project._id, name: 'Core' });

  const lead = await createMember(organization);
  const teamLead = await createMember(organization);
  const developer = await createMember(organization);
  const projectDeveloper = await createMember(organization);

  const projectId = project._id;
  const teamId = team._id;
  for (const user of [lead, teamLead, developer, projectDeveloper]) {
    await addProjectMember({ projectId, userId: user._id });
  }
  await assignProjectLead({ projectId, userId: lead._id });
  await assignTeamLead({ teamId, userId: teamLead._id });
  await addTeamMember({ teamId, userId: developer._id });

  return {
    organization,
    project,
    team,
    head,
    lead,
    teamLead,
    developer,
    projectDeveloper,
  };
}

// Sends a request as the user, or anonymously when user is null.
export function send(user, method, url, body, target = app) {
  const call = request(target)[method](url);
  if (user) call.set('Authorization', `Bearer ${signToken(user._id)}`);
  return body === undefined ? call : call.send(body);
}
