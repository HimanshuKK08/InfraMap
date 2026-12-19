import {
  Invitation,
  Organization,
  OrganizationMembership,
  Project,
  Team,
} from '../models/index.js';
import AppError from '../utils/AppError.js';
import { toOrganizationInfo } from '../utils/formatters.js';
import { runInTransaction } from '../utils/transaction.js';
import {
  closePendingJoinRequests,
  findActiveMembers,
} from './membershipService.js';

// Callers must authorize the user first. Creating an organization is part of
// invitationService, because it always issues the Head invitation.

async function describe(organizations) {
  const heads = await findActiveMembers(OrganizationMembership, {
    organization: { $in: organizations.map(({ _id }) => _id) },
    role: 'organization_head',
  });
  return organizations.map((organization) => {
    const head = heads.find((membership) =>
      membership.organization.equals(organization._id)
    );
    return toOrganizationInfo(organization, head?.user);
  });
}

export async function listOrganizations() {
  return describe(await Organization.find().sort({ createdAt: -1 }));
}

export async function getOrganization(organizationId) {
  const organization = await Organization.findById(organizationId);
  if (!organization) throw new AppError(404, 'Organization not found');
  const [info] = await describe([organization]);
  return info;
}

export async function updateOrganization(organizationId, { name, description }) {
  const organization = await Organization.findOne({
    _id: organizationId,
    status: { $ne: 'inactive' },
  });
  if (!organization) throw new AppError(404, 'Organization not found');

  organization.name = name ?? organization.name;
  organization.description = description ?? organization.description;
  await organization.save();

  const [info] = await describe([organization]);
  return info;
}

// Nothing is erased. Every access check requires an active organization, so
// marking it inactive closes its projects and teams as well.
export function deactivateOrganization(organizationId) {
  return runInTransaction(async (session) => {
    const organization = await Organization.findOneAndUpdate(
      { _id: organizationId, status: { $ne: 'inactive' } },
      { $set: { status: 'inactive' } },
      { session }
    );
    if (!organization) throw new AppError(404, 'Organization not found');

    await Invitation.updateMany(
      { organization: organizationId, status: 'pending' },
      { $set: { status: 'revoked' } },
      { session }
    );
    const projectIds = await Project.find({ organization: organizationId })
      .session(session)
      .distinct('_id');
    const teamIds = await Team.find({ project: { $in: projectIds } })
      .session(session)
      .distinct('_id');
    await closePendingJoinRequests(
      { team: { $in: teamIds } },
      'rejected',
      session
    );
  });
}

// Includes former members, so the Head can see who has left.
export async function listOrganizationMembers(organizationId) {
  const memberships = await OrganizationMembership.find({
    organization: organizationId,
  })
    .sort({ status: 1, createdAt: 1 })
    .populate('user', 'name email');
  return memberships.filter(({ user }) => user);
}
