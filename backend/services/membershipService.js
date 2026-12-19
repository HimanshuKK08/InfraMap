import {
  Organization,
  OrganizationMembership,
  Project,
  ProjectMembership,
  Team,
  TeamJoinRequest,
  TeamMembership,
  User,
} from '../models/index.js';
import AppError from '../utils/AppError.js';
import { runInTransaction } from '../utils/transaction.js';

// Business rules for memberships. These functions do not check who is calling:
// routes must authorize the caller with the access middleware first.

// Active memberships with their users. Deactivated accounts are left out.
export async function findActiveMembers(Model, filter) {
  const memberships = await Model.find({ ...filter, status: 'active' })
    .sort({ createdAt: 1 })
    .populate({
      path: 'user',
      select: 'name email',
      match: { isActive: true },
    });
  return memberships.filter(({ user }) => user);
}

// --- Shared helpers (always called inside a transaction) ---

// Creates the membership, or reactivates the user's old one with the new role.
export async function activateMembership(Model, filter, role, session) {
  const existing = await Model.findOne(filter).session(session);

  if (existing?.status === 'active') {
    throw new AppError(409, 'User is already an active member');
  }
  const membership = existing ?? new Model(filter);
  membership.role = role;
  membership.status = 'active';
  return membership.save({ session });
}

// Confirms the parent membership is active and also writes to it. The write
// makes a simultaneous removal of that membership conflict with this
// transaction. With a plain read, both could commit and leave an active project
// or team membership behind after the parent was removed.
async function lockActiveMembership(Model, filter, message, session) {
  const membership = await Model.findOneAndUpdate(
    { ...filter, status: 'active' },
    { $set: { updatedAt: new Date() } },
    { session }
  );
  if (!membership) throw new AppError(409, message);
}

async function requireActiveUser(userId, session) {
  const user = await User.exists({ _id: userId, isActive: true }).session(
    session
  );
  if (!user) throw new AppError(404, 'Active user not found');
}

async function requireActiveProject(projectId, session) {
  const project = await Project.findOne({
    _id: projectId,
    status: 'active',
  }).session(session);
  const organization =
    project &&
    (await Organization.exists({
      _id: project.organization,
      status: 'active',
    }).session(session));

  if (!organization) throw new AppError(404, 'Active project not found');
  return project;
}

// Confirms the user may be added to the project, and returns the project.
async function checkProjectEligibility(projectId, userId, session) {
  const project = await requireActiveProject(projectId, session);
  await requireActiveUser(userId, session);
  await lockActiveMembership(
    OrganizationMembership,
    { user: userId, organization: project.organization },
    'User must be an active member of the organization',
    session
  );
  return project;
}

// Confirms the user may be added to the team.
export async function checkTeamEligibility(teamId, userId, session) {
  const team = await Team.findOne({ _id: teamId, status: 'active' }).session(
    session
  );
  if (!team) throw new AppError(404, 'Active team not found');

  const project = await checkProjectEligibility(team.project, userId, session);
  await lockActiveMembership(
    ProjectMembership,
    { user: userId, project: project._id },
    'User must be an active member of the project',
    session
  );
}

// Demotes the current lead to developer, then makes the user the lead. The
// demotion comes first because the unique index allows only one active lead.
async function replaceLead(Model, parent, userId, leadRole, session) {
  await Model.updateOne(
    { ...parent, role: leadRole, status: 'active', user: { $ne: userId } },
    { $set: { role: 'developer' } },
    { session }
  );
  return Model.findOneAndUpdate(
    { ...parent, user: userId },
    { $set: { role: leadRole, status: 'active' } },
    { session, upsert: true, returnDocument: 'after', runValidators: true }
  );
}

// Closes requests that were settled by something other than a review.
export async function closePendingJoinRequests(filter, status, session) {
  await TeamJoinRequest.updateMany(
    { ...filter, status: 'pending' },
    { $set: { status, reviewedAt: new Date() } },
    { session }
  );
}

// Removes the user from these projects and from every team inside them.
async function deactivateProjectAccess(userId, projectIds, session) {
  const teamIds = await Team.find({ project: { $in: projectIds } })
    .session(session)
    .distinct('_id');
  const inactive = { $set: { status: 'inactive' } };

  await ProjectMembership.updateMany(
    { user: userId, project: { $in: projectIds }, status: 'active' },
    inactive,
    { session }
  );
  await TeamMembership.updateMany(
    { user: userId, team: { $in: teamIds }, status: 'active' },
    inactive,
    { session }
  );
  await closePendingJoinRequests(
    { user: userId, team: { $in: teamIds } },
    'rejected',
    session
  );
}

// --- Organization ---

export function removeOrganizationMember({ organizationId, userId }) {
  return runInTransaction(async (session) => {
    const membership = await OrganizationMembership.findOne({
      user: userId,
      organization: organizationId,
      status: 'active',
    }).session(session);

    if (!membership) throw new AppError(404, 'Active membership not found');
    if (membership.role === 'organization_head') {
      throw new AppError(409, 'The Organization Head cannot be removed');
    }

    membership.status = 'inactive';
    await membership.save({ session });

    const projectIds = await Project.find({ organization: organizationId })
      .session(session)
      .distinct('_id');
    await deactivateProjectAccess(userId, projectIds, session);
  });
}

// --- Project ---

export function addProjectMember({ projectId, userId }) {
  return runInTransaction(async (session) => {
    await checkProjectEligibility(projectId, userId, session);
    return activateMembership(
      ProjectMembership,
      { user: userId, project: projectId },
      'developer',
      session
    );
  });
}

export function assignProjectLead({ projectId, userId }) {
  return runInTransaction(async (session) => {
    await checkProjectEligibility(projectId, userId, session);
    await lockActiveMembership(
      ProjectMembership,
      { user: userId, project: projectId },
      'User must be an active member of the project',
      session
    );
    return replaceLead(
      ProjectMembership,
      { project: projectId },
      userId,
      'project_lead',
      session
    );
  });
}

export function removeProjectMember({ projectId, userId }) {
  return runInTransaction(async (session) => {
    const membership = await ProjectMembership.findOne({
      user: userId,
      project: projectId,
      status: 'active',
    }).session(session);

    if (!membership) throw new AppError(404, 'Active membership not found');
    await deactivateProjectAccess(userId, [membership.project], session);
  });
}

// --- Team ---

export function addTeamMember({ teamId, userId }) {
  return runInTransaction(async (session) => {
    await checkTeamEligibility(teamId, userId, session);
    const membership = await activateMembership(
      TeamMembership,
      { user: userId, team: teamId },
      'developer',
      session
    );
    await closePendingJoinRequests(
      { user: userId, team: teamId },
      'approved',
      session
    );
    return membership;
  });
}

// Works for any active project member, in the team or not.
export function assignTeamLead({ teamId, userId }) {
  return runInTransaction(async (session) => {
    await checkTeamEligibility(teamId, userId, session);
    const membership = await replaceLead(
      TeamMembership,
      { team: teamId },
      userId,
      'team_lead',
      session
    );
    await closePendingJoinRequests(
      { user: userId, team: teamId },
      'approved',
      session
    );
    return membership;
  });
}

// The role is part of the update filter, so a member who becomes Team Lead at
// the same moment is not removed.
export async function removeTeamMember({ teamId, userId }) {
  const filter = { user: userId, team: teamId, status: 'active' };
  const removed = await TeamMembership.findOneAndUpdate(
    { ...filter, role: { $ne: 'team_lead' } },
    { $set: { status: 'inactive' } }
  );
  if (removed) return;

  if (await TeamMembership.exists(filter)) {
    throw new AppError(409, 'Assign another Team Lead before removing this one');
  }
  throw new AppError(404, 'Active membership not found');
}
