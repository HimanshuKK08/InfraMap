import { User } from '../models/index.js';
import AppError from '../utils/AppError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { verifyToken } from '../utils/jwt.js';

// Sets req.user from the verified token. The user is loaded on every request,
// so deactivating an account takes effect before its token expires.
export const authenticate = asyncHandler(async (req, res, next) => {
  const [scheme, token] = (req.headers.authorization ?? '').split(' ');
  if (scheme.toLowerCase() !== 'bearer' || !token) {
    throw new AppError(401, 'Authentication is required');
  }

  const user = await User.findById(verifyToken(token));
  if (!user || !user.isActive) {
    throw new AppError(401, 'Authentication is required');
  }

  req.user = user;
  next();
});
