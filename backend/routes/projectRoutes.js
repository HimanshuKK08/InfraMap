import { Router } from 'express';
import * as projectController from '../controllers/projectController.js';
import { authenticate } from '../middleware/authenticate.js';
import { requireProjectAccess } from '../middleware/authorize.js';
import { validate } from '../middleware/validate.js';
import asyncHandler from '../utils/asyncHandler.js';
import { userBody } from '../validators/common.js';
import {
  projectMemberParams,
  projectParams,
  updateProjectBody,
} from '../validators/projectValidators.js';
import { createTeamBody } from '../validators/teamValidators.js';

const router = Router();
const requireHead = requireProjectAccess({
  organizationRoles: ['organization_head'],
});
const requireHeadOrProjectLead = requireProjectAccess({
  organizationRoles: ['organization_head'],
  projectRoles: ['project_lead'],
});

router.use(authenticate);

router.get(
  '/:projectId',
  validate({ params: projectParams }),
  requireProjectAccess(),
  asyncHandler(projectController.getProject)
);
router.patch(
  '/:projectId',
  validate({ params: projectParams }),
  requireHeadOrProjectLead,
  validate({ body: updateProjectBody }),
  asyncHandler(projectController.updateProject)
);
router.delete(
  '/:projectId',
  validate({ params: projectParams }),
  requireHead,
  asyncHandler(projectController.deleteProject)
);

router.get(
  '/:projectId/members',
  validate({ params: projectParams }),
  requireProjectAccess(),
  asyncHandler(projectController.listMembers)
);
router.post(
  '/:projectId/members',
  validate({ params: projectParams }),
  requireHead,
  validate({ body: userBody }),
  asyncHandler(projectController.addMember)
);
router.delete(
  '/:projectId/members/:userId',
  validate({ params: projectMemberParams }),
  requireHead,
  asyncHandler(projectController.removeMember)
);
router.put(
  '/:projectId/lead',
  validate({ params: projectParams }),
  requireHead,
  validate({ body: userBody }),
  asyncHandler(projectController.assignLead)
);

router.get(
  '/:projectId/teams',
  validate({ params: projectParams }),
  requireProjectAccess(),
  asyncHandler(projectController.listTeams)
);
router.post(
  '/:projectId/teams',
  validate({ params: projectParams }),
  requireHeadOrProjectLead,
  validate({ body: createTeamBody }),
  asyncHandler(projectController.createTeam)
);

export default router;
