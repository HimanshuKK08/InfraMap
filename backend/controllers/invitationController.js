import * as invitationService from '../services/invitationService.js';

// Email delivery belongs to a later phase. Until then the token is returned to
// the inviter, who passes it on. This is the only time it is available.
function toResponse({ invitation, token }) {
  return {
    invitation: {
      id: invitation.id,
      organization: String(invitation.organization),
      email: invitation.email,
      invitationType: invitation.invitationType,
      status: invitation.status,
      expiresAt: invitation.expiresAt,
    },
    invitationToken: token,
  };
}

export async function createOrganization(req, res) {
  const { name, description, headEmail } = req.body;
  const { organization, ...issued } =
    await invitationService.createOrganizationWithHeadInvitation({
      name,
      description,
      headEmail,
      invitedBy: req.user._id,
    });

  res.status(201).json({
    organization: {
      id: organization.id,
      name: organization.name,
      description: organization.description,
      headEmail: organization.headEmail,
      status: organization.status,
    },
    ...toResponse(issued),
  });
}

export async function reissueHeadInvitation(req, res) {
  const issued = await invitationService.reissueHeadInvitation({
    organizationId: req.params.organizationId,
    headEmail: req.body.headEmail,
    invitedBy: req.user._id,
  });
  res.status(201).json(toResponse(issued));
}

export async function inviteMember(req, res) {
  const issued = await invitationService.inviteMember({
    organizationId: req.params.organizationId,
    email: req.body.email,
    invitedBy: req.user._id,
  });
  res.status(201).json(toResponse(issued));
}

export async function acceptInvitation(req, res) {
  const invitation = await invitationService.acceptInvitation({
    token: req.body.token,
    user: req.user,
  });
  res.json({
    organization: String(invitation.organization),
    role: invitation.invitationType,
  });
}
