import { z } from 'zod';
import { email, invitationToken, objectId } from './common.js';

export const organizationParams = z.object({ organizationId: objectId });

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

export const reissueHeadInvitationBody = z.object({
  headEmail: email.optional(),
});

export const inviteMemberBody = z.object({ email });

export const acceptInvitationBody = z.object({ token: invitationToken });
