import { z } from 'zod';
import { NO_CHANGES, hasChanges, objectId } from './common.js';

export const teamParams = z.object({ teamId: objectId });

export const teamMemberParams = z.object({
  teamId: objectId,
  userId: objectId,
});

export const joinRequestParams = z.object({ requestId: objectId });

export const createTeamBody = z.strictObject({
  name: z
    .string('Team name is required')
    .trim()
    .min(2, 'Team name must contain at least 2 characters')
    .max(100, 'Team name cannot exceed 100 characters'),
  description: z
    .string()
    .trim()
    .max(500, 'Description cannot exceed 500 characters')
    .optional(),
});

export const updateTeamBody = createTeamBody
  .partial()
  .refine(hasChanges, NO_CHANGES);
