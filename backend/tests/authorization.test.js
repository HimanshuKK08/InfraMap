import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import express from 'express';
import { authenticate } from '../middleware/authenticate.js';
import {
  requireOrganizationAccess,
  requireProjectAccess,
  requireTeamAccess,
} from '../middleware/authorize.js';
import { errorHandler } from '../middleware/errorHandler.js';
import { OrganizationMembership, User } from '../models/index.js';
import {
  addProjectMember,
  assignProjectLead,
} from '../services/membershipService.js';
import { useTestDatabase } from './helpers/database.js';
import {
  createMember,
  createUser,
  createWorkspace,
  send,
} from './helpers/factories.js';

// Project and team management endpoints arrive in a later phase, so the real
// middleware is mounted on small routes here.
const app = express();
const allow = (req, res) => res.json({ ok: true });
const manageProject = requireProjectAccess({
  organizationRoles: ['organization_head'],
  projectRoles: ['project_lead'],
});
const manageTeam = requireTeamAccess({
  projectRoles: ['project_lead'],
  teamRoles: ['team_lead'],
});
const teamMembersOnly = requireTeamAccess({
  teamRoles: ['team_lead', 'developer'],
});

app.use(express.json(), authenticate);
app.post('/organizations/:organizationId', requireOrganizationAccess(), allow);
app.post(
  '/organizations/:organizationId/projects/:projectId',
  requireProjectAccess(),
  allow
);
app.post('/projects/:projectId', requireProjectAccess(), allow);
app.post('/projects/:projectId/manage', manageProject, allow);
app.post('/projects/:projectId/teams/:teamId', requireTeamAccess(), allow);
app.post('/teams/:teamId', requireTeamAccess(), allow);
app.post('/teams/:teamId/manage', manageTeam, allow);
app.post('/teams/:teamId/members-only', teamMembersOnly, allow);
app.use(errorHandler);

describe('authorization', () => {
  useTestDatabase();

  let acme;
  let globex;
  beforeEach(async () => {
    acme = await createWorkspace('Acme');
    globex = await createWorkspace('Globex');
  });

  const call = (user, url, body) => send(user, 'post', url, body, app);
  const statusOf = async (user, url, body) =>
    (await call(user, url, body)).status;

  it('applies roles at each level', async () => {
    const people = ['head', 'lead', 'teamLead', 'developer', 'projectDeveloper'];
    const project = `/projects/${acme.project.id}`;
    const team = `/teams/${acme.team.id}`;

    for (const [url, expected] of [
      [`/organizations/${acme.organization.id}`, [200, 200, 200, 200, 200]],
      [project, [200, 200, 200, 200, 200]],
      [`${project}/manage`, [200, 200, 403, 403, 403]],
      [team, [200, 200, 200, 200, 200]],
      [`${team}/members-only`, [403, 403, 200, 200, 403]],
      [`${team}/manage`, [403, 200, 200, 403, 403]],
    ]) {
      const actual = [];
      for (const person of people) {
        actual.push(await statusOf(acme[person], url));
      }
      assert.deepEqual(actual, expected, url);
    }
  });

  it('keeps organizations apart, whatever role someone holds elsewhere', async () => {
    for (const person of ['head', 'lead', 'teamLead', 'developer']) {
      for (const url of [
        `/organizations/${globex.organization.id}`,
        `/projects/${globex.project.id}`,
        `/teams/${globex.team.id}`,
      ]) {
        assert.equal(await statusOf(acme[person], url), 403, person + url);
      }
    }
  });

  it('hides projects from organization members who are not in them', async () => {
    const member = await createMember(acme.organization);
    const organizationUrl = `/organizations/${acme.organization.id}`;
    assert.equal(await statusOf(member, organizationUrl), 200);
    assert.equal(await statusOf(member, `/projects/${acme.project.id}`), 403);
    assert.equal(await statusOf(member, `/teams/${acme.team.id}`), 403);
  });

  it('lets one user hold different roles in different projects', async () => {
    const user = acme.developer;
    await OrganizationMembership.create({
      user,
      organization: globex.organization,
      role: 'member',
    });
    const inGlobex = { projectId: globex.project._id, userId: user._id };
    await addProjectMember(inGlobex);
    await assignProjectLead(inGlobex);

    const manage = ({ project }) => `/projects/${project.id}/manage`;
    assert.equal(await statusOf(user, manage(globex)), 200);
    assert.equal(await statusOf(user, manage(acme)), 403);
  });

  it('gives a Platform Admin no access to internal data', async () => {
    const admin = await createUser({ platformRole: 'platform_admin' });
    for (const url of [
      `/organizations/${acme.organization.id}`,
      `/projects/${acme.project.id}`,
      `/teams/${acme.team.id}`,
    ]) {
      assert.equal(await statusOf(admin, url), 403, url);
    }
  });

  it('ignores roles, users and IDs sent by the client', async () => {
    const url = `/projects/${acme.project.id}/manage`;
    const forged = {
      role: 'project_lead',
      user: acme.lead.id,
      userId: acme.lead.id,
      projectRole: 'project_lead',
      organizationRole: 'organization_head',
      platformRole: 'platform_admin',
    };
    assert.equal(await statusOf(acme.developer, url, forged), 403);
    assert.equal(
      await statusOf(acme.developer, `${url}?role=project_lead`, forged),
      403
    );
  });

  it('requires nested URLs to match the real hierarchy', async () => {
    const { head, project, team } = acme;
    const projectUnder = ({ organization }) =>
      `/organizations/${organization.id}/projects/${project.id}`;
    const teamUnder = (workspace) =>
      `/projects/${workspace.project.id}/teams/${team.id}`;

    assert.equal(await statusOf(head, projectUnder(acme)), 200);
    assert.equal(await statusOf(head, projectUnder(globex)), 403);
    assert.equal(await statusOf(head, teamUnder(acme)), 200);
    assert.equal(await statusOf(head, teamUnder(globex)), 403);
  });

  it('closes access below any inactive level', async () => {
    const url = `/teams/${acme.team.id}/members-only`;
    for (const level of ['organization', 'project', 'team']) {
      acme[level].status = 'inactive';
      await acme[level].save();
      assert.equal(await statusOf(acme.developer, url), 403, level);

      acme[level].status = 'active';
      await acme[level].save();
      assert.equal(await statusOf(acme.developer, url), 200, level);
    }
    await User.updateOne({ _id: acme.developer._id }, { isActive: false });
    assert.equal(await statusOf(acme.developer, url), 401);
  });

  it('ignores project and team memberships left without an organization membership', async () => {
    const { developer, project, team } = acme;
    await OrganizationMembership.updateOne(
      { user: developer._id },
      { status: 'inactive' }
    );
    assert.equal(await statusOf(developer, `/projects/${project.id}`), 403);
    assert.equal(await statusOf(developer, `/teams/${team.id}`), 403);
  });

  it('answers the same for missing and forbidden resources', async () => {
    const missing = await call(acme.developer, `/projects/${'a'.repeat(24)}`);
    const forbidden = await call(
      acme.developer,
      `/projects/${globex.project.id}`
    );
    assert.equal(missing.status, 403);
    assert.equal(forbidden.status, 403);
    assert.deepEqual(missing.body, forbidden.body);
  });

  it('applies role changes to tokens that were already issued', async () => {
    const url = `/projects/${acme.project.id}/manage`;
    assert.equal(await statusOf(acme.lead, url), 200);
    await assignProjectLead({
      projectId: acme.project._id,
      userId: acme.developer._id,
    });
    assert.equal(await statusOf(acme.lead, url), 403);
    assert.equal(await statusOf(acme.developer, url), 200);
  });
});
