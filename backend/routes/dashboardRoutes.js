import { Router } from 'express';
import * as dashboardController from '../controllers/dashboardController.js';
import { authenticate } from '../middleware/authenticate.js';
import {
  requireProjectAccess,
  requireTeamAccess,
} from '../middleware/authorize.js';
import { validate } from '../middleware/validate.js';
import asyncHandler from '../utils/asyncHandler.js';
import { projectParams } from '../validators/projectValidators.js';
import { teamParams } from '../validators/teamValidators.js';

const router = Router();

router.use(authenticate);

router.get('/', asyncHandler(dashboardController.getOverview));
router.get(
  '/projects/:projectId',
  validate({ params: projectParams }),
  requireProjectAccess(),
  asyncHandler(dashboardController.getProjectDashboard)
);
router.get(
  '/teams/:teamId',
  validate({ params: teamParams }),
  requireTeamAccess(),
  asyncHandler(dashboardController.getTeamDashboard)
);

export default router;
