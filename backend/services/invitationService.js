import {
  Invitation,
  Organization,
  OrganizationMembership,
  User,
} from '../models/index.js';
import AppError from '../utils/AppError.js';
import {
  generateInvitationToken,
  hashInvitationToken,
} from '../utils/invitationToken.js';
import { runInTransaction } from '../utils/transaction.js';
import { activateMembership } from './membershipService.js';

const INVITATION_LIFETIME_MS = 7 * 24 * 60 * 60 * 1000;

function isExpired(invitation) {
  return invitation.expiresAt <= new Date();
}

// Creates an invitation and closes the pending one it replaces, if any.
// The plain token is returned once here and cannot be recovered later.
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

// --- Creating invitations (callers must authorize the user first) ---

export function createOrganizationWithHeadInvitation({
  name,
  description,
  headEmail,
  invitedBy,
}) {
  return runInTransaction(async (session) => {
    const organization = new Organization({ name, description, headEmail });
    await organization.save({ session });

    const issued = await issueInvitation(
      {
        organizationId: organization._id,
        email: organization.headEmail,
        invitationType: 'organization_head',
        invitedBy,
      },
      session
    );
    return { organization, ...issued };
  });
}

// For an invitation that expired, was lost, or went to the wrong address.
export function reissueHeadInvitation({ organizationId, headEmail, invitedBy }) {
  return runInTransaction(async (session) => {
    const organization =
      await Organization.findById(organizationId).session(session);
    if (!organization) throw new AppError(404, 'Organization not found');
    if (organization.status !== 'pending') {
      throw new AppError(409, 'Organization has already been onboarded');
    }

    if (headEmail) organization.headEmail = headEmail;
    await organization.save({ session });

    return issueInvitation(
      {
        organizationId: organization._id,
        email: organization.headEmail,
        invitationType: 'organization_head',
        invitedBy,
      },
      session
    );
  });
}

export function inviteMember({ organizationId, email, invitedBy }) {
  return runInTransaction(async (session) => {
    const user = await User.findOne({ email }).session(session);
    const isMember =
      user &&
      (await OrganizationMembership.exists({
        user: user._id,
        organization: organizationId,
        status: 'active',
      }).session(session));
    if (isMember) throw new AppError(409, 'User is already an active member');

    return issueInvitation(
      { organizationId, email, invitationType: 'member', invitedBy },
      session
    );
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
      throw new AppError(409, 'Organization has already been onboarded');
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
