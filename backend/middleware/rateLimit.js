import { rateLimit } from 'express-rate-limit';
import AppError from '../utils/AppError.js';

// Slows down password guessing. Only failed logins count, so people sharing an
// address are not blocked by each other's normal use. The counts are kept in
// memory: they reset on restart and are not shared between servers.
export const limitFailedLogins = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: (req, res, next) =>
    next(new AppError(429, 'Too many failed logins. Please try again later')),
});
