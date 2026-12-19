import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

const ALGORITHM = 'HS256';

// The token only identifies the user. Roles are left out on purpose: they are
// read from the database on every request, so changes apply immediately.
export function signToken(userId) {
  return jwt.sign({}, env.jwtSecret, {
    subject: String(userId),
    algorithm: ALGORITHM,
    expiresIn: env.jwtExpiresIn,
  });
}

// Returns the user ID, or throws a jsonwebtoken error.
export function verifyToken(token) {
  const payload = jwt.verify(token, env.jwtSecret, { algorithms: [ALGORITHM] });
  return payload.sub;
}
