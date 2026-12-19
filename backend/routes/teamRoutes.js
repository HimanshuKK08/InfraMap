import { Router } from 'express';
import * as joinRequestController from '../controllers/joinRequestController.js';
import * as teamController from '../controllers/teamController.js';
import { authenticate } from '../middleware/authenticate.js';
import { requireTeamAccess } from '../middleware/authorize.js';
import { validate } from '../middleware/validate.js';
import asyncHandler from '../utils/asyncHandler.js';
import { userBody } from '../validators/common.js';
import {
  teamMemberParams,
  teamParams,
  updateTeamBody,
} from '../validators/teamValidators.js';

const router = Router();
const requireHeadOrProjectLead = requireTeamAccess({
  organizationRoles: ['organization_head'],
  projectRoles: ['project_lead'],
});
const requireAnyLead = requireTeamAccess({
  organizationRoles: ['organization_head'],
  projectRoles: ['project_lead'],
  teamRoles: ['team_lead'],
});
const requireProjectMember = requireTeamAccess({
  projectRoles: ['project_lead', 'developer'],
});

router.use(authenticate);

router.get(
  '/:teamId',
  validate({ params: teamParams }),
  requireTeamAccess(),
  asyncHandler(teamController.getTeam)
);
router.patch(
  '/:teamId',
  validate({ params: teamParams }),
  requireHeadOrProjectLead,
  validate({ body: updateTeamBody }),
  asyncHandler(teamController.updateTeam)
);
router.delete(
  '/:teamId',
  validate({ params: teamParams }),
  requireHeadOrProjectLead,
  asyncHandler(teamController.deleteTeam)
);
router.put(
  '/:teamId/lead',
  validate({ params: teamParams }),
  requireHeadOrProjectLead,
  validate({ body: userBody }),
  asyncHandler(teamController.assignLead)
);

router.get(
  '/:teamId/members',
  validate({ params: teamParams }),
  requireTeamAccess(),
  asyncHandler(teamController.listMembers)
);
router.post(
  '/:teamId/members',
  validate({ params: teamParams }),
  requireAnyLead,
  validate({ body: userBody }),
  asyncHandler(teamController.addMember)
);
router.delete(
  '/:teamId/members/:userId',
  validate({ params: teamMemberParams }),
  requireAnyLead,
  asyncHandler(teamController.removeMember)
);

router.post(
  '/:teamId/join-requests',
  validate({ params: teamParams }),
  requireProjectMember,
  asyncHandler(joinRequestController.createJoinRequest)
);
router.get(
  '/:teamId/join-requests',
  validate({ params: teamParams }),
  requireAnyLead,
  asyncHandler(joinRequestController.listPendingJoinRequests)
);

export default router;
