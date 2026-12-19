import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import {
  Invitation,
  Organization,
  OrganizationMembership,
  Project,
  TeamJoinRequest,
} from '../models/index.js';
import { removeOrganizationMember } from '../services/membershipService.js';
import { useTestDatabase } from './helpers/database.js';
import { findToken } from './helpers/email.js';
import {
  PASSWORD,
  createUser,
  createWorkspace,
  send,
} from './helpers/factories.js';

const ORGANIZATIONS = '/api/organizations';

describe('organization management', () => {
  useTestDatabase();

  let admin;
  let acme;
  let globex;
  let url;
  beforeEach(async () => {
    admin = await createUser({ platformRole: 'platform_admin' });
    acme = await createWorkspace('Acme');
    globex = await createWorkspace('Globex');
    url = `${ORGANIZATIONS}/${acme.organization.id}`;
  });

  const create = (body) => send(admin, 'post', ORGANIZATIONS, body);

  describe('as Platform Admin', () => {
    it('creates an organization with an invitation, but no membership', async () => {
      const { body } = await create({
        name: ' Initech ',
        description: 'Software',
        headEmail: 'Boss@Initech.com',
      }).expect(201);

      const { organization, invitation } = body.data;
      assert.equal(body.success, true);
      assert.equal(organization.name, 'Initech');
      assert.equal(organization.status, 'pending');
      assert.equal(organization.head, null);
      assert.equal(invitation.invitationType, 'organization_head');
      assert.equal(invitation.email, 'boss@initech.com');
      const filter = { organization: organization.id };
      assert.equal(await OrganizationMembership.countDocuments(filter), 0);

      await send(null, 'post', '/api/auth/register', {
        token: findToken('boss@initech.com'),
        name: 'Boss',
        email: 'boss@initech.com',
        password: PASSWORD,
      }).expect(201);
      const details = await send(
        admin,
        'get',
        `${ORGANIZATIONS}/${organization.id}`
      ).expect(200);
      assert.equal(details.body.data.status, 'active');
      assert.equal(details.body.data.head.email, 'boss@initech.com');
    });

    it('rejects invalid data', async () => {
      const valid = { name: 'Initech', headEmail: 'boss@initech.com' };
      for (const [field, value] of [
        ['name', 'x'],
        ['name', undefined],
        ['name', { $ne: null }],
        ['headEmail', 'not-an-email'],
        ['description', 'x'.repeat(501)],
      ]) {
        const { body } = await create({ ...valid, [field]: value }).expect(400);
        assert.equal(body.details[0].field, field);
      }
      assert.equal(await Organization.countDocuments(), 2);
    });

    it('lists organizations without internal data', async () => {
      const response = await send(admin, 'get', ORGANIZATIONS).expect(200);
      assert.equal(response.body.data.length, 2);
      for (const hidden of [
        acme.project.id,
        acme.team.id,
        acme.developer.email,
      ]) {
        assert.equal(response.text.includes(hidden), false);
      }
    });

    it('has no access to members, projects, teams or their management', async () => {
      const userId = acme.developer.id;
      for (const [method, path, body] of [
        ['get', `${url}/members`],
        ['delete', `${url}/members/${userId}`],
        ['post', `${url}/invitations`, { email: 'new@example.com' }],
        ['get', `${url}/projects`],
        ['post', `${url}/projects`, { name: 'Mine' }],
        ['get', `/api/projects/${acme.project.id}`],
        ['delete', `/api/projects/${acme.project.id}`],
        ['put', `/api/projects/${acme.project.id}/lead`, { userId }],
        ['get', `/api/teams/${acme.team.id}`],
        ['put', `/api/teams/${acme.team.id}/lead`, { userId }],
      ]) {
        await send(admin, method, path, body).expect(403);
      }
    });
  });

  it('is limited to the Platform Admin for listing, creating and deleting', async () => {
    const body = { name: 'Mine', headEmail: 'me@example.com' };
    for (const user of [acme.head, acme.lead, acme.developer]) {
      await send(user, 'get', ORGANIZATIONS).expect(403);
      await send(user, 'post', ORGANIZATIONS, body).expect(403);
      await send(user, 'delete', url).expect(403);
    }
    await send(null, 'get', ORGANIZATIONS).expect(401);
    await send(null, 'delete', url).expect(401);
  });

  it('can be viewed and updated by its Head and the Platform Admin only', async () => {
    for (const user of [acme.head, admin]) {
      await send(user, 'get', url).expect(200);
      const description = `Updated by ${user.id}`;
      const { body } = await send(user, 'patch', url, { description });
      assert.equal(body.data.description, description);
      assert.equal(body.data.name, 'Acme');
    }
    for (const user of [globex.head, acme.lead, acme.developer]) {
      await send(user, 'get', url).expect(403);
      await send(user, 'patch', url, { name: 'Hijacked' }).expect(403);
    }
    assert.equal((await Organization.findById(url.slice(-24))).name, 'Acme');
  });

  it('refuses protected and empty updates', async () => {
    for (const user of [acme.head, admin]) {
      for (const body of [
        { status: 'inactive' },
        { headEmail: 'new@example.com' },
        { name: 'Acme 2', head: user.id },
        { name: null },
        {},
      ]) {
        await send(user, 'patch', url, body).expect(400);
      }
    }
    const organization = await Organization.findById(acme.organization._id);
    assert.equal(organization.name, 'Acme');
    assert.equal(organization.status, 'active');
  });

  describe('deletion', () => {
    it('closes everything inside and keeps the records', async () => {
      await send(acme.head, 'post', `${url}/invitations`, {
        email: 'late@example.com',
      }).expect(201);
      await send(
        acme.projectDeveloper,
        'post',
        `/api/teams/${acme.team.id}/join-requests`
      ).expect(201);
      await send(admin, 'delete', url).expect(200);

      for (const [user, path] of [
        [acme.head, url],
        [acme.head, `${url}/members`],
        [acme.lead, `/api/projects/${acme.project.id}`],
        [acme.teamLead, `/api/teams/${acme.team.id}`],
        [acme.developer, `/api/dashboard/projects/${acme.project.id}`],
      ]) {
        await send(user, 'get', path).expect(403);
      }
      await send(null, 'post', '/api/auth/register', {
        token: findToken('late@example.com'),
        name: 'Late',
        email: 'late@example.com',
        password: PASSWORD,
      }).expect(400);

      assert.equal((await Invitation.findOne()).status, 'revoked');
      assert.equal((await TeamJoinRequest.findOne()).status, 'rejected');
      assert.ok(await Project.exists({ _id: acme.project._id }));
      // The other organization is untouched.
      await send(globex.lead, 'get', `/api/projects/${globex.project.id}`).expect(
        200
      );
    });

    it('shows the organization as inactive and cannot be repeated', async () => {
      await send(admin, 'delete', url).expect(200);
      const { body } = await send(admin, 'get', url).expect(200);
      assert.equal(body.data.status, 'inactive');
      await send(admin, 'delete', url).expect(404);
      await send(admin, 'patch', url, { name: 'Back' }).expect(404);
      await send(admin, 'get', `${ORGANIZATIONS}/${'a'.repeat(24)}`).expect(404);
    });
  });

  describe('members', () => {
    it('lists current and former members to the Head only', async () => {
      await removeOrganizationMember({
        organizationId: acme.organization._id,
        userId: acme.developer._id,
      });
      const response = await send(acme.head, 'get', `${url}/members`);
      const { data } = response.body;
      assert.equal(data.length, 5);
      assert.deepEqual(Object.keys(data[0]).sort(), [
        'email',
        'id',
        'joinedAt',
        'name',
        'role',
        'status',
      ]);
      assert.equal(data.at(-1).id, acme.developer.id);
      assert.equal(data.at(-1).status, 'inactive');
      assert.equal(response.text.includes('$2b$'), false);

      for (const user of [globex.head, acme.lead, acme.teamLead]) {
        await send(user, 'get', `${url}/members`).expect(403);
      }
    });

    it('removes a member together with project and team access', async () => {
      const { developer } = acme;
      for (const user of [globex.head, acme.lead]) {
        await send(user, 'delete', `${url}/members/${developer.id}`).expect(403);
      }
      await send(acme.head, 'delete', `${url}/members/${developer.id}`).expect(
        200
      );
      for (const path of [
        `/api/projects/${acme.project.id}`,
        `/api/teams/${acme.team.id}`,
      ]) {
        await send(developer, 'get', path).expect(403);
      }
      await send(acme.head, 'delete', `${url}/members/${developer.id}`).expect(
        404
      );
    });

    it('keeps the Head and the members of other organizations', async () => {
      const remove = (user) =>
        send(acme.head, 'delete', `${url}/members/${user.id}`);
      await remove(acme.head).expect(409);
      await remove(globex.developer).expect(404);
      await send(
        globex.developer,
        'get',
        `/api/projects/${globex.project.id}`
      ).expect(200);
    });
  });
});
