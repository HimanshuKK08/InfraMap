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
    const attemptedToken = () =>
      sendMail.mock.calls.at(-1).arguments[0].text.match(/[0-9a-f]{64}/)[0];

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

    it('revokes a member invitation, even if the email did arrive', async () => {
      failNextEmail();
      await invite().expect(502);
      assert.equal((await Invitation.findOne()).status, 'revoked');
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

    it('keeps the organization when a reissued invitation fails', async () => {
      const { body } = await create().expect(201);
      const url = `${ORGANIZATIONS}/${body.data.organization.id}/head-invitation`;
      failNextEmail();
      await send(admin, 'post', url, {}).expect(502);

      const organization = await Organization.findOne({ name: 'Initech' });
      assert.equal(organization.status, 'pending');
      assert.equal(await Invitation.countDocuments({ status: 'pending' }), 0);
      await send(admin, 'post', url, {}).expect(201);
      await register(findToken(EMAIL)).expect(201);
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
