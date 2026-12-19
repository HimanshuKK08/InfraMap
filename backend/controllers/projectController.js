import { ProjectMembership } from '../models/index.js';
import { getProjectDashboard } from '../services/dashboardService.js';
import * as membershipService from '../services/membershipService.js';
import * as projectService from '../services/projectService.js';
import { createTeam as createTeamInProject } from '../services/teamService.js';
import { toMember, toProjectInfo, toTeamInfo } from '../utils/formatters.js';
import sendSuccess from '../utils/sendSuccess.js';

export async function getProject(req, res) {
  const { project, projectRole } = req.access;
  sendSuccess(res, 'Project fetched successfully', {
    ...toProjectInfo(project),
    yourRole: projectRole,
  });
}

export async function updateProject(req, res) {
  const { name, description, repositoryUrl } = req.body;
  const project = await projectService.updateProject(req.access.project, {
    name,
    description,
    repositoryUrl,
  });
  sendSuccess(res, 'Project updated successfully', toProjectInfo(project));
}

export async function deleteProject(req, res) {
  await projectService.deactivateProject(req.params.projectId);
  sendSuccess(res, 'Project deleted successfully');
}

export async function listMembers(req, res) {
  const memberships = await membershipService.findActiveMembers(
    ProjectMembership,
    { project: req.params.projectId }
  );
  sendSuccess(
    res,
    'Project members fetched successfully',
    memberships.map(toMember)
  );
}

export async function addMember(req, res) {
  const { role } = await membershipService.addProjectMember({
    projectId: req.params.projectId,
    userId: req.body.userId,
  });
  sendSuccess(
    res,
    'Project member added successfully',
    { userId: req.body.userId, role },
    201
  );
}

export async function removeMember(req, res) {
  const { projectId, userId } = req.params;
  await membershipService.removeProjectMember({ projectId, userId });
  sendSuccess(res, 'Project member removed successfully');
}

export async function assignLead(req, res) {
  const { role } = await membershipService.assignProjectLead({
    projectId: req.params.projectId,
    userId: req.body.userId,
  });
  sendSuccess(res, 'Project Lead assigned successfully', {
    userId: req.body.userId,
    role,
  });
}

export async function createTeam(req, res) {
  const { name, description } = req.body;
  const team = await createTeamInProject({
    projectId: req.params.projectId,
    name,
    description,
  });
  sendSuccess(res, 'Team created successfully', toTeamInfo(team), 201);
}

export async function listTeams(req, res) {
  const { teams } = await getProjectDashboard(req.access.project, req.user._id);
  sendSuccess(res, 'Teams fetched successfully', teams);
}
