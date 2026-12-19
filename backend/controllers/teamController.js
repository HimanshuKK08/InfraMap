import { TeamMembership } from '../models/index.js';
import { getTeamDashboard } from '../services/dashboardService.js';
import * as membershipService from '../services/membershipService.js';
import * as teamService from '../services/teamService.js';
import { toMember, toTeamInfo } from '../utils/formatters.js';
import sendSuccess from '../utils/sendSuccess.js';

export async function getTeam(req, res) {
  const { team, project } = req.access;
  const data = await getTeamDashboard(team, project, req.user._id);
  sendSuccess(res, 'Team fetched successfully', data);
}

export async function updateTeam(req, res) {
  const { name, description } = req.body;
  const team = await teamService.updateTeam(req.access.team, {
    name,
    description,
  });
  sendSuccess(res, 'Team updated successfully', toTeamInfo(team));
}

export async function deleteTeam(req, res) {
  await teamService.deactivateTeam(req.params.teamId);
  sendSuccess(res, 'Team deleted successfully');
}

export async function listMembers(req, res) {
  const memberships = await membershipService.findActiveMembers(
    TeamMembership,
    { team: req.params.teamId }
  );
  sendSuccess(
    res,
    'Team members fetched successfully',
    memberships.map(toMember)
  );
}

export async function addMember(req, res) {
  const { role } = await membershipService.addTeamMember({
    teamId: req.params.teamId,
    userId: req.body.userId,
  });
  sendSuccess(
    res,
    'Team member added successfully',
    { userId: req.body.userId, role },
    201
  );
}

export async function removeMember(req, res) {
  const { teamId, userId } = req.params;
  await membershipService.removeTeamMember({ teamId, userId });
  sendSuccess(res, 'Team member removed successfully');
}

export async function assignLead(req, res) {
  const { role } = await membershipService.assignTeamLead({
    teamId: req.params.teamId,
    userId: req.body.userId,
  });
  sendSuccess(res, 'Team Lead assigned successfully', {
    userId: req.body.userId,
    role,
  });
}
