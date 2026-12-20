import { getActiveMemberships } from '../services/accessService.js';
import * as authService from '../services/authService.js';

export function toProfile(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    platformRole: user.platformRole,
  };
}

export async function register(req, res) {
  const { name, email, password } = req.body;
  const { user, token } = await authService.register({ name, email, password });
  res.status(201).json({ user: toProfile(user), token });
}

export async function login(req, res) {
  const { email, password } = req.body;
  const { user, token } = await authService.login({ email, password });
  res.json({ user: toProfile(user), token });
}

export async function getCurrentUser(req, res) {
  const memberships = await getActiveMemberships(req.user._id);
  res.json({ user: toProfile(req.user), memberships });
}

// JWTs are stateless and there is no revocation list, so the server cannot
// invalidate a token. The client logs out by deleting its copy.
export function logout(req, res) {
  res.json({
    message:
      'Delete the token on the client to log out. It stays valid until it expires',
  });
}
