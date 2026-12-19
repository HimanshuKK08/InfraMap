import { z } from 'zod';
import { isRepositoryUrl } from '../utils/repositoryUrl.js';
import { NO_CHANGES, hasChanges, objectId } from './common.js';

export const projectParams = z.object({ projectId: objectId });

export const projectMemberParams = z.object({
  projectId: objectId,
  userId: objectId,
});

export const createProjectBody = z.strictObject({
  name: z
    .string('Project name is required')
    .trim()
    .min(2, 'Project name must contain at least 2 characters')
    .max(100, 'Project name cannot exceed 100 characters'),
  description: z
    .string()
    .trim()
    .max(1000, 'Description cannot exceed 1000 characters')
    .optional(),
  repositoryUrl: z
    .string()
    .trim()
    .max(500, 'Repository URL cannot exceed 500 characters')
    .refine(
      isRepositoryUrl,
      'Repository URL must start with http:// or https://'
    )
    .optional(),
});

export const updateProjectBody = createProjectBody
  .partial()
  .refine(hasChanges, NO_CHANGES);
