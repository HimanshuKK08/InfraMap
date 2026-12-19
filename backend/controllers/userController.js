import { getActiveMemberships } from '../services/accessService.js';
import { toProfile } from './authController.js';

export async function getMe(req, res) {
  const memberships = await getActiveMemberships(req.user._id);
  res.json({
    success: true,
    message: 'User fetched successfully',
    data: { user: toProfile(req.user), memberships },
  });
}
