import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import AppError from '../utils/AppError.js';

export function notFound(req, res, next) {
  next(new AppError(404, 'Route not found'));
}

// Converts known errors to a status and a client-safe message. Returns null
// for anything unexpected.
function toAppError(error) {
  if (error instanceof AppError) return error;

  if (error instanceof mongoose.Error.ValidationError) {
    const details = Object.values(error.errors).map(
      ({ path, message, name }) => ({
        field: path,
        message: name === 'CastError' ? 'Invalid value' : message,
      })
    );
    return new AppError(400, 'Validation failed', details);
  }
  if (error instanceof mongoose.Error.CastError) {
    return new AppError(400, 'Invalid identifier or value');
  }
  if (error.code === 11000) {
    return new AppError(409, 'This conflicts with an existing record');
  }

  if (error instanceof jwt.TokenExpiredError) {
    return new AppError(401, 'Token has expired');
  }
  if (error instanceof jwt.JsonWebTokenError) {
    return new AppError(401, 'Invalid token');
  }

  if (error.type === 'entity.parse.failed') {
    return new AppError(400, 'Request body contains invalid JSON');
  }
  if (error.type === 'entity.too.large') {
    return new AppError(413, 'Request body is too large');
  }
  // Other client errors raised by Express, such as a malformed URL.
  if (error.status >= 400 && error.status < 500) {
    return new AppError(error.status, 'Invalid request');
  }
  return null;
}

// Express recognizes error handlers by their four parameters.
export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);

  const known = toAppError(error);
  if (!known) console.error(error);

  const { statusCode, message, details } =
    known ?? new AppError(500, 'Internal server error');
  res.status(statusCode).json({ success: false, message, details });
}
