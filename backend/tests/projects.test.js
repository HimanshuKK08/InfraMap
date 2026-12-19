import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import {
  OrganizationMembership,
  Project,
  ProjectMembership,
  TeamJoinRequest,
  TeamMembership,
  User,
} from '../models/index.js';
import { useTestDatabase } from './helpers/database.js';
import { createMember, createWorkspace, send } from './helpers/factories.js';

describe('project management', () => {
  useTestDatabase();

  let acme;
  let globex;
  let url;
  let projectsUrl;
  beforeEach(async () => {
    acme = await createWorkspace('Acme');
    globex = await createWorkspace('Globex');
    url = `/api/projects/${acme.project.id}`;
    projectsUrl = `/api/organizations/${acme.organization.id}/projects`;
  });

  const reload = () => Project.findById(acme.project._id);
  const activeLeads = async () =>
    (
      await ProjectMembership.find({
        project: acme.project._id,
        role: 'project_lead',
        status: 'active',
      })
    ).map(({ user }) => String(user));

  it('is created and listed by the Organization Head only', async () => {
    const body = {
      name: ' Website ',
      description: 'Public site',
      repositoryUrl: 'https://github.com/acme/website',
    };
    const created = await send(acme.head, 'post', projectsUrl, body).expect(201);
    assert.equal(created.body.data.name, 'Website');
    assert.equal(created.body.data.repositoryUrl, body.repositoryUrl);
    assert.equal(created.body.data.organization, acme.organization.id);

    const { body: list } = await send(acme.head, 'get', projectsUrl);
    assert.deepEqual(
      list.data.map(({ name }) => name),
      ['Platform', 'Website']
    );
    for (const user of [globex.head, acme.lead, acme.teamLead, acme.developer]) {
      await send(user, 'post', projectsUrl, body).expect(403);
      await send(user, 'get', projectsUrl).expect(403);
    }
    await send(null, 'post', projectsUrl, body).expect(401);
    assert.equal(await Project.countDocuments(), 3);
  });

  it('rejects invalid and unexpected fields', async () => {
    for (const body of [
      {},
      { name: 'x' },
      { name: 'x'.repeat(101) },
      { name: 'Website', repositoryUrl: 'javascript:alert(1)' },
      { name: 'Website', repositoryUrl: 'https://' },
      { name: 'Website', organization: globex.organization.id },
      { name: 'Website', status: 'inactive' },
    ]) {
      await send(acme.head, 'post', projectsUrl, body).expect(400);
    }
  });

  it('is readable by its members and the Head', async () => {
    for (const [user, role] of [
      [acme.head, null],
      [acme.lead, 'project_lead'],
      [acme.teamLead, 'developer'],
      [acme.developer, 'developer'],
    ]) {
      const { body } = await send(user, 'get', url).expect(200);
      assert.equal(body.data.id, acme.project.id);
      assert.equal(body.data.yourRole, role);
      const members = await send(user, 'get', `${url}/members`).expect(200);
      assert.equal(members.body.data.length, 4);
    }
    const colleague = await createMember(acme.organization);
    for (const user of [colleague, globex.head, globex.lead]) {
      await send(user, 'get', url).expect(403);
      await send(user, 'get', `${url}/members`).expect(403);
    }
  });

  it('is updated by the Head and the Project Lead, without protected fields', async () => {
    await send(acme.head, 'patch', url, { name: 'Core Platform' }).expect(200);
    const { body } = await send(acme.lead, 'patch', url, {
      description: 'Shared services',
      repositoryUrl: 'https://example.com/repo',
    }).expect(200);
    assert.equal(body.data.name, 'Core Platform');
    assert.equal(body.data.description, 'Shared services');

    // An empty string clears an optional field.
    await send(acme.lead, 'patch', url, { repositoryUrl: '' }).expect(200);
    assert.equal((await reload()).repositoryUrl, '');

    for (const change of [
      { organization: globex.organization.id },
      { lead: acme.developer.id },
      { status: 'inactive' },
      { name: 'Other', role: 'project_lead' },
      {},
    ]) {
      await send(acme.lead, 'patch', url, change).expect(400);
    }
    for (const user of [acme.teamLead, acme.developer, globex.head, globex.lead]) {
      await send(user, 'patch', url, { name: 'Hijacked' }).expect(403);
    }
    const project = await reload();
    assert.equal(project.name, 'Core Platform');
    assert.equal(project.organization.equals(acme.organization._id), true);
  });

  it('is deleted by the Head only, which closes its teams', async () => {
    const teamUrl = `/api/teams/${acme.team.id}`;
    await send(
      acme.projectDeveloper,
      'post',
      `${teamUrl}/join-requests`
    ).expect(201);
    for (const user of [acme.lead, acme.teamLead, globex.head]) {
      await send(user, 'delete', url).expect(403);
    }
    await send(acme.head, 'delete', url).expect(200);

    for (const user of [acme.head, acme.lead, acme.teamLead, acme.developer]) {
      await send(user, 'get', url).expect(403);
      await send(user, 'get', teamUrl).expect(403);
    }
    await send(acme.head, 'delete', url).expect(403);
    await send(acme.teamLead, 'post', `${teamUrl}/members`, {
      userId: acme.projectDeveloper.id,
    }).expect(403);

    assert.equal((await reload()).status, 'inactive');
    assert.equal((await TeamJoinRequest.findOne()).status, 'rejected');
    const { body } = await send(acme.head, 'get', projectsUrl).expect(200);
    assert.deepEqual(body.data, []);
  });

  describe('members', () => {
    let colleague;
    beforeEach(async () => {
      colleague = await createMember(acme.organization);
    });
    const add = (user, member, extra) =>
      send(user, 'post', `${url}/members`, { userId: member.id, ...extra });
    const remove = (user, member) =>
      send(user, 'delete', `${url}/members/${member.id}`);

    it('are added and removed by the Head only', async () => {
      for (const user of [acme.lead, acme.teamLead, colleague, globex.head]) {
        await add(user, colleague).expect(403);
        await remove(user, acme.developer).expect(403);
      }
      const { body } = await add(acme.head, colleague).expect(201);
      assert.deepEqual(body.data, { userId: colleague.id, role: 'developer' });
      await send(colleague, 'get', url).expect(200);
      await add(acme.head, colleague).expect(409);
    });

    it('must belong to the organization and cannot arrive with a role', async () => {
      await add(acme.head, globex.developer).expect(409);
      await add(acme.head, { id: 'a'.repeat(24) }).expect(404);
      await add(acme.head, { id: 'nope' }).expect(400);
      await add(acme.head, colleague, { role: 'project_lead' }).expect(400);

      await OrganizationMembership.updateOne(
        { user: colleague._id },
        { status: 'inactive' }
      );
      await add(acme.head, colleague).expect(409);
      await User.updateOne({ _id: colleague._id }, { isActive: false });
      await add(acme.head, colleague).expect(404);
      const filter = { user: { $in: [colleague._id, globex.developer._id] } };
      const added = { ...filter, project: acme.project._id };
      assert.equal(await ProjectMembership.countDocuments(added), 0);
    });

    it('lose their teams on removal and can be added again', async () => {
      await remove(acme.head, acme.developer).expect(200);
      await send(acme.developer, 'get', url).expect(403);
      await remove(acme.head, acme.developer).expect(404);
      const own = { user: acme.developer._id, status: 'active' };
      assert.equal(await TeamMembership.countDocuments(own), 0);

      await add(acme.head, acme.developer).expect(201);
      await send(acme.developer, 'get', url).expect(200);
      assert.equal(await TeamMembership.countDocuments(own), 0);
    });
  });

  describe('Project Lead', () => {
    const assign = (user, target) =>
      send(user, 'put', `${url}/lead`, { userId: target.id });

    it('is assigned and replaced by the Head only', async () => {
      for (const user of [acme.lead, acme.teamLead, acme.developer, globex.head]) {
        await assign(user, user).expect(403);
        await assign(user, acme.developer).expect(403);
      }
      await assign(acme.head, acme.developer).expect(200);
      assert.deepEqual(await activeLeads(), [acme.developer.id]);

      // The previous lead stays in the project as a developer.
      const { body } = await send(acme.lead, 'get', url).expect(200);
      assert.equal(body.data.yourRole, 'developer');
      await send(acme.lead, 'patch', url, { name: 'Mine' }).expect(403);
      await send(acme.developer, 'patch', url, { name: 'Ours' }).expect(200);
    });

    it('must already be an active project member', async () => {
      const colleague = await createMember(acme.organization);
      await assign(acme.head, colleague).expect(409);
      await assign(acme.head, globex.lead).expect(409);
      await send(acme.head, 'put', `${url}/lead`, {}).expect(400);
      assert.deepEqual(await activeLeads(), [acme.lead.id]);
    });
  });
});
