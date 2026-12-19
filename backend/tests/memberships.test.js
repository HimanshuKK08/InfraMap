import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import mongoose from 'mongoose';
import {
  OrganizationMembership,
  ProjectMembership,
  TeamJoinRequest,
  TeamMembership,
  User,
} from '../models/index.js';
import { createJoinRequest } from '../services/joinRequestService.js';
import {
  addProjectMember,
  addTeamMember,
  assignProjectLead,
  assignTeamLead,
  removeOrganizationMember,
  removeProjectMember,
} from '../services/membershipService.js';
import { createProject } from '../services/projectService.js';
import { createTeam } from '../services/teamService.js';
import { useTestDatabase } from './helpers/database.js';
import { findToken } from './helpers/email.js';
import {
  createMember,
  createUser,
  createWorkspace,
  send,
} from './helpers/factories.js';

const NOT_FOUND = { statusCode: 404 };
const CONFLICT = { statusCode: 409 };

describe('membership rules', () => {
  useTestDatabase();

  let acme;
  let organizationId;
  let projectId;
  let teamId;
  beforeEach(async () => {
    acme = await createWorkspace('Acme');
    organizationId = acme.organization._id;
    projectId = acme.project._id;
    teamId = acme.team._id;
  });

  const countActive = (Model, filter) =>
    Model.countDocuments({ ...filter, status: 'active' });
  const countProjectLeads = () =>
    countActive(ProjectMembership, { project: projectId, role: 'project_lead' });
  const countTeamLeads = () =>
    countActive(TeamMembership, { team: teamId, role: 'team_lead' });

  it('creates projects and teams only under an active parent', async () => {
    const missing = new mongoose.Types.ObjectId();
    const name = 'New';
    await assert.rejects(
      createProject({ organizationId: missing, name }),
      NOT_FOUND
    );
    await assert.rejects(createTeam({ projectId: missing, name }), NOT_FOUND);

    acme.organization.status = 'inactive';
    await acme.organization.save();
    await assert.rejects(createProject({ organizationId, name }), NOT_FOUND);
    await assert.rejects(createTeam({ projectId, name }), NOT_FOUND);
  });

  it('requires the parent membership at each level', async () => {
    const outsider = { projectId, userId: (await createUser())._id };
    const member = await createMember(acme.organization);
    const userId = member._id;

    await assert.rejects(addProjectMember(outsider), CONFLICT);
    await assert.rejects(assignProjectLead(outsider), CONFLICT);
    await assert.rejects(addTeamMember({ teamId, userId }), CONFLICT);
    await assert.rejects(assignTeamLead({ teamId, userId }), CONFLICT);

    // Failed assignments must not have demoted the current leads.
    assert.equal(await countProjectLeads(), 1);
    assert.equal(await countTeamLeads(), 1);
  });

  it('rejects missing and inactive users', async () => {
    const missing = new mongoose.Types.ObjectId();
    await assert.rejects(
      addProjectMember({ projectId, userId: missing }),
      NOT_FOUND
    );
    const { _id: userId } = await createMember(acme.organization);
    await User.updateOne({ _id: userId }, { isActive: false });
    await assert.rejects(addProjectMember({ projectId, userId }), NOT_FOUND);
  });

  it('rejects a duplicate active membership', async () => {
    const userId = acme.developer._id;
    await assert.rejects(addProjectMember({ projectId, userId }), CONFLICT);
    await assert.rejects(addTeamMember({ teamId, userId }), CONFLICT);
  });

  it('allows several teams in one project', async () => {
    const infra = await createTeam({ projectId, name: 'Infra' });
    const userId = acme.developer._id;
    await addTeamMember({ teamId: infra._id, userId });
    assert.equal(await countActive(TeamMembership, { user: userId }), 2);
  });

  it('replaces the lead and demotes the previous one', async () => {
    await assignTeamLead({ teamId, userId: acme.developer._id });
    const rows = await TeamMembership.find({ team: teamId, status: 'active' });
    const roleOf = (user) => rows.find((row) => row.user.equals(user._id)).role;
    assert.equal(roleOf(acme.developer), 'team_lead');
    assert.equal(roleOf(acme.teamLead), 'developer');
  });

  it('keeps exactly one lead when two are assigned at the same time', async () => {
    const results = await Promise.allSettled([
      assignProjectLead({ projectId, userId: acme.developer._id }),
      assignProjectLead({ projectId, userId: acme.teamLead._id }),
    ]);
    assert.ok(results.some(({ status }) => status === 'fulfilled'));
    assert.equal(await countProjectLeads(), 1);
  });

  it('reactivates the old record with a fresh role', async () => {
    const userId = acme.teamLead._id;
    const filter = { team: teamId, user: userId };
    const original = await TeamMembership.findOne(filter);
    await removeProjectMember({ projectId, userId });
    await addProjectMember({ projectId, userId });
    const rejoined = await addTeamMember({ teamId, userId });

    assert.equal(rejoined.id, original.id);
    assert.equal(rejoined.role, 'developer');
    assert.equal(await TeamMembership.countDocuments(filter), 1);
  });

  it('removes team access together with project access', async () => {
    const userId = acme.developer._id;
    const infra = await createTeam({ projectId, name: 'Infra' });
    await createJoinRequest({ teamId: infra._id, userId });
    await removeProjectMember({ projectId, userId });

    assert.equal(await countActive(OrganizationMembership, { user: userId }), 1);
    assert.equal(await countActive(ProjectMembership, { user: userId }), 0);
    assert.equal(await countActive(TeamMembership, { user: userId }), 0);
    const request = await TeamJoinRequest.findOne({ user: userId });
    assert.equal(request.status, 'rejected');

    // Rejoining the project must not bring the team back.
    await addProjectMember({ projectId, userId });
    assert.equal(await countActive(TeamMembership, { user: userId }), 0);
  });

  it('removes everything inside an organization, and only there', async () => {
    const globex = await createWorkspace('Globex');
    const userId = acme.developer._id;
    await OrganizationMembership.create({
      user: userId,
      organization: globex.organization,
      role: 'member',
    });
    await addProjectMember({ projectId: globex.project._id, userId });
    await removeOrganizationMember({ organizationId, userId });

    assert.equal(await countActive(TeamMembership, { user: userId }), 0);
    const remaining = await ProjectMembership.find({
      user: userId,
      status: 'active',
    });
    assert.deepEqual(
      remaining.map(({ project }) => String(project)),
      [globex.project.id]
    );
  });

  it('restores only organization access when a former member accepts again', async () => {
    const { developer, head } = acme;
    const own = { user: developer._id, organization: organizationId };
    await removeOrganizationMember({ organizationId, userId: developer._id });

    await send(
      head,
      'post',
      `/api/organizations/${organizationId}/invitations`,
      { email: developer.email }
    ).expect(201);
    await send(developer, 'post', '/api/invitations/accept', {
      token: findToken(developer.email),
    }).expect(200);

    assert.equal(await OrganizationMembership.countDocuments(own), 1);
    assert.equal(await countActive(OrganizationMembership, own), 1);
    assert.equal(
      await countActive(ProjectMembership, { user: developer._id }),
      0
    );
  });

  it('leaves no project access behind when removal and addition race', async () => {
    for (let round = 0; round < 10; round += 1) {
      const { _id: userId } = await createMember(acme.organization);
      await Promise.allSettled([
        addProjectMember({ projectId, userId }),
        removeOrganizationMember({ organizationId, userId }),
      ]);
      const filter = { user: userId };
      assert.equal(await countActive(OrganizationMembership, filter), 0);
      assert.equal(await countActive(ProjectMembership, filter), 0);
    }
  });

  it('does not remove the Organization Head', async () => {
    const userId = acme.head._id;
    await assert.rejects(
      removeOrganizationMember({ organizationId, userId }),
      CONFLICT
    );
  });
});
