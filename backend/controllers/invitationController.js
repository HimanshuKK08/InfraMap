import * as invitationService from '../services/invitationService.js';
import { toInvitationInfo } from '../utils/formatters.js';
import sendSuccess from '../utils/sendSuccess.js';

// Email delivery belongs to a later phase. Until then the token is returned to
// the inviter, who passes it on. This is the only time it is available.
function sendInvitation(res, { invitation, token }) {
  sendSuccess(
    res,
    'Invitation created successfully',
    { invitation: toInvitationInfo(invitation), invitationToken: token },
    201
  );
}

export async function reissueHeadInvitation(req, res) {
  const issued = await invitationService.reissueHeadInvitation({
    organizationId: req.params.organizationId,
    headEmail: req.body.headEmail,
    invitedBy: req.user._id,
  });
  sendInvitation(res, issued);
}

export async function inviteMember(req, res) {
  const issued = await invitationService.inviteMember({
    organizationId: req.params.organizationId,
    email: req.body.email,
    invitedBy: req.user._id,
  });
  sendInvitation(res, issued);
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
