import * as joinRequestService from '../services/joinRequestService.js';
import sendSuccess from '../utils/sendSuccess.js';

function toJoinRequest(request) {
  return {
    id: request.id,
    team: String(request.team),
    user: String(request.user),
    status: request.status,
    createdAt: request.createdAt,
    reviewedAt: request.reviewedAt,
  };
}

export async function createJoinRequest(req, res) {
  const request = await joinRequestService.createJoinRequest({
    teamId: req.params.teamId,
    userId: req.user._id,
  });
  sendSuccess(
    res,
    'Join request created successfully',
    toJoinRequest(request),
    201
  );
}

export async function listPendingJoinRequests(req, res) {
  const requests = await joinRequestService.listPendingJoinRequests(
    req.params.teamId
  );
  sendSuccess(
    res,
    'Join requests fetched successfully',
    requests.map(({ id, user, status, createdAt }) => ({
      id,
      user: user && { id: user.id, name: user.name, email: user.email },
      status,
      createdAt,
    }))
  );
}

export async function listOwnJoinRequests(req, res) {
  const requests = await joinRequestService.listOwnJoinRequests(req.user._id);
  sendSuccess(
    res,
    'Join requests fetched successfully',
    requests.map(({ id, team, status, createdAt, reviewedAt }) => ({
      id,
      team: { id: team.id, name: team.name },
      project: { id: team.project.id, name: team.project.name },
      status,
      createdAt,
      reviewedAt,
    }))
  );
}

export async function approveJoinRequest(req, res) {
  const request = await joinRequestService.approveJoinRequest({
    teamId: req.access.team._id,
    requestId: req.params.requestId,
    reviewerId: req.user._id,
  });
  sendSuccess(
    res,
    'Join request approved successfully',
    toJoinRequest(request)
  );
}

export async function rejectJoinRequest(req, res) {
  const request = await joinRequestService.rejectJoinRequest({
    teamId: req.access.team._id,
    requestId: req.params.requestId,
    reviewerId: req.user._id,
  });
  sendSuccess(
    res,
    'Join request rejected successfully',
    toJoinRequest(request)
  );
}
