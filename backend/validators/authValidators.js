import { z } from 'zod';
import { MIN_PASSWORD_LENGTH, fitsBcryptLimit } from '../utils/password.js';
import { email, invitationToken } from './common.js';

export const registerBody = z.object({
  token: invitationToken,
  name: z
    .string('Name is required')
    .trim()
    .min(2, 'Name must contain at least 2 characters')
    .max(80, 'Name cannot exceed 80 characters'),
  email,
  password: z
    .string('Password is required')
    .min(
      MIN_PASSWORD_LENGTH,
      `Password must contain at least ${MIN_PASSWORD_LENGTH} characters`
    )
    .refine(fitsBcryptLimit, 'Password cannot exceed 72 bytes'),
});

export const loginBody = z.object({
  email,
  password: z.string('Password is required').min(1, 'Password is required'),
});
