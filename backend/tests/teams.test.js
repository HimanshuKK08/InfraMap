import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import {
  OrganizationMembership,
  ProjectMembership,
  Team,
  TeamJoinRequest,
  TeamMembership,
} from '../models/index.js';
import { assignTeamLead } from '../services/membershipService.js';
import { createTeam } from '../services/teamService.js';
import { useTestDatabase } from './helpers/database.js';
import { createMember, createWorkspace, send } from './helpers/factories.js';

describe('team management', () => {
  useTestDatabase();

  // Acme's project has the team "Core" and the team "Infra", which is led by
  // a developer of the same project.
  let acme;
  let globex;
  let infra;
  let infraLead;
  let url;
  let teamsUrl;
  beforeEach(async () => {
    acme = await createWorkspace('Acme');
    globex = await createWorkspace('Globex');
    infra = await createTeam({ projectId: acme.project._id, name: 'Infra' });
    infraLead = acme.developer;
    await assignTeamLead({ teamId: infra._id, userId: infraLead._id });
    url = `/api/teams/${acme.team.id}`;
    teamsUrl = `/api/projects/${acme.project.id}/teams`;
  });

  const findMembership = (user, team = acme.team) =>
    TeamMembership.findOne({ user: user._id, team: team._id });
  const activeLeads = async () =>
    (
      await TeamMembership.find({
        team: acme.team._id,
        role: 'team_lead',
        status: 'active',
      })
    ).map(({ user }) => String(user));

  it('lets the Head and the Project Lead create teams', async () => {
    await send(acme.head, 'post', teamsUrl, { name: 'Design' }).expect(201);
    const { body } = await send(acme.lead, 'post', teamsUrl, {
      name: ' Mobile ',
      description: 'Apps',
    }).expect(201);
    assert.equal(body.data.name, 'Mobile');
    const team = await Team.findById(body.data.id);
    assert.equal(team.project.equals(acme.project._id), true);

    for (const user of [
      acme.teamLead,
      acme.developer,
      globex.lead,
      globex.head,
    ]) {
      await send(user, 'post', teamsUrl, { name: 'Nope' }).expect(403);
    }
    for (const bad of [
      {},
      { name: 'x' },
      { name: 'Design', project: globex.project.id },
      { name: 'Design', lead: acme.lead.id },
    ]) {
      await send(acme.lead, 'post', teamsUrl, bad).expect(400);
    }
    assert.equal(await Team.countDocuments({ project: acme.project._id }), 4);
  });

  it('shows teams and their members to the whole project', async () => {
    for (const user of [acme.head, acme.lead, acme.projectDeveloper]) {
      const list = await send(user, 'get', teamsUrl).expect(200);
      assert.deepEqual(
        list.body.data.map(({ name }) => name),
        ['Core', 'Infra']
      );
      const team = await send(user, 'get', url).expect(200);
      assert.equal(team.body.data.lead.id, acme.teamLead.id);
      const members = await send(user, 'get', `${url}/members`).expect(200);
      assert.equal(members.body.data.length, 2);
    }
    const colleague = await createMember(acme.organization);
    for (const user of [colleague, globex.head, globex.teamLead]) {
      for (const path of [teamsUrl, url, `${url}/members`]) {
        await send(user, 'get', path).expect(403);
      }
    }
  });

  it('lets the Head and the Project Lead update teams, without protected fields', async () => {
    await send(acme.head, 'patch', url, { name: 'Kernel' }).expect(200);
    await send(acme.lead, 'patch', url, { description: 'New' }).expect(200);
    for (const change of [
      { project: globex.project.id },
      { lead: acme.lead.id },
      { status: 'inactive' },
      {},
    ]) {
      await send(acme.lead, 'patch', url, change).expect(400);
    }
    for (const user of [acme.teamLead, acme.developer, globex.lead]) {
      await send(user, 'patch', url, { name: 'Hijacked' }).expect(403);
    }
    const team = await Team.findById(acme.team._id);
    assert.equal(team.name, 'Kernel');
    assert.equal(team.project.equals(acme.project._id), true);
  });

  it('closes a deleted team but not the project', async () => {
    await send(acme.projectDeveloper, 'post', `${url}/join-requests`).expect(201);
    for (const user of [acme.teamLead, acme.developer, globex.head]) {
      await send(user, 'delete', url).expect(403);
    }
    await send(acme.lead, 'delete', url).expect(200);

    for (const user of [acme.head, acme.lead, acme.teamLead]) {
      await send(user, 'get', url).expect(403);
    }
    const request = await TeamJoinRequest.findOne();
    assert.equal(request.status, 'rejected');
    await send(
      acme.head,
      'patch',
      `/api/join-requests/${request.id}/approve`
    ).expect(403);

    const list = await send(acme.teamLead, 'get', teamsUrl).expect(200);
    assert.deepEqual(
      list.body.data.map(({ name }) => name),
      ['Infra']
    );
  });

  describe('members', () => {
    const add = (user, member, extra) =>
      send(user, 'post', `${url}/members`, { userId: member.id, ...extra });
    const remove = (user, member) =>
      send(user, 'delete', `${url}/members/${member.id}`);

    it('are managed by the Head, the Project Lead and their own Team Lead', async () => {
      const member = acme.projectDeveloper;
      for (const user of [acme.head, acme.lead, acme.teamLead]) {
        const { body } = await add(user, member).expect(201);
        assert.deepEqual(body.data, { userId: member.id, role: 'developer' });
        await add(user, member).expect(409);
        await remove(user, member).expect(200);
        await remove(user, member).expect(404);
      }
      // Only the team membership ended.
      const filter = { user: member._id, status: 'active' };
      assert.equal(await ProjectMembership.countDocuments(filter), 1);
      assert.equal(await OrganizationMembership.countDocuments(filter), 1);
    });

    it('cannot be managed by developers or the leads of other teams', async () => {
      for (const user of [
        infraLead,
        acme.projectDeveloper,
        globex.head,
        globex.lead,
        globex.teamLead,
      ]) {
        await add(user, acme.projectDeveloper).expect(403);
        await remove(user, acme.teamLead).expect(403);
      }
      assert.equal(await findMembership(acme.projectDeveloper), null);
    });

    it('must already be in the project and cannot arrive with a role', async () => {
      const colleague = await createMember(acme.organization);
      await add(acme.teamLead, colleague).expect(409);
      await add(acme.teamLead, globex.developer).expect(409);
      await add(acme.teamLead, acme.projectDeveloper, {
        role: 'team_lead',
      }).expect(400);
      const filter = { user: colleague._id };
      assert.equal(await ProjectMembership.countDocuments(filter), 0);
      assert.equal(await TeamMembership.countDocuments(filter), 0);
    });

    it('cannot lose their Team Lead without a replacement', async () => {
      for (const user of [acme.head, acme.lead, acme.teamLead]) {
        await remove(user, acme.teamLead).expect(409);
      }
      await send(acme.lead, 'put', `${url}/lead`, {
        userId: acme.developer.id,
      }).expect(200);
      await remove(acme.lead, acme.teamLead).expect(200);
      assert.deepEqual(await activeLeads(), [acme.developer.id]);
    });
  });

  describe('Team Lead', () => {
    const assign = (user, target) =>
      send(user, 'put', `${url}/lead`, { userId: target.id });

    it('is assigned by the Head and the Project Lead only', async () => {
      for (const user of [
        acme.teamLead,
        infraLead,
        acme.projectDeveloper,
        globex.head,
        globex.lead,
      ]) {
        await assign(user, user).expect(403);
        await assign(user, acme.developer).expect(403);
      }
      await assign(acme.head, acme.developer).expect(200);
      assert.deepEqual(await activeLeads(), [acme.developer.id]);
      assert.equal((await findMembership(acme.teamLead)).role, 'developer');

      // Someone outside the team joins it as its lead.
      await assign(acme.lead, acme.projectDeveloper).expect(200);
      assert.deepEqual(await activeLeads(), [acme.projectDeveloper.id]);
    });

    it('must be an active project member', async () => {
      const colleague = await createMember(acme.organization);
      await assign(acme.lead, colleague).expect(409);
      await assign(acme.lead, globex.developer).expect(409);
      assert.deepEqual(await activeLeads(), [acme.teamLead.id]);
    });

    it('can lead one team and be a developer in another', async () => {
      const infraUrl = `/api/teams/${infra.id}/members`;
      const body = { userId: acme.projectDeveloper.id };
      assert.equal((await findMembership(infraLead)).role, 'developer');
      await send(infraLead, 'post', infraUrl, body).expect(201);
      await send(infraLead, 'post', `${url}/members`, body).expect(403);
      await send(acme.teamLead, 'post', infraUrl, body).expect(403);
    });
  });

  it('closes every operation when a parent membership ends', async () => {
    await OrganizationMembership.updateOne(
      { user: acme.lead._id },
      { status: 'inactive' }
    );
    await ProjectMembership.updateOne(
      { user: acme.teamLead._id },
      { status: 'inactive' }
    );
    const body = { userId: acme.projectDeveloper.id };
    await send(acme.lead, 'post', teamsUrl, { name: 'Late' }).expect(403);
    await send(acme.lead, 'put', `${url}/lead`, body).expect(403);
    await send(acme.teamLead, 'post', `${url}/members`, body).expect(403);
    await send(acme.teamLead, 'get', `${url}/join-requests`).expect(403);
    await send(null, 'post', `${url}/members`, body).expect(401);
  });
});
