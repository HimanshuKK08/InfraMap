import { Organization, Project, Team } from '../models/index.js';
import AppError from '../utils/AppError.js';
import { runInTransaction } from '../utils/transaction.js';
import { closePendingJoinRequests } from './membershipService.js';

// Callers must authorize the user first.

export async function createTeam({ projectId, name, description }) {
  const project = await Project.findOne({ _id: projectId, status: 'active' });
  const organization =
    project &&
    (await Organization.exists({ _id: project.organization, status: 'active' }));
  if (!organization) throw new AppError(404, 'Active project not found');

  return Team.create({ project: projectId, name, description });
}

export function updateTeam(team, { name, description }) {
  team.name = name ?? team.name;
  team.description = description ?? team.description;
  return team.save();
}

// Nothing is erased. The memberships stop granting access because every access
// check requires an active team.
export function deactivateTeam(teamId) {
  return runInTransaction(async (session) => {
    const team = await Team.findOneAndUpdate(
      { _id: teamId, status: 'active' },
      { $set: { status: 'inactive' } },
      { session }
    );
    if (!team) throw new AppError(404, 'Active team not found');
    await closePendingJoinRequests({ team: teamId }, 'rejected', session);
  });
}
