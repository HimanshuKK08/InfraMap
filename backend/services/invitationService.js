import {
  Invitation,
  Organization,
  OrganizationMembership,
  User,
} from '../models/index.js';
import AppError from '../utils/AppError.js';
import { runInTransaction } from '../utils/transaction.js';
import { activateMembership } from './membershipService.js';

const INVITATION_LIFETIME_MS = 7 * 24 * 60 * 60 * 1000;

function isExpired(invitation) {
  return invitation.expiresAt <= new Date();
}

// --- Creating invitations (callers must authorize the user first) ---

// Closes the pending invitations this one replaces: an expired one for the same
// email, or a Head invitation for another email.
async function issueInvitation(
  { organizationId, email, invitationType, inviterId },
  session
) {
  const replaces = [{ email }];
  if (invitationType === 'organization_head') replaces.push({ invitationType });

  const pending = await Invitation.find({
    organization: organizationId,
    status: 'pending',
    $or: replaces,
  }).session(session);
  for (const earlier of pending) {
    if (isExpired(earlier)) {
      earlier.status = 'expired';
    } else if (earlier.email === email) {
      throw new AppError(409, 'This person already has a pending invitation');
    } else {
      earlier.status = 'revoked';
    }
    await earlier.save({ session });
  }

  const invitation = new Invitation({
    email,
    organization: organizationId,
    invitedBy: inviterId,
    invitationType,
    expiresAt: new Date(Date.now() + INVITATION_LIFETIME_MS),
  });
  return invitation.save({ session });
}

export function createOrganizationWithHeadInvitation({
  name,
  description,
  headEmail,
  inviterId,
}) {
  return runInTransaction(async (session) => {
    const organization = new Organization({ name, description, headEmail });
    await organization.save({ session });

    const invitation = await issueInvitation(
      {
        organizationId: organization._id,
        email: organization.headEmail,
        invitationType: 'organization_head',
        inviterId,
      },
      session
    );
    return { organization, invitation };
  });
}

// For a Head invitation that expired, was rejected, or has the wrong address.
export function reissueHeadInvitation({ organizationId, headEmail, inviterId }) {
  return runInTransaction(async (session) => {
    const organization =
      await Organization.findById(organizationId).session(session);
    if (!organization) throw new AppError(404, 'Organization not found');
    if (organization.status !== 'pending') {
      throw new AppError(409, 'Organization is not awaiting onboarding');
    }
    organization.headEmail = headEmail ?? organization.headEmail;
    await organization.save({ session });

    return issueInvitation(
      {
        organizationId,
        email: organization.headEmail,
        invitationType: 'organization_head',
        inviterId,
      },
      session
    );
  });
}

export function inviteMember({ organizationId, email, inviterId }) {
  return runInTransaction(async (session) => {
    const organization = await Organization.exists({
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

    return issueInvitation(
      { organizationId, email, invitationType: 'member', inviterId },
      session
    );
  });
}

// --- Answering invitations ---

export function listPendingInvitations(email) {
  return Invitation.find({
    email,
    status: 'pending',
    expiresAt: { $gt: new Date() },
  })
    .sort({ createdAt: -1 })
    .populate('organization', 'name')
    .populate('invitedBy', 'name');
}

// Kept outside the transactions below, which roll back when they fail.
function recordExpiredInvitations(email) {
  return Invitation.updateMany(
    { email, status: 'pending', expiresAt: { $lte: new Date() } },
    { $set: { status: 'expired' } }
  );
}

// Somebody else's invitation gives the same answer as one that does not exist.
async function findAnswerableInvitation(invitationId, user, session) {
  const invitation = await Invitation.findOne({
    _id: invitationId,
    email: user.email,
  }).session(session);

  if (!invitation) throw new AppError(404, 'Invitation not found');
  const { status } = invitation;
  if (status === 'expired' || (status === 'pending' && isExpired(invitation))) {
    throw new AppError(409, 'This invitation has expired');
  }
  if (status !== 'pending') {
    throw new AppError(409, `This invitation has already been ${status}`);
  }
  return invitation;
}

async function activateOrganization(organizationId, session) {
  const activated = await Organization.findOneAndUpdate(
    { _id: organizationId, status: 'pending' },
    { $set: { status: 'active' } },
    { session }
  );
  if (!activated) {
    throw new AppError(409, 'Organization is not awaiting onboarding');
  }
}

async function requireActiveOrganization(organizationId, session) {
  const organization = await Organization.exists({
    _id: organizationId,
    status: 'active',
  }).session(session);
  if (!organization) throw new AppError(409, 'Organization is not active');
}

// The organization and role come from the stored invitation. When two answers
// arrive at the same time, both change the invitation, so MongoDB lets one
// finish and runs the other again, which then finds it already answered.
export async function acceptInvitation({ invitationId, user }) {
  await recordExpiredInvitations(user.email);

  return runInTransaction(async (session) => {
    const invitation = await findAnswerableInvitation(
      invitationId,
      user,
      session
    );
    const { organization, invitationType } = invitation;

    if (invitationType === 'organization_head') {
      await activateOrganization(organization, session);
    } else {
      await requireActiveOrganization(organization, session);
    }
    await activateMembership(
      OrganizationMembership,
      { user: user._id, organization },
      invitationType,
      session
    );

    invitation.status = 'accepted';
    return invitation.save({ session });
  });
}

export async function rejectInvitation({ invitationId, user }) {
  await recordExpiredInvitations(user.email);

  return runInTransaction(async (session) => {
    const invitation = await findAnswerableInvitation(
      invitationId,
      user,
      session
    );
    invitation.status = 'rejected';
    return invitation.save({ session });
  });
}
