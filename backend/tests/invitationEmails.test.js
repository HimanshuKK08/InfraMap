import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it, mock } from 'node:test';
import { env } from '../config/env.js';
import {
  Invitation,
  Organization,
  OrganizationMembership,
  User,
} from '../models/index.js';
import { sendEmail } from '../services/emailService.js';
import { buildInvitationEmail } from '../templates/invitationEmail.js';
import { hashInvitationToken } from '../utils/invitationToken.js';
import { useTestDatabase } from './helpers/database.js';
import {
  createTransport,
  failNextEmail,
  findToken,
  sendMail,
  sentEmails,
} from './helpers/email.js';
import {
  PASSWORD,
  createActiveOrganization,
  createUser,
  send,
} from './helpers/factories.js';

const ORGANIZATIONS = '/api/organizations';
const ACCEPT = '/api/invitations/accept';
const EMAIL = 'new@example.com';

// What a failing mail server might reveal.
const smtpError = () =>
  Object.assign(new Error(`535 rejected smtp-user for ${EMAIL}`), {
    code: 'EAUTH',
    responseCode: 535,
  });

describe('invitation emails', () => {
  useTestDatabase();

  let admin;
  let acme;
  let head;
  let membersUrl;
  let logged;
  beforeEach(async () => {
    sendMail.mock.resetCalls();
    logged = mock.method(console, 'error', () => {});
    admin = await createUser({ name: 'Ada Admin', platformRole: 'platform_admin' });
    ({ organization: acme, head } = await createActiveOrganization('Acme'));
    membersUrl = `${ORGANIZATIONS}/${acme.id}/invitations`;
  });
  afterEach(() => logged.mock.restore());

  const create = (headEmail = EMAIL) =>
    send(admin, 'post', ORGANIZATIONS, { name: 'Initech', headEmail });
  const invite = (email = EMAIL) => send(head, 'post', membersUrl, { email });
  const register = (token, email = EMAIL) =>
    send(null, 'post', '/api/auth/register', {
      token,
      name: 'New Person',
      email,
      password: PASSWORD,
    });
  // From the latest email, whether or not sending it succeeded.
  const attemptedToken = () =>
    sendMail.mock.calls.at(-1).arguments[0].text.match(/[0-9a-f]{64}/)[0];

  describe('email service', () => {
    it('uses the configured server and sender, and reuses the transport', async () => {
      const message = { to: EMAIL, subject: 'Hi', text: 'Hello', html: '<p>' };
      await sendEmail(message);
      await sendEmail(message);

      assert.equal(createTransport.mock.callCount(), 1);
      const [options] = createTransport.mock.calls[0].arguments;
      assert.equal(options.host, 'smtp.invalid');
      assert.equal(options.port, 587);
      assert.equal(options.secure, false);
      assert.equal(options.requireTLS, true);
      assert.deepEqual(options.auth, {
        user: 'smtp-user',
        pass: 'smtp-password',
      });
      assert.deepEqual(sentEmails()[1], {
        from: { name: 'InfraMap Test', address: 'noreply@example.com' },
        ...message,
      });
    });

    it('escapes names in HTML and keeps them on one line', () => {
      const { subject, text, html } = buildInvitationEmail({
        organizationName: '<b>A&B</b>\n\nEvil',
        inviterName: '<script>"x"</script>',
        invitationType: 'member',
        acceptUrl: 'https://app.example.com/accept-invitation#token=abc',
        expiresAt: new Date('2030-01-02T03:04:00Z'),
      });
      assert.equal(html.includes('<script>'), false);
      assert.equal(html.includes('<b>'), false);
      assert.ok(html.includes('&lt;b&gt;A&amp;B&lt;/b&gt; Evil'));
      assert.equal(subject.includes('\n'), false);
      assert.ok(text.includes('<b>A&B</b> Evil'));
      for (const body of [text, html]) {
        assert.match(body, /2 January 2030.* 03:04 UTC/);
      }
    });
  });

  describe('sending', () => {
    it('emails the Head of a new organization without exposing the token', async () => {
      const response = await create().expect(201);
      const [message, ...others] = sentEmails();
      const token = findToken(EMAIL);

      assert.equal(others.length, 0);
      assert.equal(message.to, EMAIL);
      assert.match(message.subject, /Initech on InfraMap/);
      const url = `http://localhost:5173/accept-invitation#token=${token}`;
      for (const body of [message.text, message.html]) {
        assert.ok(body.includes(url));
        assert.ok(body.includes('Ada Admin'));
        assert.ok(body.includes('Organization Head'));
        assert.match(body, /expires on/);
        assert.match(body, /ignore this email/);
      }

      assert.equal(response.body.success, true);
      assert.deepEqual(Object.keys(response.body.data).sort(), [
        'invitation',
        'organization',
      ]);
      assert.equal(response.text.includes(token), false);
      assert.equal(response.text.includes('tokenHash'), false);
    });

    it('emails members and reissued Head invitations in the same way', async () => {
      const created = await create('first@example.com').expect(201);
      const reissueUrl = `${ORGANIZATIONS}/${created.body.data.organization.id}/head-invitation`;
      const reissue = () =>
        send(admin, 'post', reissueUrl, { headEmail: EMAIL });
      for (const [request, name, role] of [
        [invite, 'Acme', 'as a member'],
        [reissue, 'Initech', 'Organization Head'],
      ]) {
        const response = await request().expect(201);
        const message = sentEmails().at(-1);
        assert.equal(message.to, EMAIL);
        assert.ok(message.text.includes(name));
        assert.ok(message.text.includes(role));
        assert.deepEqual(Object.keys(response.body.data), ['invitation']);
        assert.equal(response.text.includes(findToken(EMAIL)), false);
      }
    });

    it('sends nothing for refused requests', async () => {
      await invite('not-an-email').expect(400);
      await invite(head.email).expect(409);
      await send(admin, 'post', membersUrl, { email: EMAIL }).expect(403);
      assert.equal(sendMail.mock.callCount(), 0);
    });

    it('replaces a pending invitation, so only the latest link works', async () => {
      await invite().expect(201);
      const first = findToken(EMAIL);
      await invite().expect(201);
      const second = findToken(EMAIL);

      assert.notEqual(first, second);
      const filter = { email: EMAIL, status: 'pending' };
      assert.equal(await Invitation.countDocuments(filter), 1);
      await register(first).expect(400);
      await register(second).expect(201);
    });

    it('can invite again after an invitation expired', async () => {
      await invite().expect(201);
      const old = findToken(EMAIL);
      await Invitation.updateOne({}, { expiresAt: new Date(Date.now() - 1000) });
      await invite().expect(201);

      const statuses = (await Invitation.find().sort({ createdAt: 1 })).map(
        ({ status }) => status
      );
      assert.deepEqual(statuses, ['expired', 'pending']);
      await register(old).expect(400);
      await register(findToken(EMAIL)).expect(201);
    });
  });

  describe('when delivery fails', () => {
    it('reports it without details and logs only codes', async () => {
      failNextEmail(smtpError());
      const response = await invite().expect(502);
      assert.deepEqual(response.body, {
        success: false,
        message: 'The email could not be sent. Please try again',
      });
      assert.deepEqual(
        logged.mock.calls.map((call) => call.arguments),
        [['Email delivery failed: EAUTH 535']]
      );
    });

    it('saves no first member invitation, even if the email did arrive', async () => {
      failNextEmail();
      await invite().expect(502);
      assert.equal(await Invitation.countDocuments(), 0);
      await register(attemptedToken()).expect(400);

      await invite().expect(201);
      await register(findToken(EMAIL)).expect(201);
    });

    it('leaves no organization behind, so a retry creates one', async () => {
      failNextEmail();
      await create().expect(502);
      assert.equal(await Organization.countDocuments({ name: 'Initech' }), 0);
      assert.equal(await Invitation.countDocuments(), 0);
      await register(attemptedToken()).expect(400);

      await create().expect(201);
      assert.equal(await Organization.countDocuments({ name: 'Initech' }), 1);
    });

    it('keeps an organization whose invitation was replaced before the error', async () => {
      // A reissue succeeds while the first email is still being sent.
      let reissued;
      sendMail.mock.mockImplementationOnce(async () => {
        const { id } = await Organization.findOne({ name: 'Initech' });
        const url = `${ORGANIZATIONS}/${id}/head-invitation`;
        reissued = await send(admin, 'post', url, {});
        throw new Error('Timeout');
      });
      await create().expect(502);
      assert.equal(reissued.status, 201);

      const [first, replacement] = sendMail.mock.calls.map(
        (call) => call.arguments[0].text.match(/[0-9a-f]{64}/)[0]
      );
      const pending = await Invitation.find({ status: 'pending' }).select(
        '+tokenHash'
      );
      assert.deepEqual(
        pending.map(({ id, tokenHash }) => [id, tokenHash]),
        [[reissued.body.data.invitation.id, hashInvitationToken(replacement)]]
      );
      await register(first).expect(400);
      await register(replacement).expect(201);
      const organization = await Organization.findOne({ name: 'Initech' });
      assert.equal(organization.status, 'active');
    });

    it('keeps an organization whose Head accepted before the error', async () => {
      // The email arrives and is used while the server still waits for SMTP.
      sendMail.mock.mockImplementationOnce(async ({ text }) => {
        await register(text.match(/[0-9a-f]{64}/)[0]).expect(201);
        throw new Error('Timeout');
      });
      await create().expect(502);
      const organization = await Organization.findOne({ name: 'Initech' });
      assert.equal(organization.status, 'active');
      const invitation = await Invitation.findOne();
      assert.equal(invitation.status, 'accepted');
    });
  });

  describe('reissuing a Head invitation', () => {
    const OTHER = 'other@example.com';
    let organizationId;
    let firstToken;
    let reissueUrl;
    beforeEach(async () => {
      const { body } = await create().expect(201);
      organizationId = body.data.organization.id;
      firstToken = findToken(EMAIL);
      reissueUrl = `${ORGANIZATIONS}/${organizationId}/head-invitation`;
    });

    const reissue = (headEmail) =>
      send(admin, 'post', reissueUrl, { headEmail });
    const findPending = () =>
      Invitation.find({ organization: organizationId, status: 'pending' }).select(
        '+tokenHash'
      );
    const assertOnlyPending = async (token) => {
      const pending = await findPending();
      assert.deepEqual(
        pending.map(({ tokenHash }) => tokenHash),
        [hashInvitationToken(token)]
      );
    };
    const assertHead = async (email) => {
      const organization = await Organization.findById(organizationId);
      const memberships = await OrganizationMembership.find({
        organization: organizationId,
      }).populate('user');
      assert.equal(organization.status, 'active');
      assert.deepEqual(
        memberships.map(({ user, role }) => [user.email, role]),
        [[email, 'organization_head']]
      );
    };

    it('keeps the earlier invitation usable when delivery fails', async () => {
      failNextEmail(smtpError());
      const response = await reissue().expect(502);
      assert.equal(response.body.success, false);

      await assertOnlyPending(firstToken);
      await register(attemptedToken()).expect(400);
      await register(firstToken).expect(201);
      await assertHead(EMAIL);
    });

    it('keeps the earlier address when delivery to a new one fails', async () => {
      failNextEmail();
      await reissue(OTHER).expect(502);

      const organization = await Organization.findById(organizationId);
      assert.equal(organization.headEmail, EMAIL);
      await register(attemptedToken(), OTHER).expect(400);
      await register(firstToken).expect(201);
      await assertHead(EMAIL);
    });

    it('never leaves two usable links after an ambiguous timeout', async () => {
      // The server accepted the email, but the confirmation never arrived.
      failNextEmail(Object.assign(new Error('Timeout'), { code: 'ETIMEDOUT' }));
      await reissue().expect(502);
      const delivered = attemptedToken();

      await assertOnlyPending(firstToken);
      await register(delivered).expect(400);
      await reissue().expect(201);
      const latest = findToken(EMAIL);

      await assertOnlyPending(latest);
      await register(firstToken).expect(400);
      await register(delivered).expect(400);
      await register(latest).expect(201);
      await assertHead(EMAIL);
    });

    it('replaces the earlier invitation once delivered', async () => {
      const response = await reissue(OTHER).expect(201);
      const token = findToken(OTHER);

      assert.equal(response.body.data.invitation.email, OTHER);
      assert.equal(response.text.includes(token), false);
      await assertOnlyPending(token);
      const organization = await Organization.findById(organizationId);
      assert.equal(organization.headEmail, OTHER);
      await register(firstToken).expect(400);
      await register(token, OTHER).expect(201);
      await assertHead(OTHER);
      await reissue().expect(409);
    });

    it('replaces an expired invitation, and saves nothing if that fails', async () => {
      await Invitation.updateOne({}, { expiresAt: new Date(Date.now() - 1000) });
      failNextEmail();
      await reissue().expect(502);
      assert.equal(await Invitation.countDocuments(), 1);

      await reissue().expect(201);
      await register(firstToken).expect(400);
      await register(findToken(EMAIL)).expect(201);
      await assertHead(EMAIL);
    });

    it('does not replace an invitation accepted during delivery', async () => {
      sendMail.mock.mockImplementationOnce(async () => {
        await register(firstToken).expect(201);
      }, sendMail.mock.callCount());
      await reissue(OTHER).expect(409);

      assert.equal((await findPending()).length, 0);
      await register(attemptedToken(), OTHER).expect(400);
      await assertHead(EMAIL);
    });

    it('leaves one usable invitation after concurrent reissues', async () => {
      const emails = [1, 2, 3, 4, 5].map((n) => `head${n}@example.com`);
      const results = await Promise.all(emails.map((email) => reissue(email)));
      assert.ok(results.every(({ status }) => [201, 409].includes(status)));

      const pending = await findPending();
      const organization = await Organization.findById(organizationId);
      assert.equal(pending.length, 1);
      assert.equal(pending[0].email, organization.headEmail);

      const registrations = [[firstToken, EMAIL]];
      for (const email of emails) registrations.push([findToken(email), email]);
      for (const [token, email] of registrations) {
        const isLatest = hashInvitationToken(token) === pending[0].tokenHash;
        if (!isLatest) await register(token, email).expect(400);
      }
      const { email } = pending[0];
      await register(findToken(email), email).expect(201);
      await assertHead(email);
    });
  });

  describe('reissuing a member invitation', () => {
    let firstToken;
    beforeEach(async () => {
      await invite().expect(201);
      firstToken = findToken(EMAIL);
    });

    const assertOnlyPending = async (...tokens) => {
      const pending = await Invitation.find({
        organization: acme._id,
        status: 'pending',
      }).select('+tokenHash');
      assert.deepEqual(
        pending.map(({ tokenHash }) => tokenHash).sort(),
        tokens.map(hashInvitationToken).sort()
      );
    };
    const assertMember = async (email) => {
      const user = await User.findOne({ email });
      const memberships = await OrganizationMembership.find({ user: user._id });
      assert.deepEqual(
        memberships.map(({ organization, role, status }) => [
          String(organization),
          role,
          status,
        ]),
        [[acme.id, 'member', 'active']]
      );
    };

    it('keeps the earlier invitation usable when delivery fails', async () => {
      failNextEmail(smtpError());
      const response = await invite().expect(502);
      assert.equal(response.body.success, false);
      assert.equal(/[0-9a-f]{64}/.test(response.text), false);

      assert.equal(await Invitation.countDocuments(), 1);
      await assertOnlyPending(firstToken);
      await register(attemptedToken()).expect(400);
      await register(firstToken).expect(201);
      await assertMember(EMAIL);
    });

    it('does not touch it when inviting another address fails', async () => {
      const other = 'other@example.com';
      failNextEmail();
      await invite(other).expect(502);

      await assertOnlyPending(firstToken);
      assert.equal((await Invitation.findOne()).email, EMAIL);
      await register(attemptedToken(), other).expect(400);
      await register(firstToken, other).expect(400);
      await register(firstToken).expect(201);
      await assertMember(EMAIL);
    });

    it('never leaves two usable links after an ambiguous timeout', async () => {
      // The server accepted the email, but the confirmation never arrived.
      failNextEmail(Object.assign(new Error('Timeout'), { code: 'ETIMEDOUT' }));
      await invite().expect(502);
      const delivered = attemptedToken();

      await assertOnlyPending(firstToken);
      await register(delivered).expect(400);
      await invite().expect(201);
      const latest = findToken(EMAIL);

      await assertOnlyPending(latest);
      await register(firstToken).expect(400);
      await register(delivered).expect(400);
      await register(latest).expect(201);
      await assertMember(EMAIL);
    });

    it('replaces the earlier invitation once delivered', async () => {
      const response = await invite().expect(201);
      const token = findToken(EMAIL);
      assert.equal(response.text.includes(token), false);

      const first = await Invitation.findOne({
        tokenHash: hashInvitationToken(firstToken),
      });
      assert.equal(first.status, 'revoked');
      await assertOnlyPending(token);

      // An existing user follows the same rules as a new one.
      const user = await createUser({ email: EMAIL });
      await send(user, 'post', ACCEPT, { token: firstToken }).expect(400);
      await send(user, 'post', ACCEPT, { token }).expect(200);
      await assertMember(EMAIL);
      await invite().expect(409);
    });

    it('does not replace an invitation accepted during delivery', async () => {
      sendMail.mock.mockImplementationOnce(async () => {
        await register(firstToken).expect(201);
      }, sendMail.mock.callCount());
      await invite().expect(409);

      await assertOnlyPending();
      const user = await User.findOne({ email: EMAIL });
      await send(user, 'post', ACCEPT, { token: attemptedToken() }).expect(400);
      await assertMember(EMAIL);
    });

    it('saves nothing if the organization closes during delivery', async () => {
      const url = `${ORGANIZATIONS}/${acme.id}`;
      sendMail.mock.mockImplementationOnce(async () => {
        await send(admin, 'delete', url).expect(200);
      }, sendMail.mock.callCount());
      await invite().expect(404);

      await assertOnlyPending();
      await register(attemptedToken()).expect(400);
      await register(firstToken).expect(400);
    });

    it('leaves one usable invitation after concurrent reissues', async () => {
      const results = await Promise.all(Array.from({ length: 5 }, () => invite()));
      assert.ok(results.every(({ status }) => [201, 409].includes(status)));

      const pending = await Invitation.find({ status: 'pending' }).select(
        '+tokenHash'
      );
      assert.equal(pending.length, 1);
      const tokens = sentEmails().map(({ text }) => text.match(/[0-9a-f]{64}/)[0]);
      assert.equal(new Set(tokens).size, 6);
      const isUsable = (token) =>
        hashInvitationToken(token) === pending[0].tokenHash;
      for (const token of tokens) {
        if (!isUsable(token)) await register(token).expect(400);
      }
      await register(tokens.find(isUsable)).expect(201);
      await assertMember(EMAIL);
    });
  });

  it('refuses invitations before saving when email is not configured', async (t) => {
    const { body } = await create('first@example.com').expect(201);
    const pending = await Invitation.findOne();
    const host = env.smtpHost;
    env.smtpHost = undefined;
    t.after(() => {
      env.smtpHost = host;
    });

    const reissueUrl = `${ORGANIZATIONS}/${body.data.organization.id}/head-invitation`;
    for (const response of [
      await create(),
      await invite(),
      await send(admin, 'post', reissueUrl, {}),
    ]) {
      assert.equal(response.status, 503);
      assert.match(response.body.message, /not configured/);
    }
    assert.equal(await Invitation.countDocuments(), 1);
    assert.equal((await Invitation.findById(pending._id)).status, 'pending');
    assert.equal(await Organization.countDocuments(), 2);
    assert.equal(sendMail.mock.callCount(), 1);
  });

  describe('accepting as an existing user', () => {
    const accept = (user, token) => send(user, 'post', ACCEPT, { token });

    it('grants exactly the invited role, once', async () => {
      const user = await createUser({ email: EMAIL });
      const other = await createUser();
      await invite().expect(201);
      const token = findToken(EMAIL);

      await accept(other, token).expect(400);
      await accept(user, 'f'.repeat(64)).expect(400);
      const { body } = await accept(user, token).expect(200);
      assert.equal(body.data.role, 'member');
      await accept(user, token).expect(400);

      const memberships = await OrganizationMembership.find({ user: user._id });
      assert.deepEqual(
        memberships.map(({ role, status }) => [role, status]),
        [['member', 'active']]
      );
      assert.equal((await User.findById(user._id)).platformRole, null);
    });

    it('is refused when expired, or when already a member', async () => {
      const user = await createUser({ email: EMAIL });
      await invite().expect(201);
      const token = findToken(EMAIL);
      await OrganizationMembership.create({
        user,
        organization: acme,
        role: 'member',
      });
      await accept(user, token).expect(409);
      assert.equal(
        await OrganizationMembership.countDocuments({ user: user._id }),
        1
      );

      await Invitation.updateOne({}, { expiresAt: new Date(Date.now() - 1000) });
      await accept(user, token).expect(400);
      assert.equal((await Invitation.findOne()).status, 'expired');
    });

    it('is refused for an inactive organization', async () => {
      const user = await createUser({ email: EMAIL });
      await invite().expect(201);
      const token = findToken(EMAIL);
      // Set directly: the delete endpoint would also revoke the invitation.
      await Organization.updateOne({ _id: acme._id }, { status: 'inactive' });

      await accept(user, token).expect(409);
      assert.equal(
        await OrganizationMembership.countDocuments({ user: user._id }),
        0
      );
    });
  });
});
