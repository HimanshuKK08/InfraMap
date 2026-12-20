import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import jwt from 'jsonwebtoken';
import { OrganizationMembership, User } from '../models/index.js';
import { signToken } from '../utils/jwt.js';
import { useTestDatabase } from './helpers/database.js';
import {
  PASSWORD,
  createUser,
  createWorkspace,
  send,
} from './helpers/factories.js';

const REGISTER = '/api/auth/register';

describe('authentication', () => {
  useTestDatabase();

  let admin;
  beforeEach(async () => {
    admin = await createUser({ platformRole: 'platform_admin' });
  });

  describe('registration', () => {
    const EMAIL = 'new@example.com';
    const register = (overrides) =>
      send(null, 'post', REGISTER, {
        name: 'New Person',
        email: EMAIL,
        password: PASSWORD,
        ...overrides,
      });

    it('is open to everyone and logs in without any membership', async () => {
      const { body } = await register().expect(201);
      assert.deepEqual(Object.keys(body).sort(), ['token', 'user']);
      assert.equal(body.user.email, EMAIL);
      assert.equal(body.user.platformRole, null);
      assert.equal(JSON.stringify(body).includes('$2b$'), false);

      const me = await send(null, 'get', '/api/users/me')
        .set('Authorization', `Bearer ${body.token}`)
        .expect(200);
      assert.deepEqual(me.body.data.memberships, {
        organizations: [],
        projects: [],
        teams: [],
      });
      const { password } = await User.findById(body.user.id).select('+password');
      assert.match(password, /^\$2b\$/);
      await send(null, 'post', '/api/auth/login', {
        email: EMAIL,
        password: PASSWORD,
      }).expect(200);
    });

    it('ignores roles and other privileged fields', async () => {
      const { body } = await register({
        role: 'organization_head',
        platformRole: 'platform_admin',
        isActive: false,
        memberships: [{ role: 'organization_head' }],
      }).expect(201);
      const user = await User.findById(body.user.id);
      assert.equal(user.platformRole, null);
      assert.equal(user.isActive, true);
      assert.equal(await OrganizationMembership.countDocuments(), 0);
    });

    it('allows one account per email, whatever its case and spacing', async () => {
      await register({ email: ' New@Example.COM ' }).expect(201);
      assert.ok(await User.exists({ email: EMAIL }));
      for (const email of [EMAIL, 'NEW@EXAMPLE.COM', `  ${EMAIL}  `]) {
        const { body } = await register({
          email,
          name: 'Somebody Else',
          password: 'another-password',
        }).expect(409);
        assert.deepEqual(body, {
          success: false,
          message: 'An account with this email already exists. Please log in.',
        });
      }
      assert.equal(await User.countDocuments({ email: EMAIL }), 1);
      // The existing account is unchanged.
      await send(null, 'post', '/api/auth/login', {
        email: EMAIL,
        password: PASSWORD,
      }).expect(200);
    });

    it('creates one account for simultaneous registrations', async () => {
      const results = await Promise.all([register(), register(), register()]);
      assert.deepEqual(results.map(({ status }) => status).sort(), [
        201, 409, 409,
      ]);
      assert.equal(await User.countDocuments({ email: EMAIL }), 1);
    });

    it('rejects invalid details', async () => {
      for (const [field, value] of [
        ['name', 'x'],
        ['email', 'not-an-email'],
        ['email', { $ne: null }],
        ['password', 'short'],
        ['password', 'a'.repeat(73)],
        ['password', '€'.repeat(25)],
        ['password', 12345678],
        ['password', undefined],
      ]) {
        const { body } = await register({ [field]: value }).expect(400);
        assert.equal(body.details[0].field, field);
      }
      assert.equal(await User.countDocuments(), 1);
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
