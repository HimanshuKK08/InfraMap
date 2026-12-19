import { Organization, Project, Team } from '../models/index.js';
import AppError from '../utils/AppError.js';

// Callers must authorize the user first.
export async function createTeam({ projectId, name, description }) {
  const project = await Project.findOne({ _id: projectId, status: 'active' });
  const organization =
    project &&
    (await Organization.exists({ _id: project.organization, status: 'active' }));
  if (!organization) throw new AppError(404, 'Active project not found');

  return Team.create({ project: projectId, name, description });
}
