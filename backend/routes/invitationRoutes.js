import { Router } from 'express';
import * as invitationController from '../controllers/invitationController.js';
import { authenticate } from '../middleware/authenticate.js';
import { validate } from '../middleware/validate.js';
import asyncHandler from '../utils/asyncHandler.js';
import { invitationParams } from '../validators/organizationValidators.js';

const router = Router();

router.use(authenticate);

// Invitations addressed to the caller. They are created through
// organizationRoutes, and the service checks the email address.
router.get('/', asyncHandler(invitationController.listOwnInvitations));
router.patch(
  '/:invitationId/accept',
  validate({ params: invitationParams }),
  asyncHandler(invitationController.acceptInvitation)
);
router.patch(
  '/:invitationId/reject',
  validate({ params: invitationParams }),
  asyncHandler(invitationController.rejectInvitation)
);

export default router;
