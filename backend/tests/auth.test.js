import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import jwt from 'jsonwebtoken';
import {
  Invitation,
  Organization,
  OrganizationMembership,
  User,
} from '../models/index.js';
import { hashInvitationToken } from '../utils/invitationToken.js';
import { signToken } from '../utils/jwt.js';
import { useTestDatabase } from './helpers/database.js';
import { findToken } from './helpers/email.js';
import {
  PASSWORD,
  createActiveOrganization,
  createUser,
  createWorkspace,
  send,
} from './helpers/factories.js';

const HEAD_EMAIL = 'head@example.com';
const REGISTER = '/api/auth/register';
const ACCEPT = '/api/invitations/accept';

describe('authentication', () => {
  useTestDatabase();

  let admin;
  beforeEach(async () => {
    admin = await createUser({ platformRole: 'platform_admin' });
  });

  const createOrganization = async () => {
    const response = await send(admin, 'post', '/api/organizations', {
      name: 'Acme',
      headEmail: HEAD_EMAIL,
    }).expect(201);
    return { ...response.body.data, invitationToken: findToken(HEAD_EMAIL) };
  };

  const registration = (token, overrides) => ({
    token,
    name: 'New Person',
    email: HEAD_EMAIL,
    password: PASSWORD,
    ...overrides,
  });

  const register = (token, overrides) =>
    send(null, 'post', REGISTER, registration(token, overrides));

  describe('invitations', () => {
    it('onboards an organization as pending and stores only the token hash', async () => {
      const body = await createOrganization();
      assert.equal(body.organization.status, 'pending');
      assert.match(body.invitationToken, /^[0-9a-f]{64}$/);
      assert.equal(JSON.stringify(body).includes('tokenHash'), false);

      const raw = await Invitation.collection.findOne({});
      assert.equal(raw.tokenHash, hashInvitationToken(body.invitationToken));
      assert.equal(JSON.stringify(raw).includes(body.invitationToken), false);
      assert.ok(raw.expiresAt > new Date());
    });

    it('lets only a Platform Admin create organizations', async () => {
      const body = { name: 'Acme', headEmail: HEAD_EMAIL };
      const { head } = await createActiveOrganization();
      await send(null, 'post', '/api/organizations', body).expect(401);
      await send(head, 'post', '/api/organizations', body).expect(403);
      await send(head, 'post', '/api/organizations', {
        ...body,
        platformRole: 'platform_admin',
      }).expect(403);
      assert.equal(await Organization.countDocuments(), 1);
    });

    it('lets only the Head of that organization invite members', async () => {
      const own = await createWorkspace('Acme');
      const other = await createWorkspace('Globex');
      const url = `/api/organizations/${own.organization.id}/invitations`;
      const body = { email: 'new@example.com' };

      for (const user of [admin, other.head, own.lead, own.developer]) {
        await send(user, 'post', url, body).expect(403);
      }
      assert.equal(await Invitation.countDocuments(), 0);
      await send(own.head, 'post', url, body).expect(201);
    });

    it('cannot invite another Head or someone who already belongs', async () => {
      const { organization, head } = await createActiveOrganization();
      const url = `/api/organizations/${organization.id}/invitations`;
      const { body } = await send(head, 'post', url, {
        email: 'new@example.com',
        invitationType: 'organization_head',
      }).expect(201);
      assert.equal(body.data.invitation.invitationType, 'member');
      await send(head, 'post', url, { email: head.email }).expect(409);
    });

    it('revokes the old Head invitation when a new one is issued', async () => {
      const first = await createOrganization();
      const url = `/api/organizations/${first.organization.id}/head-invitation`;
      const email = 'right@example.com';
      const second = (
        await send(admin, 'post', url, { headEmail: email }).expect(201)
      ).body.data;

      const replaced = await Invitation.findById(first.invitation.id);
      assert.equal(replaced.status, 'revoked');
      await register(first.invitationToken).expect(400);
      assert.equal(second.invitation.email, email);
      await register(findToken(email), { email }).expect(201);
      // Once onboarded, a Platform Admin cannot introduce another Head.
      await send(admin, 'post', url, {}).expect(409);
    });
  });

  describe('registration', () => {
    it('registers the Head and activates the organization', async () => {
      const body = await createOrganization();
      const response = await register(body.invitationToken, {
        email: ' HEAD@Example.com ',
      }).expect(201);

      assert.equal(response.body.user.email, HEAD_EMAIL);
      assert.equal(JSON.stringify(response.body).includes('$2b$'), false);

      const organization = await Organization.findById(body.organization.id);
      const membership = await OrganizationMembership.findOne({
        user: response.body.user.id,
      });
      const invitation = await Invitation.findById(body.invitation.id);
      assert.equal(organization.status, 'active');
      assert.equal(membership.role, 'organization_head');
      assert.equal(membership.organization.equals(organization._id), true);
      assert.equal(invitation.status, 'accepted');
    });

    it('registers a regular member and ignores privileged fields', async () => {
      const { organization, head } = await createActiveOrganization();
      const email = 'dev@example.com';
      await send(
        head,
        'post',
        `/api/organizations/${organization.id}/invitations`,
        { email }
      ).expect(201);

      const response = await register(findToken(email), {
        email,
        role: 'organization_head',
        platformRole: 'platform_admin',
        invitationType: 'organization_head',
        isActive: false,
      }).expect(201);

      const user = await User.findById(response.body.user.id);
      const membership = await OrganizationMembership.findOne({
        user: user._id,
      });
      assert.equal(user.platformRole, null);
      assert.equal(user.isActive, true);
      assert.equal(membership.role, 'member');
    });

    it('rejects missing, unknown and mismatched invitations', async () => {
      const body = await createOrganization();
      const token = body.invitationToken;
      for (const attempt of [
        registration(undefined),
        registration({ $ne: null }),
        registration('f'.repeat(64)),
        registration(hashInvitationToken(token)),
        registration(token, { email: 'someone-else@example.com' }),
      ]) {
        await send(null, 'post', REGISTER, attempt).expect(400);
      }
      assert.equal(await User.countDocuments(), 1);
      const invitation = await Invitation.findById(body.invitation.id);
      assert.equal(invitation.status, 'pending');
    });

    it('enforces the password rules before using the invitation', async () => {
      const body = await createOrganization();
      for (const password of [
        'short',
        'a'.repeat(73),
        '€'.repeat(25),
        12345678,
      ]) {
        const response = await register(body.invitationToken, {
          password,
        }).expect(400);
        assert.equal(response.body.details[0].field, 'password');
      }
      const invitation = await Invitation.findById(body.invitation.id);
      assert.equal(invitation.status, 'pending');
    });

    it('rejects an expired invitation and records the expiry', async () => {
      const body = await createOrganization();
      await Invitation.updateOne(
        { _id: body.invitation.id },
        { expiresAt: new Date(Date.now() - 1000) }
      );
      await register(body.invitationToken).expect(400);

      const invitation = await Invitation.findById(body.invitation.id);
      const organization = await Organization.findById(body.organization.id);
      assert.equal(invitation.status, 'expired');
      assert.equal(organization.status, 'pending');
    });

    it('accepts an invitation once, even when used twice at the same time', async () => {
      const body = await createOrganization();
      const results = await Promise.all([
        register(body.invitationToken),
        register(body.invitationToken),
        register(body.invitationToken),
      ]);
      const [winner, ...losers] = results.map(({ status }) => status).sort();

      assert.equal(winner, 201);
      assert.ok(losers.every((status) => status === 400 || status === 409));
      assert.equal(await User.countDocuments({ email: HEAD_EMAIL }), 1);
      assert.equal(await OrganizationMembership.countDocuments(), 1);
      await register(body.invitationToken).expect(400);
    });

    it('saves nothing when a later step fails', async () => {
      const body = await createOrganization();
      // The organization is activated after the user is saved. Make that fail.
      await Organization.updateOne(
        { _id: body.organization.id },
        { status: 'inactive' }
      );
      await register(body.invitationToken).expect(409);

      assert.equal(await User.countDocuments({ email: HEAD_EMAIL }), 0);
      assert.equal(await OrganizationMembership.countDocuments(), 0);
      const invitation = await Invitation.findById(body.invitation.id);
      assert.equal(invitation.status, 'pending');
    });

    it('sends existing users to the accept endpoint instead', async () => {
      const existing = await createUser({ email: HEAD_EMAIL });
      const stranger = await createUser();
      const body = await createOrganization();
      const accept = { token: body.invitationToken };

      await register(body.invitationToken).expect(409);
      await send(null, 'post', ACCEPT, accept).expect(401);
      await send(stranger, 'post', ACCEPT, accept).expect(400);

      const response = await send(existing, 'post', ACCEPT, accept).expect(200);
      assert.equal(response.body.data.role, 'organization_head');
      await send(existing, 'post', ACCEPT, accept).expect(400);
    });
  });

  describe('login', () => {
    const login = (body) => send(null, 'post', '/api/auth/login', body);

    it('returns a working token and no password hash', async () => {
      const user = await createUser({ email: 'dev@example.com' });
      const { body } = await login({
        email: ' DEV@example.com ',
        password: PASSWORD,
      }).expect(200);

      assert.equal(JSON.stringify(body).includes('$2b$'), false);
      const payload = jwt.decode(body.token);
      assert.equal(payload.sub, user.id);
      assert.deepEqual(Object.keys(payload).sort(), ['exp', 'iat', 'sub']);
      assert.equal(payload.exp - payload.iat, 3600);

      const me = await send(null, 'get', '/api/auth/me').set(
        'Authorization',
        `Bearer ${body.token}`
      );
      assert.equal(me.body.user.id, user.id);
    });

    it('gives the same answer for a wrong password and an unknown email', async () => {
      const { email } = await createUser();
      const wrong = await login({ email, password: 'wrong-password' });
      const unknown = await login({
        email: 'nobody@example.com',
        password: PASSWORD,
      });
      assert.equal(wrong.status, 401);
      assert.equal(unknown.status, 401);
      assert.deepEqual(wrong.body, unknown.body);
    });

    it('rejects inactive users and query operators', async () => {
      const { email } = await createUser({ isActive: false });
      await login({ email, password: PASSWORD }).expect(403);
      await login({ email: { $ne: null }, password: PASSWORD }).expect(400);
      await login({ email, password: { $ne: null } }).expect(400);
    });
  });

  describe('tokens', () => {
    const me = (authorization) =>
      send(null, 'get', '/api/auth/me').set('Authorization', authorization);

    it('rejects missing, malformed, expired and forged tokens', async () => {
      const subject = admin.id;
      const secret = process.env.JWT_SECRET;
      const forged = jwt.sign({}, 'another-secret', { subject });
      const unsigned = jwt.sign({}, null, { subject, algorithm: 'none' });
      const expired = jwt.sign({}, secret, { subject, expiresIn: -10 });

      await send(null, 'get', '/api/auth/me').expect(401);
      await me('Bearer').expect(401);
      await me('Bearer not-a-token').expect(401);
      await me(`Basic ${signToken(admin._id)}`).expect(401);
      await me(`Bearer ${forged}`).expect(401);
      await me(`Bearer ${unsigned}`).expect(401);

      const response = await me(`Bearer ${expired}`).expect(401);
      assert.equal(response.body.message, 'Token has expired');
    });

    it('stops working when the user is deactivated or deleted', async () => {
      const user = await createUser();
      await send(user, 'get', '/api/auth/me').expect(200);
      user.isActive = false;
      await user.save();
      await send(user, 'get', '/api/auth/me').expect(401);
      await User.deleteOne({ _id: user._id });
      await send(user, 'get', '/api/auth/me').expect(401);
    });
  });

  it('returns only memberships that currently grant access', async () => {
    const { organization, project, team, developer } = await createWorkspace();
    const load = async () =>
      (await send(developer, 'get', '/api/auth/me').expect(200)).body;

    const { user, memberships } = await load();
    assert.deepEqual(Object.keys(user).sort(), [
      'email',
      'id',
      'name',
      'platformRole',
    ]);
    const role = 'developer';
    assert.deepEqual(memberships, {
      organizations: [{ id: organization.id, name: 'Acme', role: 'member' }],
      projects: [
        {
          id: project.id,
          name: 'Platform',
          organization: organization.id,
          role,
        },
      ],
      teams: [{ id: team.id, name: 'Core', project: project.id, role }],
    });

    organization.status = 'inactive';
    await organization.save();
    assert.deepEqual((await load()).memberships, {
      organizations: [],
      projects: [],
      teams: [],
    });
  });

  it('logs out without claiming to revoke the token', async () => {
    const user = await createUser();
    await send(null, 'post', '/api/auth/logout').expect(401);
    const { body } = await send(user, 'post', '/api/auth/logout').expect(200);
    assert.match(body.message, /stays valid until it expires/);
  });
});
