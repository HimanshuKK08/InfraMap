import * as invitationService from '../services/invitationService.js';
import { toInvitationInfo, toReceivedInvitation } from '../utils/formatters.js';
import sendSuccess from '../utils/sendSuccess.js';

function sendCreated(res, invitation) {
  sendSuccess(
    res,
    'Invitation created successfully',
    { invitation: toInvitationInfo(invitation) },
    201
  );
}

export async function reissueHeadInvitation(req, res) {
  const invitation = await invitationService.reissueHeadInvitation({
    organizationId: req.params.organizationId,
    headEmail: req.body.headEmail,
    inviterId: req.user._id,
  });
  sendCreated(res, invitation);
}

export async function inviteMember(req, res) {
  const invitation = await invitationService.inviteMember({
    organizationId: req.params.organizationId,
    email: req.body.email,
    inviterId: req.user._id,
  });
  sendCreated(res, invitation);
}

export async function listOwnInvitations(req, res) {
  const invitations = await invitationService.listPendingInvitations(
    req.user.email
  );
  sendSuccess(
    res,
    'Invitations fetched successfully',
    invitations.map(toReceivedInvitation)
  );
}

export async function acceptInvitation(req, res) {
  const invitation = await invitationService.acceptInvitation({
    invitationId: req.params.invitationId,
    user: req.user,
  });
  sendSuccess(res, 'Invitation accepted successfully', {
    organization: String(invitation.organization),
    role: invitation.invitationType,
  });
}

export async function rejectInvitation(req, res) {
  await invitationService.rejectInvitation({
    invitationId: req.params.invitationId,
    user: req.user,
  });
  sendSuccess(res, 'Invitation rejected successfully');
}
