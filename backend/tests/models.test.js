import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import mongoose from 'mongoose';
import {
  Invitation,
  Organization,
  OrganizationMembership,
  Project,
  ProjectMembership,
  Team,
  TeamJoinRequest,
  TeamMembership,
  User,
  initializeModels,
} from '../models/index.js';
import { verifyPassword } from '../utils/password.js';
import { useTestDatabase } from './helpers/database.js';
import { PASSWORD, createUser } from './helpers/factories.js';

const id = () => new mongoose.Types.ObjectId();
const invalidFields = (doc) => Object.keys(doc.validateSync()?.errors ?? {});
const isDuplicate = (error) => error.code === 11000;

describe('models', () => {
  useTestDatabase();

  describe('User', () => {
    const build = (overrides) =>
      new User({
        name: 'Asha',
        email: 'asha@example.com',
        password: PASSWORD,
        ...overrides,
      });

    it('requires name, email and password', () => {
      assert.deepEqual(invalidFields(new User({})).sort(), [
        'email',
        'name',
        'password',
      ]);
    });

    it('normalizes email and rejects invalid or overlong ones', () => {
      assert.equal(build({ email: '  Asha@Example.COM ' }).email, 'asha@example.com');
      for (const email of [
        'asha',
        'asha@example',
        'a..b@example.com',
        'asha@example..com',
        '<asha>@example.com',
        `${'a'.repeat(250)}@example.com`,
      ]) {
        assert.deepEqual(invalidFields(build({ email })), ['email'], email);
      }
    });

    it('enforces 8 characters minimum and 72 bytes maximum', () => {
      assert.deepEqual(invalidFields(build({ password: 'a'.repeat(7) })), ['password']);
      assert.deepEqual(invalidFields(build({ password: 'a'.repeat(8) })), []);
      assert.deepEqual(invalidFields(build({ password: 'a'.repeat(72) })), []);
      assert.deepEqual(invalidFields(build({ password: 'a'.repeat(73) })), ['password']);
      // 25 characters, but 75 bytes.
      assert.deepEqual(invalidFields(build({ password: '€'.repeat(25) })), ['password']);
    });

    it('accepts only platform_admin as a platform role', () => {
      assert.deepEqual(invalidFields(build({ platformRole: 'platform_admin' })), []);
      for (const role of ['organization_head', 'project_lead', 'team_lead', 'developer']) {
        assert.deepEqual(invalidFields(build({ platformRole: role })), ['platformRole']);
      }
    });

    it('stores a bcrypt hash and hides it from queries and JSON', async () => {
      const user = await build().save();
      assert.equal((await User.findById(user._id)).password, undefined);

      const stored = await User.findById(user._id).select('+password');
      assert.match(stored.password, /^\$2b\$12\$/);
      assert.equal(await verifyPassword(PASSWORD, stored.password), true);
      assert.equal(await verifyPassword('wrong-password', stored.password), false);
      assert.equal('password' in stored.toJSON(), false);
      assert.equal('password' in stored.toObject(), false);
    });

    it('does not hash again when another field changes', async () => {
      const user = await build().save();
      const before = await User.findById(user._id).select('+password');
      const oldHash = before.password;
      before.name = 'New Name';
      await before.save();
      const afterSave = await User.findById(user._id).select('+password');
      assert.equal(afterSave.password, oldHash);
    });

    it('refuses writes that would skip hashing', async () => {
      const user = await build().save();
      const filter = { _id: user._id };
      await assert.rejects(User.updateOne(filter, { password: 'plaintext1' }), /hashed/);
      await assert.rejects(
        User.findOneAndUpdate(filter, { $set: { password: 'plaintext1' } }),
        /hashed/
      );
      await assert.rejects(
        User.insertMany([{ name: 'Bo', email: 'bo@example.com', password: 'plaintext1' }]),
        /hashed/
      );
    });

    it('does not verify a password longer than the bcrypt limit', async () => {
      const longest = 'a'.repeat(72);
      const user = await build({ password: longest }).save();
      const { password: hash } = await User.findById(user._id).select('+password');
      assert.equal(await verifyPassword(longest, hash), true);
      assert.equal(await verifyPassword(`${longest}x`, hash), false);
    });

    it('rejects a duplicate email in different case', async () => {
      await build().save();
      await assert.rejects(build({ email: 'ASHA@example.com' }).save(), isDuplicate);
    });
  });

  describe('Organization', () => {
    it('validates its fields and starts as pending', () => {
      assert.deepEqual(invalidFields(new Organization({})).sort(), ['headEmail', 'name']);
      const organization = new Organization({ name: ' Acme ', headEmail: ' H@Example.com ' });
      assert.deepEqual(invalidFields(organization), []);
      assert.equal(organization.name, 'Acme');
      assert.equal(organization.headEmail, 'h@example.com');
      assert.equal(organization.status, 'pending');
    });

    it('rejects unknown statuses and overlong descriptions', () => {
      const organization = new Organization({
        name: 'Acme',
        headEmail: 'h@example.com',
        status: 'archived',
        description: 'x'.repeat(501),
      });
      assert.deepEqual(invalidFields(organization).sort(), ['description', 'status']);
    });

    it('allows two organizations with the same name', async () => {
      const fields = { name: 'Acme', headEmail: 'h@example.com' };
      await Organization.create(fields);
      await Organization.create(fields);
      assert.equal(await Organization.countDocuments(), 2);
    });
  });

  it('requires a parent for projects and teams, and never moves them', async () => {
    assert.deepEqual(invalidFields(new Project({ name: 'API' })), ['organization']);
    assert.deepEqual(invalidFields(new Team({ name: 'Core' })), ['project']);

    const organization = id();
    const project = await Project.create({ name: 'API', organization });
    project.organization = id();
    await project.save();
    const stored = await Project.findById(project._id);
    assert.equal(stored.organization.equals(organization), true);
  });

  // The same rules apply at each level.
  for (const [Model, parent, leadRole, otherRole, foreignRole] of [
    [OrganizationMembership, 'organization', 'organization_head', 'member', 'project_lead'],
    [ProjectMembership, 'project', 'project_lead', 'developer', 'team_lead'],
    [TeamMembership, 'team', 'team_lead', 'developer', 'project_lead'],
  ]) {
    describe(Model.modelName, () => {
      it('requires references and only accepts roles of its own level', () => {
        const missing = invalidFields(new Model({ role: otherRole }));
        assert.deepEqual(missing.sort(), [parent, 'user'].sort());
        const foreign = new Model({ user: id(), [parent]: id(), role: foreignRole });
        assert.deepEqual(invalidFields(foreign), ['role']);
      });

      it('allows one record per user, but many parents per user', async () => {
        const user = id();
        const parentId = id();
        await Model.create({ user, [parent]: parentId, role: otherRole });
        await assert.rejects(
          Model.create({ user, [parent]: parentId, role: otherRole }),
          isDuplicate
        );
        await Model.create({ user, [parent]: id(), role: otherRole });
      });

      it(`allows only one active ${leadRole}`, async () => {
        const parentId = id();
        const first = await Model.create({ user: id(), [parent]: parentId, role: leadRole });
        const second = { user: id(), [parent]: parentId, role: leadRole };
        await assert.rejects(Model.create(second), isDuplicate);

        // Others are unaffected, and an inactive lead frees the position.
        await Model.create({ user: id(), [parent]: parentId, role: otherRole });
        first.status = 'inactive';
        await first.save();
        await Model.create(second);
      });
    });
  }

  describe('Invitation', () => {
    const build = (overrides) =>
      new Invitation({
        email: ' New@Example.com ',
        organization: id(),
        invitedBy: id(),
        invitationType: 'member',
        expiresAt: new Date(Date.now() + 1000),
        ...overrides,
      });

    it('normalizes email', () => {
      assert.equal(build().email, 'new@example.com');
    });

    it('only leaves pending once', async () => {
      await assert.rejects(build({ status: 'accepted' }).save(), /must be pending/);

      for (const status of ['accepted', 'rejected', 'expired', 'revoked']) {
        const invitation = await build().save();
        invitation.status = status;
        await invitation.save();

        // On the same document, and on one freshly loaded.
        invitation.status = 'pending';
        await assert.rejects(invitation.save(), /cannot change/);
        const loaded = await Invitation.findById(invitation._id);
        loaded.status = 'pending';
        await assert.rejects(loaded.save(), /cannot change/);
      }
    });

    it('allows one pending invitation per email and one per head position', async () => {
      const organization = id();
      await build({ organization }).save();
      await assert.rejects(build({ organization }).save(), isDuplicate);

      const head = { organization, invitationType: 'organization_head' };
      await build({ ...head, email: 'one@example.com' }).save();
      await assert.rejects(build({ ...head, email: 'two@example.com' }).save(), isDuplicate);
    });
  });

  it('allows one pending join request per user and team', async () => {
    const fields = { user: id(), team: id() };
    const first = await TeamJoinRequest.create(fields);
    await assert.rejects(TeamJoinRequest.create(fields), isDuplicate);
    first.status = 'rejected';
    await first.save();
    await TeamJoinRequest.create(fields);
  });

  it('removes the emailed tokens of an older database, and nothing else', async () => {
    const { collection } = Invitation;
    await collection.createIndex({ tokenHash: 1 }, { unique: true });
    const old = (email, status) => ({
      email,
      organization: id(),
      invitedBy: id(),
      invitationType: 'member',
      tokenHash: email,
      status,
      expiresAt: new Date(Date.now() + 1000),
    });
    await collection.insertMany([old('a@x.com', 'pending'), old('b@x.com', 'accepted')]);

    await initializeModels();
    await initializeModels();

    const records = await collection.find().sort({ email: 1 }).toArray();
    assert.deepEqual(records.map(({ status }) => status), ['pending', 'accepted']);
    assert.ok(records.every((record) => !('tokenHash' in record)));
    assert.equal(await collection.indexExists('tokenHash_1'), false);
    assert.equal(await collection.indexExists('one_pending_invitation_per_email'), true);
  });

  it('builds the declared unique indexes in MongoDB', async () => {
    await createUser();
    const uniqueIndexes = async (Model) =>
      Object.values(await Model.collection.indexes())
        .filter((index) => index.unique)
        .map((index) => index.name)
        .sort();

    assert.deepEqual(await uniqueIndexes(User), ['email_1']);
    assert.deepEqual(await uniqueIndexes(OrganizationMembership), [
      'one_active_head_per_organization',
      'user_1_organization_1',
    ]);
    assert.deepEqual(await uniqueIndexes(ProjectMembership), [
      'one_active_lead_per_project',
      'user_1_project_1',
    ]);
    assert.deepEqual(await uniqueIndexes(TeamMembership), [
      'one_active_lead_per_team',
      'user_1_team_1',
    ]);
    assert.deepEqual(await uniqueIndexes(Invitation), [
      'one_pending_head_invitation',
      'one_pending_invitation_per_email',
    ]);
    assert.deepEqual(await uniqueIndexes(TeamJoinRequest), [
      'one_pending_request_per_user_and_team',
    ]);
  });
});
