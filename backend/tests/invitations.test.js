import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import {
  Invitation,
  Organization,
  OrganizationMembership,
  ProjectMembership,
  TeamMembership,
  User,
} from '../models/index.js';
import { useTestDatabase } from './helpers/database.js';
import {
  PASSWORD,
  createActiveOrganization,
  createUser,
  createWorkspace,
  send,
} from './helpers/factories.js';

const ORGANIZATIONS = '/api/organizations';
const INVITATIONS = '/api/invitations';
const EMAIL = 'new@example.com';

describe('invitations', () => {
  useTestDatabase();

  let admin;
  let acme;
  let head;
  let invited;
  beforeEach(async () => {
    admin = await createUser({
      name: 'Ada Admin',
      platformRole: 'platform_admin',
    });
    ({ organization: acme, head } = await createActiveOrganization('Acme'));
    invited = await createUser({ email: EMAIL });
  });

  const create = (headEmail = EMAIL) =>
    send(admin, 'post', ORGANIZATIONS, { name: 'Initech', headEmail });
  const invite = (email = EMAIL) =>
    send(head, 'post', `${ORGANIZATIONS}/${acme.id}/invitations`, { email });
  const reissue = (organizationId, headEmail) =>
    send(admin, 'post', `${ORGANIZATIONS}/${organizationId}/head-invitation`, {
      headEmail,
    });
  const list = async (user) =>
    (await send(user, 'get', INVITATIONS).expect(200)).body.data;
  const accept = (user, id, body) =>
    send(user, 'patch', `${INVITATIONS}/${id}/accept`, body);
  const reject = (user, id, body) =>
    send(user, 'patch', `${INVITATIONS}/${id}/reject`, body);

  const invitationFrom = async (request) =>
    (await request.expect(201)).body.data.invitation;
  const expire = (id) =>
    Invitation.updateOne(
      { _id: id },
      { expiresAt: new Date(Date.now() - 1000) }
    );
  const statusOf = async (id) => (await Invitation.findById(id)).status;
  const membershipsOf = async (user) =>
    (await OrganizationMembership.find({ user: user._id })).map(
      ({ organization, role, status }) => [String(organization), role, status]
    );

  describe('creating', () => {
    it('saves a Head invitation and returns no internal fields', async () => {
      const { body } = await create(' New@Example.com ').expect(201);
      const { organization, invitation } = body.data;
      assert.equal(organization.status, 'pending');
      assert.deepEqual(Object.keys(invitation).sort(), [
        'createdAt',
        'email',
        'expiresAt',
        'id',
        'invitationType',
        'organization',
        'status',
      ]);
      const saved = await Invitation.findById(invitation.id);
      assert.equal(saved.email, EMAIL);
      assert.equal(saved.invitationType, 'organization_head');
      assert.equal(saved.status, 'pending');
      assert.equal(String(saved.organization), organization.id);
      assert.ok(saved.invitedBy.equals(admin._id));
      assert.ok(saved.expiresAt > new Date());
    });

    it('saves a member invitation, also for an email without an account', async () => {
      const invitation = await invitationFrom(invite('nobody@example.com'));
      assert.equal(invitation.invitationType, 'member');
      assert.equal(invitation.organization, acme.id);
      assert.equal(await statusOf(invitation.id), 'pending');
    });

    it('lets only a Platform Admin create organizations', async () => {
      const body = { name: 'Initech', headEmail: EMAIL };
      await send(null, 'post', ORGANIZATIONS, body).expect(401);
      for (const user of [head, invited]) {
        await send(user, 'post', ORGANIZATIONS, {
          ...body,
          platformRole: 'platform_admin',
        }).expect(403);
      }
      assert.equal(await Organization.countDocuments(), 1);
    });

    it('lets only the Head of that organization invite members', async () => {
      const own = await createWorkspace('Own');
      const url = `${ORGANIZATIONS}/${own.organization.id}/invitations`;
      for (const user of [admin, head, invited, own.lead, own.developer]) {
        await send(user, 'post', url, { email: EMAIL }).expect(403);
      }
      assert.equal(await Invitation.countDocuments(), 0);
      await send(own.head, 'post', url, { email: EMAIL }).expect(201);
    });

    it('never lets a Head invite another Head or an active member', async () => {
      const url = `${ORGANIZATIONS}/${acme.id}/invitations`;
      const invitation = await invitationFrom(
        send(head, 'post', url, {
          email: EMAIL,
          invitationType: 'organization_head',
          role: 'organization_head',
        })
      );
      assert.equal(invitation.invitationType, 'member');
      await invite(head.email).expect(409);
      await invite('not-an-email').expect(400);
    });

    it('refuses a second pending invitation for the same person', async () => {
      const { id } = await invitationFrom(invite());
      const { body } = await invite(' NEW@example.com ').expect(409);
      assert.match(body.message, /already has a pending invitation/);
      assert.equal(await Invitation.countDocuments(), 1);
      assert.equal(await statusOf(id), 'pending');
    });

    it('creates one invitation for simultaneous requests', async () => {
      const results = await Promise.all([1, 2, 3, 4, 5].map(() => invite()));
      const [created, ...others] = results.map(({ status }) => status).sort();
      assert.equal(created, 201);
      assert.deepEqual(others, [409, 409, 409, 409]);
      assert.equal(await Invitation.countDocuments(), 1);
    });

    it('can invite again after the earlier invitation was closed', async () => {
      const first = await invitationFrom(invite());
      await expire(first.id);
      const second = await invitationFrom(invite());
      assert.equal(await statusOf(first.id), 'expired');
      await reject(invited, second.id).expect(200);
      const third = await invitationFrom(invite());
      assert.deepEqual(
        (await list(invited)).map(({ id }) => id),
        [third.id]
      );
    });

    it('can send the Head invitation to another address', async () => {
      const other = await createUser();
      const { organization, invitation } = (await create().expect(201)).body
        .data;
      await reissue(organization.id, EMAIL).expect(409);
      const second = await invitationFrom(
        reissue(organization.id, other.email)
      );

      assert.equal(await statusOf(invitation.id), 'revoked');
      assert.deepEqual(await list(invited), []);
      await accept(invited, invitation.id).expect(409);
      const saved = await Organization.findById(organization.id);
      assert.equal(saved.headEmail, other.email);

      await accept(other, second.id).expect(200);
      // Once onboarded, a Platform Admin cannot introduce another Head.
      await reissue(organization.id, EMAIL).expect(409);
    });

    it('leaves one Head invitation after simultaneous changes', async () => {
      const { organization } = (await create().expect(201)).body.data;
      const emails = [1, 2, 3, 4].map((n) => `head${n}@example.com`);
      const results = await Promise.all(
        emails.map((email) => reissue(organization.id, email))
      );
      assert.ok(results.every(({ status }) => [201, 409].includes(status)));

      const pending = await Invitation.find({ status: 'pending' });
      const { headEmail } = await Organization.findById(organization.id);
      assert.deepEqual(
        pending.map(({ email }) => email),
        [headEmail]
      );
    });
  });

  describe('listing', () => {
    it('shows every pending invitation of the caller', async () => {
      await create().expect(201);
      await invite().expect(201);
      const invitations = await list(invited);

      assert.deepEqual(
        invitations.map(({ organization, invitationType, invitedBy }) => [
          organization.name,
          invitationType,
          invitedBy.name,
        ]),
        [
          ['Acme', 'member', head.name],
          ['Initech', 'organization_head', 'Ada Admin'],
        ]
      );
      assert.deepEqual(Object.keys(invitations[0]).sort(), [
        'createdAt',
        'expiresAt',
        'id',
        'invitationType',
        'invitedBy',
        'organization',
      ]);
    });

    it('requires a login and ignores an email in the request', async () => {
      await invite().expect(201);
      await send(null, 'get', INVITATIONS).expect(401);
      const other = await createUser();
      assert.deepEqual(await list(other), []);
      assert.deepEqual(await list(head), []);
      const { body } = await send(
        other,
        'get',
        `${INVITATIONS}?email=${EMAIL}`
      ).expect(200);
      assert.deepEqual(body.data, []);
    });

    it('leaves out expired and answered invitations', async () => {
      const { id } = await invitationFrom(invite());
      await expire(id);
      assert.deepEqual(await list(invited), []);
      const again = await invitationFrom(invite());
      await accept(invited, again.id).expect(200);
      assert.deepEqual(await list(invited), []);
    });
  });

  describe('accepting', () => {
    it('makes the invited person Head and activates the organization', async () => {
      const { organization, invitation } = (await create().expect(201)).body
        .data;
      const { body } = await accept(invited, invitation.id).expect(200);
      assert.deepEqual(body.data, {
        organization: organization.id,
        role: 'organization_head',
      });
      assert.deepEqual(await membershipsOf(invited), [
        [organization.id, 'organization_head', 'active'],
      ]);
      assert.equal(await statusOf(invitation.id), 'accepted');
      const saved = await Organization.findById(organization.id);
      assert.equal(saved.status, 'active');
      await send(
        invited,
        'get',
        `${ORGANIZATIONS}/${organization.id}/members`
      ).expect(200);
    });

    it('makes the invited person a member, whatever the request says', async () => {
      const other = await createActiveOrganization('Other');
      const { id } = await invitationFrom(invite());
      await accept(invited, id, {
        role: 'organization_head',
        invitationType: 'organization_head',
        organization: other.organization.id,
        email: head.email,
      }).expect(200);

      assert.deepEqual(await membershipsOf(invited), [
        [acme.id, 'member', 'active'],
      ]);
      assert.equal((await User.findById(invited._id)).platformRole, null);
      await send(
        invited,
        'get',
        `${ORGANIZATIONS}/${acme.id}/members`
      ).expect(403);
    });

    it('works for someone who registers after being invited', async () => {
      const email = 'later@example.com';
      const { id } = await invitationFrom(invite(email));
      const { body } = await send(null, 'post', '/api/auth/register', {
        name: 'Later',
        email: ' Later@Example.com ',
        password: PASSWORD,
      }).expect(201);
      const user = await User.findById(body.user.id);
      assert.deepEqual(await membershipsOf(user), []);
      assert.deepEqual(
        (await list(user)).map((invitation) => invitation.id),
        [id]
      );
      await accept(user, id).expect(200);
      assert.deepEqual(await membershipsOf(user), [
        [acme.id, 'member', 'active'],
      ]);
    });

    it('grants no project or team access', async () => {
      const own = await createWorkspace('Own');
      const url = `${ORGANIZATIONS}/${own.organization.id}/invitations`;
      const { id } = await invitationFrom(
        send(own.head, 'post', url, { email: EMAIL })
      );
      await accept(invited, id).expect(200);

      for (const Model of [ProjectMembership, TeamMembership]) {
        assert.equal(await Model.countDocuments({ user: invited._id }), 0);
      }
      const teamUrl = `/api/teams/${own.team.id}`;
      await send(invited, 'get', `/api/projects/${own.project.id}`).expect(403);
      await send(invited, 'get', teamUrl).expect(403);
      await send(invited, 'post', `${teamUrl}/join-requests`).expect(403);
      await send(own.lead, 'post', `${teamUrl}/members`, {
        userId: invited.id,
      }).expect(409);
    });

    it('handles invitations from several organizations separately', async () => {
      const globex = await createActiveOrganization('Globex');
      const first = await invitationFrom(invite());
      const second = await invitationFrom(
        send(
          globex.head,
          'post',
          `${ORGANIZATIONS}/${globex.organization.id}/invitations`,
          { email: EMAIL }
        )
      );
      await reject(invited, first.id).expect(200);
      assert.equal(await statusOf(second.id), 'pending');
      await accept(invited, second.id).expect(200);
      assert.deepEqual(await membershipsOf(invited), [
        [globex.organization.id, 'member', 'active'],
      ]);
    });

    it('creates one membership for simultaneous requests', async () => {
      const { invitation } = (await create().expect(201)).body.data;
      const member = await invitationFrom(invite());
      for (const { id } of [invitation, member]) {
        const results = await Promise.all(
          [1, 2, 3, 4, 5].map(() => accept(invited, id))
        );
        assert.deepEqual(results.map(({ status }) => status).sort(), [
          200, 409, 409, 409, 409,
        ]);
      }
      assert.equal((await membershipsOf(invited)).length, 2);
    });

    it('creates no duplicate for somebody who already belongs', async () => {
      const { id } = await invitationFrom(invite());
      await OrganizationMembership.create({
        user: invited,
        organization: acme,
        role: 'member',
      });
      await accept(invited, id).expect(409);
      assert.equal((await membershipsOf(invited)).length, 1);
      assert.equal(await statusOf(id), 'pending');
    });

    it('saves nothing when the organization is not available', async () => {
      const { id } = await invitationFrom(invite());
      const { invitation } = (await create().expect(201)).body.data;
      // Set directly: the delete endpoint would also revoke the invitations.
      await Organization.updateMany({}, { status: 'inactive' });
      await accept(invited, id).expect(409);
      await accept(invited, invitation.id).expect(409);
      assert.deepEqual(await membershipsOf(invited), []);
      assert.equal(await statusOf(id), 'pending');
    });
  });

  it('rejects an invitation without granting anything', async () => {
    const { organization, invitation } = (await create().expect(201)).body.data;
    await reject(invited, invitation.id).expect(200);

    assert.equal(await statusOf(invitation.id), 'rejected');
    assert.deepEqual(await list(invited), []);
    assert.deepEqual(await membershipsOf(invited), []);
    const saved = await Organization.findById(organization.id);
    assert.equal(saved.status, 'pending');
    // The Platform Admin can ask the same person again.
    await reissue(organization.id).expect(201);
  });

  it('gives one result when accepted and rejected at the same time', async () => {
    const { id } = await invitationFrom(invite());
    const results = await Promise.all([
      accept(invited, id),
      reject(invited, id),
    ]);
    assert.deepEqual(results.map(({ status }) => status).sort(), [200, 409]);
    const accepted = results[0].status === 200;
    assert.equal(await statusOf(id), accepted ? 'accepted' : 'rejected');
    assert.equal((await membershipsOf(invited)).length, accepted ? 1 : 0);
  });

  for (const [name, answer] of [
    ['accept', accept],
    ['reject', reject],
  ]) {
    describe(`refusing to ${name}`, () => {
      it('an invitation for another email', async () => {
        const { id } = await invitationFrom(invite());
        const other = await createUser();
        await answer(null, id).expect(401);
        for (const user of [other, head, admin]) {
          const theirs = await answer(user, id, { email: EMAIL }).expect(404);
          const missing = await answer(user, 'a'.repeat(24)).expect(404);
          assert.deepEqual(theirs.body, missing.body);
        }
        await answer(invited, 'not-an-id').expect(400);
        assert.equal(await statusOf(id), 'pending');
        assert.deepEqual(await membershipsOf(other), []);
      });

      it('an expired invitation, and records the expiry', async () => {
        const { id } = await invitationFrom(invite());
        await expire(id);
        const { body } = await answer(invited, id).expect(409);
        assert.equal(body.message, 'This invitation has expired');
        assert.equal(await statusOf(id), 'expired');
        assert.deepEqual(await membershipsOf(invited), []);
      });

      it('an invitation that was already answered', async () => {
        const accepted = await invitationFrom(invite());
        await accept(invited, accepted.id).expect(200);
        const { invitation } = (await create().expect(201)).body.data;
        await reject(invited, invitation.id).expect(200);

        for (const [id, status] of [
          [accepted.id, 'accepted'],
          [invitation.id, 'rejected'],
        ]) {
          const { body } = await answer(invited, id).expect(409);
          assert.match(body.message, new RegExp(`already been ${status}`));
          assert.equal(await statusOf(id), status);
        }
        assert.equal((await membershipsOf(invited)).length, 1);
      });
    });
  }

  it('no longer offers the routes of the emailed links', async () => {
    const body = { token: 'a'.repeat(64) };
    await send(invited, 'post', `${INVITATIONS}/accept`, body).expect(404);
  });
});
