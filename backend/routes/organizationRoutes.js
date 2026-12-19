import { Router } from 'express';
import * as invitationController from '../controllers/invitationController.js';
import * as organizationController from '../controllers/organizationController.js';
import { authenticate } from '../middleware/authenticate.js';
import {
  allowPlatformAdminOr,
  requireOrganizationAccess,
  requirePlatformAdmin,
} from '../middleware/authorize.js';
import { validate } from '../middleware/validate.js';
import asyncHandler from '../utils/asyncHandler.js';
import {
  createOrganizationBody,
  inviteMemberBody,
  organizationMemberParams,
  organizationParams,
  reissueHeadInvitationBody,
  updateOrganizationBody,
} from '../validators/organizationValidators.js';
import { createProjectBody } from '../validators/projectValidators.js';

const router = Router();
const requireHead = requireOrganizationAccess({
  organizationRoles: ['organization_head'],
});

router.use(authenticate);

// Platform Admin
router.post(
  '/',
  requirePlatformAdmin,
  validate({ body: createOrganizationBody }),
  asyncHandler(organizationController.createOrganization)
);
router.get(
  '/',
  requirePlatformAdmin,
  asyncHandler(organizationController.listOrganizations)
);
router.delete(
  '/:organizationId',
  requirePlatformAdmin,
  validate({ params: organizationParams }),
  asyncHandler(organizationController.deleteOrganization)
);
router.post(
  '/:organizationId/head-invitation',
  requirePlatformAdmin,
  validate({ params: organizationParams, body: reissueHeadInvitationBody }),
  asyncHandler(invitationController.reissueHeadInvitation)
);

// Platform Admin or the Organization Head
router.get(
  '/:organizationId',
  validate({ params: organizationParams }),
  allowPlatformAdminOr(requireHead),
  asyncHandler(organizationController.getOrganization)
);
router.patch(
  '/:organizationId',
  validate({ params: organizationParams }),
  allowPlatformAdminOr(requireHead),
  validate({ body: updateOrganizationBody }),
  asyncHandler(organizationController.updateOrganization)
);

// Organization Head
router.get(
  '/:organizationId/members',
  validate({ params: organizationParams }),
  requireHead,
  asyncHandler(organizationController.listMembers)
);
router.delete(
  '/:organizationId/members/:userId',
  validate({ params: organizationMemberParams }),
  requireHead,
  asyncHandler(organizationController.removeMember)
);
router.post(
  '/:organizationId/invitations',
  validate({ params: organizationParams }),
  requireHead,
  validate({ body: inviteMemberBody }),
  asyncHandler(invitationController.inviteMember)
);
router.post(
  '/:organizationId/projects',
  validate({ params: organizationParams }),
  requireHead,
  validate({ body: createProjectBody }),
  asyncHandler(organizationController.createProject)
);
router.get(
  '/:organizationId/projects',
  validate({ params: organizationParams }),
  requireHead,
  asyncHandler(organizationController.listProjects)
);

export default router;
