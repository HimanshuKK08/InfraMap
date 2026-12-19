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

function isExpired(invitation) {
  return invitation.expiresAt <= new Date();
}

// Creates an invitation and closes the pending one it replaces, if any. The
// plain token goes into the email and cannot be recovered later. It must never
// reach an API response or a log.
async function issueInvitation(
  { organizationId, email, invitationType, invitedBy },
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

  const token = generateInvitationToken();
  const invitation = new Invitation({
    email,
    organization: organizationId,
    invitedBy,
    invitationType,
    tokenHash: hashInvitationToken(token),
    expiresAt: new Date(Date.now() + INVITATION_LIFETIME_MS),
  });
  await invitation.save({ session });

  return { invitation, token };
}

// Runs after the invitation is saved, because an email cannot take part in a
// transaction. On any failure `undo` makes the invitation unusable. That also
// covers a timeout where the email was delivered anyway: its link stops
// working, and the next attempt sends a new one.
async function emailInvitation({ invitation, token, organization }, inviter, undo) {
  try {
    const content = buildInvitationEmail({
      organizationName: organization.name,
      inviterName: inviter.name,
      invitationType: invitation.invitationType,
      // After "#", the token is never sent to the web server or its logs.
      acceptUrl: `${env.clientUrl}/accept-invitation#token=${token}`,
      expiresAt: invitation.expiresAt,
    });
    await sendEmail({ to: invitation.email, ...content });
  } catch (error) {
    await undo();
    throw error;
  }
}

function revokeInvitation(invitation) {
  return Invitation.updateOne(
    { _id: invitation._id, status: 'pending' },
    { $set: { status: 'revoked' } }
  );
}

// Leaves nothing behind, so trying again does not create a duplicate. Does
// nothing if the Head has already accepted.
function discardOrganization(organization) {
  return runInTransaction(async (session) => {
    const { deletedCount } = await Organization.deleteOne(
      { _id: organization._id, status: 'pending' },
      { session }
    );
    if (deletedCount === 0) return;
    await Invitation.deleteMany(
      { organization: organization._id },
      { session }
    );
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
  await emailInvitation(issued, inviter, () => discardOrganization(organization));
  return { organization, invitation };
}

// For an invitation that expired, was lost, or went to the wrong address.
export async function reissueHeadInvitation({
  organizationId,
  headEmail,
  inviter,
}) {
  requireEmailConfigured();

  const issued = await runInTransaction(async (session) => {
    const organization =
      await Organization.findById(organizationId).session(session);
    if (!organization) throw new AppError(404, 'Organization not found');
    if (organization.status !== 'pending') {
      throw new AppError(409, 'Organization is not awaiting onboarding');
    }

    if (headEmail) organization.headEmail = headEmail;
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

  const { invitation } = issued;
  await emailInvitation(issued, inviter, () => revokeInvitation(invitation));
  return invitation;
}

export async function inviteMember({ organizationId, email, inviter }) {
  requireEmailConfigured();

  const issued = await runInTransaction(async (session) => {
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

    const created = await issueInvitation(
      {
        organizationId,
        email,
        invitationType: 'member',
        invitedBy: inviter._id,
      },
      session
    );
    return { organization, ...created };
  });

  const { invitation } = issued;
  await emailInvitation(issued, inviter, () => revokeInvitation(invitation));
  return invitation;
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
