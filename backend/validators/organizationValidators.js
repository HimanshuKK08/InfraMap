import { z } from 'zod';
import {
  NO_CHANGES,
  email,
  hasChanges,
  invitationToken,
  objectId,
} from './common.js';

export const organizationParams = z.object({ organizationId: objectId });

export const organizationMemberParams = z.object({
  organizationId: objectId,
  userId: objectId,
});

export const createOrganizationBody = z.object({
  name: z
    .string('Organization name is required')
    .trim()
    .min(2, 'Organization name must contain at least 2 characters')
    .max(100, 'Organization name cannot exceed 100 characters'),
  description: z
    .string()
    .trim()
    .max(500, 'Description cannot exceed 500 characters')
    .optional(),
  headEmail: email,
});

// The Head's email only changes together with a new invitation, through
// POST /api/organizations/:organizationId/head-invitation.
export const updateOrganizationBody = createOrganizationBody
  .omit({ headEmail: true })
  .partial()
  .strict()
  .refine(hasChanges, NO_CHANGES);

export const reissueHeadInvitationBody = z.object({
  headEmail: email.optional(),
});

export const inviteMemberBody = z.object({ email });

export const acceptInvitationBody = z.object({ token: invitationToken });
