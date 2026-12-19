import { createOrganizationWithHeadInvitation } from '../services/invitationService.js';
import * as membershipService from '../services/membershipService.js';
import * as organizationService from '../services/organizationService.js';
import * as projectService from '../services/projectService.js';
import {
  toInvitationInfo,
  toMember,
  toOrganizationInfo,
  toProjectInfo,
} from '../utils/formatters.js';
import sendSuccess from '../utils/sendSuccess.js';

export async function createOrganization(req, res) {
  const { name, description, headEmail } = req.body;
  const { organization, invitation, token } =
    await createOrganizationWithHeadInvitation({
      name,
      description,
      headEmail,
      invitedBy: req.user._id,
    });

  sendSuccess(
    res,
    'Organization created successfully',
    {
      organization: toOrganizationInfo(organization),
      invitation: toInvitationInfo(invitation),
      invitationToken: token,
    },
    201
  );
}

export async function listOrganizations(req, res) {
  const organizations = await organizationService.listOrganizations();
  sendSuccess(res, 'Organizations fetched successfully', organizations);
}

export async function getOrganization(req, res) {
  const organization = await organizationService.getOrganization(
    req.params.organizationId
  );
  sendSuccess(res, 'Organization fetched successfully', organization);
}

export async function updateOrganization(req, res) {
  const { name, description } = req.body;
  const organization = await organizationService.updateOrganization(
    req.params.organizationId,
    { name, description }
  );
  sendSuccess(res, 'Organization updated successfully', organization);
}

export async function deleteOrganization(req, res) {
  await organizationService.deactivateOrganization(req.params.organizationId);
  sendSuccess(res, 'Organization deleted successfully');
}

export async function listMembers(req, res) {
  const memberships = await organizationService.listOrganizationMembers(
    req.params.organizationId
  );
  sendSuccess(
    res,
    'Organization members fetched successfully',
    memberships.map((membership) => ({
      ...toMember(membership),
      status: membership.status,
      joinedAt: membership.createdAt,
    }))
  );
}

export async function removeMember(req, res) {
  const { organizationId, userId } = req.params;
  await membershipService.removeOrganizationMember({ organizationId, userId });
  sendSuccess(res, 'Organization member removed successfully');
}

export async function createProject(req, res) {
  const { name, description, repositoryUrl } = req.body;
  const project = await projectService.createProject({
    organizationId: req.params.organizationId,
    name,
    description,
    repositoryUrl,
  });
  sendSuccess(res, 'Project created successfully', toProjectInfo(project), 201);
}

export async function listProjects(req, res) {
  const projects = await projectService.listProjects(req.params.organizationId);
  sendSuccess(
    res,
    'Projects fetched successfully',
    projects.map(toProjectInfo)
  );
}
