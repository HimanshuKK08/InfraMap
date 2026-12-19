import * as invitationService from '../services/invitationService.js';
import { toInvitationInfo } from '../utils/formatters.js';
import sendSuccess from '../utils/sendSuccess.js';

function sendInvitation(res, invitation) {
  sendSuccess(
    res,
    'Invitation created and emailed successfully',
    { invitation: toInvitationInfo(invitation) },
    201
  );
}

export async function reissueHeadInvitation(req, res) {
  const invitation = await invitationService.reissueHeadInvitation({
    organizationId: req.params.organizationId,
    headEmail: req.body.headEmail,
    inviter: req.user,
  });
  sendInvitation(res, invitation);
}

export async function inviteMember(req, res) {
  const invitation = await invitationService.inviteMember({
    organizationId: req.params.organizationId,
    email: req.body.email,
    inviter: req.user,
  });
  sendInvitation(res, invitation);
}

export async function acceptInvitation(req, res) {
  const invitation = await invitationService.acceptInvitation({
    token: req.body.token,
    user: req.user,
  });
  sendSuccess(res, 'Invitation accepted successfully', {
    organization: String(invitation.organization),
    role: invitation.invitationType,
  });
}
