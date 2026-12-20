import {
  Invitation,
  Organization,
  OrganizationMembership,
  User,
} from '../models/index.js';
import { env } from '../config/env.js';
import { buildInvitationEmail } from '../templates/invitationEmail.js';
import AppError from '../utils/AppError.js';
import {
  generateInvitationToken,
  hashInvitationToken,
} from '../utils/invitationToken.js';
import { runInTransaction } from '../utils/transaction.js';
import { requireEmailConfigured, sendEmail } from './emailService.js';
import { activateMembership } from './membershipService.js';

const INVITATION_LIFETIME_MS = 7 * 24 * 60 * 60 * 1000;

function newExpiryDate() {
  return new Date(Date.now() + INVITATION_LIFETIME_MS);
}

function isExpired(invitation) {
  return invitation.expiresAt <= new Date();
}

// Creates an invitation and closes the pending one it replaces, if any. The
// plain token goes into the email and cannot be recovered later. It must never
// reach an API response or a log. The token and expiry date are passed in only
// when the email has already been sent.
async function issueInvitation(
  {
    organizationId,
    email,
    invitationType,
    invitedBy,
    token = generateInvitationToken(),
    expiresAt = newExpiryDate(),
  },
  session
) {
  const replaces = [{ email }];
  if (invitationType === 'organization_head') replaces.push({ invitationType });

  const replaced = await Invitation.find({
    organization: organizationId,
    status: 'pending',
    $or: replaces,
  }).session(session);
  for (const invitation of replaced) {
    invitation.status = isExpired(invitation) ? 'expired' : 'revoked';
    await invitation.save({ session });
  }

  const invitation = new Invitation({
    email,
    organization: organizationId,
    invitedBy,
    invitationType,
    tokenHash: hashInvitationToken(token),
    expiresAt,
  });
  await invitation.save({ session });

  return { invitation, token };
}

function sendInvitationEmail({ invitation, token, organization }, inviter) {
  const content = buildInvitationEmail({
    organizationName: organization.name,
    inviterName: inviter.name,
    invitationType: invitation.invitationType,
    // After "#", the token is never sent to the web server or its logs.
    acceptUrl: `${env.clientUrl}/accept-invitation#token=${token}`,
    expiresAt: invitation.expiresAt,
  });
  return sendEmail({ to: invitation.email, ...content });
}

// Leaves nothing behind, so trying again does not create a duplicate. Does
// nothing if the invitation was accepted or replaced while its email was being
// sent, because the organization is then in use.
function discardOrganization({ organization, invitation }) {
  return runInTransaction(async (session) => {
    const { deletedCount } = await Invitation.deleteOne(
      { _id: invitation._id, status: 'pending' },
      { session }
    );
    if (deletedCount === 0) return;
    await Organization.deleteOne({ _id: organization._id }, { session });
  });
}

// --- Creating invitations (callers must authorize the user first) ---

export async function createOrganizationWithHeadInvitation({
  name,
  description,
  headEmail,
  inviter,
}) {
  requireEmailConfigured();

  const issued = await runInTransaction(async (session) => {
    const organization = new Organization({ name, description, headEmail });
    await organization.save({ session });

    const created = await issueInvitation(
      {
        organizationId: organization._id,
        email: organization.headEmail,
        invitationType: 'organization_head',
        invitedBy: inviter._id,
      },
      session
    );
    return { organization, ...created };
  });

  const { organization, invitation } = issued;
  try {
    await sendInvitationEmail(issued, inviter);
  } catch (error) {
    await discardOrganization(issued);
    throw error;
  }
  return { organization, invitation };
}

async function findOrganizationAwaitingHead(organizationId, session = null) {
  const organization =
    await Organization.findById(organizationId).session(session);
  if (!organization) throw new AppError(404, 'Organization not found');
  if (organization.status !== 'pending') {
    throw new AppError(409, 'Organization is not awaiting onboarding');
  }
  return organization;
}

// For an invitation that expired, was lost, or went to the wrong address.
//
// The email is sent before anything is saved. The current invitation may be the
// only way into the organization, so it is replaced only once the new one has
// been sent. If sending fails or times out, nothing has changed: the current
// link still works, and a link that was delivered anyway was never saved and
// cannot be used.
export async function reissueHeadInvitation({
  organizationId,
  headEmail,
  inviter,
}) {
  requireEmailConfigured();

  const current = await findOrganizationAwaitingHead(organizationId);
  const token = generateInvitationToken();
  const details = {
    email: headEmail ?? current.headEmail,
    invitationType: 'organization_head',
    expiresAt: newExpiryDate(),
  };
  await sendInvitationEmail(
    { invitation: details, token, organization: current },
    inviter
  );

  return runInTransaction(async (session) => {
    // Checked again: the Head may have accepted while the email was sent.
    const organization = await findOrganizationAwaitingHead(
      organizationId,
      session
    );
    organization.headEmail = details.email;
    await organization.save({ session });

    const { invitation } = await issueInvitation(
      { ...details, organizationId, invitedBy: inviter._id, token },
      session
    );
    return invitation;
  });
}

// Confirms the email may be invited, and returns the organization.
async function checkMemberInvitation(organizationId, email, session = null) {
  const organization = await Organization.findOne({
    _id: organizationId,
    status: 'active',
  }).session(session);
  if (!organization) throw new AppError(404, 'Active organization not found');

  const user = await User.findOne({ email }).session(session);
  const isMember =
    user &&
    (await OrganizationMembership.exists({
      user: user._id,
      organization: organizationId,
      status: 'active',
    }).session(session));
  if (isMember) throw new AppError(409, 'User is already an active member');
  return organization;
}

// Also replaces a pending invitation for the same email. As in
// reissueHeadInvitation, the email is sent before anything is saved, so a
// failure leaves the earlier invitation working.
export async function inviteMember({ organizationId, email, inviter }) {
  requireEmailConfigured();

  const organization = await checkMemberInvitation(organizationId, email);
  const token = generateInvitationToken();
  const details = {
    email,
    invitationType: 'member',
    expiresAt: newExpiryDate(),
  };
  await sendInvitationEmail({ invitation: details, token, organization }, inviter);

  return runInTransaction(async (session) => {
    // Checked again: the earlier invitation may have been accepted meanwhile.
    await checkMemberInvitation(organizationId, email, session);
    const { invitation } = await issueInvitation(
      { ...details, organizationId, invitedBy: inviter._id, token },
      session
    );
    return invitation;
  });
}

// --- Accepting invitations ---

// One message for every failure, so a caller cannot probe tokens or emails.
async function findUsableInvitation({ token, email }, session) {
  const invitation = await Invitation.findOne({
    tokenHash: hashInvitationToken(token),
    status: 'pending',
    email,
  }).session(session);

  if (!invitation || isExpired(invitation)) {
    throw new AppError(
      400,
      'Invitation is invalid, expired or was issued for another email address'
    );
  }
  return invitation;
}

// Records that an invitation has expired. Kept outside the acceptance
// transaction, which rolls back when it fails.
async function markIfExpired(token) {
  const invitation = await Invitation.findOne({
    tokenHash: hashInvitationToken(token),
    status: 'pending',
  });
  if (invitation && isExpired(invitation)) {
    invitation.status = 'expired';
    await invitation.save();
  }
}

// Grants the membership and uses up the invitation.
async function redeemInvitation(invitation, user, session) {
  const { organization: organizationId, invitationType } = invitation;

  if (invitationType === 'organization_head') {
    const activated = await Organization.findOneAndUpdate(
      { _id: organizationId, status: 'pending' },
      { $set: { status: 'active' } },
      { session }
    );
    if (!activated) {
      throw new AppError(409, 'Organization is not awaiting onboarding');
    }
  } else {
    const organization = await Organization.exists({
      _id: organizationId,
      status: 'active',
    }).session(session);
    if (!organization) throw new AppError(409, 'Organization is not active');
  }

  await activateMembership(
    OrganizationMembership,
    { user: user._id, organization: organizationId },
    invitationType,
    session
  );

  invitation.status = 'accepted';
  await invitation.save({ session });
}

// For people without an account. The account, membership, organization status
// and invitation are saved together or not at all.
export async function registerWithInvitation({ token, name, email, password }) {
  await markIfExpired(token);

  return runInTransaction(async (session) => {
    const invitation = await findUsableInvitation({ token, email }, session);

    if (await User.exists({ email }).session(session)) {
      throw new AppError(
        409,
        'An account with this email already exists. Log in to accept the invitation'
      );
    }

    const user = new User({ name, email, password });
    await user.save({ session });
    await redeemInvitation(invitation, user, session);
    return user;
  });
}

// For people who already have an account, such as members of another
// organization or former members who are rejoining.
export async function acceptInvitation({ token, user }) {
  await markIfExpired(token);

  return runInTransaction(async (session) => {
    const invitation = await findUsableInvitation(
      { token, email: user.email },
      session
    );
    await redeemInvitation(invitation, user, session);
    return invitation;
  });
}
