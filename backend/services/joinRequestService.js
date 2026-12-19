import { TeamJoinRequest, TeamMembership } from '../models/index.js';
import AppError from '../utils/AppError.js';
import { runInTransaction } from '../utils/transaction.js';
import {
  activateMembership,
  checkTeamEligibility,
} from './membershipService.js';

export function createJoinRequest({ teamId, userId }) {
  return runInTransaction(async (session) => {
    await checkTeamEligibility(teamId, userId, session);

    const isMember = await TeamMembership.exists({
      user: userId,
      team: teamId,
      status: 'active',
    }).session(session);
    if (isMember) throw new AppError(409, 'You are already in this team');

    const pending = await TeamJoinRequest.exists({
      user: userId,
      team: teamId,
      status: 'pending',
    }).session(session);
    if (pending) throw new AppError(409, 'You already have a pending request');

    const request = new TeamJoinRequest({ user: userId, team: teamId });
    return request.save({ session });
  });
}

export function listPendingJoinRequests(teamId) {
  return TeamJoinRequest.find({ team: teamId, status: 'pending' })
    .sort({ createdAt: 1 })
    .populate('user', 'name email');
}

export function listOwnJoinRequests(userId) {
  return TeamJoinRequest.find({ user: userId })
    .sort({ createdAt: -1 })
    .populate({
      path: 'team',
      select: 'name project',
      populate: { path: 'project', select: 'name' },
    });
}

// Moves a pending request to its final status. Matching on the status means
// that only the first of two simultaneous reviews succeeds.
async function closeRequest({ teamId, requestId, reviewerId, status }, session) {
  const request = await TeamJoinRequest.findOneAndUpdate(
    { _id: requestId, team: teamId, status: 'pending' },
    { $set: { status, reviewedBy: reviewerId, reviewedAt: new Date() } },
    { returnDocument: 'after', session }
  );
  if (!request) throw new AppError(409, 'Join request is no longer pending');
  return request;
}

// Eligibility is checked again because the user may have lost access since
// asking. Callers must confirm that the reviewer may manage this team.
export function approveJoinRequest({ teamId, requestId, reviewerId }) {
  return runInTransaction(async (session) => {
    const request = await closeRequest(
      { teamId, requestId, reviewerId, status: 'approved' },
      session
    );
    await checkTeamEligibility(teamId, request.user, session);
    await activateMembership(
      TeamMembership,
      { user: request.user, team: teamId },
      'developer',
      session
    );
    return request;
  });
}

export function rejectJoinRequest({ teamId, requestId, reviewerId }) {
  return closeRequest({ teamId, requestId, reviewerId, status: 'rejected' });
}
