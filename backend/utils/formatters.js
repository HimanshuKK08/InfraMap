// Choose the fields that API responses contain, so a new model field is never
// exposed by accident.

export function toOrganizationInfo(organization, head) {
  return {
    id: organization.id,
    name: organization.name,
    description: organization.description,
    status: organization.status,
    headEmail: organization.headEmail,
    head: head ? { id: head.id, name: head.name, email: head.email } : null,
    createdAt: organization.createdAt,
  };
}

export function toProjectInfo(project) {
  return {
    id: project.id,
    name: project.name,
    description: project.description,
    repositoryUrl: project.repositoryUrl,
    organization: String(project.organization),
    status: project.status,
    createdAt: project.createdAt,
  };
}

export function toTeamInfo(team) {
  return {
    id: team.id,
    name: team.name,
    description: team.description,
    status: team.status,
    createdAt: team.createdAt,
  };
}

// Expects a membership with its user populated.
export function toMember({ user, role }) {
  return { id: user.id, name: user.name, email: user.email, role };
}

export function toInvitationInfo(invitation) {
  return {
    id: invitation.id,
    organization: String(invitation.organization),
    email: invitation.email,
    invitationType: invitation.invitationType,
    status: invitation.status,
    createdAt: invitation.createdAt,
    expiresAt: invitation.expiresAt,
  };
}

// For the invited person. Expects organization and invitedBy to be populated.
export function toReceivedInvitation(invitation) {
  const { organization, invitedBy } = invitation;
  return {
    id: invitation.id,
    organization: { id: organization.id, name: organization.name },
    invitationType: invitation.invitationType,
    invitedBy: invitedBy ? { name: invitedBy.name } : null,
    createdAt: invitation.createdAt,
    expiresAt: invitation.expiresAt,
  };
}
