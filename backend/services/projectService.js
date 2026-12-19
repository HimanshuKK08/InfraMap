import { Organization, Project } from '../models/index.js';
import AppError from '../utils/AppError.js';

// Callers must authorize the user first.
export async function createProject({ organizationId, name, description }) {
  const organization = await Organization.exists({
    _id: organizationId,
    status: 'active',
  });
  if (!organization) throw new AppError(404, 'Active organization not found');

  return Project.create({ organization: organizationId, name, description });
}
