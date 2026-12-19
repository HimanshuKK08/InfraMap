import { Organization, Project, Team } from '../models/index.js';
import AppError from '../utils/AppError.js';
import { runInTransaction } from '../utils/transaction.js';
import { closePendingJoinRequests } from './membershipService.js';

// Callers must authorize the user first.

export async function createProject({
  organizationId,
  name,
  description,
  repositoryUrl,
}) {
  const organization = await Organization.exists({
    _id: organizationId,
    status: 'active',
  });
  if (!organization) throw new AppError(404, 'Active organization not found');

  return Project.create({
    organization: organizationId,
    name,
    description,
    repositoryUrl,
  });
}

export function listProjects(organizationId) {
  return Project.find({ organization: organizationId, status: 'active' }).sort({
    name: 1,
  });
}

export function updateProject(project, { name, description, repositoryUrl }) {
  project.name = name ?? project.name;
  project.description = description ?? project.description;
  project.repositoryUrl = repositoryUrl ?? project.repositoryUrl;
  return project.save();
}

// Nothing is erased. Access to a team requires an active project, so its teams
// and memberships stop granting access without being changed.
export function deactivateProject(projectId) {
  return runInTransaction(async (session) => {
    const project = await Project.findOneAndUpdate(
      { _id: projectId, status: 'active' },
      { $set: { status: 'inactive' } },
      { session }
    );
    if (!project) throw new AppError(404, 'Active project not found');

    const teamIds = await Team.find({ project: projectId })
      .session(session)
      .distinct('_id');
    await closePendingJoinRequests(
      { team: { $in: teamIds } },
      'rejected',
      session
    );
  });
}
