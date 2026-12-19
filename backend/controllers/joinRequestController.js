import * as joinRequestService from '../services/joinRequestService.js';

function toResponse(request) {
  return {
    id: request.id,
    team: String(request.team),
    user: String(request.user?._id ?? request.user),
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
  res.status(201).json({ request: toResponse(request) });
}

export async function listPendingJoinRequests(req, res) {
  const requests = await joinRequestService.listPendingJoinRequests(
    req.params.teamId
  );
  res.json({
    requests: requests.map((request) => ({
      ...toResponse(request),
      userName: request.user?.name,
      userEmail: request.user?.email,
    })),
  });
}

export async function approveJoinRequest(req, res) {
  const request = await joinRequestService.approveJoinRequest({
    teamId: req.params.teamId,
    requestId: req.params.requestId,
    reviewerId: req.user._id,
  });
  res.json({ request: toResponse(request) });
}

export async function rejectJoinRequest(req, res) {
  const request = await joinRequestService.rejectJoinRequest({
    teamId: req.params.teamId,
    requestId: req.params.requestId,
    reviewerId: req.user._id,
  });
  res.json({ request: toResponse(request) });
}
