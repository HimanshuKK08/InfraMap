import { Router } from 'express';
import * as invitationController from '../controllers/invitationController.js';
import { authenticate } from '../middleware/authenticate.js';
import {
  requireOrganizationAccess,
  requirePlatformAdmin,
} from '../middleware/authorize.js';
import { validate } from '../middleware/validate.js';
import asyncHandler from '../utils/asyncHandler.js';
import {
  createOrganizationBody,
  inviteMemberBody,
  organizationParams,
  reissueHeadInvitationBody,
} from '../validators/organizationValidators.js';

const router = Router();

router.use(authenticate);

// Platform Admin: onboarding only.
router.post(
  '/',
  requirePlatformAdmin,
  validate({ body: createOrganizationBody }),
  asyncHandler(invitationController.createOrganization)
);
router.post(
  '/:organizationId/head-invitation',
  requirePlatformAdmin,
  validate({ params: organizationParams, body: reissueHeadInvitationBody }),
  asyncHandler(invitationController.reissueHeadInvitation)
);

// Organization Head: inviting members to their own organization.
router.post(
  '/:organizationId/invitations',
  validate({ params: organizationParams }),
  requireOrganizationAccess({ organizationRoles: ['organization_head'] }),
  validate({ body: inviteMemberBody }),
  asyncHandler(invitationController.inviteMember)
);

export default router;
