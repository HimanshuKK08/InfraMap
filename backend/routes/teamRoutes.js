import { Router } from 'express';
import * as joinRequestController from '../controllers/joinRequestController.js';
import { authenticate } from '../middleware/authenticate.js';
import { requireTeamAccess } from '../middleware/authorize.js';
import { validate } from '../middleware/validate.js';
import asyncHandler from '../utils/asyncHandler.js';
import { joinRequestParams, teamParams } from '../validators/teamValidators.js';

const router = Router();
const requireTeamLead = requireTeamAccess({ teamRoles: ['team_lead'] });

router.use(authenticate);

router.post(
  '/:teamId/requests',
  validate({ params: teamParams }),
  requireTeamAccess(),
  asyncHandler(joinRequestController.createJoinRequest)
);
router.get(
  '/:teamId/requests',
  validate({ params: teamParams }),
  requireTeamLead,
  asyncHandler(joinRequestController.listPendingJoinRequests)
);
router.post(
  '/:teamId/requests/:requestId/approve',
  validate({ params: joinRequestParams }),
  requireTeamLead,
  asyncHandler(joinRequestController.approveJoinRequest)
);
router.post(
  '/:teamId/requests/:requestId/reject',
  validate({ params: joinRequestParams }),
  requireTeamLead,
  asyncHandler(joinRequestController.rejectJoinRequest)
);

export default router;
