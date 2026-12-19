import * as dashboardService from '../services/dashboardService.js';

export async function getOverview(req, res) {
  const data = await dashboardService.getOverview(req.user);
  res.json({
    success: true,
    message: 'Dashboard fetched successfully',
    data,
  });
}

export async function getProjectDashboard(req, res) {
  const { project } = req.access;
  const data = await dashboardService.getProjectDashboard(
    project,
    req.user._id
  );
  res.json({
    success: true,
    message: 'Project dashboard fetched successfully',
    data,
  });
}

export async function getTeamDashboard(req, res) {
  const { team, project } = req.access;
  const data = await dashboardService.getTeamDashboard(
    team,
    project,
    req.user._id
  );
  res.json({
    success: true,
    message: 'Team dashboard fetched successfully',
    data,
  });
}
