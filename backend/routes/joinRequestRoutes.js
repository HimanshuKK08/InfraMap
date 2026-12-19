import { Router } from 'express';
import * as joinRequestController from '../controllers/joinRequestController.js';
import { authenticate } from '../middleware/authenticate.js';
import { requireJoinRequestAccess } from '../middleware/authorize.js';
import { validate } from '../middleware/validate.js';
import asyncHandler from '../utils/asyncHandler.js';
import { joinRequestParams } from '../validators/teamValidators.js';

const router = Router();
const requireReviewer = requireJoinRequestAccess({
  organizationRoles: ['organization_head'],
  projectRoles: ['project_lead'],
  teamRoles: ['team_lead'],
});

router.use(authenticate);

router.get('/me', asyncHandler(joinRequestController.listOwnJoinRequests));
router.patch(
  '/:requestId/approve',
  validate({ params: joinRequestParams }),
  requireReviewer,
  asyncHandler(joinRequestController.approveJoinRequest)
);
router.patch(
  '/:requestId/reject',
  validate({ params: joinRequestParams }),
  requireReviewer,
  asyncHandler(joinRequestController.rejectJoinRequest)
);

export default router;
