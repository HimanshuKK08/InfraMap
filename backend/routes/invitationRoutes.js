import { Router } from 'express';
import * as invitationController from '../controllers/invitationController.js';
import { authenticate } from '../middleware/authenticate.js';
import { validate } from '../middleware/validate.js';
import asyncHandler from '../utils/asyncHandler.js';
import { acceptInvitationBody } from '../validators/organizationValidators.js';

const router = Router();

// For users who already have an account. New users register instead.
router.post(
  '/accept',
  authenticate,
  validate({ body: acceptInvitationBody }),
  asyncHandler(invitationController.acceptInvitation)
);

export default router;
