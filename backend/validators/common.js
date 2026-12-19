import { z } from 'zod';
import { EMAIL_PATTERN, MAX_EMAIL_LENGTH } from '../utils/email.js';

export const objectId = z
  .string()
  .regex(/^[0-9a-f]{24}$/i, 'Must be a valid identifier');

export const email = z
  .string('Email is required')
  .trim()
  .toLowerCase()
  .max(MAX_EMAIL_LENGTH, `Email cannot exceed ${MAX_EMAIL_LENGTH} characters`)
  .regex(EMAIL_PATTERN, 'Please provide a valid email address');

export const invitationToken = z
  .string('Invitation token is required')
  .regex(/^[0-9a-f]{64}$/, 'Invitation token is not valid');
